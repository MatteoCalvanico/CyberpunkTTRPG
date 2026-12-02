"""Integration checks for transfer compression and revalidation on the local server."""
import gzip
import http.client
from http.server import ThreadingHTTPServer
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

import serve


class QuietHandler(serve.AppFiles):
    def log_message(self, *_):
        pass


class AssetDelivery(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.art = self.root / "local-art"
        self.art.mkdir()
        (self.root / "assets").mkdir()
        paths = patch.multiple(serve, SITE=self.root, ART=self.art)
        paths.start()
        self.addCleanup(paths.stop)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
        thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.conn = http.client.HTTPConnection(*self.server.server_address, timeout=3)
        self.addCleanup(self.conn.close)

    def request(self, method, path, headers=None):
        self.conn.request(method, path, headers=headers or {})
        response = self.conn.getresponse()
        return response.status, response.headers, response.read()

    def test_hashed_bundle_negotiates_compression_and_handles_head(self):
        path = "/assets/index-ABCD1234.js"
        original = b"const colors = {};" * 300
        (self.root / path[1:]).write_bytes(original)
        status, headers, body = self.request("GET", path, {"Accept-Encoding": "gzip"})
        self.assertEqual(status, 200)
        self.assertEqual(headers["Vary"], "Accept-Encoding")
        self.assertIn("immutable", headers["Cache-Control"])
        self.assertEqual(gzip.decompress(body), original)
        _, head, empty = self.request("HEAD", path, {"Accept-Encoding": "gzip"})
        self.assertEqual(empty, b"")
        self.assertEqual(int(head["Content-Length"]), len(body))
        _, identity, plain = self.request("GET", path, {"Accept-Encoding": "gzip;q=0, *;q=1"})
        self.assertIsNone(identity["Content-Encoding"])
        self.assertEqual(plain, original)

    def test_local_art_can_appear_or_change_at_the_same_url(self):
        url = "/local-art/manifest.json"
        status, _, empty = self.request("GET", url)
        self.assertEqual((status, empty), (200, b"{}"))
        path = self.art / "manifest.json"
        path.write_text('{"cover":"first.webp"}')
        _, headers, first = self.request("GET", url)
        self.assertEqual(headers["Cache-Control"], "no-cache")
        validators = {"If-None-Match": headers["ETag"]}
        status, _, unchanged = self.request("GET", url, validators)
        self.assertEqual((status, unchanged), (304, b""))
        path.write_text('{"cover":"updated.webp"}')
        status, changed, last = self.request("GET", url, validators)
        self.assertEqual(status, 200)
        self.assertNotEqual(first, last)
        self.assertNotEqual(changed["ETag"], headers["ETag"])
