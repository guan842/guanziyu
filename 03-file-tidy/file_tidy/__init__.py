"""File Tidy · 规则化文件整理工具。"""

__version__ = "1.0.0"

from .core import (  # noqa: F401
    DEFAULT_RULES,
    DuplicateGroup,
    ExecuteResult,
    Move,
    UndoResult,
    classify,
    execute_moves,
    find_duplicates,
    human_size,
    latest_journal,
    load_rules,
    plan_dedupe,
    plan_moves,
    undo_journal,
)

__all__ = [
    "__version__",
    "DEFAULT_RULES",
    "DuplicateGroup",
    "ExecuteResult",
    "Move",
    "UndoResult",
    "classify",
    "execute_moves",
    "find_duplicates",
    "human_size",
    "latest_journal",
    "load_rules",
    "plan_dedupe",
    "plan_moves",
    "undo_journal",
]
