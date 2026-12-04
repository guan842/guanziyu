/* =========================================================
   Prompt Vault · 前端逻辑
   ========================================================= */

(function () {
  "use strict";

  const THEME_KEY = "prompt-vault:theme";

  const state = {
    prompts: [],
    meta: { total: 0, total_uses: 0, categories: [], tags: [] },
    filters: { q: "", category: "全部", tag: null },
    editingId: null,
    activePrompt: null
  };

  let loadSeq = 0;
  let searchTimer = null;
  let toastTimer = null;

  const $ = (id) => document.getElementById(id);

  /* ---------------- 基础工具 ---------------- */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function toast(message) {
    const box = $("toast");
    box.textContent = message;
    box.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove("is-visible"), 2400);
  }

  function getVariables(text) {
    const names = [];
    const regex = /\{\{\s*([^{}]+?)\s*\}\}/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      const name = match[1].trim();
      if (name && !names.includes(name)) names.push(name);
    }
    return names;
  }

  function renderPromptText(text, values) {
    return text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (whole, name) => {
      const key = name.trim();
      const value = values[key];
      return value !== undefined && value !== "" ? value : `{{${key}}}`;
    });
  }

  async function api(path, options = {}) {
    const init = { method: options.method || "GET", headers: {} };
    if (options.body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }
    const response = await fetch(path, init);
    let data = null;
    try {
      data = await response.json();
    } catch (err) {
      data = null;
    }
    if (!response.ok) {
      throw new Error((data && data.error) || `请求失败（${response.status}）`);
    }
    return data;
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    if (!ok) throw new Error("浏览器不支持自动复制");
  }

  /* ---------------- 主题 ---------------- */

  function loadTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (err) {
      /* 忽略 */
    }
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $("theme-btn").textContent = theme === "dark" ? "🌙" : "☀️";
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (err) {
      /* 忽略 */
    }
  }

  /* ---------------- 数据加载 ---------------- */

  async function loadAll() {
    const seq = ++loadSeq;
    const params = new URLSearchParams();
    if (state.filters.q) params.set("q", state.filters.q);
    if (state.filters.category !== "全部") params.set("category", state.filters.category);
    if (state.filters.tag) params.set("tag", state.filters.tag);

    try {
      const [list, meta] = await Promise.all([
        api("/api/prompts?" + params.toString()),
        api("/api/meta")
      ]);
      if (seq !== loadSeq) return;
      state.prompts = list.prompts;
      state.meta = meta;
      renderAll();
    } catch (err) {
      if (seq === loadSeq) toast(err.message || "加载失败");
    }
  }

  /* ---------------- 渲染 ---------------- */

  function renderAll() {
    renderSidebar();
    renderHeader();
    renderActiveFilters();
    renderGrid();
  }

  function renderSidebar() {
    $("stat-total").textContent = state.meta.total;
    $("stat-uses").textContent = state.meta.total_uses;

    const categoryList = $("category-list");
    categoryList.textContent = "";

    const allButton = el("button", "side-item", "全部");
    allButton.type = "button";
    if (state.filters.category === "全部") allButton.classList.add("is-active");
    const allCount = el("span", "side-count", state.meta.total);
    allButton.appendChild(allCount);
    allButton.addEventListener("click", () => {
      state.filters.category = "全部";
      loadAll();
    });
    categoryList.appendChild(allButton);

    state.meta.categories.forEach((category) => {
      const button = el("button", "side-item");
      button.type = "button";
      if (state.filters.category === category.name) button.classList.add("is-active");
      button.appendChild(el("span", "", category.name));
      button.appendChild(el("span", "side-count", category.count));
      button.addEventListener("click", () => {
        state.filters.category = category.name;
        loadAll();
      });
      categoryList.appendChild(button);
    });

    const tagList = $("tag-list");
    tagList.textContent = "";
    if (!state.meta.tags.length) {
      tagList.appendChild(el("span", "hint", "暂无标签"));
    }
    state.meta.tags.forEach((tag) => {
      const button = el("button", "tag", tag.name);
      button.type = "button";
      if (state.filters.tag === tag.name) button.classList.add("is-active");
      button.addEventListener("click", () => {
        state.filters.tag = state.filters.tag === tag.name ? null : tag.name;
        loadAll();
      });
      tagList.appendChild(button);
    });

    const datalist = $("category-options");
    datalist.textContent = "";
    state.meta.categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category.name;
      datalist.appendChild(option);
    });
  }

  function renderHeader() {
    const { category, q, tag } = state.filters;
    $("page-title").textContent = category === "全部" ? "全部提示词" : category;

    const filtered =
      q || category !== "全部" || tag
        ? `筛选结果 ${state.prompts.length} 条`
        : `${state.meta.total} 条 · ${state.meta.total_uses} 次使用`;
    $("filter-summary").textContent = filtered;
  }

  function renderActiveFilters() {
    const wrap = $("active-filters");
    wrap.textContent = "";

    const chips = [];
    if (state.filters.q) chips.push({ label: `搜索：${state.filters.q}`, clear: () => { state.filters.q = ""; $("search-input").value = ""; } });
    if (state.filters.category !== "全部") chips.push({ label: `分类：${state.filters.category}`, clear: () => { state.filters.category = "全部"; } });
    if (state.filters.tag) chips.push({ label: `标签：#${state.filters.tag}`, clear: () => { state.filters.tag = null; } });

    if (!chips.length) {
      wrap.hidden = true;
      return;
    }

    wrap.hidden = false;
    chips.forEach((item) => {
      const chip = el("span", "filter-chip", item.label);
      const close = el("button", "", "×");
      close.type = "button";
      close.setAttribute("aria-label", "移除该筛选");
      close.addEventListener("click", () => {
        clearTimeout(searchTimer);
        item.clear();
        loadAll();
      });
      chip.appendChild(close);
      wrap.appendChild(chip);
    });

    const clear = el("button", "clear-filters", "清除全部");
    clear.type = "button";
    clear.addEventListener("click", clearFilters);
    wrap.appendChild(clear);
  }

  function renderGrid() {
    const grid = $("grid");
    const empty = $("empty");
    grid.textContent = "";

    if (!state.prompts.length) {
      grid.hidden = true;
      empty.hidden = false;
      const hasFilters =
        state.filters.q || state.filters.category !== "全部" || state.filters.tag;
      $("empty-title").textContent = hasFilters ? "没有找到匹配的 Prompt" : "还没有 Prompt";
      $("empty-text").textContent = hasFilters
        ? "试试换个关键词，或者清除筛选条件。"
        : "把常用的提示词收进来，下次直接复制。";
      $("empty-action").textContent = hasFilters ? "清除筛选" : "新建第一条";
      return;
    }

    grid.hidden = false;
    empty.hidden = true;
    state.prompts.forEach((prompt) => grid.appendChild(createCard(prompt)));
  }

  function createCard(prompt) {
    const card = el("article", "card");

    const head = el("div", "card-head");
    head.appendChild(el("h3", "card-title", prompt.title));
    head.appendChild(el("span", "uses", `↻ ${prompt.uses}`));
    card.appendChild(head);

    card.appendChild(el("p", "preview", prompt.content));

    const meta = el("div", "card-meta");
    meta.appendChild(el("span", "pill category", prompt.category));
    const vars = getVariables(prompt.content);
    if (vars.length) {
      meta.appendChild(el("span", "pill var", `${vars.length} 个变量`));
    }
    card.appendChild(meta);

    if (prompt.tags.length) {
      const tags = el("div", "card-tags");
      prompt.tags.slice(0, 4).forEach((tag) => tags.appendChild(el("span", "tag", tag)));
      if (prompt.tags.length > 4) {
        tags.appendChild(el("span", "tag", `+${prompt.tags.length - 4}`));
      }
      card.appendChild(tags);
    }

    const actions = el("div", "card-actions");

    const useBtn = el("button", "btn btn-ghost", "使用 / 复制");
    useBtn.type = "button";
    useBtn.addEventListener("click", () => openUseModal(prompt));

    const editBtn = el("button", "icon-action", "✎");
    editBtn.type = "button";
    editBtn.title = "编辑";
    editBtn.setAttribute("aria-label", "编辑 " + prompt.title);
    editBtn.addEventListener("click", () => openEditor(prompt));

    const deleteBtn = el("button", "icon-action danger", "🗑");
    deleteBtn.type = "button";
    deleteBtn.title = "删除";
    deleteBtn.setAttribute("aria-label", "删除 " + prompt.title);
    deleteBtn.addEventListener("click", () => deletePrompt(prompt));

    actions.appendChild(useBtn);
    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);
    card.appendChild(actions);

    return card;
  }

  /* ---------------- 弹窗通用 ---------------- */

  function openModal(name) {
    document.querySelectorAll(".modal").forEach((modal) => {
      modal.hidden = modal.id !== name + "-modal";
    });
    document.body.classList.add("modal-open");
  }

  function closeModal(name) {
    const modal = $(name + "-modal");
    if (modal) modal.hidden = true;
    const anyOpen = [...document.querySelectorAll(".modal")].some((item) => !item.hidden);
    if (!anyOpen) document.body.classList.remove("modal-open");
  }

  /* ---------------- 编辑器 ---------------- */

  function openEditor(prompt) {
    state.editingId = prompt ? prompt.id : null;
    $("editor-title").textContent = prompt ? "编辑 Prompt" : "新建 Prompt";
    $("editor-id").value = prompt ? prompt.id : "";
    $("editor-name").value = prompt ? prompt.title : "";
    $("editor-category").value = prompt
      ? prompt.category
      : state.filters.category !== "全部"
        ? state.filters.category
        : "";
    $("editor-tags").value = prompt ? prompt.tags.join("，") : "";
    $("editor-content").value = prompt ? prompt.content : "";
    $("editor-error").hidden = true;
    $("editor-save").disabled = false;
    $("editor-save").textContent = "保存";
    openModal("editor");
    setTimeout(() => $("editor-name").focus(), 50);
  }

  function showEditorError(message) {
    const box = $("editor-error");
    box.textContent = message;
    box.hidden = false;
  }

  async function handleEditorSubmit(event) {
    event.preventDefault();

    const title = $("editor-name").value.trim();
    const content = $("editor-content").value.trim();

    if (!title) {
      showEditorError("标题不能为空");
      $("editor-name").focus();
      return;
    }
    if (!content) {
      showEditorError("内容不能为空");
      $("editor-content").focus();
      return;
    }

    const payload = {
      title,
      content,
      category: $("editor-category").value.trim() || "通用",
      tags: $("editor-tags").value.trim()
    };

    const saveBtn = $("editor-save");
    saveBtn.disabled = true;
    saveBtn.textContent = "保存中…";

    try {
      if (state.editingId) {
        await api(`/api/prompts/${state.editingId}`, { method: "PUT", body: payload });
        toast("已更新");
      } else {
        await api("/api/prompts", { method: "POST", body: payload });
        toast("已创建");
      }
      closeModal("editor");
      await loadAll();
    } catch (err) {
      showEditorError(err.message || "保存失败");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "保存";
    }
  }

  /* ---------------- 使用 / 变量填充 ---------------- */

  function openUseModal(prompt) {
    state.activePrompt = prompt;
    $("use-title").textContent = prompt.title;
    $("use-preview").value = prompt.content;

    const varsWrap = $("use-vars");
    varsWrap.textContent = "";
    const vars = getVariables(prompt.content);

    vars.forEach((name) => {
      const label = el("label", "field");
      label.appendChild(el("span", "", `{{${name}}}`));
      const input = document.createElement("input");
      input.type = "text";
      input.dataset.var = name;
      input.placeholder = `填写 ${name}…`;
      input.autocomplete = "off";
      input.addEventListener("input", updateUsePreview);
      label.appendChild(input);
      varsWrap.appendChild(label);
    });

    $("use-hint").textContent = vars.length
      ? `${vars.length} 个变量待填写，留空则保留占位符`
      : "没有变量，直接复制即可";

    openModal("use");
    const firstInput = varsWrap.querySelector("input");
    setTimeout(() => (firstInput || $("copy-btn")).focus(), 60);
  }

  function updateUsePreview() {
    const values = {};
    document.querySelectorAll("#use-vars input[data-var]").forEach((input) => {
      values[input.dataset.var] = input.value;
    });
    $("use-preview").value = renderPromptText(state.activePrompt.content, values);
  }

  async function copyActivePrompt() {
    const prompt = state.activePrompt;
    if (!prompt) return;

    const values = {};
    let missing = 0;
    document.querySelectorAll("#use-vars input[data-var]").forEach((input) => {
      values[input.dataset.var] = input.value;
      if (!input.value.trim()) missing += 1;
    });

    const text = renderPromptText(prompt.content, values);

    try {
      await copyText(text);
    } catch (err) {
      toast(err.message || "复制失败，请手动选择文本");
      return;
    }

    try {
      const updated = await api(`/api/prompts/${prompt.id}/use`, { method: "POST" });
      const index = state.prompts.findIndex((item) => item.id === prompt.id);
      if (index !== -1) state.prompts[index] = updated;
      const meta = state.meta;
      if (meta) meta.total_uses += 1;
      renderAll();
    } catch (err) {
      /* 使用次数统计失败不影响复制 */
    }

    closeModal("use");
    toast(missing ? `已复制（还有 ${missing} 个变量未填写）` : "已复制，去粘贴吧");
  }

  /* ---------------- 删除 / 导入 / 导出 ---------------- */

  async function deletePrompt(prompt) {
    if (!window.confirm(`确定删除「${prompt.title}」吗？此操作不可撤销。`)) return;
    try {
      await api(`/api/prompts/${prompt.id}`, { method: "DELETE" });
      toast("已删除");
      await loadAll();
    } catch (err) {
      toast(err.message || "删除失败");
    }
  }

  async function handleImportFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    if (!file) return;

    try {
      const raw = await file.text();
      const data = JSON.parse(raw);
      const items = Array.isArray(data) ? data : data && data.prompts;
      if (!Array.isArray(items)) {
        throw new Error("JSON 中需要包含 prompts 数组");
      }
      const result = await api("/api/import", { method: "POST", body: { prompts: items } });
      toast(`导入完成：新增 ${result.imported} 条，跳过 ${result.skipped} 条`);
      await loadAll();
    } catch (err) {
      toast(err.message || "导入失败，请检查 JSON 格式");
    } finally {
      input.value = "";
    }
  }

  async function exportPrompts() {
    try {
      const data = await api("/api/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `prompt-vault-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`已导出 ${data.prompts.length} 条 Prompt`);
    } catch (err) {
      toast(err.message || "导出失败");
    }
  }

  /* ---------------- 筛选 ---------------- */

  function clearFilters() {
    clearTimeout(searchTimer);
    state.filters = { q: "", category: "全部", tag: null };
    $("search-input").value = "";
    loadAll();
  }

  /* ---------------- 事件绑定 ---------------- */

  function bindEvents() {
    $("new-prompt").addEventListener("click", () => openEditor(null));
    $("editor-form").addEventListener("submit", handleEditorSubmit);
    $("copy-btn").addEventListener("click", copyActivePrompt);
    $("export-btn").addEventListener("click", exportPrompts);
    $("import-btn").addEventListener("click", () => $("import-file").click());
    $("import-file").addEventListener("change", handleImportFile);

    $("theme-btn").addEventListener("click", () => {
      applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    });

    $("search-input").addEventListener("input", (event) => {
      const value = event.target.value.trim();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.filters.q = value;
        loadAll();
      }, 250);
    });

    $("empty-action").addEventListener("click", () => {
      const hasFilters =
        state.filters.q || state.filters.category !== "全部" || state.filters.tag;
      if (hasFilters) clearFilters();
      else openEditor(null);
    });

    document.querySelectorAll("[data-close]").forEach((button) => {
      button.addEventListener("click", () => closeModal(button.dataset.close));
    });

    // 移动端侧边栏
    const sidebar = $("sidebar");
    const backdrop = $("sidebar-backdrop");
    const closeSidebar = () => {
      sidebar.classList.remove("is-open");
      backdrop.hidden = true;
    };

    $("menu-btn").addEventListener("click", () => {
      sidebar.classList.toggle("is-open");
      backdrop.hidden = !sidebar.classList.contains("is-open");
    });
    backdrop.addEventListener("click", closeSidebar);

    document.addEventListener("keydown", (event) => {
      const tag = (event.target.tagName || "").toLowerCase();
      const typing = tag === "input" || tag === "textarea" || tag === "select";

      if (event.key === "Escape") {
        closeModal("editor");
        closeModal("use");
        closeSidebar();
        return;
      }

      if (event.key === "/" && !typing) {
        event.preventDefault();
        $("search-input").focus();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        if (!$("editor-modal").hidden) {
          event.preventDefault();
          $("editor-form").requestSubmit();
        }
      }
    });
  }

  /* ---------------- 启动 ---------------- */

  function init() {
    applyTheme(loadTheme());
    bindEvents();
    loadAll();
  }

  init();
})();
