import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { emptyBoard, isOnBoard } from "../src/core/board";
import { serializeBoardLogEntry } from "../src/core/board-log";
import { calendarRows, cautionSubs, currentStep, deadSubs, issueDueMark, nextCount, nextList, notNextYet, pickCandidates, subDueMark, todayScreen } from "../src/core/daily";
import { TaskIndex } from "../src/core/index";
import { collectVault } from "../src/core/load";

/** ADR-0150, 0262: DailyTaskView を GTD の Engage に合わせる（段取りは Calendar・Pick。Board は段取りのあと） */

const today = "2026-11-16";
const sub = (id: string, summary: string, extra = "", status = "open") => `<!-- sub-issue\nid: ${id}\nsummary: ${summary}\nstatus: ${status}\n${extra}-->\n\n`;
function issue(id: string, fm: Record<string, unknown>, subs = "") {
	const frontmatter = { type: "issue", id, summary: `題${id}`, status: "open", ...fm };
	return { path: `issue/${id}.md`, frontmatter, text: `---\n---\n${subs}` };
}
const indexOf = (markdown: ReturnType<typeof issue>[]) => new TaskIndex(collectVault({ markdown, worklogs: [], labels: null, parseYaml: parse }).data);

describe("段階の選び方（ADR-0262）", () => {
	const steps = ["calendar", "pick"] as const;
	it("件数のある段階を順に通り、飛ばした段階は過ぎる。どれもなければ null（Board に移る）", () => {
		expect(currentStep(steps, { calendar: 2, pick: 3 }, new Set(), null)).toBe("calendar");
		expect(currentStep(steps, { calendar: 2, pick: 3 }, new Set(["calendar"]), null)).toBe("pick");
		expect(currentStep(steps, { calendar: 0, pick: 3 }, new Set(), null)).toBe("pick");
		expect(currentStep(steps, { calendar: 0, pick: 0 }, new Set(), null)).toBeNull();
		expect(currentStep(steps, { calendar: 2, pick: 3 }, new Set(["calendar", "pick"]), null)).toBeNull();
	});

	it("手で選んだ段階を出す。片付いたら（件数 0）次の段階へ進む", () => {
		expect(currentStep(steps, { calendar: 2, pick: 3 }, new Set(), "pick")).toBe("pick");
		expect(currentStep(steps, { calendar: 0, pick: 3 }, new Set(), "calendar")).toBe("pick");
		expect(currentStep(steps, { calendar: 0, pick: 0 }, new Set(), "calendar")).toBeNull();
	});

	it("段取り済みの日と猶予の間は、Plan で戻らない限り Board。件数が増えても戻らない", () => {
		const counts = { calendar: 2, pick: 3 };
		expect(todayScreen(steps, counts, new Set(), null, { planned: true, hold: false, planning: false })).toBe("board");
		expect(todayScreen(steps, counts, new Set(), null, { planned: false, hold: true, planning: false })).toBe("board");
		expect(todayScreen(steps, counts, new Set(), null, { planned: true, hold: false, planning: true })).toBe("calendar");
		expect(todayScreen(steps, counts, new Set(), null, { planned: false, hold: false, planning: false })).toBe("calendar");
		expect(todayScreen(steps, { calendar: 0, pick: 0 }, new Set(), null, { planned: false, hold: false, planning: false })).toBe("board");
	});
});

describe("Calendar の段階の行（ADR-0262）", () => {
	it("期限切れと Missed を 1 対象 1 行にまとめ、理由を並べ、いちばん古い日付の順。期限が近いだけのものは出さない", () => {
		const index = indexOf([
			issue("i-1", { clarified: true, deadline: "2026-11-10", soft_deadline: "2026-11-12" }),
			issue("i-2", { clarified: true, scheduled: "2026-11-08", deadline: "2026-11-15" }),
			issue("i-3", { clarified: true, soft_deadline: "2026-11-14" }),
			issue("i-4", { clarified: true, deadline: "2026-11-17" }),
			issue("i-5", {}, sub("aaaaaa", "過ぎたサブ", "start: 2026-11-01\nend: 2026-11-09\nscheduled: 2026-11-05\n")),
		]);
		const rows = calendarRows(index, today);
		expect(rows.map((r) => [r.key, r.reasons, r.since])).toEqual([
			["i-5#aaaaaa", ["overdue", "missed"], "2026-11-05"],
			["i-2", ["overdue", "missed"], "2026-11-08"],
			["i-1", ["overdue", "soft-overdue"], "2026-11-10"],
			["i-3", ["soft-overdue"], "2026-11-14"],
		]);
	});
});

describe("Pick の期限の印（ADR-0262）", () => {
	it("期限切れが先、3 日以内なら期限が近い、それより先と期限なしは印なし", () => {
		expect(issueDueMark({ deadline: "2026-11-15", softDeadline: "2026-11-17" }, today)).toBe("overdue");
		expect(issueDueMark({ deadline: null, softDeadline: "2026-11-19" }, today)).toBe("due-soon");
		// soft deadline だけが過ぎたものは期限切れと分ける。deadline も過ぎていれば期限切れ
		expect(issueDueMark({ deadline: null, softDeadline: "2026-11-15" }, today)).toBe("soft-overdue");
		expect(issueDueMark({ deadline: "2026-11-17", softDeadline: "2026-11-15" }, today)).toBe("soft-overdue");
		expect(issueDueMark({ deadline: "2026-11-14", softDeadline: "2026-11-15" }, today)).toBe("overdue");
		// 期限が今日なら、deadline は due-today、soft deadline は soft-due-today。deadline の今日が強い
		expect(issueDueMark({ deadline: "2026-11-16", softDeadline: null }, today)).toBe("due-today");
		expect(issueDueMark({ deadline: null, softDeadline: "2026-11-16" }, today)).toBe("soft-due-today");
		expect(issueDueMark({ deadline: "2026-11-16", softDeadline: "2026-11-15" }, today)).toBe("due-today");
		expect(issueDueMark({ deadline: "2026-11-18", softDeadline: "2026-11-16" }, today)).toBe("soft-due-today");
		expect(subDueMark({ end: "2026-11-16" }, today)).toBe("due-today");
		expect(issueDueMark({ deadline: "2026-11-17", softDeadline: null }, today)).toBe("due-soon");
		expect(issueDueMark({ deadline: "2026-11-20", softDeadline: null }, today)).toBeNull();
		expect(issueDueMark({ deadline: null, softDeadline: null }, today)).toBeNull();
		expect(subDueMark({ end: "2026-11-18" }, today)).toBe("due-soon");
	});
});

describe("Next の一覧と Not next yet（ADR-0262）", () => {
	const index = indexOf([
		issue("i-1", { clarified: true, deadline: "2026-11-17" }),
		issue("i-2", { clarified: true }),
		issue("i-3", { deadline: "2026-11-18" }), // Inbox で期限が近い
		issue("i-4", { clarified: true, tickler: "2026-11-20", soft_deadline: "2026-11-17" }), // Tickler で隠れて期限が近い
		issue("i-5", { deadline: "2026-11-30" }), // Inbox で期限が先
		issue("i-6", { deadline: "2026-11-10" }), // Inbox で期限切れ（Calendar の段階）
		issue("i-7", { status: "waiting", deadline: "2026-11-17" }), // Watch で見張る
		issue("i-8", { clarified: true, scheduled: "2026-11-18", deadline: "2026-11-17" }), // Calendar の日が先
		issue("i-9", {}, sub("bbbbbb", "Inbox の親のサブ", "start: 2026-11-10\nend: 2026-11-18\n")),
		issue("i-10", { deadline: "2026-11-16" }), // Inbox で期限が今日
	]);
	const board = { ...emptyBoard(), issues: ["i-1"] };

	it("Next の一覧は今日のボードに載っているものも含め、件数はボードにないものだけを数える", () => {
		const list = nextList(index, today);
		expect(list.issues.map((i) => i.id)).toEqual(["i-1", "i-2"]);
		expect(pickCandidates(index, today, board).issues.map((i) => i.id)).toEqual(["i-2"]);
		expect(nextCount(list, board)).toBe(1);
	});

	it("Not next yet は、期限が近い Inbox と Tickler の issue とそのサブだけ。Next の一覧と重ならない", () => {
		const rows = notNextYet(index, today);
		expect(rows.map((r) => [r.key, r.reason])).toEqual([
			["i-10", "inbox"],
			["i-4", "tickler"],
			["i-3", "inbox"],
			["i-9#bbbbbb", "inbox"],
		]);
		const next = new Set(nextList(index, today).issues.map((i) => i.id));
		expect(rows.some((r) => next.has(r.key))).toBe(false);
	});
});

describe("サブの期限（Calendar の段階）", () => {
	it("期限切れ・期限が近いサブを、end で返す（ADR-0190）。someday・closed のサブは出さない", () => {
		const index = indexOf([
			issue(
				"i-1",
				{},
				sub("aaaaaa", "過ぎた", "start: 2026-11-01\nend: 2026-11-10\n") +
					sub("bbbbbb", "近い", "end: 2026-11-18\n") +
					sub("cccccc", "先", "end: 2026-12-01\n") +
					sub("eeeeee", "終わった", "end: 2026-11-10\n", "closed") +
					sub("ffffff", "期限だけ", "deadline: 2026-11-10\n"),
			),
			issue("i-2", { status: "closed" }, sub("dddddd", "閉じた親", "end: 2026-11-09\n")),
		]);
		expect(deadSubs(index, today).map((s) => s.key)).toEqual(["i-2#dddddd", "i-1#aaaaaa"]);
		expect(cautionSubs(index, today).map((s) => s.key)).toEqual(["i-1#bbbbbb"]);
	});
});

describe("Pick の候補", () => {
	const index = indexOf([
		issue("i-1", { clarified: true, priority: "low" }),
		issue("i-2", { clarified: true, priority: "high", deadline: "2026-11-20" }),
		issue("i-3", { clarified: true, priority: "high", deadline: "2026-11-18" }),
		issue("i-4", {}), // Inbox
		issue("i-5", { clarified: true, scheduled: "2026-11-20" }), // Calendar
		issue("i-6", { clarified: true, tickler: "2026-11-20" }), // Tickler
		issue("i-7", { clarified: true, priority: "mid" }, sub("aaaaaa", "先にやる", `start: ${today}\n`) + sub("bbbbbb", "あとで", "start: 2026-11-30\n") + sub("cccccc", "決まった日", "scheduled: 2026-11-20\n") + sub("dddddd", "次に", "start: 2026-11-10\nend: 2026-11-20\n")),
		issue("i-8", { clarified: true, priority: "mid", reviewed: "2026-10-01" }),
		issue("i-9", { status: "waiting", priority: "high" }, sub("eeeeee", "待っている親のサブ")),
	]);

	it("Next の issue を priority → deadline → 見直しが古い順に並べる。Inbox・Calendar・Tickler は出さない", () => {
		const { issues } = pickCandidates(index, today, emptyBoard());
		expect(issues.map((i) => i.id)).toEqual(["i-3", "i-2", "i-8", "i-1"]);
	});

	it("サブを持つ親は行に出さず、サブの見出しにする（親の priority の順、サブは親の中の順）。start が先のサブと Calendar のサブ、Next でない親のサブは出さない（ADR-0203）", () => {
		const { issues, groups } = pickCandidates(index, today, emptyBoard());
		expect(issues.map((i) => i.id)).not.toContain("i-7");
		expect(groups.map((g) => [g.parent.id, g.subs.map((s) => s.id)])).toEqual([["i-7", ["aaaaaa", "dddddd"]]]);
	});

	it("親が active でない（closed・someday など）サブは出さない", () => {
		const idx = indexOf([issue("i-1", { status: "someday" }, sub("aaaaaa", "s")), issue("i-2", { status: "closed" }, sub("bbbbbb", "t"))]);
		expect(pickCandidates(idx, today, emptyBoard()).groups).toEqual([]);
	});

	it("今日のボードにあるものは出さない", () => {
		const board = { ...emptyBoard(), issues: ["i-3", "i-7#aaaaaa"] };
		const { issues, groups } = pickCandidates(index, today, board);
		expect(issues.map((i) => i.id)).toEqual(["i-2", "i-8", "i-1"]);
		expect(groups.find((g) => g.parent.id === "i-7")?.subs.map((s) => s.id)).toEqual(["dddddd"]);
	});
});

describe("issue・サブの画面から今日のボードに載せる（Pick）", () => {
	const subs = sub("aaaaaa", "サブ", `start: ${today}\n`);
	const withBoard = (keys: string[]) => {
		const boardLogs = [
			{
				path: "board/pc/2026-11.jsonl",
				text: keys.map((task, n) => serializeBoardLogEntry({ id: `b${n}`, at: `2026-11-16T0${n}:00:00.000Z`, date: today, op: "add", task })).join("\n") + "\n",
			},
		];
		return new TaskIndex(collectVault({ markdown: [issue("i-1", { clarified: true }), issue("i-2", { clarified: true }, subs)], worklogs: [], labels: null, boardLogs, parseYaml: parse }).data);
	};

	it("ボードに載せた issue とサブを、載っていると判定する", () => {
		const index = withBoard(["i-1", "i-2#aaaaaa"]);
		expect(isOnBoard(index, today, "i-1")).toBe(true);
		expect(isOnBoard(index, today, "i-2#aaaaaa")).toBe(true);
		expect(isOnBoard(index, today, "i-2")).toBe(false);
		expect(isOnBoard(index, "2026-11-17", "i-1")).toBe(false);
	});

	it("載せると Pick の候補から消える", () => {
		const before = withBoard([]);
		expect(pickCandidates(before, today, emptyBoard()).groups.flatMap((g) => g.subs.map((s) => s.key))).toEqual(["i-2#aaaaaa"]);
		const after = withBoard(["i-1", "i-2#aaaaaa"]);
		const board = after.board(today)!.board;
		const left = pickCandidates(after, today, board);
		expect(left.issues).toEqual([]);
		expect(left.groups).toEqual([]);
	});
});
