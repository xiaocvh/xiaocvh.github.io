/* Python 3 新语法学习手册 · 交互逻辑（纯原生 JS，无外部依赖） */
(function () {
  "use strict";

  const DATA = window.HANDBOOK_DATA;
  const ALL = DATA.lessons;
  const BY_ID = Object.fromEntries(ALL.map((l) => [l.id, l]));
  const KEY = "py3-handbook-state-v1";

  const state = Object.assign(
    { learned: [], fav: [], theme: "light", filter: "all", query: "" },
    (() => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } })()
  );
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  }

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let activeTab = "home";
  let currentId = null;
  let detailHistory = false;

  /* ---------- 轻量 Python 语法高亮 ---------- */
  const PY_KW = /\b(def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|try|except|except\*|finally|raise|with|as|from|import|lazy|yield|async|await|match|case|assert|pass|lambda|global|nonlocal|del|type)\b/;
  const PY_BI = /\b(print|len|range|list|dict|set|tuple|str|int|float|bool|isinstance|super|object|sum|next|hasattr|repr|enumerate|zip)\b/;
  const TOKEN = /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|[frtbFRBT]{0,2}"(?:\\.|[^"\\])*"|[frtbFRBT]{0,2}'(?:\\.|[^'\\])*')|(@[\w.]+)|\b(\d+(?:_\d+)*(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b/g;

  function highlightPy(code) {
    let out = "";
    let last = 0;
    for (const m of code.matchAll(TOKEN)) {
      out += esc(code.slice(last, m.index));
      last = m.index + m[0].length;
      const [full, comment, str, deco, num, word] = m;
      if (comment) out += `<span class="tk-com">${esc(comment)}</span>`;
      else if (str) out += `<span class="tk-str">${esc(str)}</span>`;
      else if (deco) out += `<span class="tk-dec">${esc(deco)}</span>`;
      else if (num) out += `<span class="tk-num">${esc(num)}</span>`;
      else if (word && PY_KW.test(word)) out += `<span class="tk-kw">${esc(word)}</span>`;
      else if (word && PY_BI.test(word)) out += `<span class="tk-bi">${esc(word)}</span>`;
      else if (word && code.slice(m.index + word.length, m.index + word.length + 1) === "(") out += `<span class="tk-fn">${esc(word)}</span>`;
      else out += esc(full);
    }
    return out + esc(code.slice(last));
  }

  /* ---------- 工具 ---------- */
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 1700);
  }
  function isLearned(id) { return state.learned.includes(id); }
  function isFav(id) { return state.fav.includes(id); }
  function toggleLearned(id) {
    const i = state.learned.indexOf(id);
    if (i >= 0) state.learned.splice(i, 1); else state.learned.push(id);
    save(); renderAll(); updateDetailButtons();
    toast(i >= 0 ? "已取消已学标记" : "赞！又学会一课 ✨");
  }
  function toggleFav(id) {
    const i = state.fav.indexOf(id);
    if (i >= 0) state.fav.splice(i, 1); else state.fav.push(id);
    save(); renderAll(); updateDetailButtons();
    toast(i >= 0 ? "已取消收藏" : "已加入收藏 ⭐");
  }

  function matchesFilter(l) {
    const f = state.filter;
    if (f === "all") return true;
    if (f === "basics") return l.chapter === "basics";
    if (f === "libs") return l.chapter === "libs";
    if (f === "3.15") return l.version.includes("3.15");
    if (f === "3.14") return l.version.includes("3.14");
    if (f === "modern") return l.chapter === "modern";
    if (f === "core") return l.chapter === "core";
    return true;
  }
  function matchesQuery(l, q) {
    if (!q) return true;
    const hay = [l.title, l.subtitle, l.summary, l.version, l.pep, l.tags.join(" "), l.code].join(" ").toLowerCase();
    return q.split(/\s+/).every((tok) => hay.includes(tok));
  }
  function visibleLessons() {
    const q = state.query.trim().toLowerCase();
    return ALL.filter((l) => matchesFilter(l) && matchesQuery(l, q));
  }

  /* ---------- 渲染课程卡 ---------- */
  function cardHtml(l) {
    const hot = l.version.includes("3.15") || l.version.includes("3.14");
    return `<article class="lesson-card" data-open="${l.id}">
      <img class="lesson-thumb" src="${l.image}" alt="${esc(l.title)}插画" loading="lazy">
      <div class="lesson-body">
        <div class="lesson-title-row">
          <span class="lesson-title">${esc(l.title)}</span>
          <span class="ver ${hot ? "hot" : ""}">${esc(l.version)}</span>
        </div>
        <div class="lesson-sum">${esc(l.summary)}</div>
        <div class="lesson-meta"><span>${esc(l.pep || "Python 3")}</span>${isLearned(l.id) ? '<span class="done-mark">✓ 已学</span>' : ""}</div>
      </div>
      <div class="lesson-actions">
        <button class="fav-btn ${isFav(l.id) ? "on" : ""}" data-fav="${l.id}" aria-label="收藏">${isFav(l.id) ? "★" : "☆"}</button>
        <span class="learn-dot ${isLearned(l.id) ? "on" : ""}">${isLearned(l.id) ? "✓" : ""}</span>
      </div>
    </article>`;
  }

  function renderFilters() {
    const chips = [
      ["all", `全部 ${ALL.length}`],
      ["basics", "基础语法"],
      ["libs", "常用库"],
      ["3.15", "3.15 新特性"],
      ["3.14", "3.14 新特性"],
      ["modern", "3.10–3.13"],
      ["core", "核心功底"]
    ];
    $("filterRow").innerHTML = chips.map(([k, name]) =>
      `<button class="chip ${state.filter === k ? "active" : ""}" data-filter="${k}">${name}</button>`
    ).join("");
  }

  function renderHome() {
    const list = visibleLessons();
    const q = state.query.trim();
    if (!list.length) {
      $("lessonList").innerHTML = `<div class="empty"><div class="e-ico">🔎</div>没有找到「${esc(q || state.filter)}」相关的知识点<br>换个关键词试试吧</div>`;
      return;
    }
    let html = "";
    for (const ch of DATA.chapters) {
      const items = list.filter((l) => l.chapter === ch.id);
      if (!items.length) continue;
      html += `<div class="chapter-block">
        <div class="chapter-head">
          <span class="ch-ico">${ch.icon}</span><h2>${esc(ch.name)}</h2>
          ${ch.badge ? `<span class="ch-badge">${ch.badge}</span>` : ""}
          <span class="ch-desc">${esc(ch.desc)}</span>
        </div>
        <div class="lesson-list">${items.map(cardHtml).join("")}</div>
      </div>`;
    }
    $("lessonList").innerHTML = html;
  }

  function renderFavorites() {
    const items = ALL.filter((l) => isFav(l.id));
    $("favCount").textContent = `${items.length} 课`;
    $("favList").innerHTML = items.length
      ? `<div class="lesson-list">${items.map(cardHtml).join("")}</div>`
      : `<div class="empty"><div class="e-ico">⭐</div>还没有收藏<br>点课程卡片右侧的星星就能收进来</div>`;
  }

  function renderProgress() {
    const done = state.learned.length;
    const pct = Math.round((done / ALL.length) * 100);
    $("statDone").textContent = done;
    $("statFill").style.width = pct + "%";
    $("statHint").textContent = done === ALL.length
      ? "全部通关！Python 新语法已经拿捏 🎉"
      : done === 0 ? "从「最新语法」开始，每天吃掉一课" : `已完成 ${pct}%，继续保持～`;
    $("heroProgressFill").style.width = pct + "%";
    $("heroProgressText").textContent = `已学 ${done} / ${ALL.length}`;
    $("heroProgressPct").textContent = pct + "%";

    $("chapterStats").innerHTML = DATA.chapters.map((ch) => {
      const items = ALL.filter((l) => l.chapter === ch.id);
      const d = items.filter((l) => isLearned(l.id)).length;
      const p = Math.round((d / items.length) * 100);
      return `<div class="chapter-stat">
        <div class="cs-row"><span>${ch.icon} ${esc(ch.name)}</span><span class="muted">${d}/${items.length}</span></div>
        <div class="progress-track"><div class="progress-fill" style="width:${p}%"></div></div>
      </div>`;
    }).join("");

    const versions = [
      ["3.15", "lazy import、推导式解包、frozendict、sentinel、TypedDict extra_items"],
      ["3.14", "t-string、except 免括号、finally 警告、注解惰性求值"],
      ["3.13", "@deprecated（含在 Self / @override 一课）"],
      ["3.12", "f-string 升级、泛型新语法、type 语句、@override"],
      ["3.11", "ExceptionGroup / except*、TaskGroup、Self"],
      ["3.10", "match/case、联合类型 |、dataclass(slots=True)"]
    ];
    $("versionTimeline").innerHTML = versions.map(([v, desc]) =>
      `<div class="tl-item"><span class="tl-ver">${v}</span><span class="tl-desc">${esc(desc)}</span></div>`
    ).join("");
  }

  function renderAll() {
    renderFilters();
    $("heroCount").textContent = ALL.length;
    $("statTotal").textContent = ALL.length;
    renderHome();
    renderFavorites();
    renderProgress();
  }

  /* ---------- 详情 ---------- */
  function openLesson(id, push) {
    const l = BY_ID[id];
    if (!l) return;
    currentId = id;
    const idx = ALL.indexOf(l);
    $("detailBarTitle").textContent = `${idx + 1} / ${ALL.length}`;
    const hot = l.version.includes("3.15") || l.version.includes("3.14");
    $("detailScroll").innerHTML = `
      <img class="detail-art" src="${l.image}" alt="${esc(l.title)}配图">
      <h1 class="detail-title">${esc(l.title)}</h1>
      <p class="detail-sub">${esc(l.subtitle)}</p>
      <div class="tag-row">
        <span class="ver ${hot ? "hot" : ""}">Python ${esc(l.version)}</span>
        ${l.pep ? `<span class="tag pep">${esc(l.pep)}</span>` : ""}
        ${l.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}
      </div>
      <div class="summary-box">${esc(l.summary)}</div>

      <div class="block-title">🖼️ 一句话理解</div>
      <p class="intro-text">${esc(l.intro)}</p>

      <div class="block-title">💻 代码示例</div>
      <div class="code-card">
        <div class="code-bar">
          <span class="code-dots"><i></i><i></i><i></i></span>
          <button class="copy-btn" id="copyCode">复制代码</button>
        </div>
        <pre><code>${highlightPy(l.code)}</code></pre>
      </div>
      ${l.output ? `<div class="output-box"><b>预期输出</b>${esc(l.output)}</div>` : ""}

      <div class="block-title">📌 关键要点</div>
      <ul class="points-list">${l.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>

      <div class="pitfall"><b>⚠️ 易错点</b>${esc(l.pitfall)}</div>
      ${l.practice ? `<div class="practice"><b>✏️ 动手试一试</b>${esc(l.practice)}</div>` : ""}
      <div style="height:18px"></div>
    `;
    $("detailScroll").scrollTop = 0;
    updateDetailButtons();
    $("detail").hidden = false;
    requestAnimationFrame(() => $("detail").classList.add("open"));
    $("copyCode").addEventListener("click", async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(l.code);
        else {
          const ta = document.createElement("textarea");
          ta.value = l.code; document.body.appendChild(ta); ta.select();
          document.execCommand("copy"); ta.remove();
        }
        toast("代码已复制 📋");
      } catch { toast("复制失败，请长按代码手动复制"); }
    });
    if (push && !detailHistory) {
      try { history.pushState({ detail: true }, ""); detailHistory = true; } catch {}
    }
  }
  function closeDetail(fromPop) {
    if ($("detail").hidden) return;
    $("detail").classList.remove("open");
    setTimeout(() => { $("detail").hidden = true; }, 260);
    currentId = null;
    if (!fromPop && detailHistory) { history.back(); detailHistory = false; }
  }
  function updateDetailButtons() {
    if (!currentId) return;
    const idx = ALL.findIndex((l) => l.id === currentId);
    $("detailFav").textContent = isFav(currentId) ? "★" : "☆";
    $("markLearned").textContent = isLearned(currentId) ? "✓ 已学会（点击取消）" : "标记已学";
    $("markLearned").classList.toggle("done", isLearned(currentId));
    $("prevLesson").disabled = idx <= 0;
    $("nextLesson").disabled = idx >= ALL.length - 1;
  }

  /* ---------- Tab 切换 ---------- */
  function switchTab(tab) {
    activeTab = tab;
    for (const name of ["home", "favorites", "progress", "about"]) {
      $("page-" + name).hidden = name !== tab;
    }
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $("mainScroll").scrollTop = 0;
    if (tab !== "home") closeDetail();
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    $("themeIcon").textContent = state.theme === "dark" ? "☀️" : "🌙";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = state.theme === "dark" ? "#071426" : "#0b2545";
  }

  /* ---------- 事件绑定 ---------- */
  document.addEventListener("click", (e) => {
    const fav = e.target.closest("[data-fav]");
    if (fav) { e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    const card = e.target.closest("[data-open]");
    if (card) { openLesson(card.dataset.open, true); return; }
    const chip = e.target.closest("[data-filter]");
    if (chip) { state.filter = chip.dataset.filter; save(); renderAll(); return; }
    const tab = e.target.closest("[data-tab]");
    if (tab) { switchTab(tab.dataset.tab); }
  });

  $("searchInput").addEventListener("input", (e) => {
    state.query = e.target.value;
    $("clearSearch").hidden = !state.query;
    renderHome();
  });
  $("clearSearch").addEventListener("click", () => {
    state.query = ""; $("searchInput").value = ""; $("clearSearch").hidden = true; renderHome();
  });
  $("themeBtn").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark"; save(); applyTheme();
  });
  $("detailBack").addEventListener("click", () => closeDetail(false));
  $("detailFav").addEventListener("click", () => { if (currentId) toggleFav(currentId); });
  $("markLearned").addEventListener("click", () => { if (currentId) toggleLearned(currentId); });
  $("prevLesson").addEventListener("click", () => {
    if (!currentId) return;
    const i = ALL.findIndex((l) => l.id === currentId);
    if (i > 0) openLesson(ALL[i - 1].id, false);
  });
  $("nextLesson").addEventListener("click", () => {
    if (!currentId) return;
    const i = ALL.findIndex((l) => l.id === currentId);
    if (i < ALL.length - 1) openLesson(ALL[i + 1].id, false);
  });
  $("resetProgress").addEventListener("click", () => {
    if (confirm("确定清空所有已学记录吗？收藏会保留。")) {
      state.learned = []; save(); renderAll(); updateDetailButtons(); toast("已清空学习记录");
    }
  });
  window.addEventListener("popstate", () => {
    if (detailHistory && !$("detail").hidden) { detailHistory = false; closeDetail(true); }
  });

  applyTheme();
  renderAll();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
