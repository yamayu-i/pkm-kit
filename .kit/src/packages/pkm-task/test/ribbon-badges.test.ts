import { describe, expect, it } from "vitest";
import { organizeBadge, sameBadge, todayBadge } from "../src/core/ribbon-badges";

/** ADR-0262: Open Organize と Open Today のバッジ */
const now = Date.parse("2026-11-16T12:00:00Z");
const hoursAgo = (h: number) => now - h * 3_600_000;

describe("Open Organize のバッジ", () => {
	it("整理するカードがあれば、Next を見ていなくても赤で数を出す", () => {
		expect(organizeBadge(3, 10, null, now, 5)).toEqual({ count: 3, tone: "error" });
	});
	it("カードがなく、Next を設定の時間以上見ていなければ黄の点。見た記録がないときも", () => {
		expect(organizeBadge(0, 2, hoursAgo(5), now, 5)).toEqual({ count: null, tone: "warning" });
		expect(organizeBadge(0, 2, null, now, 5)).toEqual({ count: null, tone: "warning" });
		expect(organizeBadge(0, 2, hoursAgo(4.9), now, 5)).toBeNull();
	});
	it("Next が 0 件なら黄は出さない", () => {
		expect(organizeBadge(0, 0, null, now, 5)).toBeNull();
	});
});

describe("Open Today のバッジ", () => {
	it("期限切れと Missed の行があれば赤で数、なければ出さない", () => {
		expect(todayBadge(2)).toEqual({ count: 2, tone: "error" });
		expect(todayBadge(0)).toBeNull();
	});
});

describe("バッジの比較", () => {
	it("数と色が同じなら同じ。数だけのバッジも比べられる", () => {
		expect(sameBadge({ count: null, tone: "warning" }, { count: null, tone: "warning" })).toBe(true);
		expect(sameBadge({ count: 1, tone: "error" }, { count: 2, tone: "error" })).toBe(false);
		expect(sameBadge(null, { count: 1, tone: "error" })).toBe(false);
		expect(sameBadge(3, 3)).toBe(true);
	});
});
