import { describe, expect, it } from "vitest";
import { InteractionWindow, focusBeforeOpen, type FocusDeps } from "../src/modal-window.ts";

type Win = { name: string };
const main: Win = { name: "main" };
const popout: Win = { name: "popout" };

/** 時計を進めるだけの偽物。switchAt（ms）を過ぎると active が focus したウィンドウになる */
function fake(active: Win, switchAt: number | null) {
	let now = 0;
	let focused: Win | null = null;
	const focusCalls: Win[] = [];
	const deps: FocusDeps<Win> = {
		active: () => (focused && switchAt !== null && now >= switchAt ? focused : active),
		focus: (w) => {
			focused = w;
			focusCalls.push(w);
		},
		wait: async (ms) => {
			now += ms;
		},
		now: () => now,
	};
	return { deps, focusCalls, elapsed: () => now };
}

describe("focusBeforeOpen（別ウィンドウで押したダイアログを、押したウィンドウに出す）", () => {
	it("押したウィンドウがすでにアクティブなら、focus せずすぐ開く", async () => {
		const f = fake(popout, 0);
		await focusBeforeOpen(popout, f.deps);
		expect(f.focusCalls).toEqual([]);
		expect(f.elapsed()).toBe(0);
	});

	it("押したウィンドウが分からなければ、何もせずすぐ開く", async () => {
		const f = fake(main, 0);
		await focusBeforeOpen(null, f.deps);
		expect(f.focusCalls).toEqual([]);
		expect(f.elapsed()).toBe(0);
	});

	it("押したウィンドウを focus し、アクティブに切り替わったところで開く", async () => {
		const f = fake(main, 30);
		await focusBeforeOpen(popout, f.deps);
		expect(f.focusCalls).toEqual([popout]);
		expect(f.deps.active()).toBe(popout);
		expect(f.elapsed()).toBeGreaterThanOrEqual(30);
		expect(f.elapsed()).toBeLessThan(200);
	});

	it("切り替わらなくても 0.2 秒で待つのをやめて開く", async () => {
		const f = fake(main, null);
		await focusBeforeOpen(popout, f.deps);
		expect(f.focusCalls).toEqual([popout]);
		expect(f.elapsed()).toBeGreaterThanOrEqual(200);
		expect(f.elapsed()).toBeLessThanOrEqual(210);
	});
});

describe("InteractionWindow（最後に押した・キーを打ったウィンドウ）", () => {
	it("最後に操作したウィンドウを返す", () => {
		const t = new InteractionWindow<Win>();
		t.note(main, 0);
		t.note(popout, 100);
		expect(t.target(150)).toBe(popout);
	});

	it("操作から 1 秒より後（コマンドやフックから開いたとき）は返さない", () => {
		const t = new InteractionWindow<Win>();
		t.note(popout, 0);
		expect(t.target(1000)).toBe(popout);
		expect(t.target(1001)).toBeNull();
	});

	it("一度も操作がなければ返さない", () => {
		expect(new InteractionWindow<Win>().target(0)).toBeNull();
	});
});
