import { describe, expect, it } from "vitest";
import { groupShortcuts, isShortcutsNote, shortcutsKey, shortcutsTitle } from "../src/shortcuts";
import type { ViewEntry } from "../src/views";

const entry = (plugin: string, name: string, icon?: string): ViewEntry => ({
	commandId: `${plugin}:open-${name.toLowerCase()}`,
	viewType: `${plugin}-${name.toLowerCase()}`,
	name,
	plugin,
	icon,
	open: false,
});

describe("ショートカットノートのヘッダー（ADR-0260）", () => {
	it("type が shortcuts のノートだけに出す", () => {
		expect(isShortcutsNote({ type: "shortcuts" })).toBe(true);
		expect(isShortcutsNote({ type: "note" })).toBe(false);
		expect(isShortcutsNote({})).toBe(false);
		expect(isShortcutsNote(undefined)).toBe(false);
	});

	it("タイトルは frontmatter の title、なければ Shortcuts", () => {
		expect(shortcutsTitle({ title: "よく使う" })).toBe("よく使う");
		expect(shortcutsTitle({ title: "  " })).toBe("Shortcuts");
		expect(shortcutsTitle({ type: "shortcuts" })).toBe("Shortcuts");
		expect(shortcutsTitle(null)).toBe("Shortcuts");
	});

	it("プラグインごとのまとまりに、決まった順（Tasks・Notes・Updates・Slides）で分け、中は元の順のまま", () => {
		const entries = [entry("pkm-slide", "List"), entry("pkm-template", "Notes"), entry("pkm-task", "Today"), entry("pkm-updates", "View"), entry("pkm-task", "Inbox")];
		const groups = groupShortcuts(entries);
		expect(groups.map((g) => g.title)).toEqual(["Tasks", "Notes", "Updates", "Slides"]);
		expect(groups[0]!.entries.map((e) => e.name)).toEqual(["Today", "Inbox"]);
	});

	it("候補のないまとまりは出さない。候補がなければ空", () => {
		expect(groupShortcuts([entry("pkm-template", "Notes")]).map((g) => g.title)).toEqual(["Notes"]);
		expect(groupShortcuts([])).toEqual([]);
	});

	it("描き直しの鍵は、タイトルかボタンが変わったときだけ変わる（開いているかどうかでは変わらない）", () => {
		const a = groupShortcuts([entry("pkm-task", "Today", "sun")]);
		const opened = groupShortcuts([{ ...entry("pkm-task", "Today", "sun"), open: true }]);
		expect(shortcutsKey("Shortcuts", a)).toBe(shortcutsKey("Shortcuts", opened));
		expect(shortcutsKey("Shortcuts", a)).not.toBe(shortcutsKey("Other", a));
		expect(shortcutsKey("Shortcuts", a)).not.toBe(shortcutsKey("Shortcuts", groupShortcuts([entry("pkm-task", "Today", "sun"), entry("pkm-task", "Inbox")])));
	});
});
