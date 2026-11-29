import { describe, expect, it } from "vitest";
import { copyIdentifier, identifierFor } from "../src/identifier.ts";

describe("identifierFor（ADR-0264）", () => {
	it("タスク管理のデータは frontmatter の id", () => {
		expect(identifierFor("issue/i-12.md", { type: "issue", id: "i-12" })).toBe("i-12");
		expect(identifierFor("routine/r-3.md", { type: "routine", id: "r-3" })).toBe("r-3");
		expect(identifierFor("member/m-2.md", { type: "member", id: "m-2" })).toBe("m-2");
		expect(identifierFor("preset/p-1.md", { type: "preset", id: "p-1" })).toBe("p-1");
	});

	it("id を読めないタスク管理のデータはパスで代える", () => {
		expect(identifierFor("issue/i-12.md", { type: "issue" })).toBe("issue/i-12.md");
		expect(identifierFor("issue/i-12.md", { type: "issue", id: 12 })).toBe("issue/i-12.md");
		expect(identifierFor("issue/i-12.md", { type: "issue", id: "  " })).toBe("issue/i-12.md");
	});

	it("それ以外のノートは Vault ルートからのパス", () => {
		expect(identifierFor("daily/2026/11/2026-11-29.md", { type: "daily" })).toBe("daily/2026/11/2026-11-29.md");
		expect(identifierFor("wiki/llm-wiki.md", { type: "concept", id: "x-1" })).toBe("wiki/llm-wiki.md");
		expect(identifierFor("メモ.md", null)).toBe("メモ.md");
		expect(identifierFor("メモ.md", undefined)).toBe("メモ.md");
	});
});

describe("copyIdentifier（ADR-0264）", () => {
	it("識別子だけを書き、何をコピーしたかを知らせる", async () => {
		const written: string[] = [];
		const notes: string[] = [];
		const ok = await copyIdentifier("i-12#k3f9a2", { writeText: async (t) => void written.push(t) }, (m) => notes.push(m));
		expect(ok).toBe(true);
		expect(written).toEqual(["i-12#k3f9a2"]);
		expect(notes).toEqual(["i-12#k3f9a2 をコピーしました"]);
	});

	it("書けなければ失敗を知らせる", async () => {
		const notes: string[] = [];
		const ok = await copyIdentifier("i-12", { writeText: () => Promise.reject(new Error("denied")) }, (m) => notes.push(m));
		expect(ok).toBe(false);
		expect(notes).toEqual(["コピーできませんでした: denied"]);
		expect(await copyIdentifier("i-12", undefined, (m) => notes.push(m))).toBe(false);
	});
});
