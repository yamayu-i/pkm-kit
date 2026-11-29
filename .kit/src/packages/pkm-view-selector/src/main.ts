import { MarkdownView, Plugin, SuggestModal, setIcon, type App, type Command } from "obsidian";
import { collectViews, matchViews, type ViewEntry } from "./views";
import { groupShortcuts, isShortcutsNote, shortcutsKey, shortcutsTitle, type ShortcutGroup } from "./shortcuts";
import { registerCloseKey } from "../../shared/src/modal-keys";
import { installHeaderMount, remeasureEditor } from "../../shared/src/header-mount.ts";

/**
 * pkm-task・pkm-template・pkm-updates の一覧の View を、1 つのダイアログから探して開く（ADR-0072）。
 * ショートカットノートのヘッダーにも、同じ候補をボタンで並べる（ADR-0260）。
 * どのプラグインも import しない。実行時にコマンドの登録から候補を集め、選んだらコマンドを ID で呼ぶ
 */

/** Obsidian の公開の型にはないが、コマンドと View の登録を読むのに使う */
interface Internals {
	commands: { commands: Record<string, Command>; executeCommandById(id: string): boolean };
	viewRegistry: { viewByType: Record<string, unknown> };
}

class ViewSelectorModal extends SuggestModal<ViewEntry> {
	constructor(
		app: App,
		private readonly entries: ViewEntry[],
		private readonly run: (entry: ViewEntry) => void,
	) {
		super(app);
		registerCloseKey(this);
		this.setPlaceholder("Find a View (Issues, Inbox, Notes …)");
		this.emptyStateText = entries.length ? "No matching Views" : "View がありません（pkm-task か pkm-template が有効になっていません）";
		this.setInstructions([
			{ command: "↑↓", purpose: "to navigate" },
			{ command: "↵", purpose: "to open" },
			{ command: "esc", purpose: "to dismiss" },
		]);
	}

	override getSuggestions(query: string): ViewEntry[] {
		return matchViews(query, this.entries);
	}

	override renderSuggestion(entry: ViewEntry, el: HTMLElement): void {
		el.addClass("mod-complex");
		const icon = el.createDiv({ cls: "suggestion-icon" }).createSpan({ cls: "suggestion-flair" });
		setIcon(icon, entry.icon ?? "layout-list");
		const content = el.createDiv({ cls: "suggestion-content" });
		content.createDiv({ cls: "suggestion-title", text: entry.name });
		content.createDiv({ cls: "suggestion-note", text: entry.plugin });
		if (entry.open) el.createDiv({ cls: "suggestion-aux" }).createSpan({ cls: "suggestion-hotkey", text: "open" });
	}

	override onChooseSuggestion(entry: ViewEntry): void {
		this.run(entry);
	}
}

/** ショートカットノートのヘッダーの class。styles.css の Properties 欄を隠す `:has()` も使う */
const SHORTCUTS_HEADER_CLASS = "vt-sc-header";

interface ShortcutsModel {
	title: string;
	groups: ShortcutGroup[];
}

export default class PkmViewSelectorPlugin extends Plugin {
	override onload(): void {
		this.installShortcutsHeader();
		this.addCommand({
			id: "open",
			name: "Find and open a View",
			icon: "layout-list",
			hotkeys: [{ modifiers: ["Mod"], key: "k" }],
			callback: () => this.openSelector(),
		});
	}

	private collect(): ViewEntry[] {
		const app = this.app as unknown as App & Internals;
		return collectViews(
			Object.values(app.commands.commands),
			(type) => type in app.viewRegistry.viewByType,
			(type) => app.workspace.getLeavesOfType(type).length > 0,
		);
	}

	private run(entry: ViewEntry): void {
		(this.app as unknown as Internals).commands.executeCommandById(entry.commandId);
	}

	private openSelector(): void {
		new ViewSelectorModal(this.app, this.collect(), (entry) => this.run(entry)).open();
	}

	/**
	 * type が shortcuts のノート（shortcuts.md）の一番上に、各 View を開くボタンを差し込む（ADR-0260）。
	 * 候補は Cmd+K のダイアログと同じ集め方。本文はふつうのエディタで、自由にリンクを書く
	 */
	private installShortcutsHeader(): void {
		const { app } = this;
		installHeaderMount<MarkdownView, ShortcutsModel>({
			plugin: this,
			className: SHORTCUTS_HEADER_CLASS,
			views: () => {
				const views: MarkdownView[] = [];
				app.workspace.iterateAllLeaves((leaf) => {
					if (leaf.view instanceof MarkdownView) views.push(leaf.view);
				});
				return views;
			},
			activeView: () => app.workspace.getActiveViewOfType(MarkdownView),
			model: (view) => {
				const file = view.file;
				const fm = file ? app.metadataCache.getFileCache(file)?.frontmatter : undefined;
				if (!isShortcutsNote(fm)) return null;
				return { title: shortcutsTitle(fm), groups: groupShortcuts(this.collect()) };
			},
			draw: (host, model) => this.drawShortcuts(host, model),
			clear: (host) => {
				host.empty();
				delete host.dataset.key;
			},
			resized: remeasureEditor,
		});
	}

	private drawShortcuts(host: HTMLElement, model: ShortcutsModel): void {
		// 本文を書くたびに描き直さない（ボタンのフォーカスを失わない）
		const key = shortcutsKey(model.title, model.groups);
		if (host.dataset.key === key) return;
		host.dataset.key = key;
		host.empty();
		host.createDiv({ cls: "vt-sc-title", text: model.title });
		if (model.groups.length === 0) {
			host.createDiv({ cls: "vt-sc-empty", text: "View がありません（pkm-task か pkm-template が有効になっていません）" });
			return;
		}
		for (const group of model.groups) {
			const section = host.createEl("section", { cls: "vt-sc-group" });
			// 同じノートを 2 つのペインに開くことがあるので、id で見出しを指さず、名前を直接付ける
			section.createDiv({ cls: "vt-sc-group-title", text: group.title, attr: { "aria-hidden": "true" } });
			const list = section.createDiv({ cls: "vt-sc-buttons", attr: { role: "group", "aria-label": group.title } });
			for (const entry of group.entries) {
				const button = list.createEl("button", { cls: "vt-sc-button", attr: { type: "button" } });
				setIcon(button.createSpan({ cls: "vt-sc-icon", attr: { "aria-hidden": "true" } }), entry.icon ?? "layout-list");
				button.createSpan({ cls: "vt-sc-label", text: entry.name });
				button.addEventListener("click", () => this.run(entry));
			}
		}
	}
}
