# GitHub 优质项目清单

> 链接均已在 2026-12 核实可访问。项目会更新、star 会变化，这里不写数字，只写「现在能拿来干什么」。
>
> 原则：**每个方向挑 1 个主项目跑起来，再挑 1 个当参考**。收藏不等于学会。

## 怎么挑项目

1. 最近 6 个月有持续提交，issue 有人回复；
2. README 能在 10 分钟内跑通，有示例和截图；
3. 有测试、CI、清晰的 License；
4. 代码规模适合当前水平——初学不要直接读内核级项目；
5. 最好能解决你手头的一个真实问题。

## AI 与大模型

| 项目 | 技术栈 | 推荐理由 |
| --- | --- | --- |
| [Ollama](https://github.com/ollama/ollama) | Go | 一条命令在本地运行 Qwen、Llama、DeepSeek 等开源模型，验证想法不用等 GPU。 |
| [Open WebUI](https://github.com/open-webui/open-webui) | Svelte + Python | 自托管 ChatGPT 风格界面，兼容 Ollama / OpenAI API，适合搭私有 AI 助手。 |
| [LangChain](https://github.com/langchain-ai/langchain) | Python / TS | LLM 应用开发框架，RAG、工具调用、Agent 都有大量示例；生态大，注意别被抽象层淹没。 |
| [LlamaIndex](https://github.com/run-llama/llama_index) | Python | 面向数据与 RAG 的框架，索引、检索、工作流比较完整，文档质量高。 |
| [Transformers](https://github.com/huggingface/transformers) | Python | 预训练模型的事实标准库；想理解模型加载、推理、微调，从这里开始。 |

**入门顺序建议**：Ollama 跑通本地模型 → Open WebUI 体验产品形态 → 用 LangChain / LlamaIndex 写一个 RAG Demo → 读 Transformers 的 pipeline 源码。

## Web 前端

| 项目 | 技术栈 | 推荐理由 |
| --- | --- | --- |
| [React](https://github.com/facebook/react) | JavaScript | 组件化 UI 的事实标准之一，生态与岗位需求都大；先读官方文档的 Thinking in React。 |
| [Vue core](https://github.com/vuejs/core) | TypeScript | 渐进式框架，模板语法对初学者友好，国内岗位多；响应式源码值得读。 |
| [Next.js](https://github.com/vercel/next.js) | TypeScript | React 全栈框架，路由、SSR、API Routes 一站到位，适合做作品集。 |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) | CSS | 原子化 CSS，快速搭界面；配合设计 token 能保持一致性。 |
| [shadcn/ui](https://github.com/shadcn-ui/ui) | TypeScript | 可复制粘贴的组件源码（Radix + Tailwind），学现代组件设计与可访问性。 |
| [Vite](https://github.com/vitejs/vite) | TypeScript | 现代前端构建工具，开发体验好；理解 dev server、HMR 与构建产物。 |

**学习建议**：React 和 Vue 先选一个学透。用 Vite 起项目，用 Tailwind 或普通 CSS 搭界面，最后用 Next.js 做全栈。

## Python 工程

| 项目 | 技术栈 | 推荐理由 |
| --- | --- | --- |
| [FastAPI](https://github.com/fastapi/fastapi) | Python | 类型注解驱动的现代 Web 框架，自动生成 OpenAPI 文档，适合写 API。 |
| [Rich](https://github.com/Textualize/rich) | Python | 终端富文本：表格、进度条、语法高亮，写 CLI 工具立刻提升质感。 |
| [Black](https://github.com/psf/black) | Python | 强制统一代码格式，减少 code review 噪音；配合 ruff 使用更完整。 |
| [Poetry](https://github.com/python-poetry/poetry) | Python | 依赖与打包管理，理解 `pyproject.toml` 和可复现环境。 |
| [Full Stack FastAPI Template](https://github.com/tiangolo/full-stack-fastapi-template) | Python + React | 官方全栈模板，含 Docker、CI、JWT、数据库迁移，适合做毕业设计底座。 |

**学习建议**：先读本仓库 [03-file-tidy](../03-file-tidy/) 的 CLI 与测试，再看 [02-prompt-vault](../02-prompt-vault/) 的标准库 HTTP 实现，最后用 FastAPI 重写一遍 API。

## 面试与算法

| 项目 | 技术栈 | 推荐理由 |
| --- | --- | --- |
| [Tech Interview Handbook](https://github.com/yangshun/tech-interview-handbook) | JavaScript / Markdown | 面试流程、行为面、算法与系统设计提纲，适合系统性准备。 |
| [System Design Primer](https://github.com/donnemartin/system-design-primer) | Python / Markdown | 系统设计入门经典，含案例、取舍与 Anki 卡片。 |
| [CS-Notes](https://github.com/CyC2018/CS-Notes) | Markdown | 中文计算机基础笔记（操作系统、网络、数据库等），适合八股复习。 |
| [leetcode-master（代码随想录）](https://github.com/youngyangyang04/leetcode-master) | Markdown / C++ | 按题型刷题，题解 + 视频 + 刷题顺序，适合系统过一遍算法。 |
| [labuladong 算法笔记](https://github.com/labuladong/fucking-algorithm) | Markdown | 算法套路总结（双指针、动态规划、回溯等），中文讲解友好。 |

**使用建议**：先用 [01-interview-lab](../01-interview-lab/) 的题库自测，找出薄弱分类，再针对性地刷对应专题。不要从头到尾背题。

## 学习方法与计算机基础

| 项目 | 技术栈 | 推荐理由 |
| --- | --- | --- |
| [Developer Roadmaps](https://github.com/kamranahmedse/developer-roadmap) | TypeScript | 交互式开发者路线图，快速看清一个方向需要哪些知识。 |
| [Build Your Own X](https://github.com/codecrafters-io/build-your-own-x) | Markdown | 从零实现 Redis、Git、Docker、数据库等，治「只会调 API」。 |
| [Project Based Learning](https://github.com/practical-tutorials/project-based-learning) | Markdown | 按语言/技术栈整理的实战教程，适合找练手项目。 |
| [Free Programming Books](https://github.com/EbookFoundation/free-programming-books) | Markdown | 免费编程书大合集，按语言和主题索引。 |
| [Awesome](https://github.com/sindresorhus/awesome) | Markdown | Awesome 清单入口，几乎任何领域都能找到优质资源。 |
| [OSSU Computer Science](https://github.com/ossu/computer-science) | Markdown | 自学计算机科学的完整课程表，适合系统补基础。 |

## 如何读一个开源项目

1. **读 README 与目录结构**：知道它解决什么问题，入口在哪。
2. **跑起来**：安装、跑测试、跑官方示例；先建立「正常长什么样」的基线。
3. **找入口**：CLI 的 `main`、Web 的 `app`、库的 `__init__`，从入口跟一条主流程。
4. **画时序图**：输入 → 处理 → 存储 → 输出，标出关键模块和数据流。
5. **改一个小功能**：加一个参数、修一个文档错别字、补一个测试，然后提 PR。

## 不要做的事

- 只 clone 不运行，仓库变成「电子收藏夹」；
- 只看 star 数，不看维护状态与 License；
- 一上来读几百万行的大项目，挫败后放弃；
- 复制代码不看 License，商用前尤其注意；
- 同时开五条学习路线，每条都停在第一章。

## 和本仓库的关系

本仓库的四个项目就是按照这份清单的思路做的：

- [01-interview-lab](../01-interview-lab/)：把面试题做成可交互产品；
- [02-prompt-vault](../02-prompt-vault/)：用标准库实现一个 AI 工具；
- [03-file-tidy](../03-file-tidy/)：把日常脚本工程化；
- [04-study-notes](../04-study-notes/)：把学习路线写成可执行的文档。

先做完一个，再去收藏下一个。
