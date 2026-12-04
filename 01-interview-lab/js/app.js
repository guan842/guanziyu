/* =========================================================
   Interview Lab · 应用逻辑
   原生 JavaScript，无依赖
   ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "interview-lab:progress";
  const THEME_KEY = "interview-lab:theme";
  const LETTERS = ["A", "B", "C", "D", "E", "F"];

  const state = {
    view: "practice",
    practiceCategory: "全部",
    onlyUnmastered: false,
    practiceQueue: [],
    practiceIndex: 0,
    revealed: false,
    quiz: null
  };

  let progress = loadProgress();
  let toastTimer = null;

  /* ---------------- 存储 ---------------- */

  function loadProgress() {
    const fallback = {
      mastered: {},
      bestScore: null,
      answered: 0,
      correct: 0
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const data = JSON.parse(raw);
      return {
        mastered: data && typeof data.mastered === "object" ? data.mastered : {},
        bestScore: data && data.bestScore ? data.bestScore : null,
        answered: Number(data && data.answered) || 0,
        correct: Number(data && data.correct) || 0
      };
    } catch (err) {
      console.warn("读取进度失败，使用初始状态", err);
      return fallback;
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (err) {
      console.warn("保存进度失败", err);
    }
  }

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
    const btn = document.getElementById("theme-toggle");
    if (btn) btn.textContent = theme === "dark" ? "🌙" : "☀️";
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (err) {
      /* 忽略 */
    }
  }

  /* ---------------- 工具 ---------------- */

  const $ = (id) => document.getElementById(id);

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function categories() {
    return [...new Set(QUESTION_BANK.map((q) => q.category))];
  }

  function difficultyList() {
    return [...new Set(QUESTION_BANK.map((q) => q.difficulty))];
  }

  function masteryCount() {
    return QUESTION_BANK.filter((q) => progress.mastered[q.id]).length;
  }

  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2200);
  }

  function createBadge(text, extraClass) {
    const span = document.createElement("span");
    span.className = "badge" + (extraClass ? " " + extraClass : "");
    span.textContent = text;
    return span;
  }

  function fillBadges(container, question) {
    container.textContent = "";
    container.appendChild(createBadge(question.category, "cat"));
    container.appendChild(createBadge(question.difficulty, "diff-" + question.difficulty));
    container.appendChild(createBadge(question.type === "choice" ? "选择题" : "问答题"));
    if (progress.mastered[question.id]) {
      container.appendChild(createBadge("已掌握 ✓"));
    }
  }

  /* ---------------- 视图切换 ---------------- */

  function switchView(view) {
    state.view = view;
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.classList.toggle("is-active", tab.dataset.view === view);
    });
    document.querySelectorAll(".view").forEach((section) => {
      section.classList.toggle("is-active", section.id === "view-" + view);
    });

    if (view === "bank") renderBank();
    if (view === "practice") renderPractice();
    if (view === "quiz") {
      // 如果测验进行中，保持现状；否则显示设置页
      if (!state.quiz) showQuizSetup();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- 练习 ---------------- */

  function buildCategoryChips() {
    const wrap = $("practice-categories");
    wrap.textContent = "";
    ["全部", ...categories()].forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (state.practiceCategory === cat ? " is-active" : "");
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        state.practiceCategory = cat;
        buildCategoryChips();
        rebuildPracticeQueue();
      });
      wrap.appendChild(btn);
    });
  }

  function practicePool() {
    let pool = QUESTION_BANK.filter(
      (q) => state.practiceCategory === "全部" || q.category === state.practiceCategory
    );
    if (state.onlyUnmastered) {
      pool = pool.filter((q) => !progress.mastered[q.id]);
    }
    return pool;
  }

  function rebuildPracticeQueue() {
    state.practiceQueue = shuffle(practicePool());
    state.practiceIndex = 0;
    state.revealed = false;
    renderPractice();
  }

  function renderPractice() {
    const question = state.practiceQueue[state.practiceIndex];
    const card = $("practice-card");
    const answerBox = $("practice-answer");
    const emptyBox = $("practice-empty");
    const questionEl = $("practice-question");
    const hintEl = $("practice-hint");
    const actions = card.querySelector(".card-actions");
    const badges = $("practice-badges");
    const counter = $("practice-counter");

    if (!question) {
      questionEl.hidden = true;
      hintEl.hidden = true;
      actions.hidden = true;
      answerBox.hidden = true;
      badges.hidden = true;
      counter.hidden = true;
      emptyBox.hidden = false;

      $("practice-empty-text").textContent = state.onlyUnmastered
        ? "这个分类的题目都已经掌握了，去测验里检验一下吧。"
        : "当前筛选下没有题目。";

      $("practice-progress").textContent = "";
      return;
    }

    questionEl.hidden = false;
    hintEl.hidden = false;
    actions.hidden = false;
    badges.hidden = false;
    counter.hidden = false;
    emptyBox.hidden = true;

    fillBadges(badges, question);
    counter.textContent = `第 ${state.practiceIndex + 1} / ${state.practiceQueue.length} 题`;
    questionEl.textContent = question.question;
    hintEl.textContent = "";
    (question.tags || []).forEach((tag) => {
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = tag;
      hintEl.appendChild(span);
    });

    $("practice-answer-text").textContent =
      question.type === "choice"
        ? `${LETTERS[question.answer]}. ${question.options[question.answer]}`
        : question.answer;
    $("practice-explanation").textContent = question.explanation || "暂无补充解析。";

    answerBox.hidden = !state.revealed;
    $("reveal-btn").textContent = state.revealed ? "收起答案" : "显示答案";
    $("master-btn").disabled = Boolean(progress.mastered[question.id]);
    $("master-btn").textContent = progress.mastered[question.id] ? "已掌握 ✓" : "已掌握";

    updateStats();
    updatePracticeProgress();
  }

  function updatePracticeProgress() {
    const pool = practicePool();
    const masteredInPool = pool.filter((q) => progress.mastered[q.id]).length;
    const total = QUESTION_BANK.length;
    const mastered = masteryCount();
    const percent = total ? Math.round((mastered / total) * 100) : 0;
    $("practice-progress").textContent =
      `当前筛选 ${pool.length} 题 · 已掌握 ${masteredInPool} / ${pool.length} · 全库进度 ${percent}%`;
  }

  function nextPractice() {
    if (!state.practiceQueue.length) return;
    state.practiceIndex = (state.practiceIndex + 1) % state.practiceQueue.length;
    state.revealed = false;
    renderPractice();
  }

  function removeFromPracticeQueue(id) {
    state.practiceQueue = state.practiceQueue.filter((q) => q.id !== id);
    if (state.practiceIndex >= state.practiceQueue.length) {
      state.practiceIndex = 0;
    }
    state.revealed = false;
    renderPractice();
  }

  function updateStats() {
    const mastered = masteryCount();
    $("stat-total").textContent = QUESTION_BANK.length;
    $("stat-mastered").textContent = mastered;
    $("header-mastered").textContent = mastered;

    if (progress.bestScore) {
      $("stat-best").textContent = progress.bestScore.percent + "%";
      $("quiz-best").textContent =
        `${progress.bestScore.score} / ${progress.bestScore.total}（${progress.bestScore.percent}%）`;
    } else {
      $("stat-best").textContent = "--";
      $("quiz-best").textContent = "--";
    }
  }

  /* ---------------- 测验 ---------------- */

  function populateSelect(select, values, labelAll) {
    select.textContent = "";
    if (labelAll) {
      const opt = document.createElement("option");
      opt.value = "全部";
      opt.textContent = labelAll;
      select.appendChild(opt);
    }
    values.forEach((value) => {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = value;
      select.appendChild(opt);
    });
  }

  function showQuizSetup() {
    state.quiz = null;
    $("quiz-setup").hidden = false;
    $("quiz-play").hidden = true;
    $("quiz-result").hidden = true;
  }

  function startQuiz() {
    const category = $("quiz-category").value || "全部";
    const requested = Number($("quiz-count").value) || 10;

    let pool = QUESTION_BANK.filter(
      (q) => q.type === "choice" && (category === "全部" || q.category === category)
    );

    if (!pool.length) {
      toast("这个分类暂时没有选择题");
      return;
    }

    if (pool.length < requested) {
      toast(`该分类只有 ${pool.length} 道选择题，已按 ${pool.length} 题开始`);
    }

    const questions = shuffle(pool).slice(0, Math.min(requested, pool.length));
    state.quiz = {
      questions,
      index: 0,
      score: 0,
      answers: [],
      answered: false
    };

    $("quiz-setup").hidden = true;
    $("quiz-result").hidden = true;
    $("quiz-play").hidden = false;
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const quiz = state.quiz;
    if (!quiz) return;

    const question = quiz.questions[quiz.index];
    const total = quiz.questions.length;

    $("quiz-progress-text").textContent = `第 ${quiz.index + 1} / ${total} 题`;
    $("quiz-progress-bar").style.width = `${(quiz.index / total) * 100}%`;
    $("quiz-score-live").textContent = `得分 ${quiz.score}`;

    fillBadges($("quiz-badges"), question);
    $("quiz-question").textContent = question.question;

    const optionsWrap = $("quiz-options");
    optionsWrap.textContent = "";
    question.options.forEach((text, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option";
      btn.dataset.index = String(index);

      const key = document.createElement("span");
      key.className = "option-key";
      key.textContent = LETTERS[index];

      const label = document.createElement("span");
      label.className = "option-text";
      label.textContent = text;

      btn.appendChild(key);
      btn.appendChild(label);
      btn.addEventListener("click", () => answerQuiz(index));
      optionsWrap.appendChild(btn);
    });

    $("quiz-feedback").hidden = true;
    $("quiz-next").hidden = true;
    $("quiz-next").textContent = quiz.index === total - 1 ? "查看结果" : "下一题";
    quiz.answered = false;
  }

  function answerQuiz(selected) {
    const quiz = state.quiz;
    if (!quiz || quiz.answered) return;

    const question = quiz.questions[quiz.index];
    const correct = selected === question.answer;
    quiz.answered = true;

    if (correct) quiz.score += 1;

    quiz.answers.push({
      question,
      selected,
      correct
    });

    document.querySelectorAll("#quiz-options .option").forEach((btn) => {
      const index = Number(btn.dataset.index);
      btn.disabled = true;
      if (index === question.answer) btn.classList.add("is-correct");
      else if (index === selected) btn.classList.add("is-wrong");
      else btn.classList.add("is-dimmed");
    });

    const feedback = $("quiz-feedback");
    const title = $("quiz-feedback-title");
    title.textContent = correct
      ? "回答正确 ✓"
      : `回答错误 ✕ 正确答案是 ${LETTERS[question.answer]}`;
    title.className = "feedback-title " + (correct ? "ok" : "bad");
    $("quiz-explanation").textContent =
      (question.type === "choice"
        ? `${LETTERS[question.answer]}. ${question.options[question.answer]}\n`
        : "") + (question.explanation || "暂无解析。");
    feedback.hidden = false;

    $("quiz-next").hidden = false;
    $("quiz-score-live").textContent = `得分 ${quiz.score}`;
  }

  function nextQuizQuestion() {
    const quiz = state.quiz;
    if (!quiz) return;

    if (quiz.index >= quiz.questions.length - 1) {
      finishQuiz();
      return;
    }

    quiz.index += 1;
    renderQuizQuestion();
  }

  function finishQuiz() {
    const quiz = state.quiz;
    if (!quiz) return;

    const total = quiz.questions.length;
    const score = quiz.score;
    const percent = Math.round((score / total) * 100);

    progress.answered += total;
    progress.correct += score;
    if (!progress.bestScore || percent > progress.bestScore.percent) {
      progress.bestScore = { score, total, percent };
    }
    saveProgress();
    updateStats();

    $("quiz-play").hidden = true;
    $("quiz-setup").hidden = true;
    $("quiz-result").hidden = false;

    const ring = $("result-score");
    ring.textContent = percent + "%";
    ring.style.background =
      "radial-gradient(circle at center, var(--panel-solid) 58%, transparent 59%)," +
      `conic-gradient(var(--accent) 0 ${percent}%, var(--accent-2) ${percent}% ${
        Math.min(100, percent + 12)
      }%, var(--border) ${Math.min(100, percent + 12)}% 100%)`;

    let title = "别慌，错题就是复习清单";
    if (percent >= 90) title = "稳了，面试官都怕你";
    else if (percent >= 70) title = "不错，再补几个知识漏洞";
    else if (percent >= 50) title = "基础还行，继续加练";

    $("result-title").textContent = title;
    $("result-sub").textContent = `答对 ${score} / ${total} 题，正确率 ${percent}%。历史最佳：${
      progress.bestScore ? progress.bestScore.percent + "%" : "--"
    }`;

    const review = $("result-review");
    review.textContent = "";
    quiz.answers.forEach(({ question, selected, correct }, index) => {
      const item = document.createElement("div");
      item.className = "review-item";

      const h3 = document.createElement("h3");
      h3.textContent = `${index + 1}. ${question.question.replace(/\n+/g, " ")}`;

      const status = document.createElement("p");
      status.className = correct ? "ok" : "bad";
      status.textContent = correct
        ? "✓ 回答正确"
        : `✕ 你选了 ${LETTERS[selected]}，正确答案是 ${LETTERS[question.answer]}`;

      const answer = document.createElement("p");
      answer.textContent =
        `${LETTERS[question.answer]}. ${question.options[question.answer]}`;

      item.appendChild(h3);
      item.appendChild(status);
      item.appendChild(answer);
      review.appendChild(item);
    });
  }

  /* ---------------- 题库 ---------------- */

  function renderBank() {
    const keyword = $("bank-search").value.trim().toLowerCase();
    const category = $("bank-category").value || "全部";
    const difficulty = $("bank-difficulty").value || "全部";

    const filtered = QUESTION_BANK.filter((q) => {
      if (category !== "全部" && q.category !== category) return false;
      if (difficulty !== "全部" && q.difficulty !== difficulty) return false;
      if (!keyword) return true;

      const haystack = [
        q.question,
        q.type === "choice" ? q.options.join(" ") : q.answer,
        q.explanation,
        (q.tags || []).join(" ")
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(keyword);
    });

    const list = $("bank-list");
    list.textContent = "";
    $("bank-count").textContent = String(filtered.length);
    $("bank-empty").hidden = filtered.length > 0;

    filtered.forEach((q) => {
      const details = document.createElement("details");
      details.className = "bank-item";

      const summary = document.createElement("summary");

      const badges = document.createElement("span");
      badges.className = "q-badges";
      badges.appendChild(createBadge(q.category, "cat"));
      badges.appendChild(createBadge(q.difficulty, "diff-" + q.difficulty));

      const title = document.createElement("span");
      title.className = "q-title";
      title.textContent = q.question.replace(/\n+/g, " ");

      summary.appendChild(badges);
      summary.appendChild(title);

      const body = document.createElement("div");
      body.className = "bank-body";

      const answerLabel = document.createElement("p");
      answerLabel.className = "answer-label";
      answerLabel.textContent = "参考答案";

      const answer = document.createElement("p");
      answer.className = "answer-content";
      answer.textContent =
        q.type === "choice" ? `${LETTERS[q.answer]}. ${q.options[q.answer]}` : q.answer;

      const explanationLabel = document.createElement("p");
      explanationLabel.className = "answer-label";
      explanationLabel.textContent = "解析 / 补充";

      const explanation = document.createElement("p");
      explanation.className = "answer-content muted";
      explanation.textContent = q.explanation || "暂无补充解析。";

      const tags = document.createElement("p");
      tags.className = "hint";
      (q.tags || []).forEach((tag) => {
        const span = document.createElement("span");
        span.className = "tag";
        span.textContent = tag;
        tags.appendChild(span);
      });

      body.appendChild(answerLabel);
      body.appendChild(answer);
      body.appendChild(explanationLabel);
      body.appendChild(explanation);
      if ((q.tags || []).length) body.appendChild(tags);

      details.appendChild(summary);
      details.appendChild(body);
      list.appendChild(details);
    });
  }

  /* ---------------- 初始化 ---------------- */

  function bindEvents() {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.addEventListener("click", () => switchView(tab.dataset.view));
    });

    $("theme-toggle").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(next);
    });

    $("reveal-btn").addEventListener("click", () => {
      state.revealed = !state.revealed;
      renderPractice();
    });

    $("next-btn").addEventListener("click", nextPractice);

    $("only-unmastered").addEventListener("change", (event) => {
      state.onlyUnmastered = event.target.checked;
      rebuildPracticeQueue();
    });

    $("master-btn").addEventListener("click", () => {
      const question = state.practiceQueue[state.practiceIndex];
      if (!question || progress.mastered[question.id]) return;
      progress.mastered[question.id] = Date.now();
      saveProgress();
      toast("已掌握，继续保持");
      if (state.onlyUnmastered) removeFromPracticeQueue(question.id);
      else nextPractice();
      updateStats();
      updatePracticeProgress();
    });

    $("review-btn").addEventListener("click", () => {
      const question = state.practiceQueue[state.practiceIndex];
      if (!question) return;
      if (progress.mastered[question.id]) {
        delete progress.mastered[question.id];
        saveProgress();
      }
      toast("已加入复习清单");
      nextPractice();
      updateStats();
    });

    $("reset-filter").addEventListener("click", () => {
      state.practiceCategory = "全部";
      state.onlyUnmastered = false;
      $("only-unmastered").checked = false;
      buildCategoryChips();
      rebuildPracticeQueue();
    });

    $("quiz-start").addEventListener("click", startQuiz);
    $("quiz-next").addEventListener("click", nextQuizQuestion);
    $("quiz-restart").addEventListener("click", startQuiz);
    $("quiz-back").addEventListener("click", showQuizSetup);
    $("quiz-quit").addEventListener("click", () => {
      if (!state.quiz) {
        showQuizSetup();
        return;
      }
      if (window.confirm("确定结束本次测验吗？本次成绩不会保存。")) {
        showQuizSetup();
      }
    });

    $("bank-search").addEventListener("input", renderBank);
    $("bank-category").addEventListener("change", renderBank);
    $("bank-difficulty").addEventListener("change", renderBank);

    document.addEventListener("keydown", (event) => {
      const target = event.target;
      if (
        target.closest &&
        target.closest("input, select, textarea, button, a, [contenteditable='true']")
      ) {
        return;
      }
      if (state.view !== "practice" || !state.practiceQueue.length) return;

      if (event.code === "Space") {
        event.preventDefault();
        state.revealed = !state.revealed;
        renderPractice();
      } else if (event.key === "ArrowRight") {
        nextPractice();
      }
    });
  }

  function init() {
    applyTheme(loadTheme());

    buildCategoryChips();

    populateSelect($("quiz-category"), categories(), "全部分类");
    populateSelect($("bank-category"), categories(), "全部分类");
    populateSelect($("bank-difficulty"), difficultyList(), "全部难度");

    bindEvents();
    updateStats();
    rebuildPracticeQueue();
    showQuizSetup();
  }

  init();
})();
