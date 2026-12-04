"""CLI 端到端测试。"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]


def run_cli(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, "-m", "file_tidy", *args],
        cwd=PROJECT_ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=30,
    )


class CliTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.root = Path(self.temp_dir.name)

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_plan_json_organize_and_undo(self) -> None:
        (self.root / "report.txt").write_text("hello", encoding="utf-8")

        planned = run_cli("plan", str(self.root), "--json")
        self.assertEqual(planned.returncode, 0, planned.stderr)
        payload = json.loads(planned.stdout)
        self.assertEqual(payload["count"], 1)
        self.assertEqual(payload["moves"][0]["target"], "文档/report.txt")
        self.assertTrue((self.root / "report.txt").exists())

        organized = run_cli("organize", str(self.root), "--yes")
        self.assertEqual(organized.returncode, 0, organized.stderr)
        self.assertTrue((self.root / "文档" / "report.txt").is_file())

        undone = run_cli("undo", str(self.root), "--yes")
        self.assertEqual(undone.returncode, 0, undone.stderr)
        self.assertTrue((self.root / "report.txt").is_file())
        self.assertFalse((self.root / "文档").exists())

    def test_invalid_path_returns_error(self) -> None:
        result = run_cli("plan", str(self.root / "missing"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("目录不存在", result.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
