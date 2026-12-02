"""Start Streetfolio on a stable, loopback-only origin using Python 3."""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen
import webbrowser

ROOT = Path(__file__).resolve().parent
PORT = 41730
URL = f"http://127.0.0.1:{PORT}/"


class AppFiles(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        parts = path.split("/")[1:]
        if path == "/.streetfolio":
            self.send_response(204)
            self.send_header("X-Streetfolio", "1")
            self.end_headers()
            return None
        if path not in ("/", "/index.html") and (parts[0] not in ("src", "assets") or any(p in ("", ".", "..") or p.startswith(".") for p in parts)):
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--open", action="store_true", help="Open the default browser")
    args = parser.parse_args()
    handler = functools.partial(AppFiles, directory=str(ROOT))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    except OSError:
        try:
            with urlopen(URL + ".streetfolio", timeout=1) as response:
                if response.headers.get("X-Streetfolio") != "1":
                    raise ValueError()
        except (OSError, ValueError):
            raise SystemExit(f"Port {PORT} unavailable / Porta {PORT} non disponibile.")
        if args.open:
            webbrowser.open(URL)
        print(URL)
        return
    print(f"Streetfolio  {URL}\nCtrl+C to stop / Ctrl+C per terminare.", flush=True)
    if args.open:
        webbrowser.open(URL)
    with server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
