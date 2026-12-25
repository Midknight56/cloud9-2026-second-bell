"""Local preview and the public data rebuild. Never serves source data or arbitrary files."""

import argparse
import json
import os
import re
from collections import Counter
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PROJECT = Path(__file__).resolve().parent
WEB = PROJECT / "web"
DATA = PROJECT / "public-data"
CLOSE = datetime(2027, 2, 3, 23, tzinfo=timezone.utc)
STATIC = re.compile(r"^/[A-Za-z0-9._-]+\.(?:js|css|svg|html|png|ico|json|woff2)$")
PUBLIC = re.compile(r"^/public-data/(?:[A-Za-z0-9._-]+\.json|DATA-NOTICE\.md)$")


def scope_allowed(now=None):
    return (now or datetime.now(timezone.utc)) < CLOSE and not os.getenv("STL_STOP")


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=9181)
    parser.add_argument(
        "--prepare-public",
        action="store_true",
        help="Rebuild public-data from the starter data (set STL_DATA_DIR)",
    )
    parser.add_argument(
        "--open", action="store_true", help="Launch your default browser"
    )
    args = parser.parse_args()
    if args.prepare_public:
        if not scope_allowed():
            raise SystemExit("Contest data access is closed.")
        if not os.environ.get("STL_DATA_DIR"):
            parser.error(
                "Set STL_DATA_DIR to your separately licensed starter directory."
            )
        from analysis import collect, publish, sites

        rounds, plants, report = collect.collect()
        plant_points = {}
        for round_data in rounds:
            key = round_data["sid"], round_data["gid"], round_data["rid"]
            fact = plants.get(key)
            if not fact or fact.get("x") is None or fact.get("y") is None:
                continue
            map_name = fact.get("map") or round_data["map"]
            plant_points.setdefault(map_name, []).append((fact["x"], fact["y"]))

        callout_table = json.loads(
            (PROJECT / "public-data" / "valorant-callouts.json").read_text(
                encoding="utf-8"
            )
        )
        callouts = callout_table.get("maps", {})
        site_data = sites.build_sites(plant_points, callouts)
        files = publish.build_public(rounds, plants, callouts, site_data=site_data)
        publish.write_public(files, PROJECT / "public-data", report)

        counts = files["tells.json"]["counts"]
        print(
            "Public data prepared: "
            f"rounds={counts['rounds']}, planted rounds={counts['plantedRounds']}, "
            f"series={counts['series']}, groups={counts['groups']}"
        )
        grade_counts = Counter(
            tell["grade"]
            for group in files["tells.json"]["groups"]
            for tell in group["tells"]
        )
        grades = ("watch", "likely", "proven", "strict")
        print(
            "Tells per grade: "
            + ", ".join(f"{grade}={grade_counts[grade]}" for grade in grades)
        )
        print("Shuffle test (real against chance):")
        for name, result in files["tells.json"]["shuffle"].items():
            print(
                f"{name}: real={result['real']}, "
                f"chance mean={result['chance_mean']:.2f}, "
                f"chance max={result['chance_max']}"
            )
        return
    if not (WEB / "app.js").exists():
        raise SystemExit("Compile the app first with npm run build.")

    class Handler(SimpleHTTPRequestHandler):
        extensions_map = {
            **SimpleHTTPRequestHandler.extensions_map,
            ".svg": "image/svg+xml",
            ".js": "text/javascript",
            ".json": "application/json; charset=utf-8",
            ".woff2": "font/woff2",
        }

        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(WEB), **kw)

        def end_headers(self):
            self.send_header("Cache-Control", "no-store, max-age=0")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header(
                "Content-Security-Policy",
                "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
            )
            super().end_headers()

        def do_HEAD(self):
            self.send_error(405)

        def do_GET(self):
            if self.headers.get("Host") not in (
                f"127.0.0.1:{args.port}",
                f"localhost:{args.port}",
            ):
                self.send_error(403)
                return
            path = urlsplit(self.path).path
            if PUBLIC.match(path):
                file = DATA / path.rsplit("/", 1)[1]
                if not file.is_file():
                    self.send_error(404)
                    return
                data = file.read_bytes()
                self.send_response(200)
                kind = "text/plain" if file.suffix == ".md" else "application/json"
                self.send_header("Content-Type", f"{kind}; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            elif path in ("/", "/index.html") or (
                STATIC.match(path) and (WEB / path[1:]).is_file()
            ):
                super().do_GET()
            else:
                self.send_error(404)

    class Server(ThreadingHTTPServer):
        # A page can ask for many files at once. The default line of 5 turns some away.
        request_queue_size = 128

    with Server(("127.0.0.1", args.port), Handler) as server:
        print(f"Open http://127.0.0.1:{args.port}  (Ctrl+C to stop)", flush=True)
        try:
            if args.open:
                import webbrowser

                webbrowser.open_new_tab(f"http://127.0.0.1:{args.port}")
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    run()
