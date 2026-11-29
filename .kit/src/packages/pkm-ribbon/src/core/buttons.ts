/**
 * リボンのボタンの並びの表（ADR-0029、ADR-0070 の 5）。自作プラグインのリボンのボタンは、ここだけで登録する。
 * 並びはこの表の順で決まり、プラグインの読み込み順に左右されない。押したらコマンドを ID で呼ぶだけ
 */
export interface RibbonButton {
	icon: string;
	title: string;
	/** `<プラグインの ID>:<コマンド>` */
	command: string;
}

export const BUTTONS: readonly RibbonButton[] = [
	// View へのボタンと自由なリンクを持つショートカットノート（ADR-0260）
	{ icon: "layout-grid", title: "Open shortcuts", command: "pkm-template:open-shortcuts" },
	{ icon: "calendar", title: "Open today's daily note", command: "pkm-template:open-todays-daily" },
	{ icon: "sun", title: "Open Today", command: "pkm-task:open-daily" },
	// 日中のスキマ時間の整理と、Next を見直す入口（ADR-0262）
	{ icon: "inbox", title: "Open Organize", command: "pkm-task:open-organize" },
	// 今の状態・実行中のタスク群・タスクリストのダイアログ（ADR-0154）
	{ icon: "timer", title: "Tasks Now", command: "pkm-task:open-tasks-now" },
	{ icon: "bell", title: "Open PKM Updates", command: "pkm-updates:open-view" },
	{ icon: "list-plus", title: "Capture issues", command: "pkm-task:capture-issues" },
	// pull と push を 1 つの同期にした（ADR-0089 の 3）
	{ icon: "refresh-cw", title: "Git: Sync", command: "pkm-git:sync" },
];

/** 数が変わったことを、数を持つプラグインが知らせるイベント（引数はコマンドの ID。ADR-0070 の 6） */
export const BADGE_CHANGED_EVENT = "pkm-ribbon:badge-changed";

/** コマンドの ID の接頭辞が、そのコマンドを持つプラグインの ID */
export function pluginIdOf(command: string): string {
	const i = command.indexOf(":");
	return i < 0 ? command : command.slice(0, i);
}

/** バッジに出す文字。1〜99 はその数、100 以上は 99+、0・null・数でないものは出さない（null） */
export function badgeText(count: unknown): string | null {
	if (typeof count !== "number" || !Number.isFinite(count)) return null;
	const n = Math.floor(count);
	if (n <= 0) return null;
	return n >= 100 ? "99+" : String(n);
}

/** バッジの色（ADR-0262）。error は赤、warning は黄。数だけのバッジは色を持たない（今までの色） */
export type BadgeTone = "error" | "warning";

/** バッジに出すもの。text が null なら数のない点だけ */
export interface BadgeView {
	text: string | null;
	tone: BadgeTone | null;
}

/**
 * プラグインが返した値をバッジにする（ADR-0070 の 6、ADR-0262）。数だけ（今まで）か、`{ count, tone }`。
 * 色付きで count が null なら点だけ。数が 0 以下・読めない値は出さない（null）
 */
export function badgeOf(value: unknown): BadgeView | null {
	if (typeof value === "object" && value !== null) {
		const { count, tone } = value as { count?: unknown; tone?: unknown };
		if (tone !== "error" && tone !== "warning") return null;
		if (count === null) return { text: null, tone };
		const text = badgeText(count);
		return text === null ? null : { text, tone };
	}
	const text = badgeText(value);
	return text === null ? null : { text, tone: null };
}
