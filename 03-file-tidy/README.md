# File Tidy · 文件整理 CLI

一个用 Python 标准库写的命令行文件整理工具：按类型自动归类、查找重复文件、每次操作都可撤销。没有第三方依赖，不做任何联网操作。

## 功能

- **先预览后执行**：`plan` 只输出计划，不移动文件
- **规则化分类**：内置图片 / 视频 / 音频 / 文档 / 表格 / 代码等规则，支持自定义 JSON 规则和 `--exclude`
- **一键撤销**：每次移动都写入 `.file_tidy/journal-*.json`，`undo` 逆序恢复
- **重复文件检测**：先按大小分组，再计算 SHA-256，避免误判
- **重复文件整理**：每组保留最旧的一份，其余移到 `_duplicates/`，同样可撤销
- **安全细节**：跳过隐藏文件与符号链接、已分类文件不重复搬动、重名自动加序号、撤销时不覆盖已有文件
- **15 个单元 / 端到端测试**

## 环境

Python 3.10+，无第三方依赖。

```bash
cd 03-file-tidy
python -m file_tidy --help
```

## 快速开始

```bash
# 1. 预览（不会修改任何文件）
python -m file_tidy plan ~/Downloads

# 2. 确认无误后执行
python -m file_tidy organize ~/Downloads

# 3. 后悔了？一键撤销
python -m file_tidy undo ~/Downloads

# 4. 查找重复文件（递归）
python -m file_tidy dupes ~/Downloads -r

# 5. 整理重复文件：保留最旧的一份，其余移到 _duplicates/
python -m file_tidy dedupe ~/Downloads -r --dry-run
python -m file_tidy dedupe ~/Downloads -r --yes
```

`organize` / `dedupe` 默认会询问确认；加 `-y` 可跳过，适合脚本。

## 命令

| 命令 | 说明 |
| --- | --- |
| `plan <目录>` | 预览整理计划，`--json` 输出机器可读结果 |
| `organize <目录>` | 执行整理，写入撤销日志 |
| `undo <目录>` | 撤销最近一次整理，`--journal` 可指定日志 |
| `dupes <目录>` | 查找重复文件，`--json` 输出结果 |
| `dedupe <目录>` | 把重复副本移动到 `_duplicates/` |

通用参数：

```text
-r, --recursive        递归处理子目录
--include-hidden       包含隐藏文件（默认跳过）
--exclude PATTERN      排除匹配，可重复，如 --exclude "*.tmp"
--rules FILE           使用自定义规则 JSON
--min-size BYTES       重复检测时忽略更小的文件
--dry-run              dedupe 只预览
-y, --yes              跳过确认
```

示例：

```bash
python -m file_tidy plan . -r --exclude "*.tmp" --exclude "node_modules/*"
python -m file_tidy organize . --rules rules.example.json -y
python -m file_tidy dupes . -r --min-size 1024 --json > duplicates.json
```

## 分类规则

内置规则见 `file_tidy/core.py` 中的 `DEFAULT_RULES`。自定义规则是一个「分类 → 通配符数组」的 JSON：

```json
{
  "图片": ["*.jpg", "*.jpeg", "*.png", "*.webp"],
  "文档": ["*.pdf", "*.md", "*.txt", "*.docx"],
  "表格": ["*.xlsx", "*.csv"],
  "其他": ["*"]
}
```

- 规则按 JSON 中的顺序匹配，`其他: ["*"]` 应放在最后兜底。
- 未提供 `其他` 时会自动补上，但建议显式写出。
- 分类名就是生成的目标文件夹名，例如 `文档/`。

## 撤销是怎么实现的

每次执行前创建 `目标目录/.file_tidy/journal-时间戳.json`，每成功移动一个文件就追加一条记录（源路径、目标路径），因此中途失败也能恢复已移动的部分。

`undo` 会：

1. 按日志**逆序**把文件移回原位置；
2. 若原位置已被占用或目标文件不存在，则跳过并提示；
3. 删除本次产生的空分类目录（不删除非空目录）；
4. 在日志中标记 `undone_at`，防止重复撤销。

`.file_tidy/` 不会被当作待整理文件，也不会被重复检测扫描。

## 重复文件的判定与处理

1. 按文件大小分组，大小唯一的文件直接排除；
2. 对同大小文件计算 SHA-256，只有哈希一致才算重复；
3. `dedupe` 每组保留修改时间最早的一份，其余移动到 `_duplicates/`；
4. `_duplicates/` 在后续 `dupes` / `dedupe` 扫描中会被跳过，避免反复搬运；
5. 移动过程同样写日志，可用 `undo` 恢复。

建议先跑 `dupes` 人工确认，再执行 `dedupe --dry-run`，最后才真正移动。

## 测试

```bash
python -m unittest discover -s tests -v
```

覆盖分类、计划、重名冲突、隐藏文件、递归、排除规则、执行/撤销、重复检测、dedupe、CLI 端到端流程。

## 目录

```text
03-file-tidy/
├── file_tidy/
│   ├── __init__.py
│   ├── __main__.py
│   ├── core.py        # 分类、计划、执行、撤销、哈希
│   └── cli.py         # argparse 命令行
├── tests/
│   ├── test_core.py
│   └── test_cli.py
├── rules.example.json
└── README.md
```

## 已知边界

- 默认只整理目标目录第一层的文件，使用 `-r` 才会递归；递归时已在正确分类目录里的文件会被跳过。
- 符号链接会被跳过，避免误移动链接目标。
- `undo` 不会覆盖撤销时已经存在的同名文件，这类条目会列入跳过清单。
- 文件系统 API 无法覆盖极端情况（移动过程中被其他程序占用等），建议重要目录先备份。

## License

[MIT](../LICENSE)
