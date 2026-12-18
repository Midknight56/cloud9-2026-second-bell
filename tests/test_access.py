"""The clock and the local stop switch decide whether data may be read."""

import os
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from serve import scope_allowed


class AccessTests(unittest.TestCase):
    def test_allowed_before_the_close_date(self):
        during = datetime(2026, 12, 13, tzinfo=timezone.utc)
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("STL_STOP", None)
            self.assertTrue(scope_allowed(during))

    def test_closed_after_the_close_date(self):
        after = datetime(2027, 2, 4, tzinfo=timezone.utc)
        self.assertFalse(scope_allowed(after))

    def test_process_stop(self):
        during = datetime(2026, 12, 13, tzinfo=timezone.utc)
        with patch.dict(os.environ, {"STL_STOP": "1"}):
            self.assertFalse(scope_allowed(during))


if __name__ == "__main__":
    unittest.main()
