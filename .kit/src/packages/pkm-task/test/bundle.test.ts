import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const bundlePath = fileURLToPath(new URL("../../../../../.obsidian/plugins/pkm-task/main.js", import.meta.url));
const require = createRequire(import.meta.url);

/** main.js の読み込みと onload に必要な分だけの Obsidian API */
/** 端末のレイアウトにあるタブ（iterateAllLeaves が返す） */
interface LeafLike {
	view?: { getViewType?(): string };
	getViewState?(): { type: string };
	detach(): void;
}

function obsidianMock(leaves: LeafLike[] = []) {
	const commands: { id: string; name: string }[] = [];
	const extensions: unknown[] = [];
	const postProcessors: unknown[] = [];
	const views: string[] = [];
	const creators = new Map<string, (leaf: unknown) => { getViewType(): string; getDisplayText(): string; getIcon(): string }>();
	const events: string[] = [];
	let layoutReady: (() => void) | null = null;
	/** ステータスバーの項目（ADR-0075）。Obsidian が HTMLElement に足すメソッドの分だけ */
	const statusItems: { text: string; shown: boolean; classes: string[] }[] = [];
	/** 本物の ItemView と同じく、コンストラクタの中で getViewType を呼ぶ */
	class ItemView {
		constructor(readonly leaf: unknown) {
			(this as unknown as { getViewType(): string }).getViewType();
		}
	}
	class Plugin {
		app = {
			vault: { getFiles: () => [], getMarkdownFiles: () => [], on: () => ({}) },
			metadataCache: { on: (name: string) => (events.push(`metadataCache:${name}`), {}), getFileCache: () => null },
			workspace: {
				onLayoutReady: (fn: () => void) => (layoutReady = fn),
				on: (name: string) => (events.push(`workspace:${name}`), {}),
				iterateAllLeaves: (fn: (leaf: LeafLike) => void) => leaves.forEach(fn),
				getActiveViewOfType: () => null,
			},
		};
		registerEditorExtension(ext: unknown) {
			extensions.push(ext);
		}
		registerMarkdownPostProcessor(fn: unknown) {
			postProcessors.push(fn);
		}
		addCommand(c: { id: string; name: string }) {
			commands.push(c);
		}
		addRibbonIcon() {}
		addStatusBarItem() {
			const item = { text: "", shown: true, classes: [] as string[] };
			statusItems.push(item);
			return {
				addClass: (...c: string[]) => item.classes.push(...c),
				toggle: (show: boolean) => (item.shown = show),
				setText: (t: string) => (item.text = t),
				addEventListener: () => {},
			};
		}
		register() {}
		registerInterval(id: number) {
			return id;
		}
		registerEvent() {}
		registerDomEvent() {}
		registerView(type: string, creator: (leaf: unknown) => { getViewType(): string; getDisplayText(): string; getIcon(): string }) {
			views.push(type);
			creators.set(type, creator);
		}
		addSettingTab() {}
		async loadData() {
			return null;
		}
		async saveData() {}
	}
	class Modal {}
	return {
		obsidian: {
			Plugin,
			Modal,
			ItemView,
			PluginSettingTab: class {},
			Setting: class {},
			SuggestModal: Modal,
			FuzzySuggestModal: Modal,
			Notice: class {},
			Menu: class {},
			Keymap: {},
			MarkdownView: class {},
			Platform: { isMobile: false },
			TFile: class {},
			editorInfoField: {},
			editorLivePreviewField: {},
			MarkdownRenderChild: class {},
			normalizePath: (p: string) => p,
			setTooltip: () => {},
		},
		statusItems,
		commands,
		extensions,
		postProcessors,
		events,
		views,
		creators,
		ready: () => layoutReady?.(),
	};
}

describe.skipIf(!existsSync(bundlePath))("ビルド済み main.js", () => {
	// Obsidian では window がある（ステータスバーの更新の setInterval。ADR-0075）
	beforeEach(() => vi.stubGlobal("window", { setInterval: () => 0 }));
	afterEach(() => vi.unstubAllGlobals());

	it("Obsidian 以外を require せず、onload でコマンドと画面のヘッダーの差し込みを登録する（ADR-0077）", async () => {
		const mock = obsidianMock();
		const required = new Set<string>();
		const req = (name: string) => {
			required.add(name);
			if (name === "obsidian") return mock.obsidian;
			// CodeMirror は Obsidian が渡すもの。テストでは実物を使う（ADR-0158）
			if (name === "@codemirror/state" || name === "@codemirror/view") return require(name);
			throw new Error(`unexpected require: ${name}`);
		};
		const module = { exports: {} as { default: new () => { onload(): Promise<void> } } };
		new Function("module", "exports", "require", readFileSync(bundlePath, "utf8"))(module, module.exports, req);
		const plugin = new module.exports.default();
		await plugin.onload();
		mock.ready();
		expect([...required].sort()).toEqual(["@codemirror/state", "@codemirror/view", "obsidian"]);
		expect(mock.commands.map((c) => c.id)).toEqual([
			"open-daily",
			"open-issues",
			"open-inbox",
			"open-organize",
			"open-scheduled",
			"open-projects",
			"open-someday",
			"open-routines",
			"open-members",
			"open-labels",
			"open-presets",
			// @issue などのリンクの挿入（ADR-0194）
			"insert-issue-link",
			"insert-sub-issue-link",
			"insert-member-link",
			"insert-routine-link",
			"capture-issues",
			"open-tasks-now",
		]);
		// Board groups の View は廃止した（ADR-0137）。Projects を足した（ADR-0231）。Tasks サイドバーは廃止した（ADR-0260）
		expect(mock.views).toHaveLength(11);
		// ヘッダーは CodeMirror の widget ではなく、ノートを開いたときに差し込む。拡張は Live Preview のサブの領域の描き替え（ADR-0158）と、リンクのチップ（ADR-0194）
		expect(mock.extensions).toHaveLength(2);
		// リーディング表示で、issue の md のサブの領域をアコーディオンに描く（ADR-0158）。本文のリンクをチップに描く（ADR-0194）
		expect(mock.postProcessors).toHaveLength(2);
		expect(mock.events).toEqual(expect.arrayContaining(["workspace:file-open", "workspace:active-leaf-change", "workspace:layout-change"]));
		// 記録中がなければ、ステータスバーの項目は隠れている（ADR-0075）
		expect(mock.statusItems).toEqual([{ text: "", shown: false, classes: ["mod-clickable", "pkm-task-running-status"] }]);
	});

	it("端末のレイアウトに残った Tasks サイドバーのタブを、起動時に閉じる（ADR-0260）", async () => {
		const detached: string[] = [];
		const leaf = (name: string, viewType: string, stateType = viewType): LeafLike => ({
			view: { getViewType: () => viewType },
			getViewState: () => ({ type: stateType }),
			detach: () => detached.push(name),
		});
		// View の登録がないタブは、空のビューで開き、状態に元の type が残る
		const mock = obsidianMock([leaf("orphan", "empty", "pkm-task-sidebar"), leaf("registered", "pkm-task-sidebar"), leaf("note", "markdown"), leaf("today", "pkm-task-daily")]);
		const req = (name: string) => (name === "obsidian" ? mock.obsidian : require(name));
		const module = { exports: {} as { default: new () => { onload(): Promise<void> } } };
		new Function("module", "exports", "require", readFileSync(bundlePath, "utf8"))(module, module.exports, req);
		await new module.exports.default().onload();
		expect(detached).toEqual([]);
		mock.ready();
		expect(detached).toEqual(["orphan", "registered"]);
	});

	it("登録した View をすべて作れる（親のコンストラクタが getViewType を呼んでも落ちない）", async () => {
		const mock = obsidianMock();
		const req = (name: string) => (name === "obsidian" ? mock.obsidian : require(name));
		const module = { exports: {} as { default: new () => { onload(): Promise<void> } } };
		new Function("module", "exports", "require", readFileSync(bundlePath, "utf8"))(module, module.exports, req);
		await new module.exports.default().onload();
		expect(mock.creators.size).toBe(11);
		for (const [type, create] of mock.creators) {
			const view = create({});
			expect(view.getViewType()).toBe(type);
			expect(view.getDisplayText()).not.toBe("");
			expect(view.getIcon()).not.toBe("");
		}
	});
});
