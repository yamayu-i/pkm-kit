/**
 * /asset と @asset（ADR-0258）。asset/ にあるファイルの一覧・検索・種類。Obsidian に依存しない
 */
import { ASSET_FOLDER, EMBED_KINDS, splitExt } from "./attach";

export interface AssetInfo {
	/** `asset/…` */
	path: string;
	name: string;
	/** 変更日時（ミリ秒） */
	mtime: number;
	/** 大きさ（バイト） */
	size: number;
}

export type AssetKind = keyof typeof EMBED_KINDS | "other";

/** 入れる先にならないので出さない拡張子（図のソース） */
const HIDDEN_EXT = new Set(["d2"]);

/** asset/ 直下のファイル。図のソースは除く */
export function assetEntries(files: readonly { path: string; mtime: number; size: number }[]): AssetInfo[] {
	const prefix = `${ASSET_FOLDER}/`;
	return files.flatMap((f) => {
		if (!f.path.startsWith(prefix)) return [];
		const name = f.path.slice(prefix.length);
		if (name === "" || name.includes("/")) return [];
		if (HIDDEN_EXT.has(splitExt(name).ext.toLowerCase())) return [];
		return [{ path: f.path, name, mtime: f.mtime, size: f.size }];
	});
}

/** 打った語（空白で区切る）をすべてファイル名に含むもの。並びは変更日時の新しい順 */
export function searchAssets(assets: readonly AssetInfo[], input: string): AssetInfo[] {
	const words = input.trim().toLowerCase().split(/\s+/).filter((w) => w !== "");
	return assets
		.filter((a) => {
			const name = a.name.toLowerCase();
			return words.every((w) => name.includes(w));
		})
		.sort((a, b) => b.mtime - a.mtime);
}

export function assetKind(name: string): AssetKind {
	const ext = splitExt(name).ext.toLowerCase();
	for (const [kind, exts] of Object.entries(EMBED_KINDS) as [keyof typeof EMBED_KINDS, readonly string[]][]) {
		if (exts.includes(ext)) return kind;
	}
	return "other";
}

/** 種類のアイコン（Lucide の名前） */
export function kindIcon(kind: AssetKind): string {
	switch (kind) {
		case "image":
			return "image";
		case "video":
			return "file-video";
		case "audio":
			return "file-audio";
		case "pdf":
			return "file-text";
		default:
			return "file";
	}
}

const UNITS = ["KB", "MB", "GB"];

/** `1023 B`・`1.5 KB`・`20.0 MB` */
export function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	let n = bytes / 1024;
	let i = 0;
	while (n >= 1024 && i < UNITS.length - 1) {
		n /= 1024;
		i++;
	}
	return `${n.toFixed(1)} ${UNITS[i]}`;
}
