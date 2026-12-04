"""File Tidy · 核心能力

只依赖 Python 标准库：规则分类、生成计划、执行移动、撤销、重复文件检测。
"""

from __future__ import annotations

import fnmatch
import hashlib
import json
import shutil
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

JOURNAL_DIR = ".file_tidy"
DEDUPE_DIR = "_duplicates"
HASH_CHUNK_SIZE = 1024 * 1024

DEFAULT_RULES: dict[str, list[str]] = {
    "图片": [
        "*.jpg", "*.jpeg", "*.png", "*.gif", "*.webp", "*.svg",
        "*.bmp", "*.heic", "*.tiff", "*.raw",
    ],
    "视频": ["*.mp4", "*.mkv", "*.mov", "*.avi", "*.webm", "*.flv", "*.wmv", "*.m4v"],
    "音频": ["*.mp3", "*.wav", "*.flac", "*.aac", "*.ogg", "*.m4a", "*.wma"],
    "文档": [
        "*.pdf", "*.doc", "*.docx", "*.txt", "*.md", "*.rtf",
        "*.odt", "*.epub", "*.pages",
    ],
    "表格": ["*.xls", "*.xlsx", "*.csv", "*.ods", "*.numbers"],
    "演示文稿": ["*.ppt", "*.pptx", "*.key", "*.odp"],
    "压缩包": ["*.zip", "*.rar", "*.7z", "*.tar", "*.gz", "*.bz2", "*.xz", "*.iso"],
    "代码": [
        "*.py", "*.js", "*.ts", "*.tsx", "*.jsx", "*.html", "*.css", "*.json",
        "*.java", "*.c", "*.cpp", "*.h", "*.go", "*.rs", "*.rb", "*.php",
        "*.sh", "*.sql", "*.yml", "*.yaml", "*.toml", "*.ini", "*.bat", "*.ps1",
    ],
    "安装包": ["*.exe", "*.msi", "*.dmg", "*.pkg", "*.deb", "*.rpm", "*.apk"],
    "其他": ["*"],
}


@dataclass(frozen=True)
class Move:
    source: Path
    target: Path
    category: str

    def relative(self, root: Path) -> dict[str, str]:
        return {
            "source": self.source.relative_to(root).as_posix(),
            "target": self.target.relative_to(root).as_posix(),
            "category": self.category,
        }


@dataclass
class ExecuteResult:
    journal: Path | None
    moved: int
    skipped: list[str]


@dataclass
class UndoResult:
    restored: int
    skipped: list[str]
    journal: Path


@dataclass(frozen=True)
class DuplicateGroup:
    size: int
    digest: str
    files: tuple[Path, ...]

    @property
    def wasted(self) -> int:
        return self.size * (len(self.files) - 1)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def human_size(size: int) -> str:
    value = float(size)
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if value < 1024 or unit == "TB":
            return f"{value:.0f} {unit}" if unit == "B" else f"{value:.1f} {unit}"
        value /= 1024
    return f"{size} B"


def load_rules(rules_path: Path | str | None = None) -> dict[str, list[str]]:
    """读取规则；未提供时使用内置规则。

    自定义规则没有兜底分类时，自动补一个只接收剩余文件的「其他」。
    """
    if rules_path is None:
        return {category: list(patterns) for category, patterns in DEFAULT_RULES.items()}

    path = Path(rules_path).expanduser()
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise ValueError(f"规则文件不存在：{path}")
    except json.JSONDecodeError as exc:
        raise ValueError(f"规则文件不是合法 JSON：{exc}")

    if isinstance(data, dict) and "rules" in data:
        data = data["rules"]
    if not isinstance(data, dict) or not data:
        raise ValueError("规则文件必须是非空 JSON 对象，例如 {\"图片\": [\"*.jpg\"]}")

    rules: dict[str, list[str]] = {}
    for category, patterns in data.items():
        if not isinstance(category, str) or not category.strip():
            raise ValueError("分类名必须是非空字符串")
        if not isinstance(patterns, list) or not all(isinstance(p, str) for p in patterns):
            raise ValueError(f"分类「{category}」的规则必须是字符串数组")
        rules[category.strip()] = patterns

    rules.setdefault("其他", ["*"])
    return rules


def classify(filename: str, rules: dict[str, list[str]]) -> str | None:
    lowered = filename.lower()
    for category, patterns in rules.items():
        for pattern in patterns:
            if fnmatch.fnmatch(lowered, pattern.lower()):
                return category
    return None


def _is_excluded(name: str, relative: str, patterns: Iterable[str]) -> bool:
    for pattern in patterns:
        if fnmatch.fnmatch(name.lower(), pattern.lower()):
            return True
        if fnmatch.fnmatch(relative.lower(), pattern.lower()):
            return True
    return False


def _unique_target(target: Path, planned: set[str]) -> Path:
    key = str(target).casefold()
    if not target.exists() and key not in planned:
        return target

    suffix = target.suffix
    stem = target.name[: -len(suffix)] if suffix else target.name
    index = 1
    while True:
        candidate = target.with_name(f"{stem} ({index}){suffix}")
        candidate_key = str(candidate).casefold()
        if not candidate.exists() and candidate_key not in planned:
            return candidate
        index += 1


def plan_moves(
    root: Path | str,
    rules: dict[str, list[str]],
    recursive: bool = False,
    include_hidden: bool = False,
    exclude: Iterable[str] = (),
) -> list[Move]:
    """生成整理计划，不触碰磁盘。"""
    root = Path(root).expanduser().resolve()
    if not root.is_dir():
        raise NotADirectoryError(f"目录不存在：{root}")

    exclude = tuple(exclude)
    iterator = root.rglob("*") if recursive else root.iterdir()
    planned: set[str] = set()
    moves: list[Move] = []

    for path in sorted(iterator, key=lambda item: str(item).lower()):
        try:
            if not path.is_file() or path.is_symlink():
                continue
            relative = path.relative_to(root)
        except OSError:
            continue

        if JOURNAL_DIR in relative.parts:
            continue
        if not include_hidden and any(part.startswith(".") for part in relative.parts):
            continue
        if _is_excluded(path.name, relative.as_posix(), exclude):
            continue

        category = classify(path.name, rules) or "其他"
        # 已经在该分类目录里的文件不重复搬动，避免递归整理时被反复改名
        if path.parent == root / category:
            continue

        target = _unique_target(root / category / path.name, planned)
        planned.add(str(target).casefold())
        moves.append(Move(source=path, target=target, category=category))

    return moves


def _write_journal(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    temporary.replace(path)


def execute_moves(
    moves: list[Move],
    root: Path | str,
    journal_dir: Path | str | None = None,
) -> ExecuteResult:
    """执行移动，并逐条写入可撤销日志。"""
    root = Path(root).expanduser().resolve()
    if not moves:
        return ExecuteResult(journal=None, moved=0, skipped=[])

    base = Path(journal_dir) if journal_dir else root / JOURNAL_DIR
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    journal_path = base / f"journal-{stamp}.json"

    journal = {
        "app": "file-tidy",
        "version": 1,
        "root": str(root),
        "created_at": now_iso(),
        "moves": [],
    }
    _write_journal(journal_path, journal)

    moved = 0
    skipped: list[str] = []
    planned: set[str] = set()

    for move in moves:
        source = move.source
        try:
            source.relative_to(root)
            target = _unique_target(move.target, planned)
            target.relative_to(root)
        except ValueError:
            skipped.append(f"{source}（路径不在目标目录内）")
            continue
        except OSError as exc:
            skipped.append(f"{source}（{exc}）")
            continue

        if not source.is_file():
            skipped.append(f"{source}（源文件已不存在）")
            continue

        try:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(source), str(target))
        except OSError as exc:
            skipped.append(f"{source}（{exc}）")
            continue

        planned.add(str(target).casefold())
        journal["moves"].append(
            {
                "source": source.relative_to(root).as_posix(),
                "target": target.relative_to(root).as_posix(),
            }
        )
        moved += 1
        _write_journal(journal_path, journal)

    if moved == 0:
        try:
            journal_path.unlink()
        except OSError:
            pass
        return ExecuteResult(journal=None, moved=0, skipped=skipped)

    return ExecuteResult(journal=journal_path, moved=moved, skipped=skipped)


def latest_journal(root: Path | str) -> Path | None:
    """返回最近一次尚未撤销的整理日志。"""
    directory = Path(root).expanduser().resolve() / JOURNAL_DIR
    if not directory.is_dir():
        return None

    journals = sorted(
        directory.glob("journal-*.json"),
        key=lambda path: path.stat().st_mtime,
        reverse=True,
    )
    for journal in journals:
        try:
            data = json.loads(journal.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if not data.get("undone_at") and data.get("moves"):
            return journal
    return None


def undo_journal(journal_path: Path | str) -> UndoResult:
    """按日志逆序恢复文件，并清理空的目标文件夹。"""
    journal_path = Path(journal_path).expanduser().resolve()
    try:
        data = json.loads(journal_path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise ValueError(f"日志不存在：{journal_path}")
    except json.JSONDecodeError:
        raise ValueError(f"日志损坏：{journal_path}")

    if data.get("undone_at"):
        raise ValueError("这份日志已经执行过撤销了")
    if data.get("app") != "file-tidy" or not isinstance(data.get("moves"), list):
        raise ValueError("不是有效的 File Tidy 日志")

    root = Path(data.get("root", "")).expanduser().resolve()
    if not root.is_dir():
        raise ValueError(f"原始目录不存在：{root}")

    restored = 0
    skipped: list[str] = []
    touched_dirs: set[Path] = set()

    for entry in reversed(data["moves"]):
        try:
            source = (root / entry["source"]).resolve()
            target = (root / entry["target"]).resolve()
            source.relative_to(root)
            target.relative_to(root)
        except (KeyError, ValueError, OSError):
            skipped.append(f"无效日志条目：{entry}")
            continue

        if not target.is_file():
            skipped.append(f"{entry['target']}（文件已不在目标位置）")
            continue
        if source.exists():
            skipped.append(f"{entry['source']}（原位置已被占用）")
            continue

        try:
            source.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(target), str(source))
        except OSError as exc:
            skipped.append(f"{entry['target']}（{exc}）")
            continue

        restored += 1
        touched_dirs.add(target.parent)

    for directory in sorted(touched_dirs, key=lambda path: len(path.parts), reverse=True):
        if directory == root or JOURNAL_DIR in directory.parts:
            continue
        try:
            directory.rmdir()
        except OSError:
            pass

    data["undone_at"] = now_iso()
    data["restored"] = restored
    _write_journal(journal_path, data)

    return UndoResult(restored=restored, skipped=skipped, journal=journal_path)


def hash_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while chunk := handle.read(HASH_CHUNK_SIZE):
            digest.update(chunk)
    return digest.hexdigest()


def find_duplicates(
    root: Path | str,
    recursive: bool = False,
    include_hidden: bool = False,
    min_size: int = 1,
) -> list[DuplicateGroup]:
    """按「大小 → SHA-256」两级分组查找重复文件。"""
    root = Path(root).expanduser().resolve()
    if not root.is_dir():
        raise NotADirectoryError(f"目录不存在：{root}")

    iterator = root.rglob("*") if recursive else root.iterdir()
    by_size: dict[int, list[Path]] = defaultdict(list)

    for path in sorted(iterator, key=lambda item: str(item).lower()):
        try:
            if not path.is_file() or path.is_symlink():
                continue
            relative = path.relative_to(root)
            if JOURNAL_DIR in relative.parts:
                continue
            # 上一次 dedupe 的副本不再参与扫描，避免反复搬动
            if relative.parts and relative.parts[0] == DEDUPE_DIR:
                continue
            if not include_hidden and any(part.startswith(".") for part in relative.parts):
                continue
            size = path.stat().st_size
        except OSError:
            continue
        if size >= max(min_size, 1):
            by_size[size].append(path)

    groups: list[DuplicateGroup] = []
    for size, candidates in by_size.items():
        if len(candidates) < 2:
            continue
        by_hash: dict[str, list[Path]] = defaultdict(list)
        for path in candidates:
            try:
                by_hash[hash_file(path)].append(path)
            except OSError:
                continue
        for digest, files in by_hash.items():
            if len(files) > 1:
                groups.append(
                    DuplicateGroup(size=size, digest=digest, files=tuple(sorted(files)))
                )

    groups.sort(key=lambda group: (-group.size, str(group.files[0]).lower()))
    return groups


def plan_dedupe(
    groups: list[DuplicateGroup],
    root: Path | str,
    destination: str = DEDUPE_DIR,
) -> list[Move]:
    """每个重复组保留最旧的一份，其余移动到 _duplicates。"""
    if not destination or destination in (".", "..") or "/" in destination or "\\" in destination:
        raise ValueError("重复文件目标目录必须是简单的文件夹名")

    root = Path(root).expanduser().resolve()
    planned: set[str] = set()
    moves: list[Move] = []

    for group in groups:
        keeper = min(group.files, key=lambda path: (path.stat().st_mtime, str(path).lower()))
        for path in group.files:
            if path == keeper:
                continue
            target = _unique_target(root / destination / path.name, planned)
            planned.add(str(target).casefold())
            moves.append(Move(source=path, target=target, category=destination))

    return sorted(moves, key=lambda move: str(move.source).lower())
