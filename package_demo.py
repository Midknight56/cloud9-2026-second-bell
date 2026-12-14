"""Create a deterministic, fixture-only deployment. Never reads a prepared study."""

import json
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from analysis.sample import sample_cases

PROJECT = Path(__file__).resolve().parent
FILES = ["index.html", "style.css", "mark.svg", "light-table.svg", "app.js"]


def build():
    info = json.loads((PROJECT / "package.json").read_text())
    folder = PROJECT / "dist"
    folder.mkdir(exist_ok=True)
    output = folder / (info["name"] + "-" + info["version"] + "-practice.zip")
    items = {name: (PROJECT / "web" / name).read_bytes() for name in FILES}
    items["LICENSE"] = (PROJECT / "LICENSE").read_bytes()
    notices = (PROJECT / "THIRD-PARTY-NOTICES.md").read_text(encoding="utf-8")
    items["THIRD-PARTY-NOTICES.md"] = notices.replace(
        "(web/mark.svg)", "(mark.svg)"
    ).replace("(web/light-table.svg)", "(light-table.svg)").encode("utf-8")
    items["cases"] = json.dumps(
        {"kind": "practice", "cards": sample_cases(), "report": {}},
        separators=(",", ":"),
        ensure_ascii=False,
    ).encode()
    items["status"] = b'{"kind":"practice"}'
    items["_headers"] = (
        b"/*\n  Cache-Control: no-store\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'\n"
    )
    with ZipFile(output, "w") as archive:
        for name, content in sorted(items.items()):
            record = ZipInfo(name, (2026, 11, 18, 0, 0, 0))
            record.create_system = 3
            record.external_attr = 0o100644 << 16
            archive.writestr(
                record, content, compress_type=ZIP_DEFLATED, compresslevel=9
            )
    print(output.name, sha256(output.read_bytes()).hexdigest())
    return output


if __name__ == "__main__":
    build()
