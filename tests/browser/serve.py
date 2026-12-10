"""Serve an isolated production build at the same subpath as a project site."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import signal
import subprocess
import sys
import tempfile


class TestServer(ThreadingHTTPServer):
    request_queue_size = 64


class ProjectSiteHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        # Static hosts such as Cloudflare Pages canonicalize explicit index URLs.
        url = urlsplit(self.path)
        if url.path.endswith("/index.html"):
            self.send_response(308)
            self.send_header("Location", url._replace(path=url.path.removesuffix("index.html")).geturl())
            self.end_headers()
            return
        super().do_GET()


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2]
    # Let the temporary site clean itself up when Playwright ends its server.
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    with tempfile.TemporaryDirectory(prefix="entyping-site-") as directory:
        site = Path(directory) / "entyping-enhanced"
        subprocess.run(
            [sys.executable, root / "scripts/build_static_site.py", "--output", site],
            cwd=root, check=True,
        )
        handler = partial(ProjectSiteHandler, directory=directory)
        with TestServer(("127.0.0.1", int(sys.argv[1])), handler) as server:
            server.serve_forever()
