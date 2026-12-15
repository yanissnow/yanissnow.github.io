import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class SupportAPI(BaseHTTPRequestHandler):
    def send_json(self, status, payload):
        body = (json.dumps(payload) + "\n").encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/health":
            self.send_json(404, {"error": "not found"})
            return
        self.send_json(200, {"status": "ok"})

    def do_POST(self):
        if self.path != "/tickets":
            self.send_json(404, {"error": "not found"})
            return

        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 4096:
                raise ValueError("invalid body size")
            ticket = json.loads(self.rfile.read(size))
        except (ValueError, RecursionError):
            self.send_json(400, {"error": "send a valid JSON body up to 4096 bytes"})
            return

        subject = ticket.get("subject") if isinstance(ticket, dict) else None
        if not isinstance(subject, str) or not subject.strip():
            self.send_json(400, {"error": "subject is required"})
            return
        self.send_json(200, {"status": "accepted", "subject": subject.strip()})


if __name__ == "__main__":
    print("SnowCorp API listening on port 8000", flush=True)
    ThreadingHTTPServer(("0.0.0.0", 8000), SupportAPI).serve_forever()
