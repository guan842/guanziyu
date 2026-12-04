"""File Tidy 核心逻辑测试。

运行：python -m unittest discover -s tests -v
"""

from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path

from file_tidy.core import (
    DEFAULT_RULES,
    classify,
    execute_moves,
    find_duplicates,
    latest_journal,
    load_rules,
    plan_dedupe,
    plan_moves,
    undo_journal,
)


class FileTidyTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.root = Path(self.temp_dir.name)

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def make(self, name: str, content: str = "x") -> Path:
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return path

    # ---------------- 分类 ----------------

    def test_classify_default_rules(self) -> None:
        rules = load_rules()
        self.assertEqual(classify("photo.PNG", rules), "图片")
        self.assertEqual(classify("report.pdf", rules), "文档")
        self.assertEqual(classify("data.csv", rules), "表格")
        self.assertEqual(classify("archive.tar.gz", rules), "压缩包")
        self.assertEqual(classify("mystery.xyz", rules), "其他")
        self.assertEqual(len(DEFAULT_RULES), len(rules))

    def test_load_custom_rules(self) -> None:
        rules_file = self.root / "rules.json"
        rules_file.write_text(
            json.dumps({"PNG 图片": ["*.png"], "文本": ["*.txt"]}, ensure_ascii=False),
            encoding="utf-8",
        )
        rules = load_rules(rules_file)
        self.assertEqual(classify("a.png", rules), "PNG 图片")
        self.assertEqual(classify("a.md", rules), "其他")  # 自动补兜底分类
        self.assertEqual(rules["其他"], ["*"])

        broken = self.root / "broken.json"
        broken.write_text("{not json", encoding="utf-8")
        with self.assertRaises(ValueError):
            load_rules(broken)

    # ---------------- 计划 ----------------

    def test_plan_moves_does_not_touch_files(self) -> None:
        self.make("photo.jpg")
        self.make("report.pdf")
        self.make("notes.xyz")

        moves = plan_moves(self.root, load_rules())
        self.assertEqual(len(moves), 3)

        targets = {move.target.relative_to(self.root).as_posix() for move in moves}
        self.assertEqual(targets, {"图片/photo.jpg", "文档/report.pdf", "其他/notes.xyz"})

        # 预览阶段文件必须还在原始位置
        self.assertTrue((self.root / "photo.jpg").exists())
        self.assertFalse((self.root / "图片").exists())

    def test_plan_recursive_and_name_conflicts(self) -> None:
        self.make("a/report.pdf", "a")
        self.make("b/report.pdf", "b")
        self.make("文档/report.pdf", "existing")

        moves = plan_moves(self.root, load_rules(), recursive=True)
        # 已在「文档」分类目录里的文件不参与整理
        self.assertEqual(len(moves), 2)

        targets = [move.target for move in moves]
        self.assertEqual(len({str(target).casefold() for target in targets}), 2)
        self.assertIn(self.root / "文档" / "report (1).pdf", targets)
        self.assertIn(self.root / "文档" / "report (2).pdf", targets)

    def test_hidden_and_recursive_filters(self) -> None:
        self.make(".secret.txt")
        self.make("top.txt")
        self.make("sub/deep.md")

        default_moves = plan_moves(self.root, load_rules())
        self.assertEqual([move.source.name for move in default_moves], ["top.txt"])

        recursive = plan_moves(self.root, load_rules(), recursive=True)
        names = {move.source.name for move in recursive}
        self.assertEqual(names, {"top.txt", "deep.md"})

        with_hidden = plan_moves(
            self.root, load_rules(), recursive=True, include_hidden=True
        )
        self.assertEqual(len(with_hidden), 3)

    def test_exclude_patterns(self) -> None:
        self.make("keep.txt")
        self.make("skip.tmp")
        self.make("debug.log")

        moves = plan_moves(self.root, load_rules(), exclude=["*.tmp", "*.log"])
        self.assertEqual([move.source.name for move in moves], ["keep.txt"])

    def test_plan_invalid_root(self) -> None:
        with self.assertRaises(NotADirectoryError):
            plan_moves(self.root / "missing", load_rules())

    # ---------------- 执行与撤销 ----------------

    def test_execute_and_undo(self) -> None:
        self.make("photo.jpg", "image")
        self.make("report.pdf", "document")

        moves = plan_moves(self.root, load_rules())
        result = execute_moves(moves, self.root)

        self.assertEqual(result.moved, 2)
        self.assertEqual(result.skipped, [])
        self.assertIsNotNone(result.journal)
        self.assertTrue((self.root / "图片" / "photo.jpg").is_file())
        self.assertTrue((self.root / "文档" / "report.pdf").is_file())
        self.assertFalse((self.root / "photo.jpg").exists())
        self.assertEqual((self.root / "图片" / "photo.jpg").read_text("utf-8"), "image")

        undo = undo_journal(result.journal)
        self.assertEqual(undo.restored, 2)
        self.assertTrue((self.root / "photo.jpg").is_file())
        self.assertTrue((self.root / "report.pdf").is_file())
        self.assertFalse((self.root / "图片").exists())
        self.assertFalse((self.root / "文档").exists())

        data = json.loads(result.journal.read_text(encoding="utf-8"))
        self.assertTrue(data["undone_at"])

        with self.assertRaises(ValueError):
            undo_journal(result.journal)

    def test_latest_journal_skips_undone(self) -> None:
        self.assertIsNone(latest_journal(self.root))

        self.make("a.txt")
        result = execute_moves(plan_moves(self.root, load_rules()), self.root)
        self.assertEqual(latest_journal(self.root), result.journal)

        undo_journal(result.journal)
        self.assertIsNone(latest_journal(self.root))

    def test_duplicate_detection(self) -> None:
        self.make("a.txt", "same-content")
        self.make("b.txt", "same-content")
        self.make("c.txt", "other-content")
        self.make("nested/d.txt", "same-content")

        groups = find_duplicates(self.root)
        self.assertEqual(len(groups), 1)
        self.assertEqual(len(groups[0].files), 2)
        self.assertEqual(groups[0].wasted, len("same-content"))
        self.assertEqual(len(groups[0].digest), 64)

        recursive = find_duplicates(self.root, recursive=True)
        self.assertEqual(len(recursive[0].files), 3)

    def test_duplicate_min_size(self) -> None:
        self.make("a.txt", "x")
        self.make("b.txt", "x")

        self.assertEqual(len(find_duplicates(self.root)), 1)
        self.assertEqual(find_duplicates(self.root, min_size=2), [])

    def test_dedupe_plan_execute_and_undo(self) -> None:
        old = self.make("old.txt", "duplicate")
        new = self.make("new.txt", "duplicate")
        distinct = self.make("distinct.txt", "different")

        os.utime(old, (1_600_000_000, 1_600_000_000))
        os.utime(new, (1_700_000_000, 1_700_000_000))

        groups = find_duplicates(self.root)
        moves = plan_dedupe(groups, self.root)

        self.assertEqual(len(moves), 1)
        self.assertEqual(moves[0].source, new)
        self.assertEqual(moves[0].target, self.root / "_duplicates" / "new.txt")

        result = execute_moves(moves, self.root)
        self.assertEqual(result.moved, 1)
        self.assertTrue(old.exists())
        self.assertTrue(distinct.exists())
        self.assertTrue((self.root / "_duplicates" / "new.txt").exists())

        undo_journal(result.journal)
        self.assertTrue(new.exists())
        self.assertFalse((self.root / "_duplicates").exists())

    def test_dedupe_rejects_bad_destination(self) -> None:
        self.make("a.txt", "same")
        self.make("b.txt", "same")
        groups = find_duplicates(self.root)
        with self.assertRaises(ValueError):
            plan_dedupe(groups, self.root, destination="../outside")


if __name__ == "__main__":
    unittest.main(verbosity=2)
