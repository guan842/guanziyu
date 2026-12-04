# Python 学习路线（约 10 周）

目标：能写可维护的脚本、CLI 和 Web API；掌握测试、打包、日志与部署，而不是停留在「能跑就行」。

## 阶段 1 · 语法与思维（2 周）

**核心语法**

- 数据类型：`list` / `tuple` / `dict` / `set`，可变与不可变
- 推导式、切片、解包、`enumerate` / `zip`
- 函数：默认参数、`*args` / `**kwargs`、作用域、闭包
- 类：`__init__`、继承、组合、`dataclass`、魔术方法
- 异常：`try/except/else/finally`、自定义异常
- 文件与路径：`open`、`pathlib`、`json`、`csv`

**进阶语法**

- 迭代器与生成器、`yield`
- 装饰器、`functools.wraps`
- 上下文管理器、`with`
- 类型注解基础

**项目**：批量文件处理脚本

- 遍历目录，按规则重命名 / 分类 / 统计
- 支持 `--dry-run`，输出处理报告
- 参考本仓库 [03-file-tidy](../03-file-tidy/)

**验收**：能解释「可变默认参数」和「浅拷贝/深拷贝」的坑；能写出带类型注解的函数。

## 阶段 2 · 工程化（2 周）

**环境与依赖**

- `venv`、`pip`、`requirements.txt`
- `pyproject.toml`、Poetry 或 uv
- 虚拟环境与全局环境的区别

**代码质量**

- 类型检查：mypy / pyright
- 格式化与 lint：black / ruff
- 日志：`logging`，不要用 `print` 做生产日志
- 配置：环境变量、`.env`、默认值

**测试**

- `pytest`：断言、参数化、fixture
- mock：`unittest.mock`，隔离网络与文件系统
- 覆盖率：`pytest --cov`
- 测试原则：快、独立、可重复

**项目**：把阶段 1 的脚本升级成包

- `pyproject.toml` + 命令行入口
- 类型注解 + lint + 测试
- README 写安装、用法、退出码

**验收**：`pip install -e .` 后可以在任意目录运行；测试覆盖核心分支；CI 能跑通。

## 阶段 3 · Web API（3 周）

**基础**

- HTTP 方法、状态码、Header、JSON
- REST 设计：资源、分页、过滤、错误结构
- CORS、认证、密码哈希

**FastAPI 技术栈**

- 路由、Pydantic 模型、依赖注入
- 自动文档（Swagger / ReDoc）
- SQLAlchemy / SQLite → PostgreSQL
- 迁移（Alembic）
- 测试：`TestClient` + 临时数据库

**项目**：任务管理 API

- 用户注册登录、JWT
- 任务 CRUD、标签、筛选、分页
- 统一错误响应、请求日志
- 写一份 API 文档与部署说明

**验收**

- 能画出一次请求的完整链路。
- 能处理重复提交、越权、数据库异常。
- 有 API 测试，不依赖手工点页面。

**参考**

- [02-prompt-vault](../02-prompt-vault/)：标准库 HTTP + SQLite 的极简实现，适合先理解原理
- [FastAPI](https://github.com/fastapi/fastapi)
- [Full Stack FastAPI Template](https://github.com/tiangolo/full-stack-fastapi-template)（更完整的工程模板）

## 阶段 4 · 自动化与数据（2 周）

**自动化**

- `subprocess` 调用外部命令
- `requests` / `httpx` 调 API，处理超时与重试
- 定时任务：`schedule`、系统计划任务、cron
- 文件与目录：`pathlib`、`shutil`、`tempfile`
- 日志、锁、幂等：避免重复执行造成脏数据

**数据**

- `csv` / `json` / Excel
- pandas 基础：读取、筛选、分组、聚合、导出
- 数据清洗：缺失值、类型转换、去重

**项目**：每日数据简报

- 定时抓取公开数据（遵守 robots 与网站条款）
- 清洗后生成 Markdown / Excel 报告
- 失败重试、日志、运行结果通知

**资源**

- [Rich](https://github.com/Textualize/rich)：终端表格、进度条、语法高亮
- [File Tidy](../03-file-tidy/)：路径处理、CLI、日志与撤销的完整例子

## 阶段 5 · 进阶（1 周起）

按兴趣选：

- **并发**：`asyncio`、线程池、进程池、GIL 的边界
- **性能**：`cProfile`、`timeit`、内存分析、缓存
- **架构**：分层、依赖注入、策略模式、重构
- **源码**：读 `requests`、`rich`、`fastapi` 的核心流程
- **开源**：从文档/测试的小 PR 开始，参与一个真实项目

**毕业项目**

1. 一个带 CLI、测试、CI、发布的 Python 包；或
2. 一个部署上线的 API 服务；或
3. 给开源项目提交 2 个以上被合并的 PR。

## 10 周节奏

| 周 | 重点 | 产出 |
| --- | --- | --- |
| 1–2 | 语法与脚本 | 文件处理工具 |
| 3–4 | 工程化与测试 | 可安装的 Python 包 |
| 5–7 | FastAPI + 数据库 | 任务管理 API |
| 8–9 | 自动化与数据 | 每日简报 |
| 10 | 进阶 / 毕业项目 | 上线作品或 PR |

## 面试重点

- 可变默认参数、深浅拷贝、`is` vs `==`
- 生成器、装饰器、上下文管理器
- GIL、多线程 / 多进程 / 异步的适用场景
- 数据库索引、事务、N+1 查询
- 如何设计测试、如何定位线上问题

用 [01-interview-lab](../01-interview-lab/) 的 Python 分类自测。

## 资源

完整清单见 [resources.md](resources.md#python-工程)。官方文档永远优先于二手教程。
