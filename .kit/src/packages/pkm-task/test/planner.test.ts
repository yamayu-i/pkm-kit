import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { emptyVaultData, TaskIndex } from "../src/core/index";
import { parseIssue } from "../src/core/schema";
import { parseSubIssues, type SubIssue } from "../src/core/sub-issue";
import { pastDeadline, plannerListText, plannerLoadItems, plannerSections } from "../src/core/projects";
import { calendarDateError, markChoices, needsDeadlineConfirm } from "../src/core/timeline";

// 2026-11-15 は日曜
const today = "2026-11-16";

const block = (id: string, extra = "") => `<!-- sub-issue\nid: ${id}\nsummary: ${id}\nstatus: open\n${extra}-->\n`;

function issue(id: string, fm: Record<string, unknown> = {}) {
	return parseIssue(`issue/${id}.md`, { type: "issue", id, summary: id, status: "open", clarified: true, ...fm }).value!;
}

function subsOf(parent: string, text: string): SubIssue[] {
	return parseSubIssues(`issue/${parent}.md`, parent, text, parse).subs;
}

const rowIds = (rows: ReturnType<typeof plannerSections>["next"]) => rows.map((r) => (r.kind === "project" ? r.group.issue.id : r.issue.id));

describe("Planner の枠（ADR-0273）", () => {
	it("Next の枠: Next の Project・計画済みの Tickler 中の Project・Next の単発。Inbox・Someday・waiting・delegated・閉じたものは出さない", () => {
		const data = emptyVaultData();
		data.issues = [
			issue("i-1"), // Next の Project
			issue("i-2", { clarified: false }), // Inbox の Project
			issue("i-3", { status: "someday" }), // Someday の Project
			issue("i-4", { status: "waiting" }), // waiting の Project
			issue("i-5", { tickler: "2026-11-20" }), // 計画済みの Tickler 中の Project
			issue("i-6", { tickler: "2026-11-20" }), // 計画のない Tickler 中の Project
			issue("i-7", { deadline: "2026-11-30" }), // Next の単発
			issue("i-8", { clarified: false, deadline: "2026-11-18" }), // Inbox の単発
			issue("i-9", { status: "delegated", deadline: "2026-11-18" }), // delegated の単発
			issue("i-10", { status: "closed", deadline: "2026-11-18" }),
			issue("i-11", { tickler: "2026-11-20", deadline: "2026-11-25" }), // Tickler 中の単発
			issue("i-12", { status: "in-progress", estimated: 60 }), // 見積もりだけの単発
		];
		data.subIssues = [
			...subsOf("i-1", block("aaaaaa")),
			...subsOf("i-2", block("bbbbbb")),
			...subsOf("i-3", block("cccccc")),
			...subsOf("i-4", block("dddddd")),
			...subsOf("i-5", block("eeeeee", "start: 2026-11-21\nend: 2026-11-22\n")),
			...subsOf("i-6", block("ffffff")),
		];
		const s = plannerSections(new TaskIndex(data), today, false);
		expect(rowIds(s.next).sort()).toEqual(["i-1", "i-12", "i-5", "i-7"].sort());
		expect(s.undated).toEqual([]);
		expect(s.calendar).toEqual([]);
	});

	it("Next の並びは、期限 → いちばん早い日付 → ID。Project と単発を混ぜる", () => {
		const data = emptyVaultData();
		data.issues = [issue("i-1"), issue("i-2", { soft_deadline: "2026-11-25" }), issue("i-3", { deadline: "2026-11-20" }), issue("i-4", { estimated: 30 }), issue("i-5")];
		data.subIssues = [...subsOf("i-1", block("aaaaaa", "end: 2026-11-18\n")), ...subsOf("i-2", block("bbbbbb")), ...subsOf("i-5", block("cccccc"))];
		const s = plannerSections(new TaskIndex(data), today, false);
		expect(rowIds(s.next)).toEqual(["i-3", "i-2", "i-1", "i-4", "i-5"]);
	});

	it("日付も見積もりもない Next の単発は Undated に入る（ID の順）", () => {
		const data = emptyVaultData();
		data.issues = [issue("i-10"), issue("i-2"), issue("i-3", { soft_deadline: "2026-11-25" })];
		const s = plannerSections(new TaskIndex(data), today, false);
		expect(s.undated.map((i) => i.id)).toEqual(["i-2", "i-10"]);
		expect(rowIds(s.next)).toEqual(["i-3"]);
	});

	it("Calendar の枠: Calendar の日を持つ単発を、日付 → ID の順に", () => {
		const data = emptyVaultData();
		data.issues = [issue("i-1", { scheduled: "2026-11-20" }), issue("i-2", { scheduled: "2026-11-18" }), issue("i-3", { scheduled: "2026-11-18" }), issue("i-4", { scheduled: "2026-11-18", status: "closed" }), issue("i-5", { scheduled: "2026-11-18", status: "delegated" })];
		const s = plannerSections(new TaskIndex(data), today, false);
		expect(s.calendar.map((i) => i.id)).toEqual(["i-2", "i-3", "i-1"]);
		expect(s.next).toEqual([]);
	});

	it("閉じたサブは showClosed のときだけ出し、隠した数を数える", () => {
		const data = emptyVaultData();
		data.issues = [issue("i-1")];
		data.subIssues = subsOf("i-1", block("aaaaaa") + block("bbbbbb").replace("status: open", "status: closed"));
		const index = new TaskIndex(data);
		const hidden = plannerSections(index, today, false);
		expect(hidden.closed).toBe(1);
		expect(hidden.next[0]!.kind === "project" && hidden.next[0]!.group.subs.map((x) => x.id)).toEqual(["aaaaaa"]);
		const shown = plannerSections(index, today, true);
		expect(shown.next[0]!.kind === "project" && shown.next[0]!.group.subs.map((x) => x.id)).toEqual(["aaaaaa", "bbbbbb"]);
	});
});

describe("Planner の Load（ADR-0273）", () => {
	it("Project のサブに加えて、Calendar の単発の見積もりをその日に数える。Next の単発は数えない", () => {
		const data = emptyVaultData();
		data.issues = [issue("i-1"), issue("i-2", { scheduled: "2026-11-18", estimated: 90 }), issue("i-3", { scheduled: "2026-11-19" }), issue("i-4", { deadline: "2026-11-18", estimated: 60 })];
		data.subIssues = subsOf("i-1", block("aaaaaa", "start: 2026-11-17\nend: 2026-11-17\nestimated: 30\n"));
		const index = new TaskIndex(data);
		expect(plannerLoadItems(plannerSections(index, today, false), index)).toEqual([
			{ key: "i-1#aaaaaa", start: "2026-11-17", end: "2026-11-17", minutes: 30 },
			{ key: "i-2", start: "2026-11-18", end: "2026-11-18", minutes: 90 },
			{ key: "i-3", start: "2026-11-19", end: "2026-11-19", minutes: null },
		]);
	});

	it("出さなくなった Project（Inbox など）のサブは数えない", () => {
		const data = emptyVaultData();
		data.issues = [issue("i-1", { status: "waiting" })];
		data.subIssues = subsOf("i-1", block("aaaaaa", "start: 2026-11-17\nend: 2026-11-17\nestimated: 30\n"));
		const index = new TaskIndex(data);
		expect(plannerLoadItems(plannerSections(index, today, false), index)).toEqual([]);
	});
});

describe("Planner の箇条書きのコピー（ADR-0273）", () => {
	it("枠の見出し、サブの期間の終わりは `-` 付き、Calendar のサブは `-` なし、期限は Deadline / Soft deadline を書き分ける", () => {
		const data = emptyVaultData();
		data.issues = [
			issue("i-1", { summary: "Launch", deadline: "2026-11-30" }),
			issue("i-2", { summary: "Write", soft_deadline: "2026-12-05" }),
			issue("i-3", { summary: "Call", scheduled: "2026-12-03" }),
			issue("i-4", { summary: "Both", deadline: "2026-12-10", soft_deadline: "2026-12-08" }),
			issue("i-5", { summary: "Someday" }),
		];
		data.subIssues = subsOf("i-1", block("aaaaaa", "start: 2026-12-01\nend: 2026-12-04\n") + block("bbbbbb", "scheduled: 2026-12-02\n") + block("cccccc") + block("dddddd").replace("status: open", "status: closed"));
		const index = new TaskIndex(data);
		expect(plannerListText(index, today)).toBe(
			[
				"Next",
				"- Launch (Deadline: 11/30 MON)",
				"  - -12/04 FRI aaaaaa",
				"  - 12/02 WED bbbbbb",
				"  - cccccc",
				"- Write (Soft deadline: 12/05 SAT)",
				"- Both (Deadline: 12/10 THU, Soft deadline: 12/08 TUE)",
				"- Someday",
				"Calendar",
				"- 12/03 THU Call",
			].join("\n"),
		);
	});

	it("空の枠は見出しも出さない。何もなければ空", () => {
		const data = emptyVaultData();
		data.issues = [issue("i-1", { summary: "Call", scheduled: "2026-12-03" })];
		expect(plannerListText(new TaskIndex(data), today)).toBe(["Calendar", "- 12/03 THU Call"].join("\n"));
		expect(plannerListText(new TaskIndex(emptyVaultData()), today)).toBe("");
	});
});

describe("親の deadline を越えるサブ（ADR-0273）", () => {
	it("閉じていないサブの終わり（Calendar ならその日）が親の deadline より後", () => {
		const parent = issue("i-1", { deadline: "2026-11-20", soft_deadline: "2026-11-10" });
		const subs = subsOf("i-1", block("aaaaaa", "start: 2026-11-18\nend: 2026-11-21\n") + block("bbbbbb", "end: 2026-11-20\n") + block("cccccc", "scheduled: 2026-11-22\n") + block("dddddd", "end: 2026-11-25\n").replace("status: open", "status: closed") + block("eeeeee"));
		expect(subs.filter((s) => pastDeadline(s, parent)).map((s) => s.id)).toEqual(["aaaaaa", "cccccc"]);
		expect(subs.some((s) => pastDeadline(s, issue("i-1")))).toBe(false);
	});
});

describe("期限と Calendar の印（ADR-0273）", () => {
	it("押したときのメニューは、まだ印のない種類だけ。Project に Calendar は出さない", () => {
		expect(markChoices({ scheduled: null, softDeadline: null, deadline: null }, false)).toEqual(["calendar", "soft", "deadline"]);
		expect(markChoices({ scheduled: null, softDeadline: "2026-11-20", deadline: null }, false)).toEqual(["calendar", "deadline"]);
		expect(markChoices({ scheduled: null, softDeadline: null, deadline: null }, true)).toEqual(["soft", "deadline"]);
		expect(markChoices({ scheduled: "2026-11-20", softDeadline: null, deadline: "2026-11-20" }, false)).toEqual(["soft"]);
	});

	it("deadline を後ろにずらす・消すときだけ確認する", () => {
		expect(needsDeadlineConfirm("2026-11-20", "2026-11-21")).toBe(true);
		expect(needsDeadlineConfirm("2026-11-20", null)).toBe(true);
		expect(needsDeadlineConfirm("2026-11-20", "2026-11-19")).toBe(false);
		expect(needsDeadlineConfirm("2026-11-20", "2026-11-20")).toBe(false);
		expect(needsDeadlineConfirm(null, "2026-11-20")).toBe(false);
	});

	it("Calendar の日は今日より前に置けない", () => {
		expect(calendarDateError("2026-11-15", today)).not.toBeNull();
		expect(calendarDateError(today, today)).toBeNull();
		expect(calendarDateError("2026-11-17", today)).toBeNull();
	});
});
