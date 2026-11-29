"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => PkmViewSelectorPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/views.ts
var SOURCE_PLUGINS = ["pkm-task", "pkm-template", "pkm-updates", "pkm-slide"];
var OPEN_PREFIX = /^Open\s+/;
var OPEN_SUFFIX = /\s*を開く$/;
function collectViews(commands, isViewType, isOpen) {
  const entries = [];
  for (const plugin of SOURCE_PLUGINS) {
    const prefix = `${plugin}:open-`;
    for (const c of commands) {
      if (!c.id.startsWith(prefix)) continue;
      const viewType = `${plugin}-${c.id.slice(prefix.length)}`;
      if (!isViewType(viewType)) continue;
      const bare = c.name.replace(/^[^:]*:\s*/, "");
      entries.push({ commandId: c.id, viewType, name: bare.replace(OPEN_PREFIX, "").replace(OPEN_SUFFIX, "") || bare, plugin, icon: c.icon, open: isOpen(viewType) });
    }
  }
  return entries;
}
function matchViews(query, entries) {
  const q = query.trim().toLowerCase().replace(/\s+/g, "");
  if (!q) return [...entries];
  const scored = [];
  entries.forEach((entry, index) => {
    const score = Math.max(scoreOf(q, entry.name.toLowerCase()), scoreOf(q, entry.plugin.toLowerCase()) - 100);
    if (score > Number.NEGATIVE_INFINITY) scored.push({ entry, score, index });
  });
  return scored.sort((a, b) => b.score - a.score || a.index - b.index).map((s) => s.entry);
}
function scoreOf(q, text) {
  if (text.startsWith(q)) return 1e3 - text.length;
  const at = text.indexOf(q);
  if (at >= 0) return 500 - at;
  let pos = 0;
  let gaps = 0;
  for (const ch of q) {
    const found = text.indexOf(ch, pos);
    if (found < 0) return Number.NEGATIVE_INFINITY;
    gaps += found - pos;
    pos = found + 1;
  }
  return 100 - gaps;
}

// src/shortcuts.ts
var SHORTCUTS_TYPE = "shortcuts";
var GROUP_TITLES = {
  "pkm-task": "Tasks",
  "pkm-template": "Notes",
  "pkm-updates": "Updates",
  "pkm-slide": "Slides"
};
function isShortcutsNote(frontmatter) {
  return frontmatter?.type === SHORTCUTS_TYPE;
}
function shortcutsTitle(frontmatter) {
  const title = frontmatter?.title;
  return typeof title === "string" && title.trim() !== "" ? title.trim() : "Shortcuts";
}
function groupShortcuts(entries) {
  const groups = [];
  for (const plugin of SOURCE_PLUGINS) {
    const inGroup = entries.filter((e) => e.plugin === plugin);
    if (inGroup.length > 0) groups.push({ plugin, title: GROUP_TITLES[plugin], entries: inGroup });
  }
  return groups;
}
function shortcutsKey(title, groups) {
  return JSON.stringify([title, groups.map((g) => [g.plugin, g.entries.map((e) => [e.commandId, e.name, e.icon ?? ""])])]);
}

// ../shared/src/modal-keys.ts
function registerCloseKey(modal) {
  modal.scope.register(["Mod"], "w", () => {
    modal.close();
    return false;
  });
}

// ../shared/src/header-mount.ts
var HEADER_SIZERS = ".cm-sizer, .markdown-preview-sizer";
function headerContainer(sizer) {
  if (!sizer.className.split(" ").includes("markdown-preview-sizer")) return sizer;
  return Array.from(sizer.children).find((c) => c.className.split(" ").includes("mod-header")) ?? null;
}
function findHost(sizer, className) {
  for (const child of Array.from(sizer.children)) if (child.className === className) return child;
  return null;
}
function keepFirst(sizer, host) {
  if (sizer.firstElementChild === host) return false;
  sizer.prepend(host);
  return true;
}
function placeHeaders(sizers, className, show, create) {
  const hosts = [];
  const removed = [];
  for (const sizer of sizers) {
    let host = findHost(sizer, className);
    if (!show) {
      if (host) {
        host.remove();
        removed.push(host);
      }
      continue;
    }
    if (!host) host = create();
    keepFirst(sizer, host);
    hosts.push(host);
  }
  return { hosts, removed };
}
function headerMissing(sizers, className) {
  return sizers.some((sizer) => sizer.firstElementChild?.className !== className);
}
function eachSafely(items, fn) {
  const errors = [];
  for (const item of items) {
    try {
      fn(item);
    } catch (e) {
      errors.push(e);
    }
  }
  return errors;
}
function remeasureEditor(view) {
  const cm = view.editor?.cm;
  cm?.requestMeasure?.();
}
function installHeaderMount(options) {
  const { plugin, className } = options;
  const { app } = plugin;
  const observers = /* @__PURE__ */ new Map();
  const resizers = /* @__PURE__ */ new Map();
  const scrolls = /* @__PURE__ */ new Map();
  const report = (errors) => {
    for (const e of errors) console.error(`[${plugin.manifest.id}] header`, e);
  };
  const sizersOf = (view) => Array.from(view.contentEl.querySelectorAll(HEADER_SIZERS)).flatMap((sizer) => {
    const target = headerContainer(sizer);
    return target ? [target] : [];
  });
  const watch = (view, sizer, host) => {
    unwatch(sizer);
    const keep = new MutationObserver(() => {
      keepFirst(sizer, host);
    });
    keep.observe(sizer, { childList: true });
    const list = [keep];
    const parent = sizer.parentElement;
    if (parent) {
      const replaced = new MutationObserver(() => {
        if (!sizer.isConnected) check(view);
      });
      replaced.observe(parent, { childList: true });
      list.push(replaced);
    }
    observers.set(sizer, list);
    if (options.resized && !resizers.has(host) && typeof ResizeObserver !== "undefined") {
      const resized = options.resized;
      const ro = new ResizeObserver(() => {
        try {
          resized(view);
        } catch (e) {
          report([e]);
        }
      });
      ro.observe(host);
      resizers.set(host, ro);
    }
  };
  const unwatch = (sizer) => {
    for (const o of observers.get(sizer) ?? []) o.disconnect();
    observers.delete(sizer);
  };
  const unresize = (host) => {
    resizers.get(host)?.disconnect();
    resizers.delete(host);
  };
  let pending = /* @__PURE__ */ new Set();
  let frame;
  const check = (view) => {
    pending.add(view);
    if (frame !== void 0) return;
    frame = window.requestAnimationFrame(() => {
      frame = void 0;
      const views = Array.from(pending);
      pending = /* @__PURE__ */ new Set();
      report(
        eachSafely(views, (v) => {
          if (scrolls.get(v.contentEl)?.shown && headerMissing(sizersOf(v), className)) mount(v);
        })
      );
    });
  };
  const listenScroll = (view, shown) => {
    const el = view.contentEl;
    const entry = scrolls.get(el);
    if (entry) {
      entry.shown = shown;
      return;
    }
    const onScroll = () => check(view);
    el.addEventListener("scroll", onScroll, { capture: true, passive: true });
    scrolls.set(el, { off: () => el.removeEventListener("scroll", onScroll, { capture: true }), shown });
  };
  const mount = (view) => {
    const sizers = sizersOf(view);
    const model = options.model(view);
    const { hosts, removed } = placeHeaders(sizers, className, model !== null, () => {
      const el = document.createElement("div");
      el.className = className;
      return el;
    });
    for (const host of removed) {
      unresize(host);
      options.clear(host);
    }
    for (const sizer of sizers) {
      const host = findHost(sizer, className);
      if (host) watch(view, sizer, host);
      else unwatch(sizer);
    }
    listenScroll(view, model !== null);
    if (model !== null) report(eachSafely(hosts, (host) => options.draw(host, model, view)));
  };
  const refresh = () => {
    const views = options.views();
    report(eachSafely(views, mount));
    for (const sizer of Array.from(observers.keys())) if (!sizer.isConnected) unwatch(sizer);
    for (const host of Array.from(resizers.keys())) if (!host.isConnected) unresize(host);
    const open = new Set(views.map((v) => v.contentEl));
    for (const [el, entry] of Array.from(scrolls)) {
      if (open.has(el) && el.isConnected) continue;
      entry.off();
      scrolls.delete(el);
    }
  };
  let timer;
  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(refresh, 100);
  };
  const now = () => {
    const view = options.activeView();
    if (view) report(eachSafely([view], mount));
    schedule();
  };
  const on = (ref) => plugin.registerEvent(ref);
  on(app.workspace.on("file-open", now));
  on(app.workspace.on("active-leaf-change", now));
  on(app.workspace.on("layout-change", schedule));
  on(app.metadataCache.on("changed", schedule));
  on(app.metadataCache.on("resolved", schedule));
  app.workspace.onLayoutReady(refresh);
  plugin.register(() => {
    window.clearTimeout(timer);
    if (frame !== void 0) window.cancelAnimationFrame(frame);
    for (const list of observers.values()) for (const o of list) o.disconnect();
    observers.clear();
    for (const ro of resizers.values()) ro.disconnect();
    resizers.clear();
    for (const entry of scrolls.values()) entry.off();
    scrolls.clear();
    const selector = className.split(" ").map((c) => `.${c}`).join("");
    for (const host of Array.from(document.querySelectorAll(selector))) {
      options.clear(host);
      host.remove();
    }
  });
}

// src/main.ts
var ViewSelectorModal = class extends import_obsidian.SuggestModal {
  constructor(app, entries, run) {
    super(app);
    this.entries = entries;
    this.run = run;
    registerCloseKey(this);
    this.setPlaceholder("Find a View (Issues, Inbox, Notes \u2026)");
    this.emptyStateText = entries.length ? "No matching Views" : "View \u304C\u3042\u308A\u307E\u305B\u3093\uFF08pkm-task \u304B pkm-template \u304C\u6709\u52B9\u306B\u306A\u3063\u3066\u3044\u307E\u305B\u3093\uFF09";
    this.setInstructions([
      { command: "\u2191\u2193", purpose: "to navigate" },
      { command: "\u21B5", purpose: "to open" },
      { command: "esc", purpose: "to dismiss" }
    ]);
  }
  entries;
  run;
  getSuggestions(query) {
    return matchViews(query, this.entries);
  }
  renderSuggestion(entry, el) {
    el.addClass("mod-complex");
    const icon = el.createDiv({ cls: "suggestion-icon" }).createSpan({ cls: "suggestion-flair" });
    (0, import_obsidian.setIcon)(icon, entry.icon ?? "layout-list");
    const content = el.createDiv({ cls: "suggestion-content" });
    content.createDiv({ cls: "suggestion-title", text: entry.name });
    content.createDiv({ cls: "suggestion-note", text: entry.plugin });
    if (entry.open) el.createDiv({ cls: "suggestion-aux" }).createSpan({ cls: "suggestion-hotkey", text: "open" });
  }
  onChooseSuggestion(entry) {
    this.run(entry);
  }
};
var SHORTCUTS_HEADER_CLASS = "vt-sc-header";
var PkmViewSelectorPlugin = class extends import_obsidian.Plugin {
  onload() {
    this.installShortcutsHeader();
    this.addCommand({
      id: "open",
      name: "Find and open a View",
      icon: "layout-list",
      hotkeys: [{ modifiers: ["Mod"], key: "k" }],
      callback: () => this.openSelector()
    });
  }
  collect() {
    const app = this.app;
    return collectViews(
      Object.values(app.commands.commands),
      (type) => type in app.viewRegistry.viewByType,
      (type) => app.workspace.getLeavesOfType(type).length > 0
    );
  }
  run(entry) {
    this.app.commands.executeCommandById(entry.commandId);
  }
  openSelector() {
    new ViewSelectorModal(this.app, this.collect(), (entry) => this.run(entry)).open();
  }
  /**
   * type が shortcuts のノート（shortcuts.md）の一番上に、各 View を開くボタンを差し込む（ADR-0260）。
   * 候補は Cmd+K のダイアログと同じ集め方。本文はふつうのエディタで、自由にリンクを書く
   */
  installShortcutsHeader() {
    const { app } = this;
    installHeaderMount({
      plugin: this,
      className: SHORTCUTS_HEADER_CLASS,
      views: () => {
        const views = [];
        app.workspace.iterateAllLeaves((leaf) => {
          if (leaf.view instanceof import_obsidian.MarkdownView) views.push(leaf.view);
        });
        return views;
      },
      activeView: () => app.workspace.getActiveViewOfType(import_obsidian.MarkdownView),
      model: (view) => {
        const file = view.file;
        const fm = file ? app.metadataCache.getFileCache(file)?.frontmatter : void 0;
        if (!isShortcutsNote(fm)) return null;
        return { title: shortcutsTitle(fm), groups: groupShortcuts(this.collect()) };
      },
      draw: (host, model) => this.drawShortcuts(host, model),
      clear: (host) => {
        host.empty();
        delete host.dataset.key;
      },
      resized: remeasureEditor
    });
  }
  drawShortcuts(host, model) {
    const key = shortcutsKey(model.title, model.groups);
    if (host.dataset.key === key) return;
    host.dataset.key = key;
    host.empty();
    host.createDiv({ cls: "vt-sc-title", text: model.title });
    if (model.groups.length === 0) {
      host.createDiv({ cls: "vt-sc-empty", text: "View \u304C\u3042\u308A\u307E\u305B\u3093\uFF08pkm-task \u304B pkm-template \u304C\u6709\u52B9\u306B\u306A\u3063\u3066\u3044\u307E\u305B\u3093\uFF09" });
      return;
    }
    for (const group of model.groups) {
      const section = host.createEl("section", { cls: "vt-sc-group" });
      section.createDiv({ cls: "vt-sc-group-title", text: group.title, attr: { "aria-hidden": "true" } });
      const list = section.createDiv({ cls: "vt-sc-buttons", attr: { role: "group", "aria-label": group.title } });
      for (const entry of group.entries) {
        const button = list.createEl("button", { cls: "vt-sc-button", attr: { type: "button" } });
        (0, import_obsidian.setIcon)(button.createSpan({ cls: "vt-sc-icon", attr: { "aria-hidden": "true" } }), entry.icon ?? "layout-list");
        button.createSpan({ cls: "vt-sc-label", text: entry.name });
        button.addEventListener("click", () => this.run(entry));
      }
    }
  }
};
