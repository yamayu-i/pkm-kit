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
  default: () => PkmRibbonPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/core/buttons.ts
var BUTTONS = [
  // View へのボタンと自由なリンクを持つショートカットノート（ADR-0260）
  { icon: "layout-grid", title: "Open shortcuts", command: "pkm-template:open-shortcuts" },
  { icon: "calendar", title: "Open today's daily note", command: "pkm-template:open-todays-daily" },
  { icon: "sun", title: "Open Today", command: "pkm-task:open-daily" },
  // 日中のスキマ時間の整理と、Next を見直す入口（ADR-0262）
  { icon: "inbox", title: "Open Organize", command: "pkm-task:open-organize" },
  // 今の状態・実行中のタスク群・タスクリストのダイアログ（ADR-0154）
  { icon: "timer", title: "Tasks Now", command: "pkm-task:open-tasks-now" },
  { icon: "bell", title: "Open PKM Updates", command: "pkm-updates:open-view" },
  { icon: "list-plus", title: "Capture issues", command: "pkm-task:capture-issues" },
  // pull と push を 1 つの同期にした（ADR-0089 の 3）
  { icon: "refresh-cw", title: "Git: Sync", command: "pkm-git:sync" }
];
var BADGE_CHANGED_EVENT = "pkm-ribbon:badge-changed";
function pluginIdOf(command) {
  const i = command.indexOf(":");
  return i < 0 ? command : command.slice(0, i);
}
function badgeText(count) {
  if (typeof count !== "number" || !Number.isFinite(count)) return null;
  const n = Math.floor(count);
  if (n <= 0) return null;
  return n >= 100 ? "99+" : String(n);
}
function badgeOf(value) {
  if (typeof value === "object" && value !== null) {
    const { count, tone } = value;
    if (tone !== "error" && tone !== "warning") return null;
    if (count === null) return { text: null, tone };
    const text2 = badgeText(count);
    return text2 === null ? null : { text: text2, tone };
  }
  const text = badgeText(value);
  return text === null ? null : { text, tone: null };
}

// src/main.ts
var BADGE_CLASS = "vt-ribbon-badge";
var PkmRibbonPlugin = class extends import_obsidian.Plugin {
  onload() {
    const app = this.app;
    const icons = /* @__PURE__ */ new Map();
    for (const b of BUTTONS) {
      const el = this.addRibbonIcon(b.icon, b.title, () => {
        if (!app.commands.executeCommandById(b.command)) new import_obsidian.Notice(`${b.title}: ${pluginIdOf(b.command)} \u304C\u6709\u52B9\u306B\u306A\u3063\u3066\u3044\u307E\u305B\u3093`);
      });
      icons.set(b.command, { button: b, el });
    }
    const refresh = (command) => {
      const icon = icons.get(command);
      if (!icon) return;
      let count = null;
      try {
        count = app.plugins?.getPlugin?.(pluginIdOf(command))?.getRibbonBadge?.(command) ?? null;
      } catch (e) {
        console.error(`pkm-ribbon: ${command} \u306E\u30D0\u30C3\u30B8\u306E\u6570\u3092\u8AAD\u3081\u307E\u305B\u3093\u3067\u3057\u305F`, e);
      }
      setBadge(icon.el, icon.button.title, badgeOf(count));
    };
    const refreshAll = () => {
      for (const command of icons.keys()) refresh(command);
    };
    this.registerEvent(this.app.workspace.on(BADGE_CHANGED_EVENT, (command) => typeof command === "string" && refresh(command)));
    this.app.workspace.onLayoutReady(refreshAll);
  }
};
function setBadge(el, title, view) {
  let badge = el.querySelector(`.${BADGE_CLASS}`);
  if (view === null) {
    badge?.remove();
    el.removeClass?.("vt-ribbon-badge-host");
    el.setAttribute("aria-label", title);
    return;
  }
  if (!badge) {
    badge = document.createElement("span");
    badge.setAttribute("aria-hidden", "true");
    el.appendChild(badge);
  }
  badge.className = BADGE_CLASS;
  badge.setAttribute("data-tone", view.tone ?? "");
  badge.setAttribute("data-dot", view.text === null ? "true" : "");
  el.addClass?.("vt-ribbon-badge-host");
  badge.textContent = view.text ?? "";
  const state = view.text ?? (view.tone === "warning" ? "needs attention" : "attention");
  el.setAttribute("aria-label", `${title} (${state})`);
}
