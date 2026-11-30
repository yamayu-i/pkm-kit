import { diffDays, type LocalDate } from "./dates";
import type { BoardState } from "./board";
import { isActive, type TaskIndex } from "./index";
import { isDoneStatus } from "./status-log";
import { PRIORITIES, type Issue } from "./schema";
import type { SubIssue } from "./sub-issue";

export interface DueLists {
	deadline: Issue[];
	softDeadline: Issue[];
}

const byDate = (key: "deadline" | "softDeadline") => (a: Issue, b: Issue) => (a[key] ?? "").localeCompare(b[key] ?? "") || a.id.localeCompare(b.id, "en", { numeric: true });

/** 期限を過ぎたもの（ADR-0009 の dead issue）。deadline と soft_deadline は別の表 */
export function deadIssues(issues: Iterable<Issue>, today: LocalDate): DueLists {
	const deadline: Issue[] = [];
	const softDeadline: Issue[] = [];
	for (const i of issues) {
		if (!isActive(i)) continue;
		if (i.deadline !== null && i.deadline < today) deadline.push(i);
		if (i.softDeadline !== null && i.softDeadline < today) softDeadline.push(i);
	}
	return { deadline: deadline.sort(byDate("deadline")), softDeadline: softDeadline.sort(byDate("softDeadline")) };
}

/** 期限まで `days` 日以内（今日を含む）。ADR-0009 の caution */
export function cautionIssues(issues: Iterable<Issue>, today: LocalDate, days = 3): DueLists {
	const within = (d: LocalDate | null) => d !== null && diffDays(d, today) >= 0 && diffDays(d, today) <= days;
	const deadline: Issue[] = [];
	const softDeadline: Issue[] = [];
	for (const i of issues) {
		if (!isActive(i)) continue;
		if (within(i.deadline)) deadline.push(i);
		if (within(i.softDeadline)) softDeadline.push(i);
	}
	return { deadline: deadline.sort(byDate("deadline")), softDeadline: softDeadline.sort(byDate("softDeadline")) };
}

/** その日が Calendar の日の issue（ボードに載せたものを除く。ADR-0152） */
export function scheduledOn(issues: Iterable<Issue>, date: LocalDate, exclude: ReadonlySet<string> = new Set()): Issue[] {
	return [...issues]
		.filter((i) => isActive(i) && i.scheduled === date && !exclude.has(i.id))
		.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}

/** Missed（ADR-0152）: Calendar の日（scheduled）が今日より前で、片付いていない issue。古い順 */
export function missedIssues(issues: Iterable<Issue>, today: LocalDate): Issue[] {
	return [...issues]
		.filter((i) => isActive(i) && i.scheduled !== null && i.scheduled < today)
		.sort((a, b) => a.scheduled!.localeCompare(b.scheduled!) || a.id.localeCompare(b.id, "en", { numeric: true }));
}

/** Missed のサブ（ADR-0152）。親が読めているものだけ。古い順 */
export function missedSubs(index: TaskIndex, today: LocalDate): SubIssue[] {
	return index.data.subIssues
		.filter((s) => isActive(s) && s.scheduled !== null && s.scheduled < today && index.sub(s.key) === s)
		.sort((a, b) => a.scheduled!.localeCompare(b.scheduled!) || a.key.localeCompare(b.key, "en", { numeric: true }));
}

/** 期限（end。ADR-0190）が hit に当たるサブ。active で親が読めているもの。end の早い順 */
function subDue(index: TaskIndex, hit: (d: LocalDate) => boolean): SubIssue[] {
	return index.data.subIssues
		.filter((s) => isActive(s) && index.sub(s.key) === s && s.end !== null && hit(s.end))
		.sort((a, b) => a.end!.localeCompare(b.end!) || a.key.localeCompare(b.key, "en", { numeric: true }));
}

/** 期限（end）を過ぎたサブ（ADR-0150, 0190。issue の deadIssues と同じ規則） */
export function deadSubs(index: TaskIndex, today: LocalDate): SubIssue[] {
	return subDue(index, (d) => d < today);
}

/** 期限（end）まで days 日以内（今日を含む）のサブ（ADR-0150, 0190。issue の cautionIssues と同じ規則） */
export function cautionSubs(index: TaskIndex, today: LocalDate, days = 3): SubIssue[] {
	return subDue(index, (d) => diffDays(d, today) >= 0 && diffDays(d, today) <= days);
}

/**
 * 段取りの今の段階（ADR-0150, 0262）。手で選んだ段階があればそれ（片付いたら次へ）。
 * なければ、飛ばしていない、件数のある最初の段階。どれもなければ null（段取りが終わり、Board に移る）
 */
export function currentStep<K extends string>(steps: readonly K[], counts: Record<K, number>, passed: ReadonlySet<K>, manual: K | null): K | null {
	if (manual !== null && counts[manual] > 0) return manual;
	return steps.find((s) => counts[s] > 0 && !passed.has(s)) ?? null;
}

/** Today に何を出すかの材料（ADR-0262） */
export interface TodayScreenState {
	/** 今日のボードの段取りを済ませた（ボードの plan） */
	planned: boolean;
	/** 締めの猶予の間（ADR-0226）。新しい日の段取りを始めない */
	hold: boolean;
	/** Board の Plan で段取りに戻っている */
	planning: boolean;
}

/**
 * Today の画面（ADR-0262）。段取り済みの日と猶予の間は、Plan で戻らない限り Board。
 * ほかは段取りの段階で、段階が残っていなければ Board
 */
export function todayScreen<K extends string>(steps: readonly K[], counts: Record<K, number>, passed: ReadonlySet<K>, manual: K | null, state: TodayScreenState): K | "board" {
	if ((state.planned || state.hold) && !state.planning) return "board";
	return currentStep(steps, counts, passed, manual) ?? "board";
}

/** Calendar の段階の行の理由（ADR-0262）。期限切れ（deadline・サブの end）、soft deadline の期限切れ、Missed（Calendar の日を過ぎた） */
export type CalendarReason = "overdue" | "soft-overdue" | "missed";

/** Calendar の段階の 1 行。1 つの issue・サブは理由がいくつあっても 1 行（ADR-0262） */
export type CalendarRow =
	| { kind: "issue"; key: string; issue: Issue; reasons: CalendarReason[]; since: LocalDate }
	| { kind: "sub"; key: string; sub: SubIssue; reasons: CalendarReason[]; since: LocalDate };

const REASON_ORDER: readonly CalendarReason[] = ["overdue", "soft-overdue", "missed"];

/** Calendar の段階の行（ADR-0262）。期限切れと Missed を 1 対象 1 行にまとめ、いちばん古い日付の順に並べる */
export function calendarRows(index: TaskIndex, today: LocalDate): CalendarRow[] {
	const rows = new Map<string, CalendarRow>();
	const add = (row: CalendarRow, reason: CalendarReason, date: LocalDate) => {
		const r = rows.get(row.key) ?? row;
		if (!r.reasons.includes(reason)) r.reasons.push(reason);
		if (date < r.since) r.since = date;
		rows.set(r.key, r);
	};
	const issue = (i: Issue): CalendarRow => ({ kind: "issue", key: i.id, issue: i, reasons: [], since: "9999-12-31" });
	const sub = (s: SubIssue): CalendarRow => ({ kind: "sub", key: s.key, sub: s, reasons: [], since: "9999-12-31" });
	const issues = [...index.issues.values()];
	const dead = deadIssues(issues, today);
	for (const i of dead.deadline) add(issue(i), "overdue", i.deadline!);
	for (const i of dead.softDeadline) add(issue(i), "soft-overdue", i.softDeadline!);
	for (const i of missedIssues(issues, today)) add(issue(i), "missed", i.scheduled!);
	for (const s of deadSubs(index, today)) add(sub(s), "overdue", s.end!);
	for (const s of missedSubs(index, today)) add(sub(s), "missed", s.scheduled!);
	for (const r of rows.values()) r.reasons.sort((a, b) => REASON_ORDER.indexOf(a) - REASON_ORDER.indexOf(b));
	return [...rows.values()].sort((a, b) => a.since.localeCompare(b.since) || a.key.localeCompare(b.key, "en", { numeric: true }));
}

/**
 * Pick の行の期限の印（ADR-0262）。期限切れか、days 日以内（今日を含む）。
 * soft deadline だけが過ぎたものは期限切れと分け、soft-overdue にする（守れなくても困らない日なので、赤にしない）。
 * 期限が今日のものは due-today（deadline・サブの end）か soft-due-today（soft deadline）にする。
 * 強い順: overdue → due-today → soft-overdue → soft-due-today → due-soon
 */
export type DueMark = "overdue" | "due-today" | "soft-overdue" | "soft-due-today" | "due-soon";

/** 期限がまだ過ぎていない印（今日までか、days 日以内） */
export const isDueAhead = (mark: DueMark | null): boolean => mark === "due-today" || mark === "soft-due-today" || mark === "due-soon";

export function dueMark(hard: readonly (LocalDate | null)[], today: LocalDate, days = 3, soft: readonly (LocalDate | null)[] = []): DueMark | null {
	const set = (ds: readonly (LocalDate | null)[]) => ds.filter((d): d is LocalDate => d !== null);
	if (set(hard).some((d) => d < today)) return "overdue";
	if (set(hard).includes(today)) return "due-today";
	if (set(soft).some((d) => d < today)) return "soft-overdue";
	if (set(soft).includes(today)) return "soft-due-today";
	if ([...set(hard), ...set(soft)].some((d) => diffDays(d, today) <= days)) return "due-soon";
	return null;
}

/** issue の期限の印（deadline と soft deadline） */
export const issueDueMark = (i: Pick<Issue, "deadline" | "softDeadline">, today: LocalDate, days = 3) => dueMark([i.deadline], today, days, [i.softDeadline]);
/** サブの期限の印（end。ADR-0190） */
export const subDueMark = (s: Pick<SubIssue, "end">, today: LocalDate, days = 3) => dueMark([s.end], today, days);

/** Pick の候補（ADR-0150, 0203）: Next の issue と、親ごとにまとめたサブと、次の行動のない Project */
export interface PickCandidates {
	issues: Issue[];
	groups: { parent: Issue; subs: SubIssue[] }[];
	/** Next の Project（サブを持つ issue）のうち、Next のサブが 1 つもなく、先の期間もないもの（今日のボードに載っているものも含めて。ADR-0203, 0210） */
	stalled: Issue[];
}

const priorityRank = (p: Issue["priority"]) => (p === null ? PRIORITIES.length : PRIORITIES.indexOf(p));
const nullsLast = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b));
/** Pick と Watch の並び（ADR-0150, 0184）: priority → deadline → 見直しが古い順 → ID */
export const byPick = (a: Issue, b: Issue) =>
	priorityRank(a.priority) - priorityRank(b.priority) || nullsLast(a.deadline, b.deadline) || nullsLast(a.reviewed ?? "", b.reviewed ?? "") || a.id.localeCompare(b.id, "en", { numeric: true });

/**
 * Pick の候補（ADR-0150）。今日のボードにないものだけ。
 * - issue: Next（isNext。open で clarified か in-progress で、Calendar も Tickler もない。ADR-0184）。サブを持つ親（Project。サブの status は見ない。ADR-0210）は行にしない
 * - サブ: Next（isNextSub。open か in-progress で、Calendar の日がなく、親が Next で、今日が期間に入っている。ADR-0203）。親ごとにまとめ、親の中の順に並べる
 * - 次の行動のない Project（ADR-0203, 0210）: Next の Project で、Next のサブが 1 つもなく、今日より後に始まる期間のサブもないもの。
 *   サブがすべて閉じたものも入る（親を閉じるよう促す）。Pick の段階から消えないように出す
 * 並びは priority → deadline → 見直しが古い順（サブは親の値）
 */
export function pickCandidates(index: TaskIndex, today: LocalDate, board: BoardState): PickCandidates {
	return nextCandidates(index, today, new Set(board.issues));
}

/**
 * Next の一覧（ADR-0262）。Pick の候補と同じ条件で、今日のボードに載っているものも含める（チェックボックスで載せ外しする）
 */
export function nextList(index: TaskIndex, today: LocalDate): PickCandidates {
	return nextCandidates(index, today, new Set());
}

function nextCandidates(index: TaskIndex, today: LocalDate, on: ReadonlySet<string>): PickCandidates {
	const groups = new Map<string, SubIssue[]>();
	const withNext = new Set<string>();
	for (const s of index.data.subIssues) {
		if (index.sub(s.key) !== s) continue;
		if (!index.nextSub(s, today)) continue;
		withNext.add(s.parent);
		if (on.has(s.key)) continue;
		groups.set(s.parent, [...(groups.get(s.parent) ?? []), s]);
	}
	const projects = new Set(index.data.subIssues.filter((s) => index.sub(s.key) === s).map((s) => s.parent));
	const issues = [...index.issues.values()].filter((i) => !on.has(i.id) && !projects.has(i.id) && index.next(i, today)).sort(byPick);
	const stalled = [...projects]
		.map((id) => index.issues.get(id))
		.filter((i): i is Issue => i !== undefined && index.next(i, today) && !withNext.has(i.id) && !hasFuturePeriod(index.subs(i.id), today))
		.sort(byPick);
	return {
		stalled,
		issues,
		groups: [...groups.entries()]
			.map(([id, subs]) => ({ parent: index.issues.get(id)!, subs: subs.sort((a, b) => a.order - b.order) }))
			.sort((a, b) => byPick(a.parent, b.parent)),
	};
}

/** Next の一覧の行のうち、今日のボードにないものの数（Pick の段階の件数と、リボンの黄のバッジに使う。ADR-0262） */
export function nextCount(list: PickCandidates, board: BoardState): number {
	const on = new Set(board.issues);
	return list.issues.filter((i) => !on.has(i.id)).length + list.groups.reduce((n, g) => n + g.subs.filter((s) => !on.has(s.key)).length, 0);
}

/** Pick の末尾の「Not next yet」の理由（ADR-0262） */
export type NotNextReason = "inbox" | "tickler";

export type NotNextRow =
	| { kind: "issue"; key: string; issue: Issue; reason: NotNextReason; due: LocalDate }
	| { kind: "sub"; key: string; sub: SubIssue; reason: NotNextReason; due: LocalDate };

/**
 * 期限が近い（days 日以内）のに Next の一覧に出ないもの（ADR-0262）: Inbox と、Tickler で隠れている open の issue と、そのサブ。
 * 期限切れか Missed のものは Calendar の段階にあるので出さない。近い期限の順
 */
export function notNextYet(index: TaskIndex, today: LocalDate, days = 3): NotNextRow[] {
	const rows: NotNextRow[] = [];
	const reasonOf = (i: Issue): NotNextReason | null => {
		if (index.inbox(i, today)) return "inbox";
		if (i.status === "open" && i.tickler !== null && i.tickler > today) return "tickler";
		return null;
	};
	const nearest = (dates: (LocalDate | null)[]) => dates.filter((d): d is LocalDate => d !== null).sort()[0]!;
	for (const i of index.issues.values()) {
		const reason = reasonOf(i);
		if (reason === null) continue;
		if (isDueAhead(issueDueMark(i, today, days)) && !(i.scheduled !== null && i.scheduled < today)) rows.push({ kind: "issue", key: i.id, issue: i, reason, due: nearest([i.deadline, i.softDeadline]) });
		for (const s of index.subs(i.id)) {
			if (index.sub(s.key) !== s || !isActive(s)) continue;
			if (isDueAhead(subDueMark(s, today, days)) && !(s.scheduled !== null && s.scheduled < today)) rows.push({ kind: "sub", key: s.key, sub: s, reason, due: s.end! });
		}
	}
	return rows.sort((a, b) => a.due.localeCompare(b.due) || a.key.localeCompare(b.key, "en", { numeric: true }));
}

/** 閉じていないサブに、今日より後に始まる期間があるか（次の行動が計画されている。ADR-0210） */
export function hasFuturePeriod(subs: readonly SubIssue[], today: LocalDate): boolean {
	return subs.some((s) => !isDoneStatus(s.status) && (s.start ?? s.end) !== null && (s.start ?? s.end)! > today);
}

/** サブがすべて閉じた（closed・canceled）Project か。親を閉じるよう促す（ADR-0210）。サブがなければ偽 */
export function allSubsDone(subs: readonly Pick<SubIssue, "status">[]): boolean {
	return subs.length > 0 && subs.every((s) => isDoneStatus(s.status));
}
