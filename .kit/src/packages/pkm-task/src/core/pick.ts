import { isWatchStatus } from "./index";
import type { Status } from "./schema";
import { primaryStep, type PrimaryStep } from "./transition";
import { isDoneStatus } from "./status-log";

/** issue 画面の Pick・タイマーのボタンを決める材料（ADR-0165, 0203） */
export interface PickTimerState {
	status: Status;
	/** 今日のボードに載っている */
	picked: boolean;
	/** 記録中 */
	running: boolean;
	/** Next（issue は isNext、サブは isNextSub） */
	next: boolean;
	/** 期間を決めれば Next になるサブ（needsPeriod） */
	needsPeriod: boolean;
}

/**
 * issue と上下のサブで共通（ADR-0203）。記録中は、完了後や日をまたいでも停止できる。
 * 終わったもの・待ち（Resume は status のボタン）・someday には出さない。今日のボードにあれば再生、Next なら Pick（何も書き換えない）、
 * 期間を決めれば Next になるサブは Timeline。それ以外（Inbox・Calendar・Tickler、Next でない親のサブ）には出さない
 */
export function pickTimerControl(s: PickTimerState): "pick" | "start" | "stop" | "timeline" | null {
	if (s.running) return "stop";
	if (isDoneStatus(s.status) || isWatchStatus(s.status) || s.status === "someday") return null;
	if (s.picked) return "start";
	if (s.next) return "pick";
	if (s.needsPeriod) return "timeline";
	return null;
}

/**
 * status のボタン（ADR-0183）を出すか（ADR-0203）。Start（open → in-progress）は、今日のボードに載せた（Pick した）ものにだけ出す。
 * ほかの status のボタン（Close・Resume・Reopen・↩）はいつも出す。status のメニューは変えない
 */
export function showsPrimaryStep(status: Status, onBoard: boolean): boolean {
	return status !== "open" || onBoard;
}

/** issue が Project か（ADR-0210）。none は通常の issue とサブ、done はサブがすべて閉じた Project */
export type ProjectState = "none" | "open" | "done";

/**
 * status のボタンに出す遷移（ADR-0183, 0203, 0210）。null なら出さない。
 * Project の親は Pick の行にならないので Start を出さない。サブがすべて閉じた Project が open・in-progress なら Close を出す（押したときだけ閉じる）
 */
export function primaryStepFor(status: Status, onBoard: boolean, project: ProjectState = "none"): PrimaryStep | null {
	if (project === "done" && (status === "open" || status === "in-progress")) return { kind: "status", to: "closed", label: "Close" };
	if (project !== "none" && status === "open") return null;
	return showsPrimaryStep(status, onBoard) ? primaryStep(status) : null;
}

/** Next の一覧のチェックボックス（今日のボードに載っているか）を押せなくする理由（ADR-0262）。載っていないものはいつでも載せられる */
export interface PickLockState {
	onBoard: boolean;
	status: Status;
	/** 今日 worklog がある */
	worked: boolean;
	/** 記録中 */
	running: boolean;
}

/** 着手したもの（記録中・in-progress・今日 worklog がある）はボードから外せない。worklog とボードを食い違わせない。null なら押せる */
export function pickLock(s: PickLockState): string | null {
	if (!s.onBoard) return null;
	if (s.running) return "Recording now. Stop the timer to take it off today's board";
	if (s.status === "in-progress") return "In progress. It stays on today's board";
	if (s.worked) return "Worked on today. It stays on today's board";
	return null;
}
