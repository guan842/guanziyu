# AI / 大模型应用路线（约 12 周）

目标：能独立开发一个有 RAG、工具调用、评估与部署的 LLM 应用，而不是只会写「帮我写一段代码」的 Prompt。

## 先选方向

| 方向 | 工作内容 | 适合 |
| --- | --- | --- |
| **应用工程（推荐）** | Prompt、RAG、Agent、评估、部署 | 大多数开发者，见效快 |
| 模型训练 | 数据、PyTorch、微调、推理优化 | 有数学/算力基础，门槛高 |
| AI 产品 | 工作流、用户研究、数据分析 | 产品/运营背景 |

本路线以前两个阶段打底，重点走**应用工程**。

## 阶段 1 · 基础（2 周）

**概念**

- Token、上下文窗口、Embedding、Attention、采样参数（temperature / top_p）
- 模型能做什么、不能做什么：知识截止、幻觉、数学与实时信息
- Prompt 结构：角色、任务、约束、输入、输出格式、示例
- 结构化输出：JSON Schema、函数调用（tool calling）
- API 工程：流式输出、超时重试、限流、成本统计、日志

**项目**：命令行聊天助手

- 多轮对话、流式输出
- 可切换模型、显示 token 用量与估算成本
- 输入 `/clear` 清空上下文，`/system` 修改系统提示

**验收**：能解释「为什么同一个 Prompt 两次输出不同」，能写出稳定的 JSON 输出 Prompt。

**资源**

- [Ollama](https://github.com/ollama/ollama)：本地跑开源模型，适合离线实验
- [Transformers](https://github.com/huggingface/transformers)：理解模型加载与推理
- [Open WebUI](https://github.com/open-webui/open-webui)：看一个成熟 LLM 产品的界面与交互

## 阶段 2 · RAG（3 周）

**离线**

1. 文档解析：PDF / Markdown / 网页，处理表格与页码
2. 切块：按标题/段落/语义切分，设置 chunk 大小与 overlap
3. Embedding：选择模型，批量生成向量
4. 索引：Chroma / FAISS / pgvector，记录元数据（来源、页码）

**在线**

1. 查询改写：口语化问题 → 检索友好查询
2. 召回：向量检索 + 关键词检索（混合检索）
3. 重排：cross-encoder 或 LLM rerank
4. 生成：把证据放进上下文，要求引用来源，支持「不知道」
5. 评估：召回率、答案正确率、忠实度、延迟、成本

**项目**：个人知识库问答

- 上传 PDF / Markdown，建立索引
- 回答必须带来源片段与页码
- 内置 20–30 个问题的评估集，输出评估报告
- 对比：纯 Prompt vs RAG；不同 chunk 大小；有无 rerank

**避坑**

- 先做评估集，再调参数。没有评估的 RAG 优化都是玄学。
- 不要把整个文档塞进上下文；检索质量比生成模型更影响效果。
- 引用要能点回原文，否则用户无法验证。

**资源**

- [LangChain](https://github.com/langchain-ai/langchain)
- [LlamaIndex](https://github.com/run-llama/llama_index)
- 本仓库 [Prompt Vault](../02-prompt-vault/)：可以加一个「知识库」页面练手

## 阶段 3 · Agent 与工具（3 周）

**知识点**

- Tool schema：什么时候调用、参数如何校验、失败如何反馈
- Agent 循环：观察 → 思考 → 行动 → 再观察
- 常见模式：ReAct、Plan-and-Execute、多 Agent 协作
- MCP（Model Context Protocol）：把外部系统暴露成工具
- 安全：提示注入、权限最小化、沙箱、人工确认、审计日志

**项目**：业务助手

- 工具：查数据库、搜索文档、创建工单（可用 mock）
- 多步任务：先查数据，再生成结论，最后写入工单
- 危险操作需要人工确认
- 记录每一步工具调用与耗时

**验收**

- 能画出 Agent 的状态机，而不是「一个大 Prompt 反复问」。
- 工具有参数校验与超时；失败会重试或降级。
- 有 10 个任务的成功率评估，而不是只看 demo。

**资源**

- [LangChain](https://github.com/langchain-ai/langchain) 的 tools / agents 示例
- [LlamaIndex](https://github.com/run-llama/llama_index) 的 workflow 示例

## 阶段 4 · 微调与部署（2 周）

**先问自己：真的需要微调吗？**

- 缺知识 → 优先 RAG
- 缺格式/风格 → 优先 Prompt + few-shot
- 固定任务、数据充足、要降本/降延迟 → 才考虑微调

**知识点**

- 数据构造：输入-输出对、清洗、去重、训练/验证划分
- LoRA / QLoRA：只训练少量参数，降低显存需求
- 推理：Ollama、vLLM、量化（4bit/8bit）、批处理
- 可观测性：请求日志、trace、token/成本、延迟分位数

**项目**：微调 vs Prompt 基线

- 选一个分类或风格迁移任务
- 用 200–1000 条数据做 LoRA 微调
- 在同一测试集上对比 Prompt、RAG、微调的效果与成本

**资源**

- [Transformers](https://github.com/huggingface/transformers)
- [Ollama](https://github.com/ollama/ollama)（本地部署与量化）

## 阶段 5 · 综合项目（2 周）

**选题池**

1. 企业文档助手：权限、引用、评估、成本面板
2. 面试陪练：岗位 JD + 简历 + 多轮追问 + 评分
3. 数据分析 Agent：自然语言 → SQL → 图表 → 结论
4. 内容工作流：选题 → 大纲 → 初稿 → 事实核查

**交付清单**

- 可访问的 Demo 或完整本地运行说明
- 架构图：模型、检索、存储、工具、部署
- 评估报告：数据集、指标、基线对比、失败案例
- 成本与延迟：每千次请求成本、P95 延迟
- 安全说明：权限、注入防护、人工确认

**面试怎么讲**

> 问题是什么 → 为什么选 RAG/微调/Agent → 关键取舍 → 指标变化 → 失败案例 → 如果重做会改什么

## 12 周节奏

| 周 | 重点 | 产出 |
| --- | --- | --- |
| 1–2 | LLM 基础与 API | CLI 聊天助手 |
| 3–5 | RAG | 知识库问答 + 评估集 |
| 6–8 | Agent 与工具 | 业务助手 |
| 9–10 | 微调与部署 | 微调对比实验 |
| 11–12 | 综合项目 | 可演示作品 |

## 资源

完整清单见 [resources.md](resources.md#ai-与大模型)。建议先跑通一个最小 Demo，再逐层加检索、评估、工具，不要一开始就上「全家桶」框架。
