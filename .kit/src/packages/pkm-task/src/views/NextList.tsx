import { useEffect, useRef } from "preact/hooks";
import { nextPatch } from "../core/actions";
import { isOnBoard, type BoardState } from "../core/board";
import { workedMinutes } from "../core/closing";
import { allSubsDone, issueDueMark, subDueMark, type DueMark, type NotNextRow, type PickCandidates } from "../core/daily";
import { formatShortDate, type LocalDate } from "../core/dates";
import { pickLock } from "../core/pick";
import type { Issue } from "../core/schema";
import type { SubIssue } from "../core/sub-issue";
import { workKey } from "../core/worklog";
import { addSubToBoard, addToBoard, removeFromBoard } from "../obsidian/board-actions";
import type { TaskContext } from "../obsidian/context";
import { closeIssues } from "../obsidian/issue-actions";
import { IssueTable } from "../ui/IssueTable";
import { ParentHead } from "./Board";

const MARK_LABEL: Record<DueMark, { label: string; title: string }> = {
	overdue: { label: "Overdue", title: "Deadline passed" },
	"due-today": { label: "Today", title: "Deadline is today" },
	"soft-overdue": { label: "Late", title: "Soft deadline passed" },
	"soft-due-today": { label: "Today", title: "Soft deadline is today" },
	"due-soon": { label: "Due soon", title: "Due within 3 days" },
};

/**
 * 期限の印（ADR-0262）の小さいチップ。期限切れ（Overdue）は赤、deadline が今日（Today）は濃い赤、soft deadline が今日（Today）はピンク、
 * soft deadline だけが過ぎたもの（Late）と期限が近いもの（Due soon）は黄
 */
export function DueMarkChip(props: { mark: DueMark | null }) {
	if (props.mark === null) return null;
	const { label, title } = MARK_LABEL[props.mark];
	return (
		<span class={`vt-chip-mini vt-mark is-${props.mark}`} title={title}>
			{label}
		</span>
	);
}

/**
 * Next を見た時刻を、この端末の設定に書く（ADR-0262。リボンの Open Organize の黄のバッジ）。
 * 一覧が画面に出ていて、Obsidian の窓が前面にあるときだけ。表示した時と、出ている間は 1 分ごと
 */
function useNextViewed(ctx: TaskContext, root: { current: HTMLElement | null }): void {
	useEffect(() => {
		const mark = () => {
			if (!root.current || root.current.offsetParent === null || !document.hasFocus()) return;
			ctx.settings.lastNextViewedAt = new Date().toISOString();
			void ctx.saveSettings();
		};
		mark();
		const id = window.setInterval(mark, 60_000);
		return () => window.clearInterval(id);
	}, []);
}

/**
 * Next の一覧（ADR-0262）。Today の Pick と Organize の空の画面で共有する。
 * 行の先頭のチェックボックスが、今日のボードに載っているかを表す（入れると載せ、外すと外す）。着手したものは外せない。
 * Tickler・Someday・Cancel などは行の「…」から 1 件ずつ
 */
export function NextList(props: { ctx: TaskContext; today: LocalDate; board: BoardState; list: PickCandidates }) {
	const { ctx, today, list } = props;
	const index = ctx.store.index;
	const root = useRef<HTMLDivElement>(null);
	useNextViewed(ctx, root);
	const on = new Set(props.board.issues);
	const worked = workedMinutes(index, today);
	const running = new Set(index.running().map(workKey));
	const lock = (key: string, status: Issue["status"]) => pickLock({ onBoard: on.has(key), status, worked: (worked.get(key) ?? 0) > 0, running: running.has(key) });
	const selected = new Set(list.issues.filter((i) => on.has(i.id)).map((i) => i.id));
	const onSelect = (next: Set<string>) => {
		for (const i of list.issues) {
			if (next.has(i.id) && !selected.has(i.id)) void addToBoard(ctx, today, [i.id]);
			else if (!next.has(i.id) && selected.has(i.id) && lock(i.id, i.status) === null) void removeFromBoard(ctx, today, i.id);
		}
	};
	const toggleSub = (s: SubIssue) => (isOnBoard(index, today, s.key) ? removeFromBoard(ctx, today, s.key) : addSubToBoard(ctx, today, s));
	const subCount = list.groups.reduce((n, g) => n + g.subs.length, 0);
	if (list.issues.length === 0 && subCount === 0 && list.stalled.length === 0) return <div class="vt-empty" ref={root}>No next actions</div>;
	return (
		<div class="vt-next-list" ref={root}>
			{list.issues.length > 0 && (
				<section class="vt-card">
					<div class="vt-section-head">
						<span class="vt-field-label">Next actions</span>
						<span class="vt-count">{list.issues.length}</span>
						<span class="vt-spacer" />
						<span class="vt-muted">Check to put on today's board</span>
					</div>
					<IssueTable
						ctx={ctx}
						issues={list.issues}
						selected={selected}
						onSelect={onSelect}
						selectAll={false}
						locked={(i) => lock(i.id, i.status)}
						lead={(i) => <DueMarkChip mark={issueDueMark(i, today)} />}
						compact
						columns={["labels", "estimated", "deadline", "reviewed"]}
					/>
				</section>
			)}
			{subCount > 0 && (
				<section class="vt-card">
					<div class="vt-section-head">
						<span class="vt-field-label">Sub-issues</span>
						<span class="vt-count">{subCount}</span>
					</div>
					<div class="vt-routine-rows vt-sub-rows">
						{list.groups.map((g) => (
							<div class="vt-lane-run" key={g.parent.id}>
								<div class="vt-next-parent">
									<ParentHead ctx={ctx} parentId={g.parent.id} />
									<DueMarkChip mark={issueDueMark(g.parent, today)} />
								</div>
								{g.subs.map((s) => {
									const reason = lock(s.key, s.status);
									return (
										<label class="vt-routine-row vt-next-sub" key={s.key} title={reason ?? undefined}>
											<input type="checkbox" checked={on.has(s.key)} disabled={reason !== null} onChange={() => void toggleSub(s)} aria-label={`Put ${s.summary} on today's board`} />
											<span class="vt-cell-summary" title={`${s.parent} › ${s.summary}`}>
												{s.summary}
											</span>
											<DueMarkChip mark={subDueMark(s, today)} />
										</label>
									);
								})}
							</div>
						))}
					</div>
				</section>
			)}
			{list.stalled.length > 0 && <StalledSection ctx={ctx} stalled={list.stalled} />}
		</div>
	);
}

/** Next のサブが 1 つもない Project（ADR-0203）。一覧から消えないように出し、issue 画面で期間を決めるかサブを足す */
function StalledSection(props: { ctx: TaskContext; stalled: Issue[] }) {
	const { ctx } = props;
	return (
		<section class="vt-card">
			<div class="vt-section-head">
				<span class="vt-field-label">Projects without a next action</span>
				<span class="vt-count">{props.stalled.length}</span>
			</div>
			<div class="vt-routine-rows">
				{props.stalled.map((p) => {
					// サブがすべて閉じた Project は、親を閉じるよう促す。押したときだけ閉じる（ADR-0210）
					const done = allSubsDone(ctx.store.index.subs(p.id));
					return (
						<div class="vt-routine-row" key={p.id}>
							<span class="vt-cell-summary" title={`${p.id} ${p.summary}`}>
								{p.summary}
							</span>
							<span class="vt-muted">{done ? "All sub-issues are done" : "No sub-issue to do today"}</span>
							<span class="vt-spacer" />
							{done && (
								<button class="vt-button" onClick={() => void closeIssues(ctx, [p])}>
									Close
								</button>
							)}
							<button class="vt-button is-text" onClick={() => void ctx.openPath(p.path)}>
								Open
							</button>
						</div>
					);
				})}
			</div>
		</section>
	);
}

const REASON_LABEL = { inbox: "Inbox", tickler: "Tickler" } as const;

/**
 * Pick の末尾の「Not next yet」（ADR-0262）: 期限が近いのに Next の一覧に出ない Inbox と Tickler。
 * To Next で整理済みにして Tickler を消す（Organize の Next と同じ書き込み）。サブの行は親を Next にする
 */
export function NotNextSection(props: { ctx: TaskContext; today: LocalDate; rows: NotNextRow[] }) {
	const { ctx, today } = props;
	if (props.rows.length === 0) return null;
	const toNext = (issue: Issue | undefined) => {
		if (!issue) return;
		void ctx.writer.update(issue.path, { ...nextPatch(issue), reviewed: today }).catch((e) => ctx.report("Next にできませんでした", e));
	};
	return (
		<section class="vt-card vt-not-next" aria-label="Not next yet">
			<div class="vt-section-head">
				<span class="vt-field-label">Not next yet</span>
				<span class="vt-count">{props.rows.length}</span>
				<span class="vt-spacer" />
				<span class="vt-muted">Due soon, but in Inbox or hidden by Tickler</span>
			</div>
			<div class="vt-routine-rows">
				{props.rows.map((r) => {
					const issue = r.kind === "issue" ? r.issue : ctx.store.index.issues.get(r.sub.parent);
					const summary = r.kind === "issue" ? r.issue.summary : r.sub.summary;
					return (
						<div class="vt-routine-row" key={r.key}>
							<span class="vt-chip-mini">{REASON_LABEL[r.reason]}</span>
							{r.kind === "sub" && <span class="vt-badge vt-id">{r.sub.parent}</span>}
							<span class="vt-cell-summary" title={summary}>
								{summary}
							</span>
							<span class="vt-chip-mini vt-mark is-due-soon">{formatShortDate(r.due)}</span>
							<span class="vt-spacer" />
							<button class="vt-button" onClick={() => toNext(issue)} title={r.kind === "sub" ? "Make the parent issue a next action" : "Make it a next action"}>
								To Next
							</button>
							{issue && (
								<button class="vt-button is-text" onClick={() => void ctx.openPath(issue.path)}>
									Open
								</button>
							)}
						</div>
					);
				})}
			</div>
		</section>
	);
}
