"""Checks for the public release archive."""

import hashlib
import json
import re
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

import package_release


ROOT = Path(__file__).resolve().parents[1]
EXPECTED_MEMBERS = {
    "index.html",
    "app.js",
    "style.css",
    "public-data/tells.json",
    "public-data/maps.json",
    "public-data/DATA-NOTICE.md",
    "_headers",
}
FORBIDDEN_SUFFIXES = (".zst", ".jsonl", ".parquet", ".sqlite", ".duckdb")
MAX_ARCHIVE_BYTES = 6 * 1024 * 1024
IMPORT_RE = re.compile(
    r"\bimport\s+(?:[\s\S]*?\s+from\s+)?['\"](\./[^'\"]+\.js)['\"]"
)
ASSET_RE = re.compile(r"\b(?:src|href)\s*=\s*['\"]([^'\"]+)['\"]")
PROHIBITED_TEXT = re.compile(
    r"\binvented\b|\bpractice data\b|\bdemo data\b", re.IGNORECASE
)
HEADERS = (
    "/*\n"
    "  Referrer-Policy: no-referrer\n"
    "  X-Content-Type-Options: nosniff\n"
    "  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'\n"
)


class PackageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporary = tempfile.TemporaryDirectory()
        cls.temp_root = Path(cls.temporary.name)
        cls.first = package_release.build(cls.temp_root / "first")
        cls.second = package_release.build(cls.temp_root / "second")
        cls.archive = zipfile.ZipFile(cls.first)
        cls.names = set(cls.archive.namelist())

    @classmethod
    def tearDownClass(cls):
        cls.archive.close()
        cls.temporary.cleanup()

    def test_contains_release_assets_and_exact_headers(self):
        self.assertTrue(EXPECTED_MEMBERS.issubset(self.names))
        self.assertEqual(self.archive.read("_headers").decode("utf-8"), HEADERS)
        self.assertEqual(self.archive.namelist(), sorted(self.archive.namelist()))
        self.assertIsNone(self.archive.testzip())

    def test_json_is_valid_and_data_files_are_allowed(self):
        for name in self.archive.namelist():
            self.assertFalse(name.lower().endswith(FORBIDDEN_SUFFIXES), name)
            if name.lower().endswith(".json"):
                json.loads(self.archive.read(name))

    def test_two_builds_are_byte_for_byte_identical(self):
        first_hash = hashlib.sha256(self.first.read_bytes()).hexdigest()
        second_hash = hashlib.sha256(self.second.read_bytes()).hexdigest()
        self.assertEqual(first_hash, second_hash)
        for info in self.archive.infolist():
            self.assertEqual(info.date_time, (2026, 12, 18, 0, 0, 0))
            self.assertEqual(info.external_attr >> 16, 0o100644)
            self.assertEqual(info.compress_type, zipfile.ZIP_DEFLATED)

    def test_local_imports_and_index_assets_are_packaged(self):
        for name in self.archive.namelist():
            if name.endswith(".js"):
                text = self.archive.read(name).decode("utf-8")
                for imported in IMPORT_RE.findall(text):
                    self.assertIn(
                        imported[2:], self.names, f"{name} imports {imported}"
                    )

        index = self.archive.read("index.html").decode("utf-8")
        for asset in ASSET_RE.findall(index):
            self.assertIn(asset.lstrip("/"), self.names, asset)

    def test_version_data_size_and_public_copy(self):
        package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        self.assertEqual(self.first.name, f"second-bell-{package['version']}.zip")
        tells = json.loads(self.archive.read("public-data/tells.json"))
        self.assertIn("groups", tells)
        self.assertIn("shuffle", tells)
        self.assertLess(self.first.stat().st_size, MAX_ARCHIVE_BYTES)

        for name in self.archive.namelist():
            if name in {"index.html", "app.js"} or (
                Path(name).name.startswith("view-") and name.endswith(".js")
            ):
                text = self.archive.read(name).decode("utf-8")
                self.assertIsNone(PROHIBITED_TEXT.search(text), name)

    def test_versions_at_or_above_one_need_approval(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "package.json").write_text(
                json.dumps({"version": "1.0.0"}), encoding="utf-8"
            )
            with patch.object(package_release, "ROOT", root):
                with self.assertRaisesRegex(SystemExit, "VERSION-1.0-APPROVED.md"):
                    package_release.build(root / "dist")


if __name__ == "__main__":
    unittest.main()