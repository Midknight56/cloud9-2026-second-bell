"""The clock and both local stop mechanisms are independent of study contents."""

import os
import unittest
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from serve import is_available, payload, scope_allowed


class AccessTests(unittest.TestCase):
    def test_process_and_file_stop(self):
        during = datetime(2026, 12, 13, tzinfo=timezone.utc)
        with patch.dict(os.environ, {"STL_STOP": "1"}):
            self.assertFalse(scope_allowed(during))
        with TemporaryDirectory() as temp, patch("serve.scope_allowed", return_value=True):
            study = Path(temp) / "invented.json"
            study.write_bytes(b"exercise")
            self.assertTrue(is_available(study))
            study.with_suffix(".stop").touch()
            self.assertFalse(is_available(study))
            self.assertEqual(payload(study, b"practice"), b"practice")

    def test_withdrawal_mid_read(self):
        with TemporaryDirectory() as temp, patch("serve.is_available", side_effect=[True, False]):
            study = Path(temp) / "invented.json"
            study.write_bytes(b"exercise")
            self.assertEqual(payload(study, b"practice"), b"practice")
