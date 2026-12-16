"use strict";

const MODULES = [
  { id: 1, title: "First-time Windows setup", summary: "Plan an install and make confident first-boot choices.", icon: "01" },
  { id: 2, title: "Desktop customization", summary: "Shape a focused, readable workspace that feels like yours.", icon: "02" },
  { id: 3, title: "Performance", summary: "Understand startup, storage, power, and system activity.", icon: "03" },
  { id: 4, title: "Security and privacy", summary: "Protect accounts, review privacy, and prepare recovery.", icon: "04" },
  { id: 5, title: "Software installation", summary: "Install useful apps from verified, trusted sources.", icon: "05" },
  { id: 6, title: "Advanced customization", summary: "Approach PowerShell and advanced controls responsibly.", icon: "06" },
  { id: 7, title: "Troubleshooting", summary: "Diagnose common Windows problems with safe steps.", icon: "07" }
];
const STORAGE_KEY = "axer-windows-studio-v1";
const app = document.getElementById("app");
const searchDialog = document.getElementById("search-dialog");
const searchInput = document.getElementById("search-input");
const searchResultsNode = document.getElementById("search-results");
const mobileMenu = document.querySelector(".mobile-menu");
let guides = [];
let checklists = [];
let commands = [];
let activeSearchFilter = "all";
let activeChecklist = "";
let activeCommandCategory = "All";
let state = { completedGuides: [], bookmarks: [], recent: [], checks: {} };
let storageNoticeShown = false;

const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const moduleInfo = (id) => MODULES.find((module) => module.id === Number(id));
const guideById = (id) => guides.find((guide) => guide.id === id);
const moduleGuides = (moduleId) => guides.filter((guide) => guide.module === Number(moduleId));
const percent = (done, total) => total ? Math.round((done / total) * 100) : 0;
const allChecklistItems = () => checklists.flatMap((list) => list.items.map((item) => `${list.id}:${item.id}`));
const isChecked = (listId, itemId) => Boolean(state.checks[listId]?.includes(itemId));

function toast(message, error = false) {
  const region = document.getElementById("toast-region");
  const node = document.createElement("div");
  node.className = `toast${error ? " error" : ""}`;
  node.textContent = message;
  region.append(node);
  window.setTimeout(() => node.remove(), 3600);
}

function normalizeState(value) {
  if (!value || typeof value !== "object") return state;
  return {
    completedGuides: Array.isArray(value.completedGuides) ? value.completedGuides.filter((id) => typeof id === "string") : [],
    bookmarks: Array.isArray(value.bookmarks) ? value.bookmarks.filter((id) => typeof id === "string") : [],
    recent: Array.isArray(value.recent) ? value.recent.filter((id) => typeof id === "string") : [],
    checks: value.checks && typeof value.checks === "object" && !Array.isArray(value.checks) ? value.checks : {}
  };
}

function loadState() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) state = normalizeState(JSON.parse(saved));
  } catch (error) {
    console.warn("AXER Studio could not read local progress.", error);
    if (!storageNoticeShown) {
      toast("Browser storage is unavailable. Progress will last only for this open tab.", true);
      storageNoticeShown = true;
    }
  }
}

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("AXER Studio could not save local progress.", error);
    if (!storageNoticeShown) {
      toast("Browser storage is unavailable. Your changes may not persist after closing this tab.", true);
      storageNoticeShown = true;
    }
  }
}

function route() {
  const raw = window.location.hash.replace(/^#/, "");
  const [path, query = ""] = raw.split("?");
  const parts = path.split("/").filter(Boolean);
  const params = new URLSearchParams(query);
  return { page: parts[0] || "home", id: parts[1] || "", module: params.get("module") || "" };
}

function updateNavigation(page) {
  const active = page === "guide" ? "academy" : page;
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === active) link.classList.add("is-active");
    else link.classList.remove("is-active");
  });
  mobileMenu.setAttribute("aria-expanded", "false");
  mobileMenu.setAttribute("aria-label", "Open navigation");
  document.getElementById("primary-nav").classList.remove("is-open");
}

function completionCount() {
  return guides.filter((guide) => state.completedGuides.includes(guide.id)).length;
}

function checklistCompletion() {
  return allChecklistItems().filter((key) => {
    const [listId, itemId] = key.split(":");
    return isChecked(listId, itemId);
  }).length;
}

function updateTitle(page, guide) {
  const title = guide ? `${guide.title} — AXER WINDOWS STUDIO`
    : page === "academy" ? "Windows Setup Academy — AXER WINDOWS STUDIO"
      : page === "checklist" ? "Windows Setup Checklist — AXER WINDOWS STUDIO"
        : page === "commands" ? "PowerShell Library — AXER WINDOWS STUDIO"
          : page === "progress" ? "Learning Progress — AXER WINDOWS STUDIO"
            : "AXER WINDOWS STUDIO — Master Your Windows Environment";
  document.title = title;
}

function render() {
  const current = route();
  updateNavigation(current.page);
  const guide = current.page === "guide" ? guideById(current.id) : null;
  updateTitle(current.page, guide);
  if (current.page === "home") app.innerHTML = renderHome();
  else if (current.page === "academy") app.innerHTML = renderAcademy(current.module);
  else if (current.page === "guide") app.innerHTML = guide ? renderGuide(guide) : renderNotFound("That guide could not be found.");
  else if (current.page === "checklist") app.innerHTML = renderChecklist();
  else if (current.page === "commands") app.innerHTML = renderCommands();
  else if (current.page === "progress") app.innerHTML = renderProgress();
  else app.innerHTML = renderNotFound("This studio page could not be found.");
  window.scrollTo({ top: 0, behavior: "auto" });
  updateProgressRing();
  if (current.page === "guide" && guide) {
    recordRecent(guide.id);
    updateReadingProgress();
  }
}

function renderNotFound(message) {
  return `<section class="page-shell subpage"><span class="eyebrow">NOT FOUND</span><h1 class="page-title">Let's get you back on track.</h1><p class="page-intro">${escapeHTML(message)}</p><a class="button button-primary" href="#home" style="margin-top:24px">Return home <span>→</span></a></section>`;
}

function renderHome() {
  const done = completionCount();
  const pct = percent(done, guides.length);
  const cards = guides.slice(0, 3).map((guide) => guideCard(guide)).join("");
  const recent = [...guides].reverse().slice(0, 3).map((guide) => `
    <a class="feature-mini" href="#guide/${encodeURIComponent(guide.id)}">
      <span class="module-tag">${escapeHTML(moduleInfo(guide.module)?.title || "Guide")}</span>
      <h3>${escapeHTML(guide.title)}</h3><p>${escapeHTML(guide.minutes)} min · ${escapeHTML(guide.difficulty)}</p>
    </a>`).join("");
  return `
    <section class="page-shell hero">
      <div class="hero-copy">
        <div class="hero-kicker">A PERSONAL WINDOWS LEARNING PLATFORM <span class="status-dot"></span></div>
        <h1>Make Windows<br><em>work for you.</em></h1>
        <p class="hero-description">A thoughtful field guide to setting up, customizing, and understanding your Windows environment — one practical step at a time.</p>
        <div class="hero-actions"><a class="button button-primary" href="#academy">Explore the academy <span>↗</span></a><a class="button button-ghost" href="#checklist">Start your setup checklist</a></div>
        <div class="hero-footnote"><span><b>✳</b> Practical, step-by-step guides</span><span><b>✳</b> Progress stays on your device</span></div>
      </div>
      <aside class="hero-aside" aria-label="Windows setup progress">
        <div class="aside-top"><span>YOUR WINDOWS JOURNEY</span><span class="live-indicator">READY WHEN YOU ARE</span></div>
        <div class="progress-visual">
          <svg class="progress-ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="52"></circle><circle class="value" cx="60" cy="60" r="52" stroke-dasharray="326.7" stroke-dashoffset="${326.7 - (326.7 * pct / 100)}"></circle></svg>
          <div class="ring-label"><strong>${pct}%</strong><span>COMPLETE</span></div>
        </div>
        <div class="aside-bottom"><span>Academy guides</span><strong>${done} / ${guides.length}</strong></div>
      </aside>
    </section>
    <section class="page-shell section">
      <div class="section-heading"><div><span class="eyebrow">FIND YOUR NEXT STEP</span><h2>Start with a question.</h2><p>Search across practical guides, setup topics, and a safety-reviewed command library.</p></div></div>
      <div class="search-prompt"><label class="search-field"><span aria-hidden="true">⌕</span><input type="search" data-home-search placeholder="Try “update drivers”, “dark mode”, or “network”…"><kbd>↵</kbd></label><div id="home-search-results" class="search-results"></div></div>
      <div class="section-heading"><div><span class="eyebrow">EXPLORE BY INTENTION</span><h2>Browse the academy</h2></div><a class="text-link" href="#academy">All learning paths →</a></div>
      <div class="category-grid">${MODULES.map((module) => `<a class="category-card" href="#academy?module=${module.id}"><span class="category-count">${String(moduleGuides(module.id).length).padStart(2, "0")} GUIDES</span><span class="category-icon">${module.icon}</span><h3>${escapeHTML(module.title)}</h3><p>${escapeHTML(module.summary)}</p></a>`).join("")}</div>
    </section>
    <section class="page-shell section">
      <div class="section-heading"><div><span class="eyebrow">A CLEAR PATH, NOT A GUESS</span><h2>Your Windows setup, in order.</h2><p>Move from first boot to a considered desktop, reliable security, and confident troubleshooting.</p></div><a class="text-link" href="#checklist">Open interactive checklist →</a></div>
      <div class="feature-layout">
        <article class="feature-card"><span class="eyebrow">THE SETUP SEQUENCE · 7 MODULES</span><h3>Build a Windows environment you understand.</h3><p>Start with the choices that matter, then learn how to shape your everyday workspace and keep it healthy over time.</p><a class="text-link" href="#academy">View the full learning path ↗</a></article>
        <div class="feature-side"><span class="eyebrow">RECENTLY UPDATED GUIDES</span>${recent}</div>
      </div>
    </section>
    <section class="page-shell section">
      <div class="section-heading"><div><span class="eyebrow">GOOD PLACE TO BEGIN</span><h2>Featured tutorials</h2><p>Carefully chosen first reads for a new or newly refreshed PC.</p></div><a class="text-link" href="#academy">Browse all guides →</a></div>
      <div class="guide-grid">${cards}</div>
    </section>
    <section class="page-shell section">
      <div class="section-heading"><div><span class="eyebrow">TOOLS FOR THE WAY YOU LEARN</span><h2>A small studio for the whole setup.</h2></div></div>
      <div class="stat-strip"><div class="stat"><strong>${guides.length}</strong><span>Practical guides</span></div><div class="stat"><strong>05</strong><span>Interactive checklists</span></div><div class="stat"><strong>${commands.length}</strong><span>Reviewed commands</span></div><div class="stat"><strong>100%</strong><span>Local progress</span></div></div>
    </section>`;
}

function guideCard(guide) {
  const module = moduleInfo(guide.module);
  const done = state.completedGuides.includes(guide.id);
  return `<a class="guide-card" href="#guide/${encodeURIComponent(guide.id)}">
    <div class="guide-card-top"><span class="module-tag">${escapeHTML(module?.title || "Guide")}</span><span class="difficulty">${done ? "✓ COMPLETED" : escapeHTML(guide.difficulty)}</span></div>
    <h3>${escapeHTML(guide.title)}</h3><p>${escapeHTML(guide.description)}</p>
    <div class="guide-card-meta"><span>${escapeHTML(guide.minutes)} MIN READ</span><span>OPEN GUIDE ↗</span></div>
  </a>`;
}

function renderAcademy(moduleFilter = "") {
  const filteredModules = moduleFilter ? MODULES.filter((module) => module.id === Number(moduleFilter)) : MODULES;
  const selected = moduleInfo(moduleFilter);
  const title = selected ? selected.title : "Windows setup academy";
  const intro = selected ? selected.summary : "Seven focused modules take you from the first decisions to a confident, well-maintained Windows environment. Each guide includes safe steps, expected outcomes, and Microsoft references.";
  return `<section class="page-shell subpage">
    <div class="breadcrumb"><a href="#home">Studio</a><span>›</span><span>Academy</span></div>
    <span class="eyebrow">WINDOWS SETUP ACADEMY · 07 MODULES</span>
    <h1 class="page-title">${escapeHTML(title)}</h1><p class="page-intro">${escapeHTML(intro)}</p>
    <div class="academy-toolbar">
      <label class="search-field"><span aria-hidden="true">⌕</span><input type="search" data-academy-search placeholder="Filter guides by topic or title…"></label>
      <select class="select-control" data-academy-filter aria-label="Filter by learning module"><option value="">All modules</option>${MODULES.map((module) => `<option value="${module.id}" ${String(module.id) === String(moduleFilter) ? "selected" : ""}>${escapeHTML(module.title)}</option>`).join("")}</select>
    </div>
    <div class="module-list" id="module-list">${filteredModules.map((module) => renderModule(module)).join("")}</div>
  </section>`;
}

function renderModule(module) {
  const list = moduleGuides(module.id);
  return `<section class="module-panel" data-module-panel="${module.id}">
    <div class="module-heading"><div><span class="module-number">MODULE ${String(module.id).padStart(2, "0")}</span><h2>${escapeHTML(module.title)}</h2><p>${escapeHTML(module.summary)}</p></div><span class="module-count">${list.length} GUIDES</span></div>
    <div class="module-guides">${list.map((guide, index) => {
      const done = state.completedGuides.includes(guide.id);
      return `<a class="module-guide ${done ? "is-done" : ""}" data-guide-search="${escapeHTML(`${guide.title} ${guide.description} ${guide.topics.join(" ")}`.toLowerCase())}" href="#guide/${encodeURIComponent(guide.id)}">
        <span class="guide-index">${String(index + 1).padStart(2, "0")}</span><span><strong>${escapeHTML(guide.title)}</strong><small>${escapeHTML(guide.minutes)} min · ${escapeHTML(guide.difficulty)} · ${escapeHTML(guide.topics.slice(0, 3).join(" · "))}</small></span><span class="guide-status">${done ? "DONE ✓" : "READ →"}</span>
      </a>`;
    }).join("")}</div>
  </section>`;
}

function renderList(items) {
  return `<ul>${items.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>`;
}

function renderGuide(guide) {
  const module = moduleInfo(guide.module);
  const index = guides.findIndex((item) => item.id === guide.id);
  const previous = guides[index - 1];
  const next = guides[index + 1];
  const done = state.completedGuides.includes(guide.id);
  const bookmarked = state.bookmarks.includes(guide.id);
  const sources = (guide.sources || []).map((source) => `<li><a class="text-link" href="${escapeHTML(source.url)}" target="_blank" rel="noreferrer">${escapeHTML(source.label)} ↗</a></li>`).join("");
  const related = (guide.related || []).map((id) => guideById(id)).filter(Boolean);
  const sections = [
    { id: "prerequisites", title: "Before you begin", content: `<p>Prerequisites</p>${renderList(guide.prerequisites || [])}` },
    { id: "steps", title: "Step-by-step", content: `    <div class="step-list">${guide.steps.map((step, stepIndex) => `<article class="step-card"><div class="step-card-head"><span class="step-number">${String(stepIndex + 1).padStart(2, "0")}</span><h3>${escapeHTML(step.title)}</h3></div><p>${escapeHTML(step.text)}</p>${step.code ? `<div class="code-block"><code>${escapeHTML(step.code)}</code><button class="copy-button" type="button" data-action="copy" data-copy="${escapeHTML(step.code)}">Copy</button></div>` : ""}</article>`).join("")}</div>` },
    { id: "expected", title: "Expected result", content: `<div class="callout"><strong>YOU SHOULD NOW HAVE</strong><p>${escapeHTML(guide.expected)}</p></div>` },
    { id: "mistakes", title: "Common mistakes", content: renderList(guide.mistakes || []) },
    { id: "troubleshooting", title: "Troubleshooting", content: renderList(guide.troubleshooting || []) },
    { id: "safety", title: "Safety notes", content: `<div class="callout warning"><strong>TAKE CARE</strong><p>${escapeHTML(guide.safety)}</p></div>` },
    { id: "references", title: "Official references", content: `<ul>${sources}</ul>` }
  ];
  return `<section class="page-shell subpage">
    <div class="breadcrumb"><a href="#home">Studio</a><span>›</span><a href="#academy">Academy</a><span>›</span><a href="#academy?module=${guide.module}">${escapeHTML(module?.title || "Module")}</a><span>›</span><span>${escapeHTML(guide.title)}</span></div>
    <div class="guide-layout">
      <aside class="guide-sidebar"><span class="sidebar-label">ON THIS PAGE</span><nav class="toc" aria-label="Guide contents">${sections.map((section) => `<a href="#${section.id}">${escapeHTML(section.title)}</a>`).join("")}</nav>
        <div class="guide-sidebar-box"><strong>Windows 11 guide</strong><span>Settings names can vary slightly by release, edition, and device policy.</span></div>
      </aside>
      <article class="guide-content">
        <details class="mobile-toc"><summary>On this page · ${sections.length} sections</summary><nav class="toc" aria-label="Guide contents">${sections.map((section) => `<a href="#${section.id}">${escapeHTML(section.title)}</a>`).join("")}</nav></details>
        <div class="guide-title-row"><div><span class="eyebrow">MODULE ${String(guide.module).padStart(2, "0")} · ${escapeHTML(module?.title || "")}</span><h1 class="page-title">${escapeHTML(guide.title)}</h1></div>
          <div class="guide-actions"><button class="icon-button ${bookmarked ? "is-active" : ""}" type="button" data-action="bookmark" data-id="${escapeHTML(guide.id)}" aria-label="${bookmarked ? "Remove bookmark" : "Bookmark guide"}" title="${bookmarked ? "Remove bookmark" : "Bookmark guide"}">${bookmarked ? "★" : "☆"}</button></div>
        </div>
        <p class="page-intro">${escapeHTML(guide.description)}</p>
        <div class="guide-meta-row"><span>◷ ${escapeHTML(guide.minutes)} MIN READ</span><span>◆ ${escapeHTML(guide.difficulty)}</span><span>▣ WINDOWS 11</span>${done ? "<span>✓ COMPLETED</span>" : ""}</div>
        <div class="reading-track" aria-label="Reading progress"><span id="reading-progress"></span></div>
        <p class="guide-lead">${escapeHTML(guide.intro)}</p>
        ${guide.id === "taskbar-start-explorer" ? `<div class="guide-illustration" role="img" aria-label="Illustration of Windows personalization settings"><div class="window-diagram"><div class="window-top"><i></i><i></i><i></i><span>SETTINGS · PERSONALIZATION</span></div><div class="window-body"><div class="window-menu"><span>Personalization</span><span>System</span><span>Bluetooth & devices</span></div><div class="window-content"><b>Taskbar settings</b><div class="diagram-row">Search <i></i></div><div class="diagram-row">Task view <i></i></div><div class="diagram-row">Widgets <i></i></div></div></div></div><p class="illustration-caption">ILLUSTRATIVE UI · LABELS VARY BY WINDOWS 11 RELEASE</p></div>` : ""}
        ${sections.map((section) => `<section class="guide-section" id="${section.id}"><h2>${escapeHTML(section.title)}</h2>${section.content}</section>`).join("")}
        <div class="mark-complete-row"><div><strong>${done ? "Guide marked complete" : "Finished this guide?"}</strong><span>${done ? "Your learning progress is saved in this browser." : "Mark it complete to update your local learning dashboard."}</span></div><button class="button ${done ? "button-ghost" : "button-primary"} button-small" type="button" data-action="complete-guide" data-id="${escapeHTML(guide.id)}">${done ? "Undo completion" : "Mark as complete"} ${done ? "" : "✓"}</button></div>
        ${related.length ? `<section class="guide-section"><h2>Related guides</h2><div class="related-list">${related.map((item) => `<a class="related-link" href="#guide/${encodeURIComponent(item.id)}">${escapeHTML(item.title)}<span>READ →</span></a>`).join("")}</div></section>` : ""}
        <nav class="guide-nav-bottom" aria-label="Previous and next guides">${previous ? `<a class="guide-nav-card" href="#guide/${encodeURIComponent(previous.id)}"><small>← PREVIOUS GUIDE</small><strong>${escapeHTML(previous.title)}</strong></a>` : `<span></span>`}${next ? `<a class="guide-nav-card next" href="#guide/${encodeURIComponent(next.id)}"><small>NEXT GUIDE →</small><strong>${escapeHTML(next.title)}</strong></a>` : `<span></span>`}</nav>
      </article>
    </div>
  </section>`;
}

function renderChecklist() {
  if (!activeChecklist || !checklists.some((list) => list.id === activeChecklist)) activeChecklist = checklists[0]?.id || "";
  const selected = checklists.find((list) => list.id === activeChecklist);
  const items = selected?.items || [];
  const complete = items.filter((item) => isChecked(selected.id, item.id)).length;
  return `<section class="page-shell subpage">
    <div class="breadcrumb"><a href="#home">Studio</a><span>›</span><span>Setup checklist</span></div>
    <span class="eyebrow">YOUR SETUP, MADE TANGIBLE</span><h1 class="page-title">One clear step at a time.</h1>
    <p class="page-intro">Five practical checklists help you prepare a fresh install, configure essentials, shape your desktop, protect your account, and build a developer workstation. Progress saves only in this browser.</p>
    <div class="checklist-layout">
      <nav class="checklist-tabs" aria-label="Checklist categories">${checklists.map((list) => {
        const done = list.items.filter((item) => isChecked(list.id, item.id)).length;
        return `<button type="button" class="checklist-tab ${selected.id === list.id ? "is-active" : ""}" data-checklist="${escapeHTML(list.id)}">${escapeHTML(list.title)}<small>${done}/${list.items.length}</small></button>`;
      }).join("")}</nav>
      <section class="checklist-panel" aria-label="${escapeHTML(selected.title)}">
        <div class="checklist-panel-head"><div><h2>${escapeHTML(selected.title)}</h2><p>${escapeHTML(selected.description)}</p></div><div class="checklist-meter"><strong>${complete} / ${items.length}</strong><div class="meter-line"><span style="width:${percent(complete, items.length)}%"></span></div></div></div>
        <div class="checklist-items">${items.map((item) => {
          const checked = isChecked(selected.id, item.id);
          return `<label class="check-item ${checked ? "is-checked" : ""}"><input type="checkbox" data-check-item="${escapeHTML(item.id)}" ${checked ? "checked" : ""}><span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.detail)}</small></span></label>`;
        }).join("")}</div>
        <div class="checklist-bottom"><span>${items.length - complete} item${items.length - complete === 1 ? "" : "s"} remaining</span><button type="button" class="danger-link" data-action="reset-checklist" data-id="${escapeHTML(selected.id)}">Reset this checklist</button></div>
      </section>
    </div>
  </section>`;
}

function renderCommands() {
  const categories = ["All", ...new Set(commands.map((command) => command.category))];
  return `<section class="page-shell subpage">
    <div class="breadcrumb"><a href="#home">Studio</a><span>›</span><span>PowerShell library</span></div>
    <span class="eyebrow">A SAFETY-FIRST REFERENCE</span><h1 class="page-title">Know what a command does.</h1>
    <p class="page-intro">A searchable set of documented, mostly read-only examples for Windows diagnostics and everyday inspection. Every entry explains behavior, parameters, sample output, risk, and recovery notes. Nothing here disables protections or destroys data.</p>
    <div class="academy-toolbar"><label class="search-field"><span aria-hidden="true">⌕</span><input type="search" data-command-search placeholder="Search command names, parameters, or purpose…"></label><span class="module-count">${commands.length} REVIEWED COMMANDS</span></div>
    <div class="command-filters" role="group" aria-label="Filter commands by category">${categories.map((category) => `<button class="filter-chip ${activeCommandCategory === category ? "is-active" : ""}" type="button" data-command-category="${escapeHTML(category)}">${escapeHTML(category)}</button>`).join("")}</div>
    <div class="command-list" id="command-list">${commands.map(renderCommand).join("")}</div>
    <div class="privacy-note"><strong>Before you run a command:</strong> Read it in full, confirm its source, and use a standard PowerShell window unless documentation specifically requires elevation. Output may include private device or network information.</div>
  </section>`;
}

function renderCommand(command) {
  return `<article class="command-card" data-command-category-item="${escapeHTML(command.category)}" data-command-search-text="${escapeHTML(`${command.name} ${command.category} ${command.description} ${command.what} ${command.parameters.map((param) => `${param.name} ${param.meaning}`).join(" ")}`.toLowerCase())}">
    <div class="command-card-top"><span class="command-category">${escapeHTML(command.category)}</span><span class="risk risk-${escapeHTML(command.risk.toLowerCase())}">${escapeHTML(command.risk)} risk</span></div>
    <h2>${escapeHTML(command.name)}</h2><p>${escapeHTML(command.description)}</p>
    <div class="command-details"><div><strong>WHAT IT DOES</strong><p>${escapeHTML(command.what)}</p></div><div><strong>PARAMETERS</strong><p>${command.parameters.map((param) => `<b>${escapeHTML(param.name)}</b> — ${escapeHTML(param.meaning)}`).join("<br>")}</p></div></div>
    <div class="code-block"><code>${escapeHTML(command.example)}</code><button class="copy-button" type="button" data-action="copy" data-copy="${escapeHTML(command.example)}">Copy</button></div>
    <div class="command-details"><div><strong>EXPECTED OUTPUT</strong><p>${escapeHTML(command.output)}</p></div><div><strong>UNDO / RECOVERY</strong><p>${escapeHTML(command.undo)}</p></div></div>
  </article>`;
}

function renderProgress() {
  const completed = completionCount();
  const guidePercent = percent(completed, guides.length);
  const checked = checklistCompletion();
  const checklistTotal = allChecklistItems().length;
  const bookmarked = state.bookmarks.map(guideById).filter(Boolean);
  const recent = state.recent.map(guideById).filter(Boolean);
  return `<section class="page-shell subpage">
    <div class="breadcrumb"><a href="#home">Studio</a><span>›</span><span>My progress</span></div>
    <span class="eyebrow">YOUR LEARNING, ON THIS DEVICE</span><h1 class="page-title">Look how far you have come.</h1>
    <p class="page-intro">A private, browser-local view of your reading and setup. This progress uses localStorage: it is specific to this browser profile and does not sync to another device or account.</p>
    <div class="progress-dashboard">
      <article class="dashboard-card"><h2>Academy progress</h2><div class="progress-big">${guidePercent}%</div><div class="progress-line"><span style="width:${guidePercent}%"></span></div><p><span class="dashboard-number">${completed} / ${guides.length}</span> guides completed</p></article>
      <article class="dashboard-card"><h2>Setup checklist</h2><div class="progress-big">${checked}<span style="font-size:15px;color:var(--muted)"> / ${checklistTotal}</span></div><div class="progress-line"><span style="width:${percent(checked, checklistTotal)}%"></span></div><p>Completed checklist tasks across all five lists.</p><a class="text-link" href="#checklist">Continue a checklist →</a></article>
      <article class="dashboard-card"><h2>Bookmarked guides <span class="dashboard-number">${bookmarked.length}</span></h2>${bookmarked.length ? `<div class="recent-list">${bookmarked.map((guide) => `<a class="recent-item" href="#guide/${encodeURIComponent(guide.id)}">${escapeHTML(guide.title)}<span>OPEN →</span></a>`).join("")}</div>` : `<p>Save a guide with the bookmark icon to keep it close at hand.</p>`}</article>
      <article class="dashboard-card"><h2>Recently viewed</h2>${recent.length ? `<div class="recent-list">${recent.map((guide, index) => `<a class="recent-item" href="#guide/${encodeURIComponent(guide.id)}">${escapeHTML(guide.title)}<span>${index === 0 ? "LATEST" : "VIEWED"}</span></a>`).join("")}</div>` : `<p>Guides you open will appear here for quick access.</p>`}</article>
    </div>
    <div class="privacy-note">Your saved progress is stored in this browser's localStorage. Clearing browser data or switching browsers/devices may remove it. AXER WINDOWS STUDIO does not send this progress to a server. <button class="danger-link" type="button" data-action="reset-progress">Reset all local progress</button></div>
  </section>`;
}

function updateProgressRing() {
  const pct = percent(completionCount(), guides.length);
  const ring = document.querySelector(".progress-ring .value");
  const label = document.querySelector(".ring-label strong");
  const total = document.querySelector(".aside-bottom strong");
  if (ring) ring.style.strokeDashoffset = String(326.7 - (326.7 * pct / 100));
  if (label) label.textContent = `${pct}%`;
  if (total) total.textContent = `${completionCount()} / ${guides.length}`;
}

function recordRecent(id) {
  if (!id) return;
  state.recent = [id, ...state.recent.filter((item) => item !== id)].slice(0, 6);
  saveState();
}

function updateReadingProgress() {
  const track = document.getElementById("reading-progress");
  if (!track) return;
  const update = () => {
    const article = document.querySelector(".guide-content");
    if (!article) return;
    const bounds = article.getBoundingClientRect();
    const available = article.offsetHeight - window.innerHeight * .45;
    const read = Math.max(0, Math.min(available, -bounds.top + window.innerHeight * .4));
    track.style.width = `${available > 0 ? Math.min(100, read / available * 100) : 100}%`;
  };
  update();
}

function searchIndex(query, filter = "all") {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const results = [];
  const addGuide = (guide, type = "guide") => {
    if (results.some((result) => result.id === guide.id && result.kind === "guide")) return;
    const module = moduleInfo(guide.module);
    results.push({ id: guide.id, kind: "guide", type, title: guide.title, detail: `${module?.title || "Guide"} · ${guide.description}`, href: `#guide/${encodeURIComponent(guide.id)}` });
  };
  if (filter === "all" || filter === "guides" || filter === "topics") {
    guides.forEach((guide) => {
      const titleText = `${guide.title} ${guide.description} ${guide.intro} ${guide.topics.join(" ")} ${guide.steps.map((step) => `${step.title} ${step.text}`).join(" ")}`.toLowerCase();
      if (titleText.includes(needle)) addGuide(guide, guide.topics.some((topic) => topic.toLowerCase().includes(needle)) ? "topic" : "guide");
    });
    MODULES.forEach((module) => {
      if (`${module.title} ${module.summary}`.toLowerCase().includes(needle)) {
        results.push({ id: `module-${module.id}`, kind: "module", type: "category", title: module.title, detail: `${module.summary} · ${moduleGuides(module.id).length} guides`, href: `#academy?module=${module.id}` });
      }
    });
  }
  if (filter === "all" || filter === "commands") {
    commands.forEach((command) => {
      const text = `${command.name} ${command.category} ${command.description} ${command.what} ${command.parameters.map((param) => `${param.name} ${param.meaning}`).join(" ")}`.toLowerCase();
      if (text.includes(needle)) results.push({ id: command.name, kind: "command", type: "command", title: command.name, detail: `${command.category} · ${command.description}`, href: "#commands" });
    });
  }
  return results.slice(0, 24);
}

function renderSearchResults(container, query, filter = "all", compact = false) {
  const results = searchIndex(query, filter);
  if (!query.trim()) {
    container.innerHTML = compact ? "" : `<p class="search-hint">Try “updates”, “taskbar”, or “network”.</p>`;
    return;
  }
  if (!results.length) {
    container.innerHTML = `<p class="no-results">No exact matches. Try a broader topic such as “security”, “display”, or “backup”.</p>`;
    return;
  }
  container.innerHTML = results.slice(0, compact ? 5 : 14).map((result, index) => `<a class="search-result" href="${escapeHTML(result.href)}" data-result-index="${index}"><span><strong>${escapeHTML(result.title)}</strong><small>${escapeHTML(result.detail)}</small></span><em>${escapeHTML(result.type)}</em></a>`).join("");
}

function filterAcademy(query) {
  const needle = query.trim().toLowerCase();
  let visibleCount = 0;
  document.querySelectorAll("[data-module-panel]").forEach((panel) => {
    let panelCount = 0;
    panel.querySelectorAll("[data-guide-search]").forEach((guide) => {
      const visible = !needle || guide.dataset.guideSearch.includes(needle);
      guide.hidden = !visible;
      if (visible) panelCount += 1;
    });
    panel.hidden = panelCount === 0;
    visibleCount += panelCount;
  });
  const list = document.getElementById("module-list");
  if (list) {
    let empty = list.querySelector(".no-results");
    if (visibleCount === 0 && !empty) list.insertAdjacentHTML("beforeend", `<p class="no-results">No guides match that search. Try another word.</p>`);
    else if (visibleCount > 0 && empty) empty.remove();
  }
}

function filterCommands(query) {
  const needle = query.trim().toLowerCase();
  let visibleCount = 0;
  document.querySelectorAll("[data-command-search-text]").forEach((card) => {
    const matchesText = !needle || card.dataset.commandSearchText.includes(needle);
    const matchesCategory = activeCommandCategory === "All" || card.dataset.commandCategoryItem === activeCommandCategory;
    card.hidden = !(matchesText && matchesCategory);
    if (!card.hidden) visibleCount += 1;
  });
  const list = document.getElementById("command-list");
  if (!list) return;
  let empty = list.querySelector(".no-results");
  if (visibleCount === 0 && !empty) list.insertAdjacentHTML("beforeend", `<p class="no-results">No commands match. Try another term or category.</p>`);
  else if (visibleCount > 0 && empty) empty.remove();
}

function toggleArray(array, id) {
  return array.includes(id) ? array.filter((item) => item !== id) : [...array, id];
}

function handleAction(button) {
  const { action, id } = button.dataset;
  if (action === "bookmark") {
    state.bookmarks = toggleArray(state.bookmarks, id);
    saveState();
    render();
    toast(state.bookmarks.includes(id) ? "Guide saved to your bookmarks." : "Bookmark removed.");
  } else if (action === "complete-guide") {
    state.completedGuides = toggleArray(state.completedGuides, id);
    saveState();
    render();
    toast(state.completedGuides.includes(id) ? "Guide marked complete." : "Guide completion undone.");
  } else if (action === "reset-checklist") {
    const checklist = checklists.find((item) => item.id === id);
    if (checklist && window.confirm(`Reset all ${checklist.items.length} items in "${checklist.title}"?`)) {
      state.checks[id] = [];
      saveState();
      render();
      toast("Checklist progress reset.");
    }
  } else if (action === "reset-progress") {
    if (window.confirm("Reset all guide, bookmark, recently viewed, and checklist progress stored by AXER Studio in this browser?")) {
      state = { completedGuides: [], bookmarks: [], recent: [], checks: {} };
      saveState();
      render();
      toast("Local learning progress reset.");
    }
  } else if (action === "copy") {
    copyText(button.dataset.copy || "");
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Command copied to clipboard.");
  } catch (error) {
    console.warn("Clipboard access was unavailable.", error);
    toast("Clipboard access is unavailable here. Select and copy the command manually.", true);
  }
}

function updateChecklistItem(input) {
  const current = route();
  if (current.page !== "checklist") return;
  const list = checklists.find((item) => item.id === activeChecklist);
  if (!list) return;
  const itemId = input.dataset.checkItem;
  const checked = new Set(state.checks[list.id] || []);
  if (input.checked) checked.add(itemId);
  else checked.delete(itemId);
  state.checks[list.id] = [...checked];
  saveState();
  render();
}

function openSearch(initialValue = "") {
  searchDialog.showModal();
  searchInput.value = initialValue;
  activeSearchFilter = "all";
  document.querySelectorAll("[data-search-filter]").forEach((button) => button.classList.toggle("is-active", button.dataset.searchFilter === "all"));
  renderSearchResults(searchResultsNode, initialValue);
  window.setTimeout(() => searchInput.focus(), 0);
}

function closeSearch() {
  if (searchDialog.open) searchDialog.close();
}

async function init() {
  document.getElementById("year").textContent = String(new Date().getFullYear());
  loadState();
  try {
    const [guideResponse, checklistResponse, commandResponse] = await Promise.all([
      fetch(new URL("data/guides.json", document.baseURI)),
      fetch(new URL("data/checklists.json", document.baseURI)),
      fetch(new URL("data/commands.json", document.baseURI))
    ]);
    if (!guideResponse.ok || !checklistResponse.ok || !commandResponse.ok) throw new Error("One or more studio content files could not be loaded.");
    [guides, checklists, commands] = await Promise.all([guideResponse.json(), checklistResponse.json(), commandResponse.json()]);
    render();
  } catch (error) {
    console.error("AXER Studio failed to load its JSON content.", error);
    app.innerHTML = `<section class="page-shell subpage"><span class="eyebrow">CONTENT UNAVAILABLE</span><h1 class="page-title">The studio could not load its guide library.</h1><p class="page-intro">Please open this site through a local web server or GitHub Pages. Browsers block JSON fetches when the HTML file is opened directly from disk. Check the browser console for the specific loading error.</p></section>`;
  }
}

document.addEventListener("click", (event) => {
  const tocLink = event.target.closest(".toc a");
  if (tocLink) {
    event.preventDefault();
    document.getElementById(tocLink.getAttribute("href").slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  if (event.target.closest(".search-result")) closeSearch();
  const action = event.target.closest("[data-action]");
  if (action) handleAction(action);
  const checklistTab = event.target.closest("[data-checklist]");
  if (checklistTab) {
    activeChecklist = checklistTab.dataset.checklist;
    render();
  }
  const category = event.target.closest("[data-command-category]");
  if (category) {
    activeCommandCategory = category.dataset.commandCategory;
    document.querySelectorAll("[data-command-category]").forEach((button) => button.classList.toggle("is-active", button === category));
    filterCommands(document.querySelector("[data-command-search]")?.value || "");
  }
  const searchFilter = event.target.closest("[data-search-filter]");
  if (searchFilter) {
    activeSearchFilter = searchFilter.dataset.searchFilter;
    document.querySelectorAll("[data-search-filter]").forEach((button) => button.classList.toggle("is-active", button === searchFilter));
    renderSearchResults(searchResultsNode, searchInput.value, activeSearchFilter);
  }
  if (event.target.closest("[data-open-search]")) openSearch();
  if (event.target.closest("[data-close-search]")) closeSearch();
  const navLink = event.target.closest(".primary-nav a");
  if (navLink) {
    document.getElementById("primary-nav").classList.remove("is-open");
    mobileMenu.setAttribute("aria-expanded", "false");
  }
});

document.addEventListener("input", (event) => {
  if (event.target.matches("[data-home-search]")) renderSearchResults(document.getElementById("home-search-results"), event.target.value, "all", true);
  if (event.target.matches("[data-academy-search]")) filterAcademy(event.target.value);
  if (event.target.matches("[data-command-search]")) filterCommands(event.target.value);
  if (event.target === searchInput) renderSearchResults(searchResultsNode, searchInput.value, activeSearchFilter);
});

document.addEventListener("change", (event) => {
  if (event.target.matches("[data-check-item]")) updateChecklistItem(event.target);
  if (event.target.matches("[data-academy-filter]")) {
    window.location.hash = event.target.value ? `academy?module=${event.target.value}` : "academy";
  }
});

mobileMenu.addEventListener("click", () => {
  const expanded = mobileMenu.getAttribute("aria-expanded") === "true";
  mobileMenu.setAttribute("aria-expanded", String(!expanded));
  mobileMenu.setAttribute("aria-label", expanded ? "Open navigation" : "Close navigation");
  document.getElementById("primary-nav").classList.toggle("is-open", !expanded);
});

searchDialog.addEventListener("click", (event) => {
  if (event.target === searchDialog) closeSearch();
});

searchDialog.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    const selected = searchResultsNode.querySelector(".search-result.is-selected") || searchResultsNode.querySelector(".search-result");
    if (selected) {
      event.preventDefault();
      selected.click();
    }
    return;
  }
  if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
  const results = [...searchResultsNode.querySelectorAll(".search-result")];
  if (!results.length) return;
  event.preventDefault();
  let selected = results.findIndex((item) => item.classList.contains("is-selected"));
  if (selected >= 0) results[selected].classList.remove("is-selected");
  selected = event.key === "ArrowDown" ? (selected + 1) % results.length : (selected <= 0 ? results.length - 1 : selected - 1);
  results[selected].classList.add("is-selected");
  results[selected].scrollIntoView({ block: "nearest" });
});

document.addEventListener("keydown", (event) => {
  const isApple = /Mac|iPhone|iPad/.test(navigator.platform);
  if ((isApple ? event.metaKey : event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (searchDialog.open) closeSearch();
    else openSearch();
  } else if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName) && !searchDialog.open) {
    event.preventDefault();
    openSearch();
  } else if (event.key === "Escape" && searchDialog.open) closeSearch();
});

window.addEventListener("hashchange", render);
window.addEventListener("scroll", () => {
  const reading = document.getElementById("reading-progress");
  if (reading) updateReadingProgress();
}, { passive: true });

init();
