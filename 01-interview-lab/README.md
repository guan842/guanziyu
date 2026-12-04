# Interview Lab · 面试刷题实验室

一个零依赖、纯前端的面试刷题应用。双击 `index.html` 就能用，不需要安装任何东西。

## 功能

- **三种模式**
  - 练习：闪卡式复习，点击显示参考答案，标记「已掌握 / 还要再练」
  - 测验：从选择题中随机抽题，即时判分、逐题解析、错题回顾
  - 题库：按关键词、分类、难度检索全部题目
- **32 道精选题目**，覆盖 JavaScript、Python、计算机网络、AI / LLM、算法与数据结构
- **学习进度**（已掌握、最佳成绩、答题数）保存在浏览器 `localStorage`，刷新不丢失
- **深色 / 浅色主题**，响应式布局，手机也能刷题

## 运行

```bash
# 方式一：直接双击 index.html

# 方式二：本地静态服务器（推荐，体验更接近线上）
python -m http.server 8080
# 打开 http://localhost:8080
```

## 目录

```text
01-interview-lab/
├── index.html
├── css/style.css
├── js/questions.js   # 题库数据
├── js/app.js         # 视图与状态逻辑
└── README.md
```

## 自定义题库

编辑 `js/questions.js` 中的 `QUESTION_BANK` 数组即可。每道题的字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 唯一 ID，用于保存掌握状态 |
| `category` | string | 分类，如 `JavaScript` |
| `difficulty` | string | `基础` / `进阶` / `高频` |
| `type` | string | `choice`（选择题）或 `open`（问答题） |
| `question` | string | 题干 |
| `options` | string[] | 选择题选项，问答题省略 |
| `answer` | number \| string | 选择题为正确项下标，问答题为参考答案 |
| `explanation` | string | 解析 / 补充说明 |
| `tags` | string[] | 标签，用于搜索 |

新增分类后，页面顶部的筛选按钮会自动生成，无需改代码。

## 实现说明

- 原生 DOM 操作，无框架、无构建步骤，方便学习和二次修改
- 测验只抽取 `type: "choice"` 的题目
- 所有数据（题库除外）存在 `localStorage` 的 `interview-lab:progress` 键中，清除浏览器数据会重置进度

## License

[MIT](../LICENSE)
