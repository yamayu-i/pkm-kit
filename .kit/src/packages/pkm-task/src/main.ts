import { Notice, Platform, Plugin, type Workspace, type WorkspaceLeaf } from "obsidian";
import { h } from "preact";
import { loadPluginDataOrLegacy } from "../../shared/src/legacy-data.ts";
import { openInNotePane, openListView } from "../../shared/src/list-pane.ts";
import { trackInteractionWindows } from "../../shared/src/modal-window.ts";
import { installTaskHeaders } from "./header/extension";
import { installSubCards } from "./header/sub-cards";
import { installLinkInsert } from "./obsidian/link-insert";
import { PreactModal } from "./obsidian/modals";
import { openCaptureModal } from "./obsidian/capture";
import type { TaskContext } from "./obsidian/context";
import { DEFAULT_SETTINGS, TaskSettingTab, sanitizeCapacity, sanitizeDeviceName, sanitizeGraceHour, sanitizeStaleHours, type TaskSettings } from "./obsidian/settings";
import { registerRunningStatusBar } from "./obsidian/status-bar";
import { workKey } from "./core/worklog";
import { emptyBoard } from "./core/board";
import { calendarRows, nextCount, nextList } from "./core/daily";
import { localToday } from "./core/dates";
import { organizeQueue } from "./core/index";
import { organizeBadge, sameBadge, todayBadge, type RibbonBadge } from "./core/ribbon-badges";
import { StatusUndo } from "./obsidian/status-undo";
import { TaskStore } from "./obsidian/store";
import { preactViewCreator, type ViewSpec } from "./obsidian/view";
import { TaskWriter } from "./obsidian/writer";
import { DailyView } from "./views/DailyView";
import { InboxView } from "./views/InboxView";
import { LabelManagerView } from "./views/LabelManagerView";
import { MemberListView } from "./views/MemberListView";
import { PresetListView } from "./views/PresetListView";
import { ProjectsView } from "./views/ProjectsView";
import { IssueListView } from "./views/IssueListView";
import { OrganizeView } from "./views/OrganizeView";
import { RoutineListView } from "./views/RoutineListView";
import { ScheduledView } from "./views/ScheduledView";
import { SomedayView } from "./views/SomedayView";
import { TasksNowDialog } from "./views/TasksNowDialog";

/** リボンのボタン（pkm-ribbon）が呼ぶコマンドの ID と、バッジの数が変わったことを知らせるイベント（ADR-0070 の 6） */
const TASKS_NOW_COMMAND = "pkm-task:open-tasks-now";
/** 色付きのバッジを出すボタン（ADR-0262） */
const ORGANIZE_COMMAND = "pkm-task:open-organize";
const TODAY_COMMAND = "pkm-task:open-daily";
const BADGE_COMMANDS = [TASKS_NOW_COMMAND, ORGANIZE_COMMAND, TODAY_COMMAND] as const;
const BADGE_CHANGED_EVENT = "pkm-ribbon:badge-changed";

/** View の一覧（ADR-0009, 0010, 0021, 0035, 0186, 0231） */
const VIEWS: ViewSpec[] = [
	{ type: "pkm-task-daily", title: "Today", icon: "sun", component: DailyView },
	{ type: "pkm-task-issues", title: "Issues", icon: "list-todo", component: IssueListView },
	{ type: "pkm-task-inbox", title: "Inbox", icon: "inbox", component: InboxView },
	{ type: "pkm-task-organize", title: "Organize", icon: "layers", component: OrganizeView },
	{ type: "pkm-task-scheduled", title: "Scheduled", icon: "calendar-range", component: ScheduledView },
	{ type: "pkm-task-projects", title: "Projects", icon: "chart-gantt", component: ProjectsView },
	{ type: "pkm-task-someday", title: "Someday", icon: "cloud", component: SomedayView },
	{ type: "pkm-task-routines", title: "Routines", icon: "repeat", component: RoutineListView },
	{ type: "pkm-task-members", title: "Members", icon: "users", component: MemberListView },
	{ type: "pkm-task-labels", title: "Labels", icon: "tag", component: LabelManagerView },
	{ type: "pkm-task-presets", title: "Presets", icon: "copy-plus", component: PresetListView },
];

/** 以前の Tasks サイドバー（ADR-0021）。ADR-0260 で削除した。端末のレイアウトに残ったタブを閉じるのに使う */
const REMOVED_SIDEBAR_TYPE = "pkm-task-sidebar";

export default class PkmTaskPlugin extends Plugin {
	private store: TaskStore | null = null;
	private undo: StatusUndo | null = null;
	taskSettings: TaskSettings = { ...DEFAULT_SETTINGS };

	override async onload(): Promise<void> {
		await this.loadSettings();
		// ダイアログを、押したウィンドウ（別ウィンドウを含む）に出す
		trackInteractionWindows(this, this.app);
		const store = new TaskStore(this.app);
		this.store = store;
		const report = (message: string, error?: unknown) => {
			if (error !== undefined) console.error(`pkm-task: ${message}`, error);
			const detail = error instanceof Error ? `: ${error.message}` : "";
			new Notice(`${message}${detail}`);
		};
		const writer = new TaskWriter(this.app, store, () => this.taskSettings.deviceName);
		const undo = new StatusUndo(report);
		this.undo = undo;
		// status を変えたら取り消しのトーストを出す。戻した変更（undo）には出さない（ADR-0031）
		writer.onStatusChange = (c) => {
			if (c.via !== "undo") undo.push(c.id, () => writer.update(c.path, c.before, "undo"));
		};
		const ctx: TaskContext = {
			app: this.app,
			store,
			writer,
			undo,
			settings: this.taskSettings,
			// Next を見た時刻が変わると Open Organize のバッジが変わるので、保存のたびに確かめる（ADR-0262）
			saveSettings: async () => {
				await this.saveData(this.taskSettings);
				refreshBadges();
			},
			// 一覧の View は左の固定ペインに、そこから開くノートは右のノートペインに出す（ADR-0033）
			openPath: async (path, newTab = false) => {
				const file = this.app.vault.getFileByPath(path);
				if (file) await openInNotePane(this.app.workspace, file, { newTab, phone: Platform.isPhone });
			},
			openView: (type) => openListView(this.app.workspace, type, { phone: Platform.isPhone }),
			report,
		};

		for (const spec of VIEWS) {
			this.registerView(spec.type, preactViewCreator(spec, ctx));
			this.addCommand({ id: `open-${spec.type.replace("pkm-task-", "")}`, name: `Open ${spec.title}`, icon: spec.icon, callback: () => void ctx.openView(spec.type) });
		}
		installTaskHeaders(ctx, this);
		installSubCards(ctx, this);
		// @issue などで探してリンクを入れ、本文のリンクをチップに描く（ADR-0194）
		installLinkInsert(ctx, this);
		this.addCommand({ id: "capture-issues", name: "Capture issues", callback: () => openCaptureModal(ctx) });
		// リボンの「Tasks Now」（pkm-ribbon がこのコマンドを呼ぶ。ADR-0154）
		const openTasksNow = () => {
			const modal = new PreactModal(this.app, "Tasks Now", (_close, scope) => h(TasksNowDialog, { ctx, scope }));
			modal.modalEl.addClass("vt-now-modal");
			modal.open();
		};
		this.addCommand({ id: "open-tasks-now", name: "Open Tasks Now", icon: "timer", callback: openTasksNow });
		// リボンのボタン（Open Today、Capture issues）は pkm-ribbon が並びの表で出し、コマンドを呼ぶ（ADR-0029、ADR-0070）
		// 記録中のタスクの数（Tasks Now。ADR-0154）、整理するもの・Next を見ていないこと（Open Organize）、期限切れと Missed（Open Today。ADR-0262）を
		// リボンのバッジに出す。変わったときだけ pkm-ribbon に知らせる。黄は時間で変わるので 1 分ごとにも確かめる
		const lastBadges = new Map<string, RibbonBadge | number | null>();
		const refreshBadges = () => {
			for (const command of BADGE_COMMANDS) {
				const badge = this.getRibbonBadge(command);
				if (lastBadges.has(command) && sameBadge(lastBadges.get(command)!, badge)) continue;
				lastBadges.set(command, badge);
				this.app.workspace.trigger(BADGE_CHANGED_EVENT, command);
			}
		};
		this.register(store.subscribe(refreshBadges));
		this.registerInterval(window.setInterval(refreshBadges, 60_000));
		// 記録中のタイマーを PC のステータスバーに出す（ADR-0075）
		// 2 つ以上なら Tasks Now を開く（Tasks サイドバーは ADR-0260 で削除した）
		registerRunningStatusBar(this, store, { path: (path) => void ctx.openPath(path), now: openTasksNow });
		this.addSettingTab(new TaskSettingTab(this.app, this, this.taskSettings, () => this.saveData(this.taskSettings)));
		this.app.workspace.onLayoutReady(() => {
			void store.load((ref) => this.registerEvent(ref)).catch((e) => ctx.report("タスクの索引を作れませんでした", e));
			closeRemovedSidebar(this.app.workspace);
		});
	}

	/**
	 * pkm-ribbon が尋ねるバッジ（ADR-0070 の 6、ADR-0262）。Tasks Now は記録中のタスクの数、
	 * Open Organize は整理するカードの数（赤）か Next を見ていない印（黄の点）、Open Today は期限切れと Missed の行の数（赤）。なければ null
	 */
	getRibbonBadge(command: string): RibbonBadge | number | null {
		const store = this.store;
		if (!store) return null;
		const index = store.index;
		if (command === TASKS_NOW_COMMAND) {
			const n = new Set(index.running().map(workKey)).size;
			return n > 0 ? n : null;
		}
		const now = new Date();
		const today = localToday(now);
		if (command === TODAY_COMMAND) return todayBadge(calendarRows(index, today).length);
		if (command === ORGANIZE_COMMAND) {
			const queue = organizeQueue(index.issues.values(), today, (id) => index.planned(id)).length;
			const next = nextCount(nextList(index, today), index.board(today)?.board ?? emptyBoard());
			const viewed = this.taskSettings.lastNextViewedAt ? Date.parse(this.taskSettings.lastNextViewedAt) : Number.NaN;
			return organizeBadge(queue, next, Number.isNaN(viewed) ? null : viewed, now.getTime(), this.taskSettings.nextStaleHours);
		}
		return null;
	}

	override onunload(): void {
		this.store?.unload();
		this.undo?.dismiss();
	}

	private async loadSettings(): Promise<void> {
		const saved = ((await loadPluginDataOrLegacy(this, "vault-task")) ?? {}) as Partial<TaskSettings>;
		Object.assign(this.taskSettings, DEFAULT_SETTINGS, saved);
		// 開いているサブは保存しない（ADR-0197）。前に保存した値は、次に設定を保存したときに消える
		delete (this.taskSettings as Partial<TaskSettings> & { subOpen?: unknown }).subOpen;
		this.taskSettings.closingGraceHour = sanitizeGraceHour(saved.closingGraceHour);
		this.taskSettings.capacity = sanitizeCapacity(saved.capacity);
		this.taskSettings.nextStaleHours = sanitizeStaleHours(saved.nextStaleHours);
		if (!this.taskSettings.deviceName) {
			// 端末名の初期値は pkm-git の端末名にする（同じ端末なら同じ名前がよい）
			const git = (this.app as unknown as { plugins?: { plugins?: Record<string, { data?: { deviceName?: unknown } }> } }).plugins?.plugins?.["pkm-git"];
			const name = git?.data?.deviceName;
			if (typeof name === "string" && name) this.taskSettings.deviceName = sanitizeDeviceName(name);
		}
	}
}

/**
 * 以前の Tasks サイドバーのタブを閉じる（ADR-0260）。レイアウト（workspace.json）は端末ごとで git にないので、移行ではなく起動時に閉じる。
 * View の登録がないタブは、Obsidian が状態（type）を残したまま空のビューで開くので、状態の type でも見る
 */
function closeRemovedSidebar(workspace: Workspace): void {
	const stale: WorkspaceLeaf[] = [];
	workspace.iterateAllLeaves((leaf) => {
		if (leaf.view?.getViewType?.() === REMOVED_SIDEBAR_TYPE || leaf.getViewState?.().type === REMOVED_SIDEBAR_TYPE) stale.push(leaf);
	});
	for (const leaf of stale) leaf.detach();
}
