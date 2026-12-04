# guanziyu

大学项目 · 个人学习与实战仓库

这里收录了几个可以独立运行的小项目，方向覆盖 AI 工具、Python 自动化、Web 前端和面试学习。每个目录都有独立 README、完整源码和运行说明，克隆后即可本地体验，无需复杂环境。

## 项目一览

| 目录 | 项目 | 方向 | 技术栈 |
| --- | --- | --- | --- |
| [01-interview-lab](01-interview-lab/) | Interview Lab 面试刷题实验室 | 学习 / 面试 | HTML + CSS + 原生 JavaScript |
| [02-prompt-vault](02-prompt-vault/) | Prompt Vault 提示词仓库 | AI / 大模型 | Python 标准库 + SQLite + 原生 JavaScript |
| [03-file-tidy](03-file-tidy/) | File Tidy 文件整理 CLI | Python / 自动化 | Python 标准库 + unittest |
| [04-study-notes](04-study-notes/) | 学习路线与资源清单 | 学习资源 | Markdown |

## 快速开始

环境要求：Python 3.10+（项目 01 只需要浏览器，项目 04 只需要阅读）。

```bash
git clone https://github.com/guan842/guanziyu.git
cd guanziyu
```

### 01 面试刷题实验室

```bash
# 方式一：直接双击 01-interview-lab/index.html
# 方式二：起一个本地静态服务器
python -m http.server 8080 -d 01-interview-lab
# 打开 http://localhost:8080
```

### 02 Prompt 仓库

```bash
cd 02-prompt-vault
python server.py
# 自动打开 http://127.0.0.1:8765
```

### 03 文件整理 CLI

```bash
cd 03-file-tidy
python -m file_tidy --help
python -m file_tidy plan ~/Downloads          # 预览整理方案
python -m file_tidy organize ~/Downloads      # 执行整理
python -m file_tidy undo ~/Downloads          # 一键撤销
```

### 04 学习路线

从 [04-study-notes/README.md](04-study-notes/README.md) 开始，包含前端、AI、Python 三条学习路线和一份精选 GitHub 项目清单。

## 目录结构

```text
.
├── 01-interview-lab/        # 零依赖面试刷题 Web 应用
│   ├── css/
│   ├── js/
│   └── index.html
├── 02-prompt-vault/         # Python 标准库实现的 Prompt 管理工具
│   ├── static/
│   ├── server.py
│   └── test_server.py
├── 03-file-tidy/            # 可撤销的文件整理命令行工具
│   ├── file_tidy/
│   └── tests/
├── 04-study-notes/          # 学习路线图与优质项目推荐
└── README.md
```

## 说明

- 所有代码均为本仓库原创，使用 [MIT License](LICENSE)。
- 项目 02 的 SQLite 数据库在首次运行时自动生成，不会提交到仓库。
- 项目 03 执行整理前建议先用 `plan` 预览；所有移动都会记录日志，可用 `undo` 回滚。
- 欢迎提 Issue 或 PR 交流。

## 题外话：这些项目是怎么来的

项目结构参考了 GitHub 上一些优秀开源项目的组织方式，包括
[project-based-learning](https://github.com/practical-tutorials/project-based-learning)、
[build-your-own-x](https://github.com/codecrafters-io/build-your-own-x) 和
[developer-roadmap](https://github.com/kamranahmedse/developer-roadmap)。
完整的推荐清单见 [04-study-notes/resources.md](04-study-notes/resources.md)。
