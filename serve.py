"""Serve the built Streetfolio app and its optional book art on this device."""
import argparse
import io
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen
import webbrowser

PROJECT = Path(__file__).resolve().parent
SITE = PROJECT / "dist"
ART = PROJECT / "local-art"
DEFAULT_PORT = 41730


class AppFiles(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        if path == "/.streetfolio":
            self.send_response(204)
            self.send_header("X-Streetfolio", "2")
            self.end_headers()
            return None
        if path.startswith("/local-art/"):
            return self.book_art(path.removeprefix("/local-art/"))
        if path != "/" and any(part in ("", ".", "..") or part.startswith(".") for part in path.split("/")[1:]):
            self.send_error(404)
            return None
        return super().send_head()

    def book_art(self, name):
        if not name or Path(name).name != name or name.startswith(".") or (name != "manifest.json" and not name.endswith(".webp")):
            self.send_error(404)
            return None
        target = ART / name
        if not target.is_file() and name == "manifest.json":
            payload = json.dumps({}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            return io.BytesIO(payload)
        if not target.is_file() or target.resolve().parent != ART.resolve():
            self.send_error(404)
            return None
        self.send_response(200)
        self.send_header("Content-Type", "application/json" if name.endswith(".json") else "image/webp")
        self.send_header("Content-Length", str(target.stat().st_size))
        self.end_headers()
        return target.open("rb")

    def list_directory(self, path):
        self.send_error(404)
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--open", action="store_true", help="Open the default browser")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    args = parser.parse_args()
    if not (SITE / "index.html").is_file():
        raise SystemExit("Build first with npm ci and npm run build. / Esegui prima npm ci e npm run build.")
    url = f"http://127.0.0.1:{args.port}/"
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), AppFiles)
    except OSError:
        try:
            with urlopen(url + ".streetfolio", timeout=1) as response:
                if response.headers.get("X-Streetfolio") != "2":
                    raise ValueError()
        except (OSError, ValueError):
            raise SystemExit(f"Port {args.port} unavailable / Porta {args.port} non disponibile.")
        if args.open:
            webbrowser.open(url)
        print(url)
        return
    print(f"Streetfolio  {url}\nCtrl+C to stop / Ctrl+C per terminare.", flush=True)
    if args.open:
        webbrowser.open(url)
    with server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
