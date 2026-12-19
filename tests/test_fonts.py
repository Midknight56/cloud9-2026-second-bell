"""Checks that bundled fonts are complete and included in releases."""

import re
import tempfile
import unittest
import zipfile
from pathlib import Path

import package_release
import serve


ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
CSS = (WEB / "style.css").read_text(encoding="utf-8")
FONT_FACE_RE = re.compile(r"@font-face\s*\{([^}]+)\}", re.IGNORECASE)
PROPERTY_RE = re.compile(r"([\w-]+)\s*:\s*([^;]+);", re.IGNORECASE)
URL_RE = re.compile(r"url\(\s*(['\"]?)(.*?)\1\s*\)", re.IGNORECASE)


def _properties(block):
    return {name.lower(): value.strip() for name, value in PROPERTY_RE.findall(block)}


def _first_family(value):
    return value.split(",", 1)[0].strip().strip("\"'").lower()


class FontTests(unittest.TestCase):
    def test_font_face_files_exist_and_are_woff2(self):
        faces = FONT_FACE_RE.findall(CSS)
        self.assertTrue(faces, "style.css has no @font-face rules")
        referenced_fonts = set()

        for face in faces:
            source = _properties(face).get("src", "")
            for url in URL_RE.findall(source):
                filename = url[1]
                referenced_fonts.add(filename)
                path = WEB / filename
                with self.subTest(font=filename):
                    self.assertTrue(path.is_file(), f"Missing font file: {path.name}")
                    self.assertTrue(
                        path.read_bytes().startswith(b"wOF2"),
                        f"Not a WOFF2 file: {path.name}",
                    )

        bundled_fonts = {path.name for path in WEB.glob("*.woff2")}
        self.assertEqual(referenced_fonts, bundled_fonts)

    def test_display_and_text_families_are_declared(self):
        families = {
            _properties(face)["font-family"].strip("\"'").lower()
            for face in FONT_FACE_RE.findall(CSS)
            if "font-family" in _properties(face)
        }

        for variable in ("display", "text"):
            match = re.search(
                rf"--{variable}\s*:\s*([^;]+);", CSS, re.IGNORECASE
            )
            self.assertIsNotNone(match, f"Missing --{variable} font stack")
            family = _first_family(match.group(1))
            with self.subTest(variable=variable, family=family):
                self.assertIn(family, families)

    def test_server_allows_bundled_font_paths(self):
        for path in ("/barlow-700.woff2", "/barlow-condensed-900.woff2"):
            with self.subTest(path=path):
                self.assertRegex(path, serve.STATIC)

    def test_release_archive_contains_fonts_and_license(self):
        with tempfile.TemporaryDirectory() as folder:
            archive_path = package_release.build(Path(folder))
            with zipfile.ZipFile(archive_path) as archive:
                members = set(archive.namelist())

        expected = {path.name for path in WEB.glob("*.woff2")}
        expected.add("FONT-LICENSE.txt")
        self.assertTrue(expected.issubset(members), expected - members)

    def test_font_license_names_sil_open_font_license_1_1(self):
        license_text = (ROOT / "FONT-LICENSE.txt").read_text(encoding="utf-8")
        self.assertIn("SIL OPEN FONT LICENSE Version 1.1", license_text)

    def test_css_has_no_external_urls(self):
        for _, url in URL_RE.findall(CSS):
            with self.subTest(url=url):
                self.assertFalse(url.lower().startswith("http"), url)


if __name__ == "__main__":
    unittest.main()