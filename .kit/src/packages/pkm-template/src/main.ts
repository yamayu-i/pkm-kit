import { MarkdownView, Notice, Platform, Plugin, type Editor } from "obsidian";
import { copyIdentifier, identifierFor } from "../../shared/src/identifier.ts";
import { openListView } from "../../shared/src/list-pane.ts";
import { CreateNoteModal } from "./obsidian/CreateNoteModal";
import { TemplateManager } from "./obsidian/creator";
import { installNoteHeaders } from "./obsidian/header-mount";
import { installAssetInsert } from "./obsidian/asset-insert";
import { installFileAttach } from "./obsidian/file-attach";
import { installLinkInsert } from "./obsidian/link-insert";
import { atSessionField, slashSessionField } from "./obsidian/snippet-session";
import { INLINE_KIND, SnippetSuggest } from "./obsidian/SnippetSuggest";
import { preactViewCreator, type ViewSpec } from "./obsidian/view";
import { DailyListView, NoteListView, SourceListView } from "./views/NoteListView";
import { TmpListView } from "./views/TmpListView";

/** 一覧 View(ADR-0026)。pkm-task の View と区別するため接頭辞は pkm-template- */
const LIST_VIEWS: ViewSpec[] = [
	{ type: "pkm-template-daily-list", title: "Daily notes", icon: "calendar-days", component: DailyListView },
	{ type: "pkm-template-note-list", title: "Notes", icon: "notebook", component: NoteListView },
	{ type: "pkm-template-source-list", title: "Sources", icon: "library", component: SourceListView },
	// tmp/ のファイル（ADR-0045）。Markdown 以外も出す
	{ type: "pkm-template-tmp-list", title: "Temporary files", icon: "folder-clock", component: TmpListView },
];

export default class PkmTemplatePlugin extends Plugin {
	manager!: TemplateManager;

	override async onload(): Promise<void> {
		this.manager = new TemplateManager(this.app);

		const openCreateModal = async () => {
			// モーダルを開く前に、カーソルが出ている編集中のエディタを控える（リンクの挿入先）
			const view = this.app.workspace.getActiveViewOfType(MarkdownView);
			const linkEditor: Editor | null = view && view.getMode() === "source" && view.editor.hasFocus() ? view.editor : null;
			try {
				const templates = await this.manager.loadEnabledTemplates();
				new CreateNoteModal(this.app, this.manager, templates, (msg, err) => this.report(msg, err), linkEditor).open();
			} catch (err) {
				this.report("テンプレートを読み込めませんでした", err);
			}
		};

		this.addCommand({
			id: "create-from-template",
			name: "Create new file from template",
			callback: () => void openCreateModal(),
		});

		const openToday = async () => {
			try {
				await this.manager.openTodaysDaily();
			} catch (err) {
				this.report("今日のデイリーノートを開けませんでした", err);
			}
		};

		this.addCommand({
			id: "open-todays-daily",
			name: "Open today's daily note",
			callback: () => void openToday(),
		});

		// ショートカットノート（ADR-0260）。リボンのボタンは pkm-ribbon が出す
		this.addCommand({
			id: "open-shortcuts",
			name: "Open shortcuts",
			icon: "layout-grid",
			callback: () =>
				void this.manager.openShortcuts().catch((err: unknown) => this.report("ショートカットのノートを開けませんでした", err)),
		});

		// 開いているノートの、AI に渡せる識別子をコピーする（ADR-0264）。ヘッダーの有無に関わらず、どの md でも使える
		this.addCommand({
			id: "copy-identifier",
			name: "Copy identifier of current note",
			icon: "copy",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || file.extension !== "md") return false;
				if (!checking) {
					const identifier = identifierFor(file.path, this.app.metadataCache.getFileCache(file)?.frontmatter);
					void copyIdentifier(identifier, navigator.clipboard, (m) => new Notice(m));
				}
				return true;
			},
		});

		for (const spec of LIST_VIEWS) {
			this.registerView(spec.type, preactViewCreator(spec, this.app));
			this.addCommand({ id: `open-${spec.type.replace("pkm-template-", "")}`, name: `Open ${spec.title}`, icon: spec.icon, callback: () => void this.openView(spec.type) });
		}

		// リボンのボタンは pkm-ribbon が並びの表で出す（ADR-0029、ADR-0070）。テンプレートからの作成はコマンドだけにした
		installNoteHeaders(this);
		// 行頭の / でスニペットを挿入する（ADR-0060）
		this.registerEditorExtension(slashSessionField);
		this.registerEditorSuggest(new SnippetSuggest(this.app, this.manager));
		// 行頭か半角空白の後の @ でインラインテンプレートを挿入する（ADR-0067）
		this.registerEditorExtension(atSessionField);
		this.registerEditorSuggest(new SnippetSuggest(this.app, this.manager, INLINE_KIND));
		// @note などで探してリンクを入れ、本文のノートへのリンクの前に印を足す（ADR-0194）
		installLinkInsert(this, this.manager, (msg, err) => this.report(msg, err));
		// @file・/file でローカルのファイルを asset/ に置いて入れる（ADR-0249）
		installFileAttach(this, (msg, err) => this.report(msg, err));
		// @asset・/asset で asset/ にあるファイルをプレビューしながら選んで入れる（ADR-0258）
		installAssetInsert(this);
	}

	/** 一覧 View は左の固定ペインに開く（ADR-0033） */
	private async openView(type: string): Promise<void> {
		await openListView(this.app.workspace, type, { phone: Platform.isPhone });
	}

	private report(message: string, error?: unknown): void {
		if (error !== undefined) console.error(`pkm-template: ${message}`, error);
		const detail = error instanceof Error ? `: ${error.message}` : "";
		new Notice(`${message}${detail}`);
	}
}
