import { setIcon, type App, type Editor, type Plugin } from "obsidian";
import { LinkPicker, insertAtCursor, renderRow, type PickerSource } from "../../../shared/src/link-picker.ts";
import { assetEntries, assetKind, formatBytes, kindIcon, searchAssets, type AssetInfo } from "../core/asset-pick";
import { attachmentMarkdown, type AttachMode } from "../core/attach";
import { formatDateTime } from "../core/date-format";

/**
 * @asset・/asset（ADR-0258）。asset/ にあるファイルを、縮小画像と大きいプレビューを見ながら検索ダイアログで選び、
 * カーソルの位置にリンクか埋め込みを入れる
 */

function resourceOf(app: App, path: string): string | null {
	const file = app.vault.getFileByPath(path);
	return file ? app.vault.getResourcePath(file) : null;
}

function iconBox(el: HTMLElement, cls: string, name: string): void {
	const box = el.createSpan({ cls, attr: { "aria-hidden": "true" } });
	setIcon(box, name);
}

function renderAssetRow(app: App, a: AssetInfo, el: HTMLElement): void {
	const kind = assetKind(a.name);
	renderRow(el, {
		lead: (l) => {
			const src = kind === "image" ? resourceOf(app, a.path) : null;
			// 見える行だけ読む（asset/ は増え続ける）
			if (src) l.createEl("img", { cls: "vt-asset-thumb", attr: { src, alt: "", loading: "lazy", decoding: "async" } });
			else iconBox(l, "vt-asset-thumb-icon", kindIcon(kind));
		},
		title: a.name,
		note: formatBytes(a.size),
	});
}

/** 画像は収めて、動画は最初のフレーム、それ以外は大きいアイコン。下に名前と大きさ・変更日時 */
function renderAssetPreview(app: App, a: AssetInfo | null, el: HTMLElement): void {
	if (!a) {
		el.createDiv({ cls: "vt-asset-preview-empty", text: "No file selected" });
		return;
	}
	const kind = assetKind(a.name);
	const media = el.createDiv({ cls: "vt-asset-preview-media" });
	const src = kind === "image" || kind === "video" ? resourceOf(app, a.path) : null;
	if (src && kind === "image") {
		media.createEl("img", { attr: { src, alt: a.name, decoding: "async" } });
	} else if (src && kind === "video") {
		const video = media.createEl("video", { attr: { src, preload: "metadata", playsinline: "" } });
		video.muted = true;
	} else {
		iconBox(media, "vt-asset-preview-icon", kindIcon(kind));
	}
	el.createDiv({ cls: "vt-asset-preview-name", text: a.name, attr: { title: a.name } });
	el.createDiv({ cls: "vt-asset-preview-meta", text: `${formatBytes(a.size)} · ${formatDateTime(new Date(a.mtime), "YYYY-MM-DD HH:mm")}` });
}

function assetSource(app: App, editor: Editor, mode: AttachMode): PickerSource<AssetInfo> {
	const assets = assetEntries(app.vault.getFiles().map((f) => ({ path: f.path, mtime: f.stat.mtime, size: f.stat.size })));
	return {
		placeholder: mode === "embed" ? "Search asset/ to embed" : "Search asset/ to link",
		search: (q) => searchAssets(assets, q),
		render: (a, el) => renderAssetRow(app, a, el),
		preview: (a, el) => renderAssetPreview(app, a, el),
		choose: (a) => insertAtCursor(editor, attachmentMarkdown(a.path, mode)),
		empty: assets.length === 0 ? "No files in asset/" : "No matches",
	};
}

export function installAssetInsert(plugin: Plugin): void {
	const app = plugin.app;
	const open = (editor: Editor, mode: AttachMode) => new LinkPicker(app, assetSource(app, editor, mode)).open();
	plugin.addCommand({ id: "insert-asset-link", name: "Insert asset as link", icon: "link", editorCallback: (editor) => open(editor, "link") });
	plugin.addCommand({ id: "insert-asset-embed", name: "Insert asset as embed", icon: "images", editorCallback: (editor) => open(editor, "embed") });
}
