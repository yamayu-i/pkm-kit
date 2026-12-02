import { addDays, diffDays, formatShortDate, weekdayOf, type LocalDate } from "./dates";
import type { TaskIndex } from "./index";
import { awaitsEstimate, type Issue } from "./schema";
import { isDone, visibleSubs, type SubIssue } from "./sub-issue";
import { daysOf } from "./timeline";

/**
 * Project を横断するタイムライン（Projects）と負荷の行、見積もりのサイズ（ADR-0231）。
 * 表示のときに毎回求める値で、保存しない（ADR-0002）
 */

/** Projects の 1 群: Project の issue と、出すサブ（md の順） */
export interface ProjectGroup {
	issue: Issue;
	subs: SubIssue[];
	/** 隠している closed・canceled のサブの数 */
	closed: number;
}

const ID_NUM = (id: string) => Number(id.slice(2)) || 0;
const earlier = (a: LocalDate | null, b: LocalDate | null) => (a === null ? b : b === null ? a : a < b ? a : b);
const compareNullable = (a: LocalDate | null, b: LocalDate | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b));

/** 親の期限（deadline、なければ soft_deadline） */
export function projectDue(issue: Pick<Issue, "deadline" | "softDeadline">): LocalDate | null {
	return issue.deadline ?? issue.softDeadline;
}

/**
 * Projects に出す群。closed・canceled でない Project を、親の期限 → 閉じていないサブの end のいちばん早い日 → ID の順に並べる。
 * サブは showClosed のときだけ closed・canceled も出す（親の画面と同じ。ADR-0181）
 */
export function projectGroups(index: TaskIndex, showClosed: boolean): ProjectGroup[] {
	const groups: (ProjectGroup & { firstEnd: LocalDate | null })[] = [];
	for (const issue of index.issues.values()) {
		if (issue.status === "closed" || issue.status === "canceled" || !index.isProject(issue.id)) continue;
		groups.push(groupOf(index, issue, showClosed));
	}
	groups.sort((a, b) => compareNullable(projectDue(a.issue), projectDue(b.issue)) || compareNullable(a.firstEnd, b.firstEnd) || ID_NUM(a.issue.id) - ID_NUM(b.issue.id));
	return groups.map(({ firstEnd: _, ...g }) => g);
}

/** Planner の Next の枠の行（ADR-0273）: Project（とそのサブ）か、単発の issue */
export type PlannerRow = { kind: "project"; group: ProjectGroup } | { kind: "single"; issue: Issue };

/** Planner の枠（ADR-0273）。表示のときに毎回求める */
export interface PlannerSections {
	/** Next の Project と、日付か見積もりのある Next の単発。期限 → いちばん早い日付 → ID の順 */
	next: PlannerRow[];
	/** 日付も見積もりもない Next の単発（ID の順） */
	undated: Issue[];
	/** Calendar の日を持つ単発（日付 → ID の順） */
	calendar: Issue[];
	/** Next の Project で隠している closed・canceled のサブの数 */
	closed: number;
}

/**
 * Planner に出す Project か（ADR-0273）: Next の Project と、Tickler が先でも閉じていないサブに期間を持つ（計画済みの）Project。
 * 後者は Tickler の日を迎えると Next として扱われ（ADR-0210）、サブの期間は Tickler の日以降にしか置けないので、計画の対象に入れる
 */
export function isPlannerProject(index: TaskIndex, issue: Issue, today: LocalDate): boolean {
	if (!index.isProject(issue.id)) return false;
	const list = index.list(issue, today);
	return list === "next" || (list === "tickler" && index.planned(issue.id));
}

function groupOf(index: TaskIndex, issue: Issue, showClosed: boolean): ProjectGroup & { firstEnd: LocalDate | null } {
	const all = index.subs(issue.id);
	const firstEnd = all.filter((s) => !isDone(s)).reduce<LocalDate | null>((acc, s) => earlier(acc, daysOf(s)?.end ?? null), null);
	return { issue, subs: visibleSubs(all, showClosed), closed: all.filter(isDone).length, firstEnd };
}

/** Planner の枠に分ける（ADR-0273）。Inbox・Someday・waiting・delegated・閉じたものと、Tickler 中の単発は出さない */
export function plannerSections(index: TaskIndex, today: LocalDate, showClosed: boolean): PlannerSections {
	const next: { row: PlannerRow; due: LocalDate | null; first: LocalDate | null; id: string }[] = [];
	const undated: Issue[] = [];
	const calendar: Issue[] = [];
	let closed = 0;
	for (const issue of index.issues.values()) {
		if (index.isProject(issue.id)) {
			if (!isPlannerProject(index, issue, today)) continue;
			const { firstEnd, ...group } = groupOf(index, issue, showClosed);
			closed += group.closed;
			next.push({ row: { kind: "project", group }, due: projectDue(issue), first: firstEnd, id: issue.id });
			continue;
		}
		const list = index.list(issue, today);
		if (list === "calendar") calendar.push(issue);
		else if (list === "next") {
			if (issue.deadline === null && issue.softDeadline === null && issue.estimated === null) undated.push(issue);
			else next.push({ row: { kind: "single", issue }, due: projectDue(issue), first: null, id: issue.id });
		}
	}
	next.sort((a, b) => compareNullable(a.due, b.due) || compareNullable(a.first, b.first) || ID_NUM(a.id) - ID_NUM(b.id));
	undated.sort((a, b) => ID_NUM(a.id) - ID_NUM(b.id));
	calendar.sort((a, b) => compareNullable(a.scheduled, b.scheduled) || ID_NUM(a.id) - ID_NUM(b.id));
	return { next: next.map((n) => n.row), undated, calendar, closed };
}

/** Planner の負荷に数える項目（ADR-0273）: Next の枠の Project のサブ（ADR-0231, 0255）と、Calendar の単発（その日に、その issue の見積もり） */
export function plannerLoadItems(sections: PlannerSections, index: TaskIndex): LoadItem[] {
	const groups = sections.next.flatMap((r) => (r.kind === "project" ? [r.group] : []));
	const singles = sections.calendar.flatMap((i) => (i.scheduled === null ? [] : [{ key: i.id, start: i.scheduled, end: i.scheduled, minutes: i.estimated }]));
	return [...loadItems(groups, index), ...singles];
}

/** 親か単発の期限の注記: `(Deadline: 11/30 MON, Soft deadline: 11/28 SAT)`。どちらもなければ空 */
function dueNote(issue: Pick<Issue, "deadline" | "softDeadline">): string {
	const parts = [issue.deadline ? `Deadline: ${formatShortDate(issue.deadline)}` : null, issue.softDeadline ? `Soft deadline: ${formatShortDate(issue.softDeadline)}` : null].filter((p) => p !== null);
	return parts.length > 0 ? ` (${parts.join(", ")})` : "";
}

/** サブの日付: 期間なら終わりの日に `-` を付ける（その日まで）。Calendar の日はそのまま。なければ空 */
function subDate(sub: SubIssue): string {
	if (sub.scheduled !== null) return `${formatShortDate(sub.scheduled)} `;
	const bar = daysOf(sub);
	return bar ? `-${formatShortDate(bar.end)} ` : "";
}

/**
 * 計画表に貼るための箇条書き（ADR-0273）。Planner と同じ枠と順に、`Next` と `Calendar` の見出しの行の下へ並べる。
 * 親と Next の単発は期限を末尾に、サブは日付（期間は終わりの日に `-`）を先頭に、Calendar の単発はその日を先頭に付ける。
 * 中身のない枠は見出しも出さない。画面の閉じたサブの表示には関係なく、閉じたサブは入れない
 */
export function plannerListText(index: TaskIndex, today: LocalDate): string {
	const s = plannerSections(index, today, false);
	const lines: string[] = [];
	if (s.next.length > 0 || s.undated.length > 0) {
		lines.push("Next");
		for (const row of s.next) {
			if (row.kind === "single") {
				lines.push(`- ${row.issue.summary}${dueNote(row.issue)}`);
				continue;
			}
			lines.push(`- ${row.group.issue.summary}${dueNote(row.group.issue)}`);
			for (const sub of row.group.subs) lines.push(`  - ${subDate(sub)}${sub.summary}`);
		}
		for (const issue of s.undated) lines.push(`- ${issue.summary}`);
	}
	if (s.calendar.length > 0) {
		lines.push("Calendar");
		for (const issue of s.calendar) lines.push(`- ${issue.scheduled ? `${formatShortDate(issue.scheduled)} ` : ""}${issue.summary}`);
	}
	return lines.join("\n");
}

/** 親の deadline を越えるサブ（ADR-0273）: 閉じていないサブの終わり（Calendar ならその日）が、親の deadline より後。止めずに印を出す */
export function pastDeadline(sub: SubIssue, parent: Pick<Issue, "deadline">): boolean {
	if (parent.deadline === null || isDone(sub)) return false;
	const days = daysOf(sub);
	return days !== null && days.end > parent.deadline;
}

/** サブに使う見積もり。sub はサブの値、budget は親の予算の割り振り */
export type EffectiveEstimate = { minutes: number; source: "sub" | "budget" } | null;

/**
 * 使う見積もり（ADR-0231）。サブの estimated があればそれ。なければ、親の estimated の残りを、
 * 見積もりのない閉じていないサブで等分する。残り = 親の estimated − canceled 以外のサブの estimated の合計。
 * 親に estimated がない・残りが 0 以下なら null（見積もりなし）。見積もりのない delegated には割り振らない（ADR-0247）
 */
export function effectiveEstimates(parent: Pick<Issue, "estimated"> | undefined, subs: readonly SubIssue[]): Map<string, EffectiveEstimate> {
	const out = new Map<string, EffectiveEstimate>();
	const candidates = subs.filter((s) => awaitsEstimate(s) && !isDone(s));
	const rest = unallocatedBudget(parent, subs) ?? 0;
	const share = candidates.length > 0 && rest > 0 ? rest / candidates.length : null;
	for (const s of subs) {
		if (s.estimated !== null) out.set(s.key, { minutes: s.estimated, source: "sub" });
		else out.set(s.key, share !== null && awaitsEstimate(s) && !isDone(s) ? { minutes: share, source: "budget" } : null);
	}
	return out;
}

/**
 * 親の予算のうち、サブにまだ割り当てていない分（分。ADR-0231 の追記）。
 * 親の estimated − canceled 以外のサブの estimated の合計。負なら割り当てすぎ。親に estimated がなければ null
 */
export function unallocatedBudget(parent: Pick<Issue, "estimated"> | undefined, subs: readonly Pick<SubIssue, "status" | "estimated">[]): number | null {
	if (parent?.estimated == null) return null;
	return parent.estimated - subs.filter((s) => s.status !== "canceled" && s.estimated !== null).reduce((n, s) => n + s.estimated!, 0);
}

/** 1 日に使える時間（分）。端末ごとの設定 */
export interface Capacity {
	weekday: number;
	weekend: number;
}

export const DEFAULT_CAPACITY: Capacity = { weekday: 360, weekend: 0 };

export function capacityOn(date: LocalDate, cap: Capacity): number {
	const wd = weekdayOf(date);
	return wd === 0 || wd === 6 ? cap.weekend : cap.weekday;
}

/** 負荷に数える 1 件: 閉じていないサブの期間と、使う見積もり（null は見積もりなし） */
export interface LoadItem {
	key: string;
	start: LocalDate;
	end: LocalDate;
	minutes: number | null;
}

/** 1 日の負荷: 割り振った見積もりの合計（分）と、その日にかかる見積もりのないサブ */
export interface DayLoad {
	minutes: number;
	unknown: string[];
}

/** 見積もりを期間の中の使える時間のある日に等分する。使える時間のある日がなければ、期間のすべての日に等分する */
export function dayLoad(items: readonly LoadItem[], cap: Capacity): Map<LocalDate, DayLoad> {
	const out = new Map<LocalDate, DayLoad>();
	const at = (d: LocalDate) => {
		let v = out.get(d);
		if (!v) out.set(d, (v = { minutes: 0, unknown: [] }));
		return v;
	};
	for (const item of items) {
		const days: LocalDate[] = [];
		for (let i = 0; i <= diffDays(item.end, item.start); i++) days.push(addDays(item.start, i));
		if (item.minutes === null) {
			for (const d of days) at(d).unknown.push(item.key);
			continue;
		}
		const working = days.filter((d) => capacityOn(d, cap) > 0);
		const spread = working.length > 0 ? working : days;
		for (const d of spread) at(d).minutes += item.minutes / spread.length;
	}
	return out;
}

/** 列（from から days 日）の負荷。未見積もりはサブの数（重なりを除く） */
export function columnLoad(load: ReadonlyMap<LocalDate, DayLoad>, from: LocalDate, days: number, cap: Capacity): { minutes: number; capacity: number; unknown: number; over: boolean } {
	let minutes = 0;
	let capacity = 0;
	const unknown = new Set<string>();
	for (let i = 0; i < days; i++) {
		const d = addDays(from, i);
		capacity += capacityOn(d, cap);
		const v = load.get(d);
		if (!v) continue;
		minutes += v.minutes;
		for (const k of v.unknown) unknown.add(k);
	}
	minutes = Math.round(minutes * 100) / 100;
	return { minutes, capacity, unknown: unknown.size, over: minutes > capacity };
}

/** 群のサブから、負荷に数える項目（閉じていない・期間か Calendar の日がある。Calendar はその 1 日。ADR-0255）。見積もりのない delegated は自分の負荷ではないので除く（ADR-0247） */
export function loadItems(groups: readonly ProjectGroup[], index: TaskIndex): LoadItem[] {
	const out: LoadItem[] = [];
	for (const g of groups) {
		const est = effectiveEstimates(g.issue, index.subs(g.issue.id));
		for (const s of g.subs) {
			const bar = daysOf(s);
			if (!bar || isDone(s) || (s.status === "delegated" && s.estimated === null)) continue;
			out.push({ key: s.key, ...bar, minutes: est.get(s.key)?.minutes ?? null });
		}
	}
	return out;
}

/** 負荷の行の文言: `5h`、`5h?`、`?`。時間は整数に丸める（Day の列の幅 28px に収めるため。正確な値はツールチップ） */
export function loadLabel(minutes: number, unknown: number): string {
	const h = Math.round(minutes / 60);
	const text = h > 0 ? `${h}h` : "";
	return unknown > 0 ? `${text}?` : text;
}

/** 見積もりのサイズのチップ（ADR-0231） */
export const SIZES = [
	{ label: "S", minutes: 30 },
	{ label: "M", minutes: 120 },
	{ label: "L", minutes: 240 },
] as const;

export type SizeLabel = (typeof SIZES)[number]["label"];

export const XL_MESSAGE = "4 時間を超える作業は、サブを分けてください";

/** 今の値のサイズ（ちょうど一致するものだけ） */
export function sizeOf(minutes: number | null): SizeLabel | null {
	return SIZES.find((s) => s.minutes === minutes)?.label ?? null;
}

/** 近いうちの見積もりのないサブの印を出す日数 */
export const ESTIMATE_HORIZON_DAYS = 14;

/** 閉じていない・見積もりを待っている（delegated を除く。ADR-0247）・期間か Calendar の日が今日から 14 日のうちにかかるサブ（ADR-0231, 0255） */
export function needsEstimate(sub: SubIssue, today: LocalDate): boolean {
	if (isDone(sub) || !awaitsEstimate(sub)) return false;
	const bar = daysOf(sub);
	if (!bar) return false;
	return bar.end >= today && bar.start <= addDays(today, ESTIMATE_HORIZON_DAYS - 1);
}

/**
 * 親の予算（estimated）を促すか（ADR-0231 の追記）。親に estimated がなく、近いうちの見積もりのないサブがあるときだけ。
 * サブにすべて見積もりがあれば、親の予算はなくても負荷は数えられるので促さない
 */
export function needsBudget(parent: Pick<Issue, "estimated">, subs: readonly SubIssue[], today: LocalDate): boolean {
	return parent.estimated === null && subs.some((s) => needsEstimate(s, today));
}
