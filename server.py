import webbrowser
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

HOST = "127.0.0.1"
PORT = 8080

WEB_FOLDER = Path(__file__).resolve().parent
URL = f"http://{HOST}:{PORT}/index.html"


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


def main():
    handler = partial(
        NoCacheHandler,
        directory=str(WEB_FOLDER)
    )

    server = ThreadingHTTPServer((HOST, PORT), handler)

    print(f"Quinary server running at {URL}")
    print(f"Serving: {WEB_FOLDER}")
    print("Caching disabled. Refresh to load the latest files.")
    print("Press Ctrl+C to stop.\n")

    webbrowser.open(URL)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Quinary...")
    finally:
        server.server_close()
        print("Server stopped.")


if __name__ == "__main__":
    main()