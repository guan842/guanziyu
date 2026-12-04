"""Command line interface for File Tidy."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import __version__
from .core import (
    DuplicateGroup,
    Move,
    execute_moves,
    find_duplicates,
    human_size,
    latest_journal,
    load_rules,
    plan_dedupe,
    plan_moves,
    undo_journal,
)


def _add_common_options(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("path", help="要处理的目录")
    parser.add_argument("--rules", metavar="FILE", help="自定义规则 JSON 文件")
    parser.add_argument("-r", "--recursive", action="store_true", help="递归处理子目录")
    parser.add_argument("--include-hidden", action="store_true", help="包含隐藏文件")
    parser.add_argument(
        "--exclude",
        action="append",
        default=[],
        metavar="PATTERN",
        help="排除匹配的文件，可重复使用，例如 --exclude '*.tmp'",
    )


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="file_tidy",
        description="File Tidy · 规则化整理文件、查找重复文件、一键撤销",
    )
    parser.add_argument("--version", action="version", version=f"file-tidy {__version__}")
    subparsers = parser.add_subparsers(dest="command", required=True)

    plan = subparsers.add_parser("plan", help="预览整理计划（不会移动文件）")
    _add_common_options(plan)
    plan.add_argument("--json", action="store_true", help="以 JSON 输出")
    plan.set_defaults(func=cmd_plan)

    organize = subparsers.add_parser("organize", help="执行整理")
    _add_common_options(organize)
    organize.add_argument("-y", "--yes", action="store_true", help="跳过确认")
    organize.set_defaults(func=cmd_organize)

    undo = subparsers.add_parser("undo", help="撤销最近一次整理")
    undo.add_argument("path", help="整理时使用的目录")
    undo.add_argument("--journal", metavar="FILE", help="指定日志文件（默认取最新一份）")
    undo.add_argument("-y", "--yes", action="store_true", help="跳过确认")
    undo.set_defaults(func=cmd_undo)

    dupes = subparsers.add_parser("dupes", help="查找重复文件")
    _add_common_options(dupes)
    dupes.add_argument(
        "--min-size", type=int, default=1, metavar="BYTES", help="忽略小于该大小的文件（默认 1 字节）"
    )
    dupes.add_argument("--json", action="store_true", help="以 JSON 输出")
    dupes.set_defaults(func=cmd_dupes)

    dedupe = subparsers.add_parser("dedupe", help="把重复文件移动到 _duplicates")
    _add_common_options(dedupe)
    dedupe.add_argument(
        "--min-size", type=int, default=1, metavar="BYTES", help="忽略小于该大小的文件（默认 1 字节）"
    )
    dedupe.add_argument("--dest", default="_duplicates", help="重复文件存放目录（默认 _duplicates）")
    dedupe.add_argument("--dry-run", action="store_true", help="只预览，不移动")
    dedupe.add_argument("-y", "--yes", action="store_true", help="跳过确认")
    dedupe.set_defaults(func=cmd_dedupe)

    return parser


def _confirm(message: str) -> bool:
    try:
        answer = input(f"{message} [y/N] ").strip().lower()
    except (EOFError, KeyboardInterrupt):
        print()
        return False
    return answer in ("y", "yes")


def _resolve_root(path: str) -> Path:
    root = Path(path).expanduser().resolve()
    if not root.is_dir():
        raise NotADirectoryError(f"目录不存在：{root}")
    return root


def _print_moves(moves: list[Move], root: Path) -> None:
    sources = [move.source.relative_to(root).as_posix() for move in moves]
    targets = [move.target.relative_to(root).as_posix() for move in moves]
    width = min(max(len(source) for source in sources), 46)

    for source, target in zip(sources, targets):
        print(f"  {source:<{width}}  →  {target}")


def _keeper(group: DuplicateGroup) -> Path:
    return min(group.files, key=lambda path: (path.stat().st_mtime, str(path).lower()))


def cmd_plan(args: argparse.Namespace) -> int:
    root = _resolve_root(args.path)
    rules = load_rules(args.rules)
    moves = plan_moves(
        root,
        rules,
        recursive=args.recursive,
        include_hidden=args.include_hidden,
        exclude=args.exclude,
    )

    if args.json:
        payload = {
            "root": str(root),
            "count": len(moves),
            "moves": [move.relative(root) for move in moves],
        }
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 0

    print(f"目录：{root}")
    if not moves:
        print("没有需要整理的文件。")
        return 0

    print(f"\n计划移动 {len(moves)} 个文件（预览，不会修改磁盘）：\n")
    _print_moves(moves, root)
    print(f"\n执行整理：python -m file_tidy organize \"{root}\"")
    return 0


def cmd_organize(args: argparse.Namespace) -> int:
    root = _resolve_root(args.path)
    rules = load_rules(args.rules)
    moves = plan_moves(
        root,
        rules,
        recursive=args.recursive,
        include_hidden=args.include_hidden,
        exclude=args.exclude,
    )

    if not moves:
        print("没有需要整理的文件。")
        return 0

    print(f"将整理 {len(moves)} 个文件：\n")
    _print_moves(moves, root)
    print()

    if not args.yes and not _confirm("确认执行？"):
        print("已取消，未移动任何文件。")
        return 0

    result = execute_moves(moves, root)
    print(f"完成：移动 {result.moved} 个文件。")
    for item in result.skipped:
        print(f"  跳过：{item}")

    if result.journal:
        print(f"日志：{result.journal}")
        print(f"撤销：python -m file_tidy undo \"{root}\"")
    return 0


def cmd_undo(args: argparse.Namespace) -> int:
    root = _resolve_root(args.path)
    journal = Path(args.journal).expanduser() if args.journal else latest_journal(root)

    if journal is None:
        print("没有找到可撤销的整理记录。")
        return 0

    journal = journal.resolve()
    print(f"撤销日志：{journal}")

    if not args.yes and not _confirm("确认把文件恢复到整理前的位置？"):
        print("已取消。")
        return 0

    result = undo_journal(journal)
    print(f"完成：恢复 {result.restored} 个文件。")
    for item in result.skipped:
        print(f"  跳过：{item}")
    return 0


def cmd_dupes(args: argparse.Namespace) -> int:
    root = _resolve_root(args.path)
    groups = find_duplicates(
        root,
        recursive=args.recursive,
        include_hidden=args.include_hidden,
        min_size=args.min_size,
    )

    if args.json:
        payload = {
            "root": str(root),
            "groups": [
                {
                    "size": group.size,
                    "sha256": group.digest,
                    "wasted": group.wasted,
                    "files": [path.relative_to(root).as_posix() for path in group.files],
                }
                for group in groups
            ],
        }
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 0

    if not groups:
        print("没有发现重复文件。")
        return 0

    total_wasted = sum(group.wasted for group in groups)
    print(f"发现 {len(groups)} 组重复文件，可释放约 {human_size(total_wasted)}：\n")

    for index, group in enumerate(groups, start=1):
        keeper = _keeper(group)
        print(
            f"组 {index} · {len(group.files)} 个文件 · 每个 {human_size(group.size)}"
            f" · sha256 {group.digest[:12]}…"
        )
        print(f"  保留：{keeper.relative_to(root).as_posix()}")
        for path in group.files:
            if path != keeper:
                print(f"  重复：{path.relative_to(root).as_posix()}")
        print()

    print(f'整理重复文件：python -m file_tidy dedupe "{root}" -r')
    return 0


def cmd_dedupe(args: argparse.Namespace) -> int:
    root = _resolve_root(args.path)
    groups = find_duplicates(
        root,
        recursive=args.recursive,
        include_hidden=args.include_hidden,
        min_size=args.min_size,
    )

    if not groups:
        print("没有发现重复文件。")
        return 0

    moves = plan_dedupe(groups, root, destination=args.dest)
    if not moves:
        print("没有需要移动的重复文件。")
        return 0

    print(f"将从 {len(groups)} 组重复文件中移动 {len(moves)} 个副本：\n")
    _print_moves(moves, root)
    print(f"\n保留每组最旧的一份，副本移动到 {args.dest}/。")

    if args.dry_run:
        print("\n（dry-run：未移动任何文件）")
        return 0

    if not args.yes and not _confirm("\n确认执行？"):
        print("已取消。")
        return 0

    result = execute_moves(moves, root)
    print(f"\n完成：移动 {result.moved} 个文件到 {args.dest}/。")
    for item in result.skipped:
        print(f"  跳过：{item}")

    if result.journal:
        print(f"日志：{result.journal}")
        print(f"撤销：python -m file_tidy undo \"{root}\"")
    return 0


def _configure_output() -> None:
    """输出被重定向时使用 UTF-8，避免 Windows 默认 GBK 造成 JSON 乱码。"""
    if sys.stdout.isatty():
        return
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, OSError, ValueError):
            pass


def main(argv: list[str] | None = None) -> int:
    _configure_output()
    parser = _build_parser()
    args = parser.parse_args(argv)

    try:
        return args.func(args)
    except KeyboardInterrupt:
        print("\n已取消。", file=sys.stderr)
        return 130
    except OSError as exc:
        print(f"错误：{exc}", file=sys.stderr)
        return 1
    except ValueError as exc:
        print(f"错误：{exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
