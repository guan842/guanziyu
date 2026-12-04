#!/usr/bin/env python3
"""Prompt Vault · 本地提示词仓库

零第三方依赖：Python 标准库 + SQLite + 原生前端。
启动后访问 http://127.0.0.1:8765
"""

from __future__ import annotations

import argparse
import json
import re
import sqlite3
import sys
import threading
import traceback
import webbrowser
from contextlib import contextmanager
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
DEFAULT_DB = BASE_DIR / "data" / "prompts.db"
MAX_BODY_BYTES = 2 * 1024 * 1024

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
}


class ApiError(Exception):
    """携带 HTTP 状态码的业务异常。"""

    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def normalize_tags(value) -> str:
    """接受字符串或列表，返回去重后的逗号分隔标签。"""
    if value is None:
        parts: list[str] = []
    elif isinstance(value, str):
        parts = re.split(r"[,，、]", value)
    elif isinstance(value, list):
        parts = [str(item) for item in value]
    else:
        raise ApiError(400, "tags 必须是字符串或数组")

    tags: list[str] = []
    for part in parts:
        tag = part.strip().lstrip("#").strip()
        if not tag:
            continue
        if len(tag) > 24:
            raise ApiError(400, "单个标签不能超过 24 个字符")
        if tag not in tags:
            tags.append(tag)
    if len(tags) > 10:
        raise ApiError(400, "最多支持 10 个标签")
    return ",".join(tags)


def clean_text(value, field: str, max_length: int, required: bool = False) -> str:
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise ApiError(400, f"{field} 必须是字符串")
    value = value.strip()
    if required and not value:
        raise ApiError(400, f"{field}不能为空")
    if len(value) > max_length:
        raise ApiError(400, f"{field}不能超过 {max_length} 个字符")
    return value


class PromptStore:
    """所有 SQLite 读写都收敛在这里，便于测试与复用。"""

    def __init__(self, db_path: Path | str) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    @contextmanager
    def _connect(self):
        """每次请求独立连接；退出时提交并关闭，异常时回滚。"""
        conn = sqlite3.connect(self.db_path, timeout=15)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS prompts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    category TEXT NOT NULL DEFAULT '通用',
                    tags TEXT NOT NULL DEFAULT '',
                    uses INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            count = conn.execute("SELECT COUNT(*) FROM prompts").fetchone()[0]
            if count == 0:
                self._seed(conn)

    @staticmethod
    def _row_to_dict(row: sqlite3.Row) -> dict:
        return {
            "id": row["id"],
            "title": row["title"],
            "content": row["content"],
            "category": row["category"],
            "tags": [tag for tag in row["tags"].split(",") if tag],
            "uses": row["uses"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    # ---------------- 查询 ----------------

    def list_prompts(
        self,
        q: str | None = None,
        category: str | None = None,
        tag: str | None = None,
        sort: str = "updated",
    ) -> list[dict]:
        clauses: list[str] = []
        params: list[object] = []

        if q:
            clauses.append("(title LIKE ? OR content LIKE ? OR tags LIKE ?)")
            like = f"%{q}%"
            params.extend([like, like, like])
        if category and category != "全部":
            clauses.append("category = ?")
            params.append(category)
        if tag:
            clauses.append("(',' || tags || ',') LIKE ?")
            params.append(f"%,{tag},%")

        order_by = {
            "updated": "updated_at DESC, id DESC",
            "created": "id DESC",
            "uses": "uses DESC, updated_at DESC",
            "title": "title COLLATE NOCASE ASC",
        }.get(sort, "updated_at DESC, id DESC")

        sql = "SELECT * FROM prompts"
        if clauses:
            sql += " WHERE " + " AND ".join(clauses)
        sql += f" ORDER BY {order_by}"

        with self._connect() as conn:
            rows = conn.execute(sql, params).fetchall()
        return [self._row_to_dict(row) for row in rows]

    def get_prompt(self, prompt_id: int) -> dict:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM prompts WHERE id = ?", (prompt_id,)
            ).fetchone()
        if row is None:
            raise ApiError(404, "Prompt 不存在")
        return self._row_to_dict(row)

    def meta(self) -> dict:
        with self._connect() as conn:
            total = conn.execute("SELECT COUNT(*) FROM prompts").fetchone()[0]
            total_uses = conn.execute(
                "SELECT COALESCE(SUM(uses), 0) FROM prompts"
            ).fetchone()[0]
            category_rows = conn.execute(
                "SELECT category, COUNT(*) AS count FROM prompts "
                "GROUP BY category ORDER BY count DESC, category ASC"
            ).fetchall()
            tag_rows = conn.execute("SELECT tags FROM prompts").fetchall()

        tag_counts: dict[str, int] = {}
        for row in tag_rows:
            for tag in row["tags"].split(","):
                if tag:
                    tag_counts[tag] = tag_counts.get(tag, 0) + 1

        categories = [
            {"name": row["category"], "count": row["count"]} for row in category_rows
        ]
        tags = [
            {"name": name, "count": count}
            for name, count in sorted(tag_counts.items(), key=lambda item: (-item[1], item[0]))
        ]
        return {
            "total": total,
            "total_uses": total_uses,
            "categories": categories,
            "tags": tags,
        }

    # ---------------- 写入 ----------------

    def create_prompt(self, payload: dict) -> dict:
        if not isinstance(payload, dict):
            raise ApiError(400, "请求体必须是 JSON 对象")

        title = clean_text(payload.get("title"), "标题", 120, required=True)
        content = clean_text(payload.get("content"), "内容", 20000, required=True)
        category = clean_text(payload.get("category") or "通用", "分类", 30) or "通用"
        tags = normalize_tags(payload.get("tags"))
        timestamp = now_iso()

        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO prompts (title, content, category, tags, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (title, content, category, tags, timestamp, timestamp),
            )
            prompt_id = cursor.lastrowid
        return self.get_prompt(int(prompt_id))

    def update_prompt(self, prompt_id: int, payload: dict) -> dict:
        current = self.get_prompt(prompt_id)
        if not isinstance(payload, dict):
            raise ApiError(400, "请求体必须是 JSON 对象")

        title = (
            clean_text(payload.get("title"), "标题", 120, required=True)
            if "title" in payload
            else current["title"]
        )
        content = (
            clean_text(payload.get("content"), "内容", 20000, required=True)
            if "content" in payload
            else current["content"]
        )
        category = (
            clean_text(payload.get("category") or "通用", "分类", 30) or "通用"
            if "category" in payload
            else current["category"]
        )
        tags = (
            normalize_tags(payload.get("tags"))
            if "tags" in payload
            else ",".join(current["tags"])
        )

        with self._connect() as conn:
            conn.execute(
                """
                UPDATE prompts
                SET title = ?, content = ?, category = ?, tags = ?, updated_at = ?
                WHERE id = ?
                """,
                (title, content, category, tags, now_iso(), prompt_id),
            )
        return self.get_prompt(prompt_id)

    def delete_prompt(self, prompt_id: int) -> None:
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM prompts WHERE id = ?", (prompt_id,))
            if cursor.rowcount == 0:
                raise ApiError(404, "Prompt 不存在")

    def increment_use(self, prompt_id: int) -> dict:
        with self._connect() as conn:
            cursor = conn.execute(
                "UPDATE prompts SET uses = uses + 1, updated_at = ? WHERE id = ?",
                (now_iso(), prompt_id),
            )
            if cursor.rowcount == 0:
                raise ApiError(404, "Prompt 不存在")
        return self.get_prompt(prompt_id)

    def import_prompts(self, items) -> dict:
        if not isinstance(items, list):
            raise ApiError(400, "导入内容必须是 Prompt 数组")
        if len(items) > 500:
            raise ApiError(400, "单次最多导入 500 条")

        imported = 0
        skipped = 0
        timestamp = now_iso()
        with self._connect() as conn:
            for item in items:
                try:
                    if not isinstance(item, dict):
                        raise ApiError(400, "条目必须是对象")
                    title = clean_text(item.get("title"), "标题", 120, required=True)
                    content = clean_text(item.get("content"), "内容", 20000, required=True)
                    category = (
                        clean_text(item.get("category") or "通用", "分类", 30) or "通用"
                    )
                    tags = normalize_tags(item.get("tags"))
                    conn.execute(
                        """
                        INSERT INTO prompts
                            (title, content, category, tags, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        (title, content, category, tags, timestamp, timestamp),
                    )
                    imported += 1
                except (ApiError, TypeError, ValueError):
                    skipped += 1
        return {"imported": imported, "skipped": skipped}

    # ---------------- 种子数据 ----------------

    def _seed(self, conn: sqlite3.Connection) -> None:
        timestamp = now_iso()
        seeds = [
            {
                "title": "代码审查助手",
                "category": "编程",
                "tags": "代码审查,重构,质量",
                "content": (
                    "你是一位资深 {{语言}} 工程师，请审查下面这段代码。\n\n"
                    "审查重点：\n"
                    "1. 正确性：边界条件、异常处理、并发问题；\n"
                    "2. 可读性：命名、结构、重复代码；\n"
                    "3. 性能：时间/空间复杂度、可能的瓶颈；\n"
                    "4. 安全性：输入校验、注入、敏感信息。\n\n"
                    "对每个问题给出：严重程度（高/中/低）、原因、修改建议和示例代码。\n"
                    "最后给出 3 条最重要的改进建议。\n\n"
                    "代码：\n{{代码}}"
                ),
            },
            {
                "title": "单元测试生成器",
                "category": "编程",
                "tags": "测试,单元测试,质量",
                "content": (
                    "请为下面的 {{语言}} 代码编写单元测试。\n\n"
                    "要求：\n"
                    "- 使用 {{测试框架}}；\n"
                    "- 覆盖正常路径、边界值和异常分支；\n"
                    "- 每个测试用例名称清晰，遵循 Given-When-Then；\n"
                    "- 不要修改被测代码，必要时使用 mock；\n"
                    "- 最后列出尚未覆盖的风险点。\n\n"
                    "代码：\n{{代码}}"
                ),
            },
            {
                "title": "SQL 优化顾问",
                "category": "编程",
                "tags": "SQL,数据库,性能",
                "content": (
                    "你是一位数据库性能专家。请分析下面的 SQL 和表结构，给出优化建议。\n\n"
                    "输出：\n"
                    "1. 当前查询可能的瓶颈；\n"
                    "2. 索引建议（说明列顺序与原因）；\n"
                    "3. 改写后的 SQL；\n"
                    "4. 验证优化效果的方法。\n\n"
                    "数据库类型：{{数据库}}\n\n"
                    "SQL：\n{{SQL}}\n\n"
                    "表结构：\n{{表结构}}"
                ),
            },
            {
                "title": "费曼学习法讲解",
                "category": "学习",
                "tags": "学习,费曼,概念",
                "content": (
                    "请用费曼学习法向我解释「{{概念}}」。\n\n"
                    "1. 先用一句话说明它是什么；\n"
                    "2. 用生活中的类比解释核心原理；\n"
                    "3. 给出一个最小可运行示例或具体场景；\n"
                    "4. 指出我可能产生的 3 个误解，并逐一纠正；\n"
                    "5. 最后给我 3 个由浅入深的问题，检验我是否真的理解。\n\n"
                    "面向 {{受众}}，避免堆砌术语。"
                ),
            },
            {
                "title": "30 天学习计划",
                "category": "学习",
                "tags": "学习计划,自律",
                "content": (
                    "我想在 {{周期}} 内学会 {{技能}}，目前水平是 {{当前水平}}，"
                    "每天可投入 {{时长}}。\n\n"
                    "请制定一份可执行的学习计划：\n"
                    "- 按周拆分目标，每周一个可交付成果；\n"
                    "- 每个阶段配套练习与检验标准；\n"
                    "- 列出 3 个常见坑；\n"
                    "- 最后给出一个毕业项目。"
                ),
            },
            {
                "title": "面试模拟官",
                "category": "面试",
                "tags": "面试,模拟,求职",
                "content": (
                    "你是一位 {{岗位}} 岗位的资深面试官，请对我进行一场模拟面试。\n\n"
                    "- 一次只问一个问题，等我回答后再追问或进入下一题；\n"
                    "- 从基础、项目经验、场景设计三个维度提问；\n"
                    "- 每次回答后给出简短点评（优点 / 不足 / 改进建议），"
                    "但不要直接给标准答案；\n"
                    "- 共 {{题数}} 题，最后给出综合评分与学习建议。\n\n"
                    "我的背景：{{背景}}"
                ),
            },
            {
                "title": "周报生成器",
                "category": "职场",
                "tags": "周报,汇报,写作",
                "content": (
                    "请把我的工作记录整理成一份简洁的周报。\n\n"
                    "要求：\n"
                    "- 分为「本周完成」「关键进展」「问题与风险」「下周计划」四部分；\n"
                    "- 用结果和数字说话，去掉流水账；\n"
                    "- 语气客观专业，适合发给 {{汇报对象}}；\n"
                    "- 控制在 {{字数}} 字以内。\n\n"
                    "工作记录：\n{{记录}}"
                ),
            },
            {
                "title": "长文摘要与拆解",
                "category": "写作",
                "tags": "摘要,阅读,信息提取",
                "content": (
                    "请阅读下面的内容，输出：\n"
                    "1. 一句话总结；\n"
                    "2. 5 条以内核心观点（每条不超过 30 字）；\n"
                    "3. 关键数据与事实；\n"
                    "4. 作者立场与可能的偏见；\n"
                    "5. 值得进一步追问的 3 个问题。\n\n"
                    "内容：\n{{内容}}"
                ),
            },
            {
                "title": "中英翻译润色",
                "category": "写作",
                "tags": "翻译,英文,润色",
                "content": (
                    "请把下面的中文翻译成地道的英文，并进行润色。\n\n"
                    "要求：\n"
                    "- 保留原意，不添加事实；\n"
                    "- 符合 {{场景}} 的语气；\n"
                    "- 避免中式英语，给出 2 个版本：简洁版 / 正式版；\n"
                    "- 最后列出 3 个值得注意的表达。\n\n"
                    "原文：\n{{原文}}"
                ),
            },
            {
                "title": "产品需求拆解",
                "category": "产品",
                "tags": "产品经理,需求分析,MVP",
                "content": (
                    "作为资深产品经理，请帮我拆解这个需求：{{需求}}\n\n"
                    "输出：\n"
                    "1. 用户与使用场景；\n"
                    "2. 核心问题与价值假设；\n"
                    "3. 功能范围（MVP / 后续迭代）；\n"
                    "4. 关键流程与异常分支；\n"
                    "5. 衡量指标；\n"
                    "6. 主要风险与验证方式。"
                ),
            },
        ]

        for item in seeds:
            conn.execute(
                """
                INSERT INTO prompts (title, content, category, tags, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    item["title"],
                    item["content"],
                    item["category"],
                    normalize_tags(item["tags"]),
                    timestamp,
                    timestamp,
                ),
            )


class PromptVaultHandler(BaseHTTPRequestHandler):
    server_version = "PromptVault/1.0"
    protocol_version = "HTTP/1.1"

    # ---------------- 通用响应 ----------------

    def send_json(self, status: int, payload) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if getattr(self, "command", "") != "HEAD":
            self.wfile.write(body)

    def send_api_error(self, status: int, message: str) -> None:
        self.send_json(status, {"error": message})

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
        except ValueError:
            raise ApiError(400, "Content-Length 无效")
        if length <= 0:
            raise ApiError(400, "请求体不能为空")
        if length > MAX_BODY_BYTES:
            raise ApiError(413, "请求体过大")
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise ApiError(400, "请求体不是合法的 JSON")

    # ---------------- 路由 ----------------

    def do_GET(self) -> None:
        self.handle_request("GET")

    def do_HEAD(self) -> None:
        self.handle_request("HEAD")

    def do_POST(self) -> None:
        self.handle_request("POST")

    def do_PUT(self) -> None:
        self.handle_request("PUT")

    def do_DELETE(self) -> None:
        self.handle_request("DELETE")

    def handle_request(self, method: str) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            try:
                status, payload = self.route_api(method, parsed.path, parse_qs(parsed.query))
                self.send_json(status, payload)
            except ApiError as err:
                self.send_api_error(err.status, err.message)
            except BrokenPipeError:
                pass
            except Exception:
                traceback.print_exc()
                self.send_api_error(500, "服务器内部错误")
            return

        if method in ("GET", "HEAD"):
            self.serve_static(parsed.path, head=method == "HEAD")
        else:
            self.send_api_error(405, "该地址不支持此请求方法")

    def route_api(self, method: str, path: str, query: dict):
        store: PromptStore = self.server.store  # type: ignore[attr-defined]

        if path == "/api/prompts":
            if method == "GET":
                prompts = store.list_prompts(
                    q=(query.get("q", [""])[0] or "").strip() or None,
                    category=(query.get("category", [""])[0] or "").strip() or None,
                    tag=(query.get("tag", [""])[0] or "").strip() or None,
                    sort=(query.get("sort", ["updated"])[0] or "updated"),
                )
                return 200, {"count": len(prompts), "prompts": prompts}
            if method == "POST":
                return 201, store.create_prompt(self.read_json())
            raise ApiError(405, "不支持该请求方法")

        if path == "/api/meta" and method == "GET":
            return 200, store.meta()

        if path == "/api/export" and method == "GET":
            return 200, {
                "app": "prompt-vault",
                "exported_at": now_iso(),
                "prompts": store.list_prompts(sort="created"),
            }

        if path == "/api/import" and method == "POST":
            payload = self.read_json()
            items = payload.get("prompts") if isinstance(payload, dict) else payload
            return 200, store.import_prompts(items or [])

        use_match = re.fullmatch(r"/api/prompts/(\d+)/use", path)
        if use_match and method == "POST":
            return 200, store.increment_use(int(use_match.group(1)))

        prompt_match = re.fullmatch(r"/api/prompts/(\d+)", path)
        if prompt_match:
            prompt_id = int(prompt_match.group(1))
            if method == "GET":
                return 200, store.get_prompt(prompt_id)
            if method == "PUT":
                return 200, store.update_prompt(prompt_id, self.read_json())
            if method == "DELETE":
                store.delete_prompt(prompt_id)
                return 200, {"deleted": prompt_id}
            raise ApiError(405, "不支持该请求方法")

        raise ApiError(404, "接口不存在")

    # ---------------- 静态文件 ----------------

    def serve_static(self, path: str, head: bool = False) -> None:
        rel = unquote(path).lstrip("/")
        target = (STATIC_DIR / rel).resolve()

        try:
            target.relative_to(STATIC_DIR.resolve())
        except ValueError:
            self.send_api_error(403, "禁止访问")
            return

        if target.is_dir():
            target = target / "index.html"

        if not target.is_file():
            self.send_api_error(404, "文件不存在")
            return

        content_type = CONTENT_TYPES.get(target.suffix.lower(), "application/octet-stream")
        body = target.read_bytes()

        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        if not head:
            self.wfile.write(body)

    def log_message(self, fmt: str, *args) -> None:
        sys.stderr.write(f"[{self.log_date_time_string()}] {fmt % args}\n")


class PromptVaultServer(ThreadingHTTPServer):
    """忽略浏览器关闭标签页时常见的连接重置，避免刷出整段异常栈。"""

    daemon_threads = True

    def handle_error(self, request, client_address) -> None:
        error = sys.exc_info()[1]
        if isinstance(error, (ConnectionResetError, BrokenPipeError)):
            return
        super().handle_error(request, client_address)


def create_server(
    host: str = "127.0.0.1",
    port: int = 8765,
    db_path: Path | str = DEFAULT_DB,
) -> PromptVaultServer:
    """创建服务器实例；端口传 0 时由系统分配，便于测试。"""
    httpd = PromptVaultServer((host, port), PromptVaultHandler)
    httpd.store = PromptStore(db_path)  # type: ignore[attr-defined]
    return httpd


def main() -> None:
    parser = argparse.ArgumentParser(description="Prompt Vault · 本地提示词仓库")
    parser.add_argument("--host", default="127.0.0.1", help="监听地址（默认 127.0.0.1）")
    parser.add_argument("--port", type=int, default=8765, help="监听端口（默认 8765）")
    parser.add_argument("--db", default=str(DEFAULT_DB), help="SQLite 数据库路径")
    parser.add_argument("--no-browser", action="store_true", help="启动时不自动打开浏览器")
    args = parser.parse_args()

    httpd = create_server(args.host, args.port, args.db)
    actual_port = httpd.server_address[1]
    url = f"http://{args.host}:{actual_port}"

    print("Prompt Vault 已启动")
    print(f"  地址：{url}")
    print(f"  数据：{Path(args.db).resolve()}")
    print("  按 Ctrl+C 停止\n")

    if not args.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
