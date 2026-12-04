# Prompt Vault · 本地提示词仓库

一个用 **Python 标准库** 写的提示词管理工具：分类、搜索、标签、变量填充、一键复制、使用统计、导入导出，全部数据保存在本地 SQLite。前端是原生 HTML/CSS/JS，无需 npm、无需构建。

## 功能

- **分类 + 标签 + 关键词** 三重筛选
- **变量模板**：Prompt 中用 `{{变量名}}` 占位，使用时自动生成输入框并实时预览
- **一键复制**：复制后自动累加使用次数
- **增删改查** 与实时统计（Prompt 总数、总使用次数、分类/标签分布）
- **JSON 导入 / 导出**，方便备份和迁移
- **深色 / 浅色主题**，响应式布局
- 首次启动自带 **10 条实用 Prompt**（代码审查、单元测试、SQL 优化、费曼学习、面试模拟、周报、翻译等）
- 提供完整的 **API 测试**（unittest，零依赖）

## 运行

要求 Python 3.10+。

```bash
cd 02-prompt-vault
python server.py
```

启动后自动打开 <http://127.0.0.1:8765>。常用参数：

```bash
python server.py --port 9000          # 换端口
python server.py --no-browser         # 不自动打开浏览器
python server.py --db ./my-prompts.db # 自定义数据库位置
```

数据默认保存在 `data/prompts.db`（已加入 `.gitignore`）。

## 测试

```bash
python -m unittest test_server -v
```

覆盖种子数据、CRUD、参数校验、搜索筛选、导入导出、静态资源。

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/prompts?q=&category=&tag=&sort=` | 查询列表，`sort` 支持 `updated` / `created` / `uses` / `title` |
| POST | `/api/prompts` | 新建，body：`{title, content, category, tags}` |
| GET | `/api/prompts/{id}` | 查询单条 |
| PUT | `/api/prompts/{id}` | 更新（字段可选） |
| DELETE | `/api/prompts/{id}` | 删除 |
| POST | `/api/prompts/{id}/use` | 使用次数 +1 |
| GET | `/api/meta` | 总数、总使用次数、分类与标签统计 |
| GET | `/api/export` | 导出全部数据 |
| POST | `/api/import` | 导入 `{prompts: [...]}` 或直接传数组 |

`tags` 支持字符串（逗号分隔）或数组；单个标签最多 24 字符，最多 10 个。

## 导入格式

```json
{
  "prompts": [
    {
      "title": "代码解释器",
      "content": "请逐行解释这段 {{语言}} 代码：\n{{代码}}",
      "category": "编程",
      "tags": ["代码", "解释"]
    }
  ]
}
```

## 目录

```text
02-prompt-vault/
├── server.py          # HTTP 服务 + SQLite + 种子数据
├── test_server.py     # API 测试
├── static/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── data/              # 运行时自动生成（不提交）
└── README.md
```

## 实现要点

- 使用 `ThreadingHTTPServer` + 每个请求独立 SQLite 连接（WAL 模式），并做事务提交/回滚
- 静态文件路径经过 `resolve()` 校验，防止目录穿越
- 请求体限制 2 MB，字段长度与标签数量均有校验
- 前端用 DOM API 构建节点，避免把用户输入直接拼进 HTML
- 内网工具定位：**没有登录鉴权**，默认只监听 `127.0.0.1`，请不要直接暴露到公网

## License

[MIT](../LICENSE)
