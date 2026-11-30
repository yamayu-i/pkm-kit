import { Fragment } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { emptyBoard, unfinished, unfinishedCount, type BoardState } from "../core/board";
import { calendarRows, nextCount, nextList, notNextYet, todayScreen, type CalendarReason, type CalendarRow, type NotNextRow, type PickCandidates } from "../core/daily";
import { formatShortDate, localToday, type LocalDate } from "../core/dates";
import { stepperItems } from "../core/stepper";
import type { SubIssue } from "../core/sub-issue";
import { addSubToBoard, addToBoard, beginClosing, setRoutineResult } from "../obsidian/board-actions";
import { missedRoutines, type MissedRoutine } from "../core/routine-order";
import { closingTarget, holdAutoClose, inGrace } from "../core/closing";
import { ClosingView } from "./ClosingView";
import type { TaskContext } from "../obsidian/context";
import { askDate, backToNextIssues, cancelIssues, closeIssues, rescheduleIssues, somedayIssues, ticklerIssues } from "../obsidian/issue-actions";
import { Icon } from "../ui/Icon";
import { ActionBar, IssueTable, type Action } from "../ui/IssueTable";
import { useNow, useStoreVersion } from "../ui/hooks";
import { Board, ParentHead } from "./Board";
import { NextList, NotNextSection } from "./NextList";
import { canApplyAll } from "../core/transition";

type Step = "calendar" | "pick";

const STEPS: { key: Step; label: string; icon: string }[] = [
	{ key: "calendar", label: "Calendar", icon: "calendar" },
	{ key: "pick", label: "Pick", icon: "list-todo" },
];

/** サブの行（ADR-0150）。同じ親のサブは、親の小さい見出し（ID と短い題）の下にまとめる。主はサブの題 */
function SubLines(props: { ctx: TaskContext; subs: SubIssue[]; note?: (s: SubIssue) => string | null; actions: (s: SubIssue) => { label: string; run: () => void; primary?: boolean }[] }) {
	const { ctx, subs } = props;
	if (subs.length === 0) return null;
	const runs: { parent: string; subs: SubIssue[] }[] = [];
	for (const s of [...subs].sort((a, b) => a.parent.localeCompare(b.parent, "en", { numeric: true }) || a.order - b.order)) {
		const last = runs[runs.length - 1];
		if (last && last.parent === s.parent) last.subs.push(s);
		else runs.push({ parent: s.parent, subs: [s] });
	}
	return (
		<div class="vt-routine-rows vt-sub-rows">
			{runs.map((run) => (
				<div class="vt-lane-run" key={run.parent}>
					<ParentHead ctx={ctx} parentId={run.parent} />
					{run.subs.map((s) => {
						const note = props.note?.(s) ?? null;
						return (
							<div class="vt-routine-row" key={s.key}>
								<span class="vt-cell-summary" title={`${s.parent} › ${s.summary}`}>
									{s.summary}
								</span>
								{note && <span class="vt-muted vt-num">{note}</span>}
								<span class="vt-spacer" />
								{props.actions(s).map((a) => (
									<button class={`vt-button${a.primary ? "" : " is-text"}`} onClick={a.run}>
										{a.label}
									</button>
								))}
							</div>
						);
					})}
				</div>
			))}
		</div>
	);
}

const REASON_LABEL: Record<CalendarReason, string> = { overdue: "Overdue", "soft-overdue": "Soft overdue", missed: "Missed" };

/** Calendar の段階の行の理由の印（ADR-0262） */
function ReasonChips(props: { reasons: CalendarReason[] }) {
	return (
		<>
			{props.reasons.map((r) => (
				<span class={`vt-chip-mini vt-mark is-${r === "missed" ? "missed" : "overdue"}`} key={r}>
					{REASON_LABEL[r]}
				</span>
			))}
		</>
	);
}

/**
 * Calendar の段階（ADR-0150, 0262）: 期限切れと Missed（過ぎた Calendar の日）。1 つの issue・サブは 1 行で、理由を印で並べる。
 * 操作は当たっている理由の操作を合わせたもの。期限が近いだけのものは Pick の行の印にする
 */
function CalendarStep(props: { ctx: TaskContext; rows: CalendarRow[]; missedRoutines: MissedRoutine[] }) {
	const { ctx } = props;
	const issueRows = props.rows.filter((r): r is Extract<CalendarRow, { kind: "issue" }> => r.kind === "issue");
	const subRows = props.rows.filter((r): r is Extract<CalendarRow, { kind: "sub" }> => r.kind === "sub");
	if (props.rows.length + props.missedRoutines.length === 0) return <div class="vt-empty">Nothing overdue or missed</div>;
	return (
		<>
			{issueRows.length > 0 && <CalendarIssues ctx={ctx} rows={issueRows} />}
			{subRows.length > 0 && <CalendarSubs ctx={ctx} rows={subRows} />}
			{props.missedRoutines.length > 0 && <MissedRoutinesSection ctx={ctx} missed={props.missedRoutines} />}
		</>
	);
}

function CalendarIssues(props: { ctx: TaskContext; rows: Extract<CalendarRow, { kind: "issue" }>[] }) {
	const { ctx, rows } = props;
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const sel = rows.filter((r) => selected.has(r.key));
	const issues = sel.map((r) => r.issue);
	const done = () => setSelected(new Set());
	const today = localToday();
	const reasons = new Map(rows.map((r) => [r.key, r.reasons]));
	const any = (reason: CalendarReason) => rows.some((r) => r.reasons.includes(reason));
	const all = (reason: CalendarReason) => sel.length > 0 && sel.every((r) => r.reasons.includes(reason));
	const actions: Action[] = [{ label: "Add to today's board", icon: "calendar-check", tone: "primary", run: () => void addToBoard(ctx, today, issues.map((i) => i.id)).then(done) }];
	// 守れない期限は結び直す: 日を変える・保留する（Someday）・やめる（Cancel。ADR-0189）
	if (any("overdue")) actions.push({ label: "Change Deadline", icon: "flag", disabled: !all("overdue"), run: () => void rescheduleIssues(ctx, issues, "deadline").then(done) });
	if (any("soft-overdue")) actions.push({ label: "Change Soft Deadline", icon: "flag", disabled: !all("soft-overdue"), run: () => void rescheduleIssues(ctx, issues, "soft_deadline").then(done) });
	if (any("missed")) {
		actions.push({ label: "Move date", icon: "calendar-clock", disabled: !all("missed"), run: () => void rescheduleIssues(ctx, issues, "scheduled").then(done) });
		actions.push({ label: "Back to Next", icon: "list-todo", disabled: !all("missed"), run: () => void backToNextIssues(ctx, issues).then(done) });
		actions.push({ label: "Close", icon: "check", disabled: !all("missed") || !canApplyAll(issues.map((i) => i.status), "closed"), run: () => void closeIssues(ctx, issues).then(done) });
	}
	actions.push(
		{ label: "Tickler", icon: "alarm-clock", disabled: !canApplyAll(issues.map((i) => i.status), "tickler"), run: () => void ticklerIssues(ctx, issues).then(done) },
		{ label: "Someday", icon: "cloud", disabled: !canApplyAll(issues.map((i) => i.status), "someday"), run: () => void somedayIssues(ctx, issues).then(done) },
		{ label: "Cancel", icon: "x", disabled: !canApplyAll(issues.map((i) => i.status), "canceled"), run: () => void cancelIssues(ctx, issues).then(done) },
	);
	return (
		<section class="vt-card">
			<div class="vt-section-head">
				<span class="vt-field-label">Issues</span>
				<span class="vt-count">{rows.length}</span>
			</div>
			<IssueTable
				ctx={ctx}
				issues={rows.map((r) => r.issue)}
				selected={selected}
				onSelect={setSelected}
				lead={(i) => <ReasonChips reasons={reasons.get(i.id) ?? []} />}
				compact
				columns={["calendar", "soft_deadline", "deadline"]}
			/>
			<ActionBar count={sel.length} actions={actions} />
		</section>
	);
}

/** サブの行（ADR-0190, 0262）。サブの期限は end で、直すのは親の画面で。Missed なら日を選び直すか Next に戻す */
function CalendarSubs(props: { ctx: TaskContext; rows: Extract<CalendarRow, { kind: "sub" }>[] }) {
	const { ctx } = props;
	const today = localToday();
	const reasons = new Map(props.rows.map((r) => [r.key, r.reasons]));
	return (
		<section class="vt-card">
			<div class="vt-section-head">
				<span class="vt-field-label">Sub-issues</span>
				<span class="vt-count">{props.rows.length}</span>
			</div>
			<SubLines
				ctx={ctx}
				subs={props.rows.map((r) => r.sub)}
				note={(s) => (reasons.get(s.key) ?? []).map((r) => (r === "missed" ? `Missed ${formatShortDate(s.scheduled!)}` : `Overdue ${formatShortDate(s.end!)}`)).join(" · ")}
				actions={(s) => [
					{ label: "Add to today's board", primary: true, run: () => void addSubToBoard(ctx, today, s) },
					...((reasons.get(s.key) ?? []).includes("missed")
						? [
								{
									label: "Move date",
									run: () =>
										void askDate(ctx, "Move date (must be done on this day)", today).then((d) => {
											if (d) void ctx.writer.updateSub(s.key, { scheduled: d }).catch((e) => ctx.report("日付を変えられませんでした", e));
										}),
								},
								{ label: "Back to Next", run: () => void ctx.writer.updateSub(s.key, { scheduled: null }).catch((e) => ctx.report("Next に戻せませんでした", e)) },
							]
						: []),
				]}
			/>
		</section>
	);
}

/**
 * routine の積み残し（ADR-0206）: 予定日に結果を付けなかったもの。Calendar の日の Missed とは節を分け、
 * 予定日ごとに 1 行（行の先頭がどの日の分か）。結果は、もとの日のボードに書く
 */
function MissedRoutinesSection(props: { ctx: TaskContext; missed: MissedRoutine[] }) {
	const { ctx } = props;
	return (
		<section class="vt-card vt-missed-routines" aria-label="Missed routines">
			<div class="vt-section-head">
				<span class="vt-field-label">Routines</span>
				<span class="vt-count">{props.missed.length}</span>
			</div>
			<div class="vt-routine-rows">
				{props.missed.map(({ date, routine }) => (
					<div class="vt-routine-row" key={`${date}/${routine.id}`}>
						<span class="vt-date-chip" title={`Scheduled on ${date}`}>
							{formatShortDate(date)}
						</span>
						{/* 題を広く見せるため ID は出さない（ADR-0262 の Next の一覧と同じ） */}
						<span class="vt-cell-summary" title={`${routine.id} ${routine.summary}`}>
							{routine.summary}
						</span>
						<span class="vt-spacer" />
						<button class="vt-button" onClick={() => void setRoutineResult(ctx, date, routine.id, "closed")}>
							Close
						</button>
						<button class="vt-button is-text" onClick={() => void setRoutineResult(ctx, date, routine.id, "canceled")}>
							Cancel
						</button>
					</div>
				))}
			</div>
		</section>
	);
}

/** Pick（ADR-0150, 0262）: Next の一覧のチェックボックスで今日のボードに載せる。末尾に、期限が近いのに Next でないもの */
function PickStep(props: { ctx: TaskContext; today: LocalDate; board: BoardState; list: PickCandidates; notNext: NotNextRow[] }) {
	const { ctx, today } = props;
	return (
		<>
			<NextList ctx={ctx} today={today} board={props.board} list={props.list} />
			<NotNextSection ctx={ctx} today={today} rows={props.notNext} />
		</>
	);
}

/**
 * DailyTaskView（ADR-0009, 0150, 0262）。朝の段取り（Calendar → Pick）を 1 日 1 回して Board に移る。段取り済みの日は Board から始まり、
 * Board の Plan で段取りに戻れる。ボードの Close board で Closing の画面に移る（ADR-0206）。
 * 今日が Calendar の日の issue とサブは、開いているあいだ自動でボードに載せる（ADR-0034, 0152）
 */
export function DailyView(props: { ctx: TaskContext }) {
	const { ctx } = props;
	useStoreVersion(ctx.store);
	const now = useNow(60_000);
	const today = localToday(new Date(now));
	const index = ctx.store.index;
	const rows = calendarRows(index, today);
	const missedRoutine = missedRoutines(index, today);
	const todayBoard = index.board(today)?.board ?? emptyBoard();
	const list = nextList(index, today);
	const notNext = notNextYet(index, today);
	const toAdd = index.toAutoAdd(today);

	const counts: Record<Step, number> = {
		calendar: rows.length + missedRoutine.length,
		pick: nextCount(list, todayBoard) + list.stalled.length + notNext.length,
	};

	// 「Next」で通り過ぎた段階と、手で選んだ段階（ADR-0150）と、Board の Plan で段取りに戻っているか（ADR-0262）
	const [passed, setPassed] = useState<Set<Step>>(new Set());
	const [manual, setManual] = useState<Step | null>(null);
	const [planning, setPlanning] = useState(false);
	// Closing の画面（ADR-0206）。段階表示には入れず、← Board でボードに戻る。締めの日は Close board で決め、戻るまで変えない（ADR-0226）
	const [closingDate, setClosingDate] = useState<LocalDate | null>(null);
	const grace = ctx.settings.closingGraceHour;
	const target = closingTarget(index, new Date(now), grace);
	const hold = inGrace(new Date(now), grace);
	const screen = todayScreen(
		STEPS.map((s) => s.key),
		counts,
		passed,
		manual,
		{ planned: todayBoard.planned, hold, planning },
	);

	// 段取りを終えて Board に着いたら、今日のボードを段取り済みにする（ADR-0262）。猶予の間に Board から始めたときは書かない
	const planning_ = useRef(new Set<string>());
	useEffect(() => {
		if (screen !== "board") return;
		if (planning) setPlanning(false);
		if (todayBoard.planned || (hold && !planning) || planning_.current.has(today)) return;
		planning_.current.add(today);
		void ctx.writer
			.appendBoardOps(today, ctx.settings.deviceName, [{ op: "plan" }])
			.catch((e) => ctx.report("段取りを記録できませんでした", e))
			.finally(() => planning_.current.delete(today));
	});

	// 今日が Calendar の日で、まだ載っておらず、今日外してもいない issue とサブをボードに載せる（ADR-0034, 0137, 0152）
	const adding = useRef(new Set<string>());
	useEffect(() => {
		const ids = toAdd.filter((id) => !adding.current.has(`${today}/${id}`));
		if (ids.length === 0) return;
		for (const id of ids) adding.current.add(`${today}/${id}`);
		void addToBoard(ctx, today, ids).finally(() => {
			for (const id of ids) adding.current.delete(`${today}/${id}`);
		});
	});

	// 未完了がなくなった過去のボードは締めて要約を書く
	const closing = useRef(new Set<string>());
	useEffect(() => {
		for (const b of index.data.boards) {
			if (b.date >= today || b.board.closed || closing.current.has(b.date)) continue;
			// 猶予の間の前日のボードは、締めの途中かもしれないので待つ（ADR-0226）
			if (holdAutoClose(b.date, new Date(now), grace)) continue;
			if (unfinishedCount(unfinished(index, b.date, b.board, today)) > 0) continue;
			closing.current.add(b.date);
			void ctx.writer
				.closeBoard(b.date, ctx.settings.deviceName)
				.catch((e) => ctx.report("前回のボードを締められませんでした", e))
				.finally(() => closing.current.delete(b.date));
		}
	});

	if (closingDate !== null) {
		return (
			<div class="vt-page">
				<header class="vt-page-head">
					<h2 class="vt-page-title">Today · {formatShortDate(today)}</h2>
				</header>
				<ClosingView ctx={ctx} index={index} date={closingDate} board={index.board(closingDate)?.board ?? emptyBoard()} isToday={closingDate === today} onBack={() => setClosingDate(null)} />
			</div>
		);
	}

	const startClosing = () => {
		setClosingDate(target);
		void beginClosing(ctx, target);
	};
	const plan = () => {
		setPassed(new Set());
		setManual(null);
		setPlanning(true);
	};

	if (screen === "board") {
		return (
			<div class="vt-page">
				<header class="vt-page-head">
					<h2 class="vt-page-title">Today · {formatShortDate(today)}</h2>
				</header>
				<Board ctx={ctx} index={index} date={today} board={todayBoard} closingDate={target} onClosing={startClosing} onPlan={plan} planAlert={counts.calendar > 0} canPlan={counts.calendar + counts.pick > 0} />
			</div>
		);
	}

	const step = screen;
	const last = step === STEPS[STEPS.length - 1]!.key || STEPS.slice(STEPS.findIndex((s) => s.key === step) + 1).every((s) => counts[s.key] === 0 || passed.has(s.key));
	const next = () => {
		setPassed(new Set([...passed, step]));
		setManual(null);
	};
	// 段取り済みの日に Plan で戻ったときと猶予の間は、段階を通らずに Board に戻れる
	const backToBoard = todayBoard.planned || hold;

	return (
		<div class="vt-page">
			<header class="vt-page-head">
				<h2 class="vt-page-title">Today · {formatShortDate(today)}</h2>
			</header>
			<nav class="vt-stepper" aria-label="Steps">
				{stepperItems(STEPS, step, counts, passed).map((s, i) => (
					<Fragment key={s.key}>
						{i > 0 && <span class="vt-step-line" aria-hidden="true" />}
						<button
							class={`vt-step is-${s.state}${s.compact ? " is-compact" : ""}`}
							aria-current={s.state === "current" ? "step" : undefined}
							aria-label={s.compact ? s.title : undefined}
							title={s.compact ? s.title : undefined}
							onClick={() => setManual(s.key)}
						>
							<span class="vt-step-icon">{s.state === "done" ? <Icon name="check" /> : s.number}</span>
							{!s.compact && <span class="vt-step-label">{s.label}</span>}
							{s.count > 0 && (s.compact ? <span class="vt-step-dot" /> : <span class="vt-step-count">{s.count}</span>)}
						</button>
					</Fragment>
				))}
			</nav>

			{step === "calendar" && <CalendarStep ctx={ctx} rows={rows} missedRoutines={missedRoutine} />}
			{step === "pick" && <PickStep ctx={ctx} today={today} board={todayBoard} list={list} notNext={notNext} />}

			<div class="vt-page-foot">
				{backToBoard ? (
					<button class="vt-button is-text" onClick={() => setPlanning(false)}>
						<Icon name="arrow-left" /> Board
					</button>
				) : (
					<span />
				)}
				<button class="vt-button is-primary" onClick={next}>
					{last ? (
						<>
							Done <Icon name="check" />
						</>
					) : (
						<>
							Next <Icon name="arrow-right" />
						</>
					)}
				</button>
			</div>
		</div>
	);
}
