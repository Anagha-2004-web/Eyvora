"""Read-only mock of the few API endpoints the try-on page needs.

Used only for visual verification when MySQL is unavailable. Serves the
seed catalogue on :8080 so the Vite dev proxy works unchanged.
"""
from __future__ import annotations

import json
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
CAT = json.loads((HERE / "_catalogue.json").read_text(encoding="utf-8"))

PRICE = 2499.0


def category(name: str) -> str:
    if "Sunglasses" in name:
        return "Sunglasses"
    if "Optical Frame" in name:
        return "Optical Frames"
    return "Eyeglasses"


def product(pid: int) -> dict:
    p = CAT["products"][str(pid)]
    return {
        "pid": pid,
        "name": p["name"],
        "description": f"{p['name']} from the Eyvora collection.",
        "price": PRICE,
        "stock": 12,
        "imageUrl": p["image_url"],
        "categoryName": category(p["name"]),
        "active": True,
        "spec": {},
        "gallery": [p["image_url"]],
    }


ALL = [product(pid) for pid in sorted(CAT["products"]) if CAT["products"][str(pid)]["active"]]


class Handler(BaseHTTPRequestHandler):
    def _cors(self) -> None:
        origin = self.headers.get("Origin") or "http://localhost:5173"
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Access-Control-Allow-Credentials", "true")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")

    def _send(self, code: int, payload) -> None:
        body = json.dumps(payload).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        path = self.path.split("?")[0]
        if path == "/api/products":
            page = {"content": ALL, "totalElements": len(ALL), "totalPages": 1, "number": 0, "size": 100}
            return self._send(200, page)
        m = re.fullmatch(r"/api/products/(\d+)", path)
        if m:
            pid = int(m.group(1))
            if str(pid) in CAT["products"]:
                return self._send(200, product(pid))
            return self._send(404, {"message": "not found"})
        if path == "/api/categories":
            names = sorted({category(p["name"]) for p in CAT["products"].values()})
            return self._send(200, [{"catId": i + 1, "name": n} for i, n in enumerate(names)])
        if path in ("/api/auth/me", "/api/cart", "/api/users/me"):
            return self._send(401, {"message": "unauthorized"})
        return self._send(404, {"message": "mock: " + path})

    def log_message(self, fmt: str, *args) -> None:  # quiet
        return


if __name__ == "__main__":
    print(f"mock api on :8080 with {len(ALL)} products")
    ThreadingHTTPServer(("127.0.0.1", 8080), Handler).serve_forever()
