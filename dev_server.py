"""Zero-dependency local frontend dev server with /api/* proxy to live backend.

Usage:
    python dev_server.py
Then open http://127.0.0.1:8080 in your browser.
Edit files inside ./static/ and press F5 to see changes immediately.
"""
import http.server
import mimetypes
import os
import socketserver
import sys
import urllib.error
import urllib.request
from pathlib import Path

BACKEND_ORIGIN = os.environ.get("SHOTLAB_API_ORIGIN", "http://42.193.122.115:8000").rstrip("/")
PORT = int(os.environ.get("PORT", "8080"))
STATIC_DIR = Path(__file__).resolve().parent / "static"

HOP_BY_HOP = {
    "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
    "te", "trailers", "transfer-encoding", "upgrade", "host", "content-length",
}


class FrontendProxyHandler(http.server.BaseHTTPRequestHandler):
    def _proxy(self):
        target_url = BACKEND_ORIGIN + self.path
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length > 0 else None
        headers = {}
        for k, v in self.headers.items():
            kl = k.lower()
            if kl in HOP_BY_HOP:
                continue
            if kl in ("origin", "referer"):
                headers[k] = v.replace(f"http://127.0.0.1:{PORT}", BACKEND_ORIGIN).replace(
                    f"http://localhost:{PORT}", BACKEND_ORIGIN
                )
            else:
                headers[k] = v
        req = urllib.request.Request(target_url, data=body, headers=headers, method=self.command)
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                self._relay_response(resp.status, resp.headers, resp.read())
        except urllib.error.HTTPError as err:
            self._relay_response(err.code, err.headers, err.read())
        except Exception as err:
            payload = f'{{"detail":"代理连接线上接口失败: {err}"}}'.encode("utf-8")
            self.send_response(502)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    def _relay_response(self, status, headers, data):
        self.send_response(status)
        for k, v in headers.items():
            kl = k.lower()
            if kl in HOP_BY_HOP:
                continue
            if kl == "set-cookie":
                v = v.replace("; Secure", "").replace("; secure", "")
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _serve_static(self):
        rel = self.path.split("?", 1)[0].lstrip("/") or "index.html"
        target = (STATIC_DIR / rel).resolve()
        if not str(target).startswith(str(STATIC_DIR.resolve())) or not target.is_file():
            self.send_error(404, "File not found")
            return
        data = target.read_bytes()
        ctype, _ = mimetypes.guess_type(str(target))
        if target.suffix == ".js":
            ctype = "application/javascript; charset=utf-8"
        elif target.suffix == ".css":
            ctype = "text/css; charset=utf-8"
        elif target.suffix == ".html":
            ctype = "text/html; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path.startswith("/api/"):
            self._proxy()
        else:
            self._serve_static()

    def do_POST(self):
        self._proxy()

    def do_PUT(self):
        self._proxy()

    def do_PATCH(self):
        self._proxy()

    def do_DELETE(self):
        self._proxy()


if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), FrontendProxyHandler) as httpd:
        print(f"Frontend dev server: http://127.0.0.1:{PORT}")
        print(f"Proxying /api/*   -> {BACKEND_ORIGIN}")
        print("Edit files under ./static/ and refresh browser. Press Ctrl+C to stop.")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            sys.exit(0)
