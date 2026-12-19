# Task 09: a check for the bundled fonts

## Goal

Second Bell 0.5.0 bundles two fonts (Barlow and Barlow Condensed, SIL Open Font License 1.1) so the screen looks the same on every machine and works offline. Add a Python test that fails when a font file, its `@font-face` rule, its server rule or its license goes missing.

## Files

- Create `tests/test_fonts.py` (Python `unittest`, no new dependency).
- Do not change any other file.

## The test to write first (it must fail when you remove a font file or the license line)

1. Every file named in an `@font-face` `src: url(...)` of `web/style.css` exists in `web/` and starts with the bytes `wOF2`.
2. `web/style.css` uses only fonts it declares: the families named in `--display` and `--text` (first name of each list) each have at least one `@font-face`.
3. `serve.py` serves the font type: its `STATIC` pattern accepts `/barlow-700.woff2` and `/barlow-condensed-900.woff2`.
4. `package_release.build` puts every font file and `FONT-LICENSE.txt` into the archive (use a temporary folder, as `tests/test_package.py` does).
5. `FONT-LICENSE.txt` contains the words "SIL OPEN FONT LICENSE Version 1.1".
6. The CSS has no `url(` that starts with `http`.

## Done when

`python -m unittest tests.test_fonts` passes, and `python -m unittest discover -s tests` still passes. Show the failing run: temporarily rename `web/barlow-700.woff2`, run the test, see it fail, rename it back.

## Rules

Do not commit. Use short plain sentences in comments.
