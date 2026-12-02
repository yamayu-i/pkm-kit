import { useState } from "preact/hooks";
import { localToday } from "../core/dates";
import { Notice } from "obsidian";
import { needsEstimate, plannerListText, plannerLoadItems, plannerSections } from "../core/projects";
import type { SubIssue } from "../core/sub-issue";
import type { TimelineScale } from "../core/timeline";
import { closedLabel } from "../header/ClosedToggle";
import { revealSub } from "../header/sub-reveal";
import { TimelineChart, type ChartRow } from "../header/SubTimeline";
import type { TaskContext } from "../obsidian/context";
import { useStoreVersion } from "../ui/hooks";
import { Icon } from "../ui/Icon";

/**
 * Planner（ADR-0231, 0273）: Next の Project と単発の issue を、Next と Calendar の枠で 1 枚のタイムラインに並べる。
 * 日の列の見出しの下に負荷の行（見積もりの合計と使える時間）を出す。View の種類の ID は pkm-task-projects のまま
 */
export function PlannerView(props: { ctx: TaskContext }) {
	const { ctx } = props;
	useStoreVersion(ctx.store);
	// 閉じたサブの表示・Undated の開閉・目盛りは保存しない。目盛りの既定は Week（数か月を見渡すため）
	const [showClosed, setShowClosed] = useState(false);
	const [showUndated, setShowUndated] = useState(false);
	const [scale, setScale] = useState<TimelineScale>("week");
	const index = ctx.store.index;
	const today = localToday();
	const sections = plannerSections(index, today, showClosed);
	const nextCount = sections.next.length + sections.undated.length;
	const total = nextCount + sections.calendar.length;
	const rows: ChartRow[] = [];
	rows.push({ kind: "section", key: "next", label: "Next", count: nextCount, empty: nextCount === 0 });
	for (const row of sections.next) {
		if (row.kind === "single") rows.push({ kind: "single", issue: row.issue });
		else rows.push({ kind: "project", issue: row.group.issue, subs: row.group.subs }, ...row.group.subs.map((sub) => ({ kind: "sub" as const, sub })));
	}
	if (sections.undated.length > 0) {
		rows.push({ kind: "section", key: "undated", label: "Undated", count: sections.undated.length, toggle: { open: showUndated, onToggle: () => setShowUndated((v) => !v) } });
		if (showUndated) rows.push(...sections.undated.map((issue) => ({ kind: "single" as const, issue })));
	}
	rows.push({ kind: "section", key: "calendar", label: "Calendar", count: sections.calendar.length, empty: sections.calendar.length === 0 });
	rows.push(...sections.calendar.map((issue) => ({ kind: "single" as const, issue })));
	const noEstimate = sections.next.reduce((n, r) => n + (r.kind === "project" ? r.group.subs.filter((s) => needsEstimate(s, today)).length : 0), 0);
	// サブの題: 親の issue のノートを開いてから、そのサブの下部のカードを上端に出す（ADR-0179）
	const openSub = (sub: SubIssue) =>
		void ctx
			.openPath(sub.path)
			// ビューとカードが描かれるまでは、revealSub の側で待つ（ADR-0197）
			.then(() => revealSub(sub))
			.catch((e) => ctx.report("サブを開けませんでした", e));
	// 計画表に貼る箇条書きをコピーする。書けなければ失敗を知らせる（成功したふりをしない）
	const copyList = () =>
		void (async () => {
			try {
				if (!navigator.clipboard) throw new Error("この環境ではクリップボードを使えません");
				await navigator.clipboard.writeText(plannerListText(index, today));
				new Notice("Planner を箇条書きでコピーしました");
			} catch (e) {
				new Notice(`コピーできませんでした: ${e instanceof Error ? e.message : String(e)}`);
			}
		})();
	return (
		<div class="vt-page vt-projects">
			<header class="vt-page-head">
				<h2 class="vt-page-title">Planner</h2>
				<span class="vt-count">{total}</span>
				{noEstimate > 0 && (
					<span class="vt-badge vt-projects-no-estimate" title="Sub-issues in the next 14 days without an estimate">
						No estimate {noEstimate}
					</span>
				)}
				<span class="vt-spacer" />
				{total > 0 && (
					<button type="button" class="vt-button vt-projects-copy" title="Copy the Next and Calendar items (with dates) as a bulleted list" onClick={copyList}>
						<Icon name="clipboard-list" fallback="copy" />
						Copy as list
					</button>
				)}
				{sections.closed > 0 && (
					<button type="button" class="vt-text-button" onClick={() => setShowClosed((v) => !v)}>
						{closedLabel(sections.closed, showClosed)}
					</button>
				)}
			</header>
			{total === 0 ? (
				<div class="vt-empty">Nothing to plan</div>
			) : (
				<TimelineChart ctx={ctx} rows={rows} scale={scale} onScale={setScale} load={{ capacity: ctx.settings.capacity, items: plannerLoadItems(sections, index) }} onSubLabel={openSub} stickyScrollbar />
			)}
		</div>
	);
}
