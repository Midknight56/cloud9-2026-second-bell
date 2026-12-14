"""Check the current invented study package through its extracted, static site."""

import json
import subprocess
import sys
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile

PORT = 9281
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from analysis.sample import sample_cases
from package_demo import FILES, build


def main():
    info = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    package = ROOT / "dist" / f"{info['name']}-{info['version']}-practice.zip"
    digest = sha256(package.read_bytes()).hexdigest()
    assert build() == package
    assert sha256(package.read_bytes()).hexdigest() == digest
    files = {*FILES, "LICENSE", "THIRD-PARTY-NOTICES.md", "cases", "status", "_headers"}
    output = ROOT / "test-results" / info["version"]
    output.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=output) as tmp:
        with ZipFile(package) as archive:
            assert sorted(files) == sorted(archive.namelist())
            assert all(name == Path(name).name and name not in {".", ".."} for name in files)
            exercise = json.loads(archive.read("cases"))
            assert exercise == {"kind": "practice", "cards": sample_cases(), "report": {}}
            assert json.loads(archive.read("status")) == {"kind": "practice"}
            assert b"no-store" in archive.read("_headers")
            for name in FILES:
                assert archive.read(name) == (ROOT / "web" / name).read_bytes()
            archive.extractall(tmp)
        with ThreadingHTTPServer(("127.0.0.1", PORT), partial(SimpleHTTPRequestHandler, directory=tmp)) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                subprocess.run(
                    ["node", "tests/extracted.mjs", str(PORT), str(output)],
                    cwd=ROOT, check=True, timeout=100
                )
            finally:
                server.shutdown()
                worker.join(timeout=5)
    print(f"Static package verified: {len(files)} files, {digest}")


if __name__ == "__main__":
    main()
