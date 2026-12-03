/**
 * ファイルの改名とパスのコピー（ADR-0275）の判定。Obsidian の値は import しない（テストできるよう、純粋な関数だけを置く）。
 * メニューとダイアログは file-menu.ts
 */

/** Obsidian がファイル名に使えない文字と、リンクで意味を持つ文字。/ も入れて、フォルダをまたいで動かさない */
const BAD_CHARS = /[\\/:*?"<>|#^[\]]/;

export function fileNameError(name: string): string | null {
	if (name === "") return "名前を入れてください";
	if (BAD_CHARS.test(name)) return "名前に \\ / : * ? \" < > | # ^ [ ] は使えません";
	if (name.startsWith(".")) return "名前を . で始めると、隠しファイルになります";
	return null;
}

export type RenameTarget = { error: string } | { path: string };

/** 同じフォルダの中で、ファイルの名前（拡張子を含む）を変えられるか。変えられれば新しいパス */
export function fileRenameTarget(path: string, name: string, exists: (path: string) => boolean): RenameTarget {
	const bad = fileNameError(name);
	if (bad !== null) return { error: bad };
	const slash = path.lastIndexOf("/");
	const next = slash === -1 ? name : `${path.slice(0, slash + 1)}${name}`;
	if (next === path) return { error: "同じ名前です" };
	// 大文字小文字だけを変えるときは、同じファイルが見つかるので「すでにある」としない
	if (next.toLowerCase() !== path.toLowerCase() && exists(next)) return { error: `${next} がすでにあります` };
	return { path: next };
}

/** 名前の欄で最初に選ぶ範囲の終わり: 拡張子の前まで（拡張子がなければ全体） */
export function stemEnd(name: string): number {
	const dot = name.lastIndexOf(".");
	return dot > 0 ? dot : name.length;
}

/** メニューの名前 */
export const RENAME_LABEL = "Rename…";
export const COPY_VAULT_PATH_LABEL = "Copy vault path";
export const COPY_ABSOLUTE_PATH_LABEL = "Copy absolute path";
