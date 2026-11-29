/**
 * ショートカットノート（`shortcuts.md`、type `shortcuts`）のヘッダーに出すボタンのまとまり（ADR-0260）。
 * Obsidian の値は import しない（テストできるよう、純粋な関数だけを置く）
 */
import { SOURCE_PLUGINS, type ViewEntry } from "./views";

/** ショートカットノートの type */
export const SHORTCUTS_TYPE = "shortcuts";

/** まとまりの見出し（プラグインの順は SOURCE_PLUGINS） */
const GROUP_TITLES: Record<(typeof SOURCE_PLUGINS)[number], string> = {
	"pkm-task": "Tasks",
	"pkm-template": "Notes",
	"pkm-updates": "Updates",
	"pkm-slide": "Slides",
};

export interface ShortcutGroup {
	plugin: string;
	title: string;
	entries: ViewEntry[];
}

/** ヘッダーを出すノートか。frontmatter の type で決める */
export function isShortcutsNote(frontmatter: Record<string, unknown> | undefined | null): boolean {
	return frontmatter?.type === SHORTCUTS_TYPE;
}

/** ヘッダーのタイトル。frontmatter の title、なければ「Shortcuts」 */
export function shortcutsTitle(frontmatter: Record<string, unknown> | undefined | null): string {
	const title = frontmatter?.title;
	return typeof title === "string" && title.trim() !== "" ? title.trim() : "Shortcuts";
}

/** View をプラグインごとのまとまりに分ける。候補のないまとまりは出さない。並びは SOURCE_PLUGINS の順、中は元の順 */
export function groupShortcuts(entries: readonly ViewEntry[]): ShortcutGroup[] {
	const groups: ShortcutGroup[] = [];
	for (const plugin of SOURCE_PLUGINS) {
		const inGroup = entries.filter((e) => e.plugin === plugin);
		if (inGroup.length > 0) groups.push({ plugin, title: GROUP_TITLES[plugin], entries: inGroup });
	}
	return groups;
}

/** 描き直しが要るかを比べる鍵（同じなら描き直さない。本文の編集中に、ボタンを作り直さない） */
export function shortcutsKey(title: string, groups: readonly ShortcutGroup[]): string {
	return JSON.stringify([title, groups.map((g) => [g.plugin, g.entries.map((e) => [e.commandId, e.name, e.icon ?? ""])])]);
}
