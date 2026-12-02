"""Serve the built character creator and its optional book art on this device."""
import argparse
import gzip
import io
import re
from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen
import webbrowser

PROJECT = Path(__file__).resolve().parent
SITE = PROJECT / "dist"
ART = PROJECT / "local-art"
DEFAULT_PORT = 41730


@lru_cache(maxsize=24)
def compressed_file(path, version):
    # The stat-based version also invalidates a rebuilt local art manifest.
    return gzip.compress(path.read_bytes(), compresslevel=5, mtime=0)


def accepts_gzip(header):
    offered = {}
    for entry in header.lower().split(","):
        coding, _, params = entry.strip().partition(";")
        try:
            offered[coding] = float(params.strip().removeprefix("q=")) if params else 1
        except ValueError:
            continue
    return offered.get("gzip", offered.get("*", 0)) > 0


class AppFiles(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        if path == "/.streetfolio":
            self.send_response(204)
            self.send_header("X-Streetfolio", "2")
            self.end_headers()
            return None

        parts = path.split("/")[1:] if path != "/" else ["index.html"]
        if any(not part or part.startswith(".") or "\x00" in part for part in parts):
            self.send_error(404)
            return None
        root = SITE
        if parts[0] == "local-art":
            parts = parts[1:]
            if len(parts) != 1 or (parts[0] != "manifest.json" and not parts[0].endswith(".webp")):
                self.send_error(404)
                return None
            root = ART
        file = root.joinpath(*parts).resolve()
        if not file.is_relative_to(root.resolve()):
            self.send_error(404)
            return None
        if not file.is_file():
            if root == ART and parts == ["manifest.json"]:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", "2")
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                return io.BytesIO(b"{}")
            self.send_error(404)
            return None

        stat = file.stat()
        version = f"{stat.st_mtime_ns:x}-{stat.st_size:x}"
        etag = 'W/"' + version + '"'
        immutable = root == SITE and len(parts) == 2 and parts[0] == "assets" and re.fullmatch(
            r".+-[A-Za-z0-9_-]{8,}\.(js|css)", parts[1]
        )
        cache = "public, max-age=31536000, immutable" if immutable else "no-cache"
        compressible = file.suffix in (".js", ".css", ".svg", ".json", ".html") and stat.st_size >= 1024
        validators = {tag.strip().removeprefix("W/") for tag in self.headers.get("If-None-Match", "").split(",")}
        fresh = etag.removeprefix("W/") in validators or "*" in validators
        self.send_response(304 if fresh else 200)
        self.send_header("Cache-Control", cache)
        self.send_header("ETag", etag)
        if compressible:
            self.send_header("Vary", "Accept-Encoding")
        if fresh:
            self.end_headers()
            return None

        if compressible and accepts_gzip(self.headers.get("Accept-Encoding", "")):
            body = compressed_file(file, version)
            stream, length = io.BytesIO(body), len(body)
            self.send_header("Content-Encoding", "gzip")
        else:
            stream, length = file.open("rb"), stat.st_size
        self.send_header("Content-Type", self.guess_type(str(file)))
        self.send_header("Content-Length", str(length))
        self.end_headers()
        return stream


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
    print(f"{url}\nCtrl+C to stop / Ctrl+C per terminare.", flush=True)
    if args.open:
        webbrowser.open(url)
    with server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
