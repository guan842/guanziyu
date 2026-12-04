# 前端学习路线（约 15 周）

目标：不依赖框架也能写交互；能用主流框架独立完成一个可上线的全栈项目；能读懂常见源码与报错。

## 阶段 0 · 准备（1 周）

**工具**

- VS Code + 常用插件（Prettier、ESLint、GitLens）
- Chrome DevTools：Elements、Console、Network、Application、Performance
- Git：`init / add / commit / branch / merge / push`，能看懂 diff
- Node.js LTS + npm，知道 `package.json` 与 `npm run`

**验收**：创建一个 GitHub 仓库，提交一份带截图的 HTML 页面，README 写清运行方式。

## 阶段 1 · HTML / CSS / JavaScript（3 周）

**知识点**

| 主题 | 必须掌握 |
| --- | --- |
| HTML | 语义化标签、表单、`label`、图片替代文本、基础可访问性 |
| CSS | 盒模型、选择器优先级、Flex、Grid、媒体查询、CSS 变量、过渡动画 |
| JS 基础 | 变量与作用域、函数、数组/对象、解构、模块、异常处理 |
| DOM | 查询、事件、事件委托、表单校验、`localStorage` |
| 异步 | 回调 → Promise → `async/await`、`fetch`、错误与超时处理 |

**练习项目（按顺序）**

1. 个人主页：响应式 + 深色模式 + 至少 3 个区块。
2. Todo List：增删改查、筛选（全部/进行中/完成）、localStorage 持久化。
3. 天气小应用：调用公开 API，处理 loading / error / empty 三种状态。

**验收**

- 不看教程，能独立写出 Todo List。
- 能用 DevTools 定位样式问题和 JS 报错。
- 页面在 375px 和 1440px 宽度下都可用。

**常见坑**：一上来学 React；CSS 全靠复制；不看控制台报错。

## 阶段 2 · 工程化与框架（4 周）

**工程化**

- TypeScript 基础：类型、接口、泛型、联合类型、类型收窄
- Vite：dev server、HMR、环境变量、构建产物
- 代码质量：ESLint + Prettier，理解规则而不是照抄配置
- 包管理：依赖版本、lockfile、`npm scripts`

**框架（React 或 Vue 选一个，不要同时学）**

| 选择 | 适合 |
| --- | --- |
| React | 生态大、岗位多、Next.js 全栈路径成熟 |
| Vue | 模板语法直观、上手快、国内岗位多 |

无论选哪个，都要掌握：组件拆分、props/state、事件、条件与列表渲染、表单、路由、状态管理、请求封装。

**项目**：管理后台（可用 mock API）

- 列表：搜索、筛选、排序、分页
- 详情：路由参数、加载态、错误态
- 表单：校验、提交、成功/失败提示
- UI：空状态、骨架屏、响应式、深色主题

**验收**

- 组件职责清晰，没有「一个文件 800 行」。
- 请求层统一封装，错误有兜底。
- 部署到 Vercel / Netlify / GitHub Pages，能发链接给别人。

**资源**

- [React](https://github.com/facebook/react) / [Vue core](https://github.com/vuejs/core)
- [Vite](https://github.com/vitejs/vite)
- [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)
- [shadcn/ui](https://github.com/shadcn-ui/ui)（学组件设计，不是无脑复制）

## 阶段 3 · 全栈（3 周）

**知识点**

- HTTP：方法、状态码、Header、Cookie、CORS、缓存
- REST API 设计：资源命名、分页、错误结构、版本
- 后端二选一：
  - Node.js + Express / Fastify
  - Python + FastAPI（和本仓库的 Prompt Vault 技术栈一致）
- 数据库：SQLite 入门 → PostgreSQL；表设计、索引、事务、迁移
- 认证：Session vs JWT、密码哈希、权限校验
- 部署：环境变量、日志、反向代理、HTTPS

**项目**：全栈笔记 / 书签应用

- 注册登录、CRUD、搜索、分页
- 用户只能访问自己的数据
- 前后端分离，API 有文档
- 部署到公网（Railway / Render / Fly.io / 自己的服务器）

**验收**

- 能画出请求从浏览器到数据库再返回的完整链路。
- 能处理重复提交、空数据、越权访问、数据库连接失败。
- README 包含架构图、API 表、部署说明。

## 阶段 4 · 进阶（4 周）

选 2–3 个方向深入，不必全学：

- **性能**：Core Web Vitals、图片优化、代码分割、懒加载、缓存策略
- **测试**：Vitest 单元测试 + Playwright 端到端测试
- **可访问性**：键盘操作、焦点管理、语义化、对比度
- **设计系统**：设计 token、组件变体、文档站
- **SSR / 全栈框架**：Next.js 或 Nuxt
- **源码**：React Hooks 实现、Vue 响应式原理、Vite 插件机制

**毕业项目（三选一）**

1. 给一个真实开源项目提交 2 个以上被合并的 PR。
2. 做一个完整产品：有真实用户、有数据、有部署。
3. 写一个技术系列：从零实现某个框架的核心能力，并配可运行代码。

**面试准备**

- 能讲清楚：事件循环、闭包、原型链、HTTP 缓存、跨域、性能优化。
- 能展示：项目链接、架构图、你做的取舍、遇到的线上问题。
- 用 [01-interview-lab](../01-interview-lab/) 的「测验」模式查漏补缺。

## 推荐节奏

| 周 | 重点 | 产出 |
| --- | --- | --- |
| 1 | 工具与 Git | 第一个仓库 |
| 2–4 | 三件套 | 3 个小练习 |
| 5–8 | TypeScript + 框架 | 管理后台 |
| 9–11 | 后端 + 数据库 | 全栈应用 |
| 12–15 | 进阶 + 毕业项目 | 上线作品 / PR |

## 资源

完整清单见 [resources.md](resources.md#web-前端)。学习时优先看官方文档，其次看源码，最后才看二手教程。
