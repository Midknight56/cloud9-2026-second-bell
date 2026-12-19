"""Build the deterministic public release archive."""

import hashlib
import json
import re
import stat
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parent
HEADERS = (
    "/*\n"
    "  Referrer-Policy: no-referrer\n"
    "  X-Content-Type-Options: nosniff\n"
    "  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'\n"
)
FIXED_TIMESTAMP = (2026, 12, 18, 0, 0, 0)
MAX_ARCHIVE_BYTES = 6 * 1024 * 1024
FORBIDDEN_SUFFIXES = (".zst", ".jsonl", ".parquet", ".sqlite", ".duckdb")
LEGACY_SCREEN = b"function obsoleteScreen() {"


def _version():
    package_file = ROOT / "package.json"
    package = json.loads(package_file.read_text(encoding="utf-8"))
    version = package.get("version")
    match = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)(?:[-+].*)?", str(version))
    if not match:
        raise SystemExit(f"Invalid package version: {version!r}")
    numbers = tuple(int(part) for part in match.groups())
    approval = ROOT / "docs" / "VERSION-1.0-APPROVED.md"
    if numbers >= (1, 0, 0) and not approval.is_file():
        raise SystemExit(
            f"Refusing version {version}: docs/VERSION-1.0-APPROVED.md is required."
        )
    return str(version)


def _release_bytes(path):
    content = path.read_bytes()
    if path.name == "app.js":
        start = content.find(LEGACY_SCREEN)
        if start >= 0:
            if (
                content.count(LEGACY_SCREEN) != 1
                or content.count(b"obsoleteScreen") != 1
            ):
                raise SystemExit("Cannot safely remove the unused generated screen.")
            content = content[:start].rstrip() + b"\n"
    return content


def _members():
    members = {}
    web = ROOT / "web"
    public_data = ROOT / "public-data"
    web_files = [web / "index.html", web / "style.css"]
    web_files.extend(web.glob("*.js"))
    web_files.extend(web.glob("*.svg"))
    web_files.extend(web.glob("*.woff2"))
    data_files = list(public_data.glob("*.json")) + [public_data / "DATA-NOTICE.md"]
    root_files = [ROOT / "LICENSE", ROOT / "THIRD-PARTY-NOTICES.md", ROOT / "FONT-LICENSE.txt"]

    for path in web_files + data_files + root_files:
        if not path.is_file():
            relative_path = path.relative_to(ROOT)
            raise SystemExit(f"Required release file is missing: {relative_path}")
        if path.parent == public_data:
            name = f"public-data/{path.name}"
        else:
            name = path.name
        members[name] = _release_bytes(path)
    members["_headers"] = HEADERS.encode("utf-8")

    forbidden = [
        name
        for name in members
        if name.lower().endswith(FORBIDDEN_SUFFIXES)
    ]
    if forbidden:
        raise SystemExit(f"Refusing data file in release package: {forbidden[0]}")
    return members


def build(output_folder):
    version = _version()
    members = _members()
    output_folder = Path(output_folder)
    output_folder.mkdir(parents=True, exist_ok=True)
    archive_path = output_folder / f"second-bell-{version}.zip"

    with zipfile.ZipFile(
        archive_path,
        mode="w",
        compression=zipfile.ZIP_DEFLATED,
        compresslevel=9,
    ) as archive:
        for name, content in sorted(members.items()):
            info = zipfile.ZipInfo(name, date_time=FIXED_TIMESTAMP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = (stat.S_IFREG | 0o644) << 16
            info.extra = b""
            info.comment = b""
            archive.writestr(
                info,
                content,
                compress_type=zipfile.ZIP_DEFLATED,
                compresslevel=9,
            )

    if archive_path.stat().st_size > MAX_ARCHIVE_BYTES:
        raise SystemExit(
            f"Refusing release package over 6 MB: {archive_path.stat().st_size} bytes."
        )

    digest = hashlib.sha256(archive_path.read_bytes()).hexdigest()
    print(f"{archive_path.name} {digest}")
    return archive_path


if __name__ == "__main__":
    build(Path("dist"))