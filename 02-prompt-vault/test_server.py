"""Prompt Vault 的 API 与静态资源测试。

运行：python -m unittest test_server -v
"""

from __future__ import annotations

import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen

from server import create_server


class PromptVaultTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.server = create_server(
            "127.0.0.1", 0, Path(self.temp_dir.name) / "test.db"
        )
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=5)
        self.temp_dir.cleanup()

    def request(self, method: str, path: str, payload=None):
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        headers = {"Content-Type": "application/json"} if data else {}
        request = Request(
            f"http://127.0.0.1:{self.port}{path}",
            data=data,
            headers=headers,
            method=method,
        )
        try:
            with urlopen(request, timeout=5) as response:
                body = response.read().decode("utf-8")
                return response.status, json.loads(body)
        except HTTPError as error:
            try:
                body = error.read().decode("utf-8")
                return error.code, json.loads(body)
            finally:
                error.close()

    def test_seed_data_and_meta(self) -> None:
        status, data = self.request("GET", "/api/prompts")
        self.assertEqual(status, 200)
        self.assertEqual(data["count"], 10)
        self.assertTrue(all(prompt["content"] for prompt in data["prompts"]))

        status, meta = self.request("GET", "/api/meta")
        self.assertEqual(status, 200)
        self.assertEqual(meta["total"], 10)
        self.assertGreaterEqual(len(meta["categories"]), 4)
        self.assertTrue(any(tag["name"] == "面试" for tag in meta["tags"]))

    def test_crud_flow(self) -> None:
        payload = {
            "title": "测试用 Prompt",
            "content": "请解释 {{概念}} 并给出例子。",
            "category": "测试",
            "tags": "测试, 示例",
        }
        status, created = self.request("POST", "/api/prompts", payload)
        self.assertEqual(status, 201)
        self.assertEqual(created["title"], payload["title"])
        self.assertEqual(created["tags"], ["测试", "示例"])
        prompt_id = created["id"]

        status, fetched = self.request("GET", f"/api/prompts/{prompt_id}")
        self.assertEqual(status, 200)
        self.assertEqual(fetched["content"], payload["content"])

        status, updated = self.request(
            "PUT", f"/api/prompts/{prompt_id}", {"title": "改名后的 Prompt"}
        )
        self.assertEqual(status, 200)
        self.assertEqual(updated["title"], "改名后的 Prompt")
        self.assertEqual(updated["content"], payload["content"])

        status, used = self.request("POST", f"/api/prompts/{prompt_id}/use")
        self.assertEqual(status, 200)
        self.assertEqual(used["uses"], 1)

        status, deleted = self.request("DELETE", f"/api/prompts/{prompt_id}")
        self.assertEqual(status, 200)
        self.assertEqual(deleted["deleted"], prompt_id)

        status, missing = self.request("GET", f"/api/prompts/{prompt_id}")
        self.assertEqual(status, 404)
        self.assertIn("error", missing)

    def test_validation_errors(self) -> None:
        status, data = self.request("POST", "/api/prompts", {"title": "缺少内容"})
        self.assertEqual(status, 400)
        self.assertIn("error", data)

        status, data = self.request(
            "POST", "/api/prompts", {"title": "标签太长", "content": "x", "tags": "a" * 25}
        )
        self.assertEqual(status, 400)

        status, data = self.request("PUT", "/api/prompts/99999", {"title": "不存在"})
        self.assertEqual(status, 404)

        status, data = self.request("POST", "/api/prompts/99999/use")
        self.assertEqual(status, 404)

        status, data = self.request("GET", "/api/does-not-exist")
        self.assertEqual(status, 404)

    def test_search_and_filter(self) -> None:
        self.request(
            "POST",
            "/api/prompts",
            {
                "title": "唯一的检索关键词",
                "content": "alpha-beta-gamma",
                "category": "检索测试",
                "tags": "搜索引擎",
            },
        )

        status, data = self.request("GET", "/api/prompts?q=alpha-beta")
        self.assertEqual(status, 200)
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["prompts"][0]["title"], "唯一的检索关键词")

        status, data = self.request(
            "GET", "/api/prompts?category=" + quote("检索测试")
        )
        self.assertEqual(data["count"], 1)

        status, data = self.request("GET", "/api/prompts?tag=" + quote("搜索引擎"))
        self.assertEqual(data["count"], 1)

        status, data = self.request(
            "GET", "/api/prompts?q=" + quote("完全不存在的关键词")
        )
        self.assertEqual(data["count"], 0)

    def test_import_and_export(self) -> None:
        payload = {
            "prompts": [
                {"title": "导入一", "content": "内容一", "category": "导入", "tags": "批量"},
                {"title": "导入二", "content": "内容二"},
                {"title": "", "content": "无效条目"},
            ]
        }
        status, result = self.request("POST", "/api/import", payload)
        self.assertEqual(status, 200)
        self.assertEqual(result["imported"], 2)
        self.assertEqual(result["skipped"], 1)

        status, exported = self.request("GET", "/api/export")
        self.assertEqual(status, 200)
        self.assertEqual(exported["app"], "prompt-vault")
        titles = [item["title"] for item in exported["prompts"]]
        self.assertIn("导入一", titles)
        self.assertIn("导入二", titles)

    def test_static_files(self) -> None:
        with urlopen(f"http://127.0.0.1:{self.port}/", timeout=5) as response:
            body = response.read().decode("utf-8")
            self.assertEqual(response.status, 200)
            self.assertIn("Prompt Vault", body)
            self.assertIn("text/html", response.headers.get("Content-Type", ""))

        status, data = self.request("GET", "/api/not-found")
        self.assertEqual(status, 404)

        status, data = self.request("GET", "/missing-file.js")
        self.assertEqual(status, 404)


if __name__ == "__main__":
    unittest.main(verbosity=2)
