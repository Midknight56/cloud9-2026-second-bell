"""Local preview. Never copies or serves source data, credentials or arbitrary files."""

import argparse
import json
import os
from collections import Counter
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PROJECT = Path(__file__).resolve().parent
WEB = PROJECT / "web"
CLOSE = datetime(2027, 2, 3, 23, tzinfo=timezone.utc)


def outside(name):
    target = Path(name).resolve()
    if target.is_relative_to(PROJECT) or not name:
        raise ValueError("Keep personal contest results outside this project.")
    return target


def scope_allowed(now=None):
    return (now or datetime.now(timezone.utc)) < CLOSE and not os.getenv("STL_STOP")


def is_available(private_file):
    return bool(
        private_file
        and scope_allowed()
        and private_file.is_file()
        and not private_file.with_suffix(".stop").exists()
    )


def payload(private_file, sample):
    if is_available(private_file):
        try:
            data = private_file.read_bytes()
            if is_available(private_file):
                return data
        except OSError:
            pass
    return sample


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=9181)
    parser.add_argument(
        "--prepare", help="Write computed local results outside the checkout"
    )
    parser.add_argument(
        "--prepare-public",
        action="store_true",
        help="Rebuild small public data files from the starter data",
    )
    parser.add_argument(
        "--source", help="Use a local prepared case file until permission ends"
    )
    parser.add_argument(
        "--open", action="store_true", help="Launch your default browser"
    )
    from analysis.scope import FIELDS, parse_scope

    parser.add_argument(
        "--where",
        action="append",
        default=[],
        metavar="FIELD=VALUE",
        help="Limit preparation by " + ", ".join(FIELDS),
    )
    parser.add_argument(
        "--start", help="Include study games starting this day (YYYY-MM-DD)"
    )
    parser.add_argument(
        "--end", help="Include study games through this day (YYYY-MM-DD)"
    )
    args = parser.parse_args()
    try:
        scope = parse_scope(args.where, args.start, args.end)
    except ValueError as err:
        parser.error(str(err))
    if args.prepare_public and (args.prepare or args.source):
        parser.error("--prepare-public cannot be combined with --prepare or --source.")
    if scope and not args.prepare:
        parser.error("Choose --prepare with filters.")
    if args.source and args.prepare:
        parser.error("Prepare a local study before serving it.")
    if args.prepare_public:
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
    if args.prepare:
        target = outside(args.prepare)
        if not scope_allowed() or target.with_suffix(".stop").exists():
            raise SystemExit("Contest data access is closed.")
        from analysis.prepare import build

        item = build(scope)
        if (
            not item["cards"]
            or not scope_allowed()
            or target.with_suffix(".stop").exists()
        ):
            raise SystemExit("No verified cases available")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(item, ensure_ascii=False), encoding="utf-8")
        print(f"Prepared {len(item['cards'])} local cases.")
        return
    from analysis.sample import sample_cases

    sample = json.dumps(
        {"kind": "practice", "cards": sample_cases(), "report": {}}
    ).encode()
    private_file = outside(args.source) if args.source else None
    if private_file and not private_file.is_file():
        raise SystemExit("Missing local results. Use --prepare first.")
    if is_available(private_file):
        try:
            prepared = json.loads(private_file.read_bytes())
            if (
                prepared.get("kind") != "historical"
                or not prepared.get("cards")
                or not set(sample_cases()[0]) <= set(prepared["cards"][0])
            ):
                raise ValueError
        except (ValueError, AttributeError, KeyError, TypeError, IndexError, OSError):
            raise SystemExit(
                "Wrong or incomplete study file. Use this project's --prepare first."
            ) from None
    if not (WEB / "app.js").exists():
        raise SystemExit("Compile the app first with npm run build.")

    class Handler(SimpleHTTPRequestHandler):
        extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".svg": "image/svg+xml"}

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
            if path in ("/cases", "/status"):
                data = (
                    payload(private_file, sample)
                    if path == "/cases"
                    else json.dumps(
                        {
                            "kind": "historical"
                            if is_available(private_file)
                            else "practice"
                        }
                    ).encode()
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            elif path in (
                "/",
                "/index.html",
                "/app.js",
                "/style.css",
                "/light-table.svg",
                "/mark.svg",
            ):
                super().do_GET()
            else:
                self.send_error(404)

    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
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
