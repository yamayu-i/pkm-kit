import { Menu } from "obsidian";
import { useEffect, useRef, useState } from "preact/hooks";
import { addDays, formatShortDate, localToday, type LocalDate } from "../core/dates";
import { formatMinutes } from "../core/format";
import { duePatch, scheduledPatch } from "../core/actions";
import { columnLoad, dayLoad, loadLabel, needsBudget, needsEstimate, pastDeadline, SIZES, type Capacity, type LoadItem } from "../core/projects";
import type { Issue } from "../core/schema";
import { subKey, type SubIssue } from "../core/sub-issue";
import { arrowMidpoint, calendarDateError, canConnect, dateAtX, incomingOf, markChoices, markDate, needsDeadlineConfirm, periodBarOf, roundedPath, routeArrows, dayOffset, dependencyArrows, dragBar, timelineColumns, timelineRange, timelineToggle, DAY_PX, MARK_FIELD, MARK_LABEL, type DragMode, type MarkKind, type TimelineScale, type TimelineSub } from "../core/timeline";
import type { TaskContext } from "../obsidian/context";
import { editEstimate, saveIssue } from "../obsidian/issue-editors";
import { openSubEditor } from "../obsidian/sub-editor";
import { canEditSubPeriod, periodInInboxMessage, subPeriodError } from "../core/project-periods";
import { confirmDeadline, confirmMakeProject } from "../obsidian/planner-confirm";
import { ScrollRail } from "../ui/ScrollRail";
import { Segmented } from "../ui/Segmented";
import { StatusIcon } from "../ui/StatusIcon";
import { revealSub } from "./sub-reveal";

/** 2 日以上の棒を Calendar にしようとしたときの知らせ（ADR-0255。どの日にするかを黙って決めない） */
const MULTI_DAY_MESSAGE = "Calendar は 1 日だけです。棒を 1 日に縮めると、Calendar に切り替えられます";

/** Calendar の印の押せる大きさ（px）。styles.css の .vt-timeline-calendar と同じ */
const CALENDAR_HIT = 28;

/** 1 行の高さ（px）。styles.css の .vt-timeline と同じ */
const ROW = 36;
/** 棒の両端のつまみの幅（px）。棒がこれの 3 倍より短ければ、つまみを出さずに丸ごとずらす */
const HANDLE = 8;

/**
 * 図の行（ADR-0231, 0273）。Project の行（題・期間をまとめた棒・期限の印）、サブの行、単発の issue の行（期限と Calendar の印）、枠の見出しの行。
 * 親の画面はサブの行だけ、Planner は枠の見出しの下に Project の行とそのサブの行、単発の行を並べる。
 * 枠の見出しは toggle を渡すと押して開閉でき（Undated）、empty なら「No items」を出す
 */
export type ChartRow =
	| { kind: "project"; issue: Issue; subs: SubIssue[] }
	| { kind: "sub"; sub: SubIssue }
	| { kind: "single"; issue: Issue }
	| { kind: "section"; key: string; label: string; count: number; empty?: boolean; toggle?: { open: boolean; onToggle: () => void } };

/** Project と単発の行の期限・Calendar の印をドラッグ・矢印キーで動かしている最中（ADR-0273）。keyboard は Enter で保存する */
interface MarkDrag {
	id: string;
	kind: MarkKind;
	date: LocalDate;
	x0: number;
	delta: number;
	keyboard: boolean;
}

/** Project と単発の行の、印のない所を押している最中（ADR-0273）。離したときに動いていなければ日付のメニュー、単発で動いていれば Make project */
interface RowPress {
	id: string;
	date: LocalDate;
	x0: number;
	delta: number;
}

/** 移った行（単発の Calendar の日を入れた・消した）を強調する時間（ms） */
const FLASH_MS = 1600;

interface Drag {
	key: string;
	/** bar は期間の棒、calendar は Calendar の印（ADR-0255。丸ごとずらすだけ） */
	kind: "bar" | "calendar";
	mode: DragMode;
	x0: number;
	bar: { start: LocalDate; end: LocalDate };
	delta: number;
}

/** 依存を引いている最中（ADR-0163）。x / y は日の列の左上からの px、target は離すと依存になる棒（どれも合成キー） */
interface Link {
	from: string;
	x: number;
	y: number;
	target: string | null;
}

/** 図の中ではサブを合成キーで区別する（サブの id は同じ親の中でしか一意でない。ADR-0231） */
function chartSub(sub: SubIssue): TimelineSub {
	return { id: sub.key, start: sub.start, end: sub.end, scheduled: sub.scheduled, dependsOn: sub.dependsOn.map((d) => subKey(sub.parent, d)) };
}

/** サブイシューのガントチャート（ADR-0143）。親の画面のカード「Sub-issues」の Timeline */
export function SubTimeline(props: { ctx: TaskContext; subs: SubIssue[]; scale: TimelineScale; onScale: (scale: TimelineScale) => void; target?: string | null }) {
	return <TimelineChart ctx={props.ctx} rows={props.subs.map((sub) => ({ kind: "sub", sub }))} scale={props.scale} onScale={props.onScale} target={props.target ?? null} />;
}

/**
 * ガントチャートの部品（ADR-0143, 0163, 0231）。期間はドラッグで直し、指を離したときに 1 回だけ保存する。
 * load を渡すと、日の列の見出しの下に負荷の行を出す（Planner）。onSubLabel はサブの題を押したとき（既定は下部のカードを出す）
 * stickyScrollbar を渡すと、横のスクロールバーを図の下端ではなく、図の下が画面の外にあるあいだは画面の下端に固定して出す（Planner）
 */
export function TimelineChart(props: {
	ctx: TaskContext;
	rows: ChartRow[];
	scale: TimelineScale;
	onScale: (scale: TimelineScale) => void;
	target?: string | null;
	load?: { capacity: Capacity; items: LoadItem[] };
	onSubLabel?: (sub: SubIssue) => void;
	stickyScrollbar?: boolean;
}) {
	const { ctx, rows, scale } = props;
	const target = props.target ?? null;
	const subs = rows.flatMap((r) => (r.kind === "sub" ? [r.sub] : []));
	const today = localToday();
	const px = DAY_PX[scale];
	// 範囲は、サブの日付と、Project・単発の期限と Calendar の日を含める
	const dues: TimelineSub[] = rows.flatMap((r) => {
		if (r.kind !== "project" && r.kind !== "single") return [];
		return [r.issue.deadline, r.issue.softDeadline, r.kind === "single" ? r.issue.scheduled : null].flatMap((d) => (d ? [{ id: r.issue.id, start: null, end: null, scheduled: d, dependsOn: [] }] : []));
	});
	const range = timelineRange([...subs.map(chartSub), ...dues], today, scale);
	const cols = timelineColumns(range, scale);
	const width = range.days * px;
	const scroller = useRef<HTMLDivElement>(null);
	const [drag, setDrag] = useState<Drag | null>(null);
	// ホバー・フォーカス（クリック）した棒。その棒に入る矢印と依存先の棒を強調し、ほかを薄くする
	const [hovered, setHovered] = useState<string | null>(null);
	const [focused, setFocused] = useState<string | null>(null);
	const body = useRef<HTMLDivElement>(null);
	const [link, setLink] = useState<Link | null>(null);
	// 選んだ矢印（ADR-0163）。選ぶと × ボタンにフォーカスが移り、× か Delete で消す
	const [selected, setSelected] = useState<{ from: string; to: string } | null>(null);

	// 期間の外のサブの Timeline のボタンから来たとき（ADR-0203）、その行を画面に入れる（来たときだけ。ドラッグのたびには動かさない）
	const labels = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (target !== null) labels.current?.querySelector(".vt-timeline-label.is-target")?.scrollIntoView({ block: "nearest" });
	}, [target]);

	// 開いたときと目盛りを変えたときは、今日が左寄りに見えるようにする
	useEffect(() => {
		const el = scroller.current;
		if (el) el.scrollLeft = Math.max(0, (dayOffset(range, today) - 2) * px);
	}, [scale]);

	// 期間の規則（ADR-0210）は親ごと。Inbox の Project では棒を作れず、動かせない。Tickler より前には置けない（置こうとしたら戻して理由を出す）
	const index = ctx.store.index;
	const lockOf = (parentId: string) => (canEditSubPeriod(index.issues.get(parentId), index.planned(parentId), today) ? null : periodInInboxMessage(parentId));
	const parents = [...new Set(subs.map((s) => s.parent))];
	// 親の画面（親が 1 つ）では、理由を図の上に出しておく。Planner では動かそうとしたときだけ出す
	const fixedLock = parents.length === 1 && !rows.some((r) => r.kind === "project") ? lockOf(parents[0]!) : null;
	const [notice, setNotice] = useState<string | null>(null);
	const save = (sub: SubIssue, next: { start: LocalDate; end: LocalDate }) => {
		const lock = lockOf(sub.parent);
		if (lock !== null) return setNotice(lock);
		const parent = index.issues.get(sub.parent);
		const error = parent ? subPeriodError(parent, index.planned(sub.parent), sub, next, today) : null;
		if (error) return setNotice(error);
		setNotice(null);
		return void ctx.writer.updateSub(sub.key, { start: next.start, end: next.end }).catch((e) => ctx.report("期間を保存できませんでした", e));
	};
	// Calendar の日を書く・1 日の棒と切り替える（ADR-0255）。期間と同じく、Inbox の Project では動かさない
	const saveCalendar = (sub: SubIssue, date: LocalDate) => {
		const lock = lockOf(sub.parent);
		if (lock !== null) return setNotice(lock);
		setNotice(null);
		return void ctx.writer.updateSub(sub.key, { scheduled: date }).catch((e) => ctx.report("Calendar の日を保存できませんでした", e));
	};
	const toggleCalendar = (sub: SubIssue) => {
		const next = timelineToggle(sub);
		if (next === null) return setNotice(MULTI_DAY_MESSAGE);
		const lock = lockOf(sub.parent);
		if (lock !== null) return setNotice(lock);
		const parent = index.issues.get(sub.parent);
		const error = next.start !== null && parent ? subPeriodError(parent, index.planned(sub.parent), sub, { start: next.start, end: next.end }, today) : null;
		if (error) return setNotice(error);
		setNotice(null);
		return void ctx.writer.updateSub(sub.key, next).catch((e) => ctx.report("Calendar と期間を切り替えられませんでした", e));
	};
	// 棒と印の右クリック（モバイルは長押し）のメニュー。1 日の棒は Make Calendar、印は Make 1-day period（ADR-0255）
	const dateMenu = (e: MouseEvent, sub: SubIssue) => {
		e.preventDefault();
		e.stopPropagation();
		const m = new Menu();
		if (sub.scheduled !== null) m.addItem((item) => item.setTitle("Make 1-day period").setIcon("calendar-range").onClick(() => toggleCalendar(sub)));
		else {
			const single = timelineToggle(sub) !== null;
			m.addItem((item) => {
				item.setTitle(single ? "Make Calendar" : "Make Calendar (shorten to 1 day first)").setIcon("calendar-check").onClick(() => toggleCalendar(sub));
				if (!single) item.setDisabled(true);
			});
		}
		m.addItem((item) => item.setTitle("Edit").setIcon("pencil").onClick(() => openSubEditor(ctx, sub)));
		m.showAtMouseEvent(e);
	};
	const shown = (sub: SubIssue) => {
		const bar = periodBarOf(sub);
		return drag && drag.kind === "bar" && drag.key === sub.key && bar ? dragBar(drag.bar, drag.mode, drag.delta) : bar;
	};
	const shownCalendar = (sub: SubIssue): LocalDate | null => (sub.scheduled !== null && drag && drag.kind === "calendar" && drag.key === sub.key ? addDays(sub.scheduled, drag.delta) : sub.scheduled);
	const xOf = (date: LocalDate) => dayOffset(range, date) * px;
	const byKey = new Map(subs.map((s) => [s.key, s]));
	const rowOf = new Map(rows.flatMap((r, i) => (r.kind === "sub" ? [[r.sub.key, i] as const] : [])));
	const chartSubs = subs.map((s) => ({ ...chartSub(s), ...(shown(s) ?? {}) }));
	const arrows = dependencyArrows(chartSubs).map((a) => ({ ...a, fromRow: rowOf.get(a.from)!, toRow: rowOf.get(a.to)! }));
	// 各行の棒の左右（px）。矢印は途中の棒をよけて引く（timeline.ts の routeArrows）。Project の行は矢印の通り道にする
	const spans = rows.map((r) => {
		const bar = r.kind === "sub" ? shown(r.sub) : null;
		return bar ? { x0: xOf(bar.start), x1: xOf(bar.end) + px } : null;
	});
	const routes = routeArrows(arrows, spans, ROW);
	const active = hovered ?? focused;
	const related = incomingOf(arrows, active);
	const routed = arrows.map((a, i) => ({ late: a.late, related: related?.arrows.includes(i) ?? false, d: roundedPath(routes[i]!, 4) }));
	const relatedFrom = new Set(related?.from ?? []);
	// 依存は同じ親のサブの間だけ（depends_on は同じ親の中。ADR-0231）
	const connectable = (from: string, to: string) => byKey.get(from)?.parent === byKey.get(to)?.parent && canConnect(chartSubs, from, to);

	const saveDeps = (sub: SubIssue, dependsOn: string[]) => ctx.writer.updateSub(sub.key, { dependsOn }).catch((e) => ctx.report("依存を保存できませんでした", e));
	const removeDep = (a: { from: string; to: string }) => {
		const to = byKey.get(a.to);
		const from = byKey.get(a.from);
		setSelected(null);
		if (to && from) void saveDeps(to, to.dependsOn.filter((d) => d !== from.id));
	};
	// コネクタからのドラッグ。離した棒が、始めた棒に依存する（ADR-0163）
	const pointInBody = (e: PointerEvent) => {
		const rect = body.current?.getBoundingClientRect();
		return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) };
	};
	const startLink = (e: PointerEvent, sub: SubIssue) => {
		if (e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		setSelected(null);
		setLink({ from: sub.key, ...pointInBody(e), target: null });
	};
	const moveLink = (e: PointerEvent) => {
		if (!link) return;
		const key = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-sub-key]")?.dataset.subKey ?? null;
		setLink({ ...link, ...pointInBody(e), target: key !== null && connectable(link.from, key) ? key : null });
	};
	const endLink = () => {
		if (!link) return;
		const l = link;
		setLink(null);
		const to = l.target === null ? undefined : byKey.get(l.target);
		const from = byKey.get(l.from);
		if (to && from) void saveDeps(to, [...to.dependsOn, from.id]);
	};

	const startDrag = (e: PointerEvent, sub: SubIssue, mode: DragMode, kind: Drag["kind"] = "bar") => {
		const bar = kind === "calendar" ? (sub.scheduled !== null ? { start: sub.scheduled, end: sub.scheduled } : null) : periodBarOf(sub);
		if (!bar || e.button !== 0) return;
		const lock = lockOf(sub.parent);
		if (lock !== null) return setNotice(lock);
		setSelected(null);
		e.preventDefault();
		e.stopPropagation();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		setDrag({ key: sub.key, kind, mode, x0: e.clientX, bar, delta: 0 });
	};
	const moveDrag = (e: PointerEvent) => {
		if (!drag) return;
		const delta = Math.round((e.clientX - drag.x0) / px);
		if (delta !== drag.delta) setDrag({ ...drag, delta });
	};
	const endDrag = (sub: SubIssue) => {
		if (!drag) return;
		const d = drag;
		setDrag(null);
		if (d.delta === 0) return;
		if (d.kind === "calendar") void saveCalendar(sub, addDays(d.bar.start, d.delta));
		else void save(sub, dragBar(d.bar, d.mode, d.delta));
	};
	const keyDown = (e: KeyboardEvent, sub: SubIssue) => {
		const bar = periodBarOf(sub);
		if (e.key === "Enter") {
			e.preventDefault();
			openSubEditor(ctx, sub);
		} else if ((e.key === "c" || e.key === "C") && !e.metaKey && !e.ctrlKey && !e.altKey) {
			// 1 日の棒と Calendar を切り替える（ADR-0255）
			e.preventDefault();
			toggleCalendar(sub);
		} else if (sub.scheduled !== null && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
			e.preventDefault();
			void saveCalendar(sub, addDays(sub.scheduled, e.key === "ArrowLeft" ? -1 : 1));
		} else if (bar && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
			e.preventDefault();
			void save(sub, dragBar(bar, e.shiftKey ? "end" : "move", e.key === "ArrowLeft" ? -1 : 1));
		}
	};
	// 期間も Calendar の日もない行で日を押すと、その日の 1 日の棒を作る（Calendar のサブには期間を作らない。ADR-0255）
	const pickDay = (e: MouseEvent, sub: SubIssue) => {
		if (periodBarOf(sub) || sub.scheduled !== null) return;
		const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const date = dateAtX(range, e.clientX - rect.left, scale);
		void save(sub, { start: date, end: date });
	};
	// 近いうちの見積もりのないサブの印（ADR-0231）。押すと S / M / L のメニュー
	const pickSize = (e: MouseEvent, sub: SubIssue) => {
		e.stopPropagation();
		const m = new Menu();
		for (const size of SIZES) {
			m.addItem((item) => item.setTitle(`${size.label} (${formatMinutes(size.minutes)})`).onClick(() => void ctx.writer.updateSub(sub.key, { estimated: size.minutes }).catch((err) => ctx.report("見積もりを保存できませんでした", err))));
		}
		m.showAtMouseEvent(e);
	};
	// ---------- Project と単発の行の期限・Calendar の印（ADR-0273） ----------
	const [markDrag, setMarkDrag] = useState<MarkDrag | null>(null);
	const [press, setPress] = useState<RowPress | null>(null);
	// 移った行（単発に Calendar の日を入れた・消した）。移った先の題を一瞬強調し、画面に入れる
	const [flash, setFlash] = useState<string | null>(null);
	useEffect(() => {
		if (flash === null) return;
		labels.current?.querySelector(".vt-timeline-label.is-flash")?.scrollIntoView({ block: "nearest" });
		const t = window.setTimeout(() => setFlash(null), FLASH_MS);
		return () => window.clearTimeout(t);
	}, [flash]);
	const writeMark = async (issue: Issue, kind: MarkKind, date: LocalDate | null) => {
		if (kind === "calendar" && date !== null) {
			const error = calendarDateError(date, today);
			if (error) return setNotice(error);
		}
		if (kind === "deadline" && issue.deadline !== null && needsDeadlineConfirm(issue.deadline, date) && !(await confirmDeadline(ctx, issue.summary, issue.deadline, date))) return;
		setNotice(null);
		const patch = kind === "calendar" ? scheduledPatch(issue, date) : duePatch(issue, MARK_FIELD[kind], date);
		try {
			await ctx.writer.update(issue.path, patch);
			// Calendar の日を入れる・消すと、Next と Calendar の枠を移る
			if (kind === "calendar" && (issue.scheduled === null) !== (date === null)) setFlash(issue.id);
		} catch (e) {
			ctx.report(`${MARK_LABEL[kind]} を保存できませんでした`, e);
		}
	};
	const shownMark = (issue: Issue, kind: MarkKind): LocalDate | null => {
		const date = markDate(issue, kind);
		return date !== null && markDrag && markDrag.id === issue.id && markDrag.kind === kind ? addDays(markDrag.date, markDrag.delta) : date;
	};
	// 日の列を押したときのメニュー: まだ印のない種類から選ぶ。押しただけでは書かない（誤タップで書かない）
	const dayMenu = (e: MouseEvent, issue: Issue, date: LocalDate, project: boolean) => {
		const kinds = markChoices(issue, project);
		if (kinds.length === 0) return setNotice("期限と Calendar の印は、ドラッグで動かすか、印を押して消します");
		const m = new Menu();
		for (const kind of kinds) {
			m.addItem((item) => {
				item.setTitle(`${MARK_LABEL[kind]} ${formatShortDate(date)}${kind === "calendar" ? " (leaves Next)" : ""}`)
					.setIcon(kind === "calendar" ? "calendar-check" : "flag")
					.onClick(() => void writeMark(issue, kind, date));
				if (kind === "calendar" && calendarDateError(date, today) !== null) item.setDisabled(true);
			});
		}
		m.showAtMouseEvent(e);
	};
	const markMenu = (e: MouseEvent, issue: Issue, kind: MarkKind) => {
		e.preventDefault();
		e.stopPropagation();
		const m = new Menu();
		m.addItem((item) => item.setTitle(`Remove ${MARK_LABEL[kind]}`).setIcon("x").onClick(() => void writeMark(issue, kind, null)));
		m.addItem((item) => item.setTitle("Open issue").setIcon("file-text").onClick(() => void ctx.openPath(issue.path)));
		m.showAtMouseEvent(e);
	};
	const startMark = (e: PointerEvent, issue: Issue, kind: MarkKind) => {
		const date = markDate(issue, kind);
		if (date === null || e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		setMarkDrag({ id: issue.id, kind, date, x0: e.clientX, delta: 0, keyboard: false });
	};
	const moveMark = (e: PointerEvent) => {
		if (!markDrag || markDrag.keyboard) return;
		const delta = Math.round((e.clientX - markDrag.x0) / px);
		if (delta !== markDrag.delta) setMarkDrag({ ...markDrag, delta });
	};
	const endMark = (e: PointerEvent, issue: Issue) => {
		if (!markDrag || markDrag.keyboard) return;
		const d = markDrag;
		setMarkDrag(null);
		e.stopPropagation();
		// 動かさずに離したら、印のメニュー（Remove）
		if (d.delta === 0) return markMenu(e, issue, d.kind);
		void writeMark(issue, d.kind, addDays(d.date, d.delta));
	};
	// 印のキーボード: 左右の矢印キーで 1 日ずつ動かし、Enter で保存、Escape で戻す。Delete で消す
	const markKey = (e: KeyboardEvent, issue: Issue, kind: MarkKind) => {
		const date = markDate(issue, kind);
		if (date === null) return;
		const pending = markDrag && markDrag.keyboard && markDrag.id === issue.id && markDrag.kind === kind ? markDrag : null;
		if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
			e.preventDefault();
			const step = e.key === "ArrowLeft" ? -1 : 1;
			setMarkDrag({ id: issue.id, kind, date, x0: 0, delta: (pending?.delta ?? 0) + step, keyboard: true });
		} else if (e.key === "Enter") {
			e.preventDefault();
			setMarkDrag(null);
			if (pending && pending.delta !== 0) void writeMark(issue, kind, addDays(date, pending.delta));
		} else if (e.key === "Escape") {
			setMarkDrag(null);
		} else if (e.key === "Delete" || e.key === "Backspace") {
			e.preventDefault();
			setMarkDrag(null);
			void writeMark(issue, kind, null);
		}
	};
	const markProps = (issue: Issue, kind: MarkKind) => ({
		tabIndex: 0,
		role: "button" as const,
		"aria-label": `${issue.summary}: ${MARK_LABEL[kind]} ${formatShortDate(shownMark(issue, kind)!)}. Drag or use arrow keys and Enter to move. Press Delete to remove`,
		title: `${MARK_LABEL[kind]} ${formatShortDate(shownMark(issue, kind)!)}\nDrag to move. Click to remove`,
		onPointerDown: (e: PointerEvent) => startMark(e, issue, kind),
		onPointerMove: moveMark,
		onPointerUp: (e: PointerEvent) => endMark(e, issue),
		onPointerCancel: () => setMarkDrag(null),
		onKeyDown: (e: KeyboardEvent) => markKey(e, issue, kind),
		onBlur: () => setMarkDrag((d) => (d && d.keyboard && d.id === issue.id && d.kind === kind ? null : d)),
		onContextMenu: (e: MouseEvent) => markMenu(e, issue, kind),
		onClick: (e: MouseEvent) => e.stopPropagation(),
	});
	// 行の印のない所: 押して離したら日付のメニュー。単発の行でドラッグしたら Make project（期間を持てるのはサブだけ）
	const rowDate = (e: PointerEvent) => {
		const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
		return dateAtX(range, e.clientX - rect.left, scale);
	};
	const startPress = (e: PointerEvent, issue: Issue) => {
		if (e.button !== 0) return;
		// スクロールの指は奪わない（pointercancel で取りやめる）。マウスのときだけ捕まえる
		if (e.pointerType === "mouse") (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		setPress({ id: issue.id, date: rowDate(e), x0: e.clientX, delta: 0 });
	};
	const movePress = (e: PointerEvent) => {
		if (!press) return;
		const delta = Math.round((e.clientX - press.x0) / px);
		if (delta !== press.delta) setPress({ ...press, delta });
	};
	const endPress = (e: PointerEvent, issue: Issue, project: boolean) => {
		if (!press || press.id !== issue.id) return;
		const p = press;
		setPress(null);
		if (p.delta === 0) return dayMenu(e, issue, p.date, project);
		if (project) return;
		if (issue.scheduled !== null) return setNotice("Calendar の issue は Project にできません。先に Calendar の日を外してください");
		const other = addDays(p.date, p.delta);
		const [start, end] = p.date <= other ? [p.date, other] : [other, p.date];
		void (async () => {
			if (!(await confirmMakeProject(ctx, issue.summary, start, end))) return;
			setNotice(null);
			await ctx.writer.createSubs(issue.id, [issue.summary], { start, end });
		})().catch((err) => ctx.report("Project にできませんでした", err));
	};
	const pressProps = (issue: Issue, project: boolean) => ({
		onPointerDown: (e: PointerEvent) => startPress(e, issue),
		onPointerMove: movePress,
		onPointerUp: (e: PointerEvent) => endPress(e, issue, project),
		onPointerCancel: () => setPress(null),
	});
	const planner = rows.some((r) => r.kind === "project" || r.kind === "single");

	const onSubLabel = props.onSubLabel ?? revealSub;
	const height = rows.length * ROW;
	const load = props.load ? dayLoad(props.load.items, props.load.capacity) : null;

	return (
		<>
			{(notice ?? fixedLock) !== null && <div class="vt-muted vt-timeline-notice">{notice ?? fixedLock}</div>}
			<div class={`vt-timeline is-${scale}${related ? " has-focus" : ""}${link ? " has-link" : ""}${load ? " has-load" : ""}`} onKeyDown={(e) => e.key === "Escape" && setSelected(null)}>
				<div class="vt-timeline-labels" ref={labels}>
					{/* 目盛りの切り替えは、目盛り（日付の行）の隣に置く。表示の切り替え（List / Timeline）と離す */}
					<div class="vt-timeline-corner">
						<Segmented
							label="Scale"
							size="small"
							options={[
								{ value: "day", label: "Day" },
								{ value: "week", label: "Week" },
							]}
							value={scale}
							onChange={props.onScale}
						/>
					</div>
					{load && <div class="vt-timeline-load-label" title="Estimated hours per column, compared with the time you can use (settings)">Load</div>}
					{rows.map((row) =>
						row.kind === "section" ? (
							row.toggle ? (
								<button type="button" class="vt-timeline-label is-section is-toggle" aria-expanded={row.toggle.open} onClick={row.toggle.onToggle} title={row.toggle.open ? "Hide issues without dates" : "Show issues without dates to set a date"}>
									<span class="vt-timeline-section-chevron" aria-hidden="true">{row.toggle.open ? "▾" : "▸"}</span>
									<span class="vt-timeline-label-text">{row.label}</span>
									<span class="vt-count">{row.count}</span>
								</button>
							) : (
								<div class="vt-timeline-label is-section" role="heading" aria-level={3}>
									<span class="vt-timeline-label-text">{row.label}</span>
									<span class="vt-count">{row.count}</span>
								</div>
							)
						) : row.kind === "project" || row.kind === "single" ? (
							<button
								type="button"
								class={`vt-timeline-label ${row.kind === "project" ? "is-project" : "is-single"}${row.issue.id === flash ? " is-flash" : ""}`}
								title={`Open: ${row.issue.summary}`}
								onClick={() => void ctx.openPath(row.issue.path)}
							>
								<span class={`vt-badge vt-id vt-status-${row.issue.status}`}>{row.issue.id}</span>
								<span class="vt-timeline-label-text">{row.issue.summary}</span>
							</button>
						) : (
							<button
								type="button"
								class={`vt-timeline-label${row.sub.status === "closed" || row.sub.status === "canceled" ? " is-done" : ""}${row.sub.key === target ? " is-target" : ""}${planner ? " is-child" : ""}`}
								title={`Open: ${row.sub.summary}`}
								onClick={() => onSubLabel(row.sub)}
							>
								<StatusIcon status={row.sub.status} />
								<span class="vt-timeline-label-text">{row.sub.summary}</span>
							</button>
						),
					)}
				</div>
				<div class="vt-timeline-main">
					<div class={`vt-timeline-scroll${props.stickyScrollbar ? " has-rail" : ""}`} ref={scroller}>
						<div class="vt-timeline-grid" style={{ width: `${width}px` }}>
							<div class="vt-timeline-head">
								{cols.map((c) => (
									<div
										class={`vt-timeline-col${c.weekend ? " is-weekend" : ""}${c.weekStart ? " is-week-start" : ""}${c.date === today ? " is-today" : ""}`}
										style={{ left: `${xOf(c.date)}px`, width: `${c.span * px}px` }}
									>
										{c.month !== null && <span class="vt-timeline-month">{c.month}</span>}
										<span class="vt-timeline-day">{c.label}</span>
									</div>
								))}
							</div>
							{load && props.load && (
								<div class="vt-timeline-load">
									{cols.map((c) => {
										const v = columnLoad(load, c.date, c.span, props.load!.capacity);
										const text = loadLabel(v.minutes, v.unknown);
										const tip = `Estimated ${formatMinutes(v.minutes)} / available ${formatMinutes(v.capacity)}${v.over ? " (over)" : ""}${v.unknown > 0 ? `\n${v.unknown} item(s) without an estimate` : ""}`;
										return (
											<div class={`vt-timeline-load-cell${v.over ? " is-over" : ""}`} style={{ left: `${xOf(c.date)}px`, width: `${c.span * px}px` }} title={tip}>
												{text}
												{v.over && <span class="vt-timeline-load-over">!</span>}
											</div>
										);
									})}
								</div>
							)}
							<div class="vt-timeline-body" ref={body} style={{ height: `${height}px` }} onPointerDown={() => setSelected(null)}>
								{cols.map((c) => (
									<div class={`vt-timeline-stripe${c.weekend ? " is-weekend" : ""}${c.weekStart ? " is-week-start" : ""}`} style={{ left: `${xOf(c.date)}px`, width: `${c.span * px}px` }} />
								))}
								{/* 矢印は棒の下に描く（棒を塗りつぶさない）。経路は timeline.ts の routeArrows（途中の棒をよけ、線どうしが重ならないようにずらす） */}
								<svg class="vt-timeline-arrows" width={width} height={height} aria-hidden="true">
									<defs>
										{(["", "-late", "-related"] as const).map((suffix) => (
											// 先端は塗らない小さな「>」（線の太さによらず 5px）。主張を小さくする
											<marker id={`vt-timeline-arrowhead${suffix}`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
												<path d="M1 0.5 L5 3 L1 5.5" class={`vt-timeline-arrowhead${suffix === "-late" ? " is-late" : suffix === "-related" ? " is-related" : ""}`} />
											</marker>
										))}
									</defs>
									{routed.map((r) => (
										<path
											class={`vt-timeline-arrow${r.late ? " is-late" : ""}${r.related ? " is-related" : ""}`}
											d={r.d}
											marker-end={`url(#vt-timeline-arrowhead${r.late ? "-late" : r.related ? "-related" : ""})`}
										/>
									))}
									{link &&
										(() => {
											const row = rowOf.get(link.from)!;
											const span = spans[row];
											return span && <path class="vt-timeline-link" d={`M${span.x1} ${row * ROW + ROW / 2} L${link.x} ${link.y}`} />;
										})()}
								</svg>
								{/* 矢印を押して選ぶための、広い当たり判定（矢印の線は細いので）。棒（z-index 2）の下、行の上 */}
								<svg class="vt-timeline-arrow-hits" aria-hidden="true" width={width} height={height}>
									{arrows.map((a, i) => {
										const isSel = selected?.from === a.from && selected?.to === a.to;
										return (
											<path
												class={`vt-timeline-arrow-hit${isSel ? " is-selected" : ""}`}
												d={routed[i]!.d}
												onPointerDown={(e) => e.stopPropagation()}
												onClick={() => setSelected({ from: a.from, to: a.to })}
											/>
										);
									})}
								</svg>
								{selected &&
									(() => {
										const i = arrows.findIndex((a) => a.from === selected.from && a.to === selected.to);
										if (i < 0) return null;
										const [x, y] = arrowMidpoint(routes[i]!);
										return (
											<button
												type="button"
												class="vt-timeline-arrow-remove"
												style={{ left: `${x}px`, top: `${y}px` }}
												title="Remove dependency"
												aria-label="Remove dependency"
												ref={(el) => el?.focus()}
												onPointerDown={(e) => e.stopPropagation()}
												onKeyDown={(e) => {
													if (e.key === "Delete" || e.key === "Backspace") {
														e.preventDefault();
														removeDep(selected);
													}
												}}
												onClick={() => removeDep(selected)}
											>
												×
											</button>
										);
									})()}
								<div class="vt-timeline-today" style={{ left: `${xOf(today) + px / 2}px` }} aria-hidden="true" />
								{rows.map((row, i) => {
									if (row.kind === "section")
										return (
											<div class="vt-timeline-row is-section" style={{ top: `${i * ROW}px` }}>
												{row.empty && <span class="vt-timeline-none">No items</span>}
											</div>
										);
									if (row.kind === "single") {
										const issue = row.issue;
										const marks = (["soft", "deadline"] as const).flatMap((kind) => {
											const date = shownMark(issue, kind);
											return date === null ? [] : [{ kind, date }];
										});
										const calendar = shownMark(issue, "calendar");
										return (
											<div class="vt-timeline-row is-single" style={{ top: `${i * ROW}px` }} title="Click a day to set Calendar or a deadline" {...pressProps(issue, false)}>
												{calendar === null && marks.length === 0 && <span class="vt-timeline-none">No dates</span>}
												{calendar !== null && (
													<div
														class={`vt-timeline-calendar vt-status-${issue.status}${markDrag?.id === issue.id && markDrag.kind === "calendar" ? " is-dragging" : ""}`}
														style={{ left: `${xOf(calendar) + px / 2 - CALENDAR_HIT / 2}px` }}
														{...markProps(issue, "calendar")}
													/>
												)}
												{marks.map((m) => (
													<span class={`vt-timeline-due is-${m.kind === "soft" ? "soft" : "hard"} is-editable${markDrag?.id === issue.id && markDrag.kind === m.kind ? " is-dragging" : ""}`} style={{ left: `${xOf(m.date) + px / 2}px` }} {...markProps(issue, m.kind)} />
												))}
											</div>
										);
									}
									if (row.kind === "project")
										return (
											<ProjectRow
												issue={row.issue}
												marks={(["soft", "deadline"] as const).flatMap((kind) => {
													const date = shownMark(row.issue, kind);
													return date === null ? [] : [{ kind, date, dragging: markDrag?.id === row.issue.id && markDrag.kind === kind, props: markProps(row.issue, kind) }];
												})}
												press={pressProps(row.issue, true)}
												subs={row.subs.map((s) => {
													// Calendar のサブは、その 1 日としてまとめの棒に含める（ADR-0255）
													const day = shownCalendar(s);
													return day !== null ? { start: day, end: day } : shown(s);
												})}
												top={i * ROW}
												xOf={xOf}
												px={px}
												// 親の予算を促す印（ADR-0231 の追記）。押すと estimated の入力欄
												onBudget={needsBudget(row.issue, index.subs(row.issue.id), today) ? () => editEstimate(ctx, row.issue.estimated, saveIssue(ctx, row.issue)) : null}
											/>
										);
									const sub = row.sub;
									const bar = shown(sub);
									const left = bar ? xOf(bar.start) : 0;
									const barWidth = bar ? (dayOffset(range, bar.end) - dayOffset(range, bar.start) + 1) * px : 0;
									const handles = barWidth >= HANDLE * 3;
									const period = bar ? `${formatShortDate(bar.start)} – ${formatShortDate(bar.end)}` : "";
									const calendar = shownCalendar(sub);
									const nothing = !bar && calendar === null;
									const parentIssue = index.issues.get(sub.parent);
									const past = parentIssue !== undefined && pastDeadline(sub, parentIssue);
									const key = sub.key;
									const rowTitle = bar ? undefined : calendar !== null ? "Calendar date: drag to move. Right-click or press C to make it a 1-day period" : "Click a day to set the period";
									return (
										<div class={`vt-timeline-row${bar ? "" : " is-empty"}`} style={{ top: `${i * ROW}px` }} onClick={(e) => pickDay(e, sub)} title={rowTitle}>
											{nothing && <span class="vt-timeline-none">No dates</span>}
											{calendar !== null && (
												<div
													class={`vt-timeline-calendar vt-status-${sub.status}${drag?.key === key ? " is-dragging" : ""}`}
													// 28px の正方形を、その日のマスの中央に置く（Week の細いマスでも押せる大きさを保つ）
													style={{ left: `${xOf(calendar) + px / 2 - CALENDAR_HIT / 2}px` }}
													tabIndex={0}
													role="button"
													aria-label={`${sub.summary}: Calendar ${formatShortDate(calendar)}. Drag or use arrow keys to move. Press C to make it a 1-day period`}
													title={`${sub.summary}\nCalendar ${formatShortDate(calendar)}`}
													onPointerDown={(e) => startDrag(e, sub, "move", "calendar")}
													onPointerMove={moveDrag}
													onPointerUp={() => endDrag(sub)}
													onPointerCancel={() => setDrag(null)}
													onKeyDown={(e) => keyDown(e, sub)}
													onContextMenu={(e) => dateMenu(e, sub)}
													onClick={(e) => e.stopPropagation()}
												/>
											)}
											{bar && (
												<div
													data-sub-key={key}
													class={`vt-timeline-bar vt-status-${sub.status}${link && link.from !== key ? (link.target === key ? " is-link-target" : connectable(link.from, key) ? "" : " is-link-no") : ""}${selected?.to === key || selected?.from === key ? " is-selected-end" : ""}${drag?.key === key ? " is-dragging" : ""}${active === key && related ? " is-active" : ""}${relatedFrom.has(key) ? " is-related" : ""}`}
													style={{ left: `${left}px`, width: `${barWidth}px` }}
													tabIndex={0}
													role="button"
													aria-label={`${sub.summary}: ${period}. Drag or use arrow keys to move, Shift + arrow keys to change the end${bar.start === bar.end ? ". Press C to make it a Calendar date" : ""}`}
													title={`${sub.summary}\n${period}`}
													onPointerEnter={() => setHovered(key)}
													onPointerLeave={() => setHovered((h) => (h === key ? null : h))}
													onFocus={() => setFocused(key)}
													onBlur={() => setFocused((f) => (f === key ? null : f))}
													onPointerDown={(e) => startDrag(e, sub, "move")}
													onPointerMove={moveDrag}
													onPointerUp={() => endDrag(sub)}
													onPointerCancel={() => setDrag(null)}
													onKeyDown={(e) => keyDown(e, sub)}
													onContextMenu={(e) => dateMenu(e, sub)}
													onClick={(e) => e.stopPropagation()}
												>
													<span
														class="vt-timeline-connector"
														title="Connect: drag to a bar that depends on this"
														aria-hidden="true"
														onPointerDown={(e) => startLink(e, sub)}
														onPointerMove={moveLink}
														onPointerUp={endLink}
														onPointerCancel={() => setLink(null)}
													/>
													{handles && (
														<>
															<span class="vt-timeline-handle is-start" aria-hidden="true" onPointerDown={(e) => startDrag(e, sub, "start")} onPointerMove={moveDrag} onPointerUp={() => endDrag(sub)} />
															<span class="vt-timeline-handle is-end" aria-hidden="true" onPointerDown={(e) => startDrag(e, sub, "end")} onPointerMove={moveDrag} onPointerUp={() => endDrag(sub)} />
														</>
													)}
												</div>
											)}
											{(bar || calendar !== null) && (needsEstimate(sub, today) || (planner && past)) && (
												<div class="vt-timeline-after" style={{ left: `${bar ? left + barWidth + 16 : xOf(calendar!) + px / 2 + CALENDAR_HIT / 2 + 8}px` }}>
													{bar && needsEstimate(sub, today) && (
														<button type="button" class="vt-timeline-estimate" title="No estimate: choose a size" onClick={(e) => pickSize(e, sub)}>
															Estimate
														</button>
													)}
													{/* 親の deadline を越えるサブ（ADR-0273）。止めずに知らせる */}
													{planner && past && (
														<span class="vt-badge vt-timeline-past" title={`Ends after the project's deadline${parentIssue?.deadline ? ` (${formatShortDate(parentIssue.deadline)})` : ""}`}>
															Past deadline
														</span>
													)}
												</div>
											)}
										</div>
									);
								})}
							</div>
						</div>
					</div>
					{props.stickyScrollbar && (
						<ScrollRail target={scroller} class="vt-timeline-rail" contentWidth={width} />
					)}
				</div>
			</div>
		</>
	);
}

/**
 * Project の行（ADR-0231, 0273）: 出しているサブの期間をまとめた棒（読むだけ）と、親の期限の印。
 * 印はドラッグで動かし、押すと Remove のメニュー。印のない所（まとめの棒の上も）を押すと、その日で入れる種類のメニュー（press）
 * onBudget があれば、親に estimated がなく近いうちの見積もりのないサブがあるので、期間の棒の右に「Budget」の印を出す
 */
function ProjectRow(props: {
	issue: Issue;
	subs: ({ start: LocalDate; end: LocalDate } | null)[];
	marks: { kind: "soft" | "deadline"; date: LocalDate; dragging: boolean; props: Record<string, unknown> }[];
	press: Record<string, unknown>;
	top: number;
	xOf: (d: LocalDate) => number;
	px: number;
	onBudget: (() => void) | null;
}) {
	const { xOf, px } = props;
	const bars = props.subs.filter((b): b is { start: LocalDate; end: LocalDate } => b !== null);
	const span = bars.length > 0 ? { start: bars.map((b) => b.start).reduce((a, b) => (b < a ? b : a)), end: bars.map((b) => b.end).reduce((a, b) => (b > a ? b : a)) } : null;
	return (
		<div class="vt-timeline-row is-project" style={{ top: `${props.top}px` }} title="Click a day to set a deadline" {...props.press}>
			{span && <div class="vt-timeline-span" style={{ left: `${xOf(span.start)}px`, width: `${xOf(span.end) - xOf(span.start) + px}px` }} title={`${formatShortDate(span.start)} – ${formatShortDate(span.end)}`} />}
			{props.marks.map((m) => (
				<span class={`vt-timeline-due is-${m.kind === "soft" ? "soft" : "hard"} is-editable${m.dragging ? " is-dragging" : ""}`} style={{ left: `${xOf(m.date) + px / 2}px` }} {...m.props} />
			))}
			{props.onBudget && (
				<button
					type="button"
					class="vt-timeline-estimate is-budget"
					style={{ left: `${span ? xOf(span.end) + px + 16 : 4}px` }}
					title="No estimated for this project: enter the budget for its sub-issues"
					onPointerDown={(e) => e.stopPropagation()}
					onPointerUp={(e) => e.stopPropagation()}
					onClick={props.onBudget}
				>
					Budget
				</button>
			)}
		</div>
	);
}
