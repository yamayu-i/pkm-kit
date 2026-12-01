import type { App, Modal, Plugin } from "obsidian";

/**
 * ダイアログを、ボタンを押した（キーを打った）ウィンドウに出す。
 * Obsidian の Modal#open は activeWindow に出すので、別ウィンドウ（popout）で押しても、
 * そのウィンドウにフォーカスが移りきっていなければ前のウィンドウに出てしまう。
 * 開く前に押したウィンドウを focus し、activeWindow が切り替わるのを最大 0.2 秒待ってから開く
 */

/** focus してから activeWindow が切り替わるのを待つ上限（ms） */
export const FOCUS_WAIT_MAX = 200;
const FOCUS_WAIT_STEP = 10;
/** 操作からこれより後に開くダイアログ（コマンドやフックから開いたもの）は、操作したウィンドウと結びつけない（ms） */
const INTERACTION_FRESH = 1000;

export interface FocusDeps<W> {
	active: () => W;
	focus: (win: W) => void;
	wait: (ms: number) => Promise<void>;
	now: () => number;
}

/** target がアクティブでなければ focus し、アクティブになるか FOCUS_WAIT_MAX が過ぎるまで待つ */
export async function focusBeforeOpen<W>(target: W | null, deps: FocusDeps<W>): Promise<void> {
	if (target === null || deps.active() === target) return;
	deps.focus(target);
	const start = deps.now();
	while (deps.active() !== target && deps.now() - start < FOCUS_WAIT_MAX) await deps.wait(FOCUS_WAIT_STEP);
}

/** 最後に操作（押す・キーを打つ）したウィンドウ */
export class InteractionWindow<W> {
	private last: { win: W; at: number } | null = null;

	note(win: W, at: number): void {
		this.last = { win, at };
	}

	target(now: number): W | null {
		return this.last && now - this.last.at <= INTERACTION_FRESH ? this.last.win : null;
	}
}

const interactions = new InteractionWindow<Window>();

/** プラグインの onload で 1 回呼ぶ。メインと、開いている・これから開く別ウィンドウでの操作を覚える */
export function trackInteractionWindows(plugin: Plugin, app: App): void {
	const watched = new WeakSet<Window>();
	const watch = (win: Window) => {
		if (watched.has(win)) return;
		watched.add(win);
		const note = () => interactions.note(win, Date.now());
		plugin.registerDomEvent(win.document, "pointerdown", note, { capture: true });
		plugin.registerDomEvent(win.document, "keydown", note, { capture: true });
	};
	watch(window);
	// 起動時にすでに開いている別ウィンドウ（レイアウトから戻したもの）
	app.workspace.iterateAllLeaves((leaf) => {
		const win = leaf.view?.containerEl?.win;
		if (win) watch(win);
	});
	plugin.registerEvent(app.workspace.on("window-open", (_w, win) => watch(win)));
}

/**
 * モーダルの open を、押したウィンドウに出すものに差し替える。
 * プラグインで作るモーダルの constructor（または作った直後）で、registerCloseKey と並べて呼ぶ
 */
export function openInInteractionWindow(modal: Modal): void {
	const open = modal.open.bind(modal);
	modal.open = () => {
		void focusBeforeOpen(interactions.target(Date.now()), {
			active: () => activeWindow,
			focus: (win) => win.focus(),
			wait: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
			now: () => Date.now(),
		}).then(open);
	};
}
