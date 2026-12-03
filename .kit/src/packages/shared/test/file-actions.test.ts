import { describe, expect, it } from "vitest";
import { fileNameError, fileRenameTarget, stemEnd } from "../src/file-actions.ts";

const existing = new Set(["tmp/a.html", "tmp/sub/b.svg", "tmp/c.md"]);
const exists = (p: string) => existing.has(p);

describe("ファイルの改名（ADR-0275）", () => {
	it("同じフォルダの中で、拡張子を含む新しい名前のパスにする", () => {
		expect(fileRenameTarget("tmp/a.html", "report.html", exists)).toEqual({ path: "tmp/report.html" });
		expect(fileRenameTarget("tmp/sub/b.svg", "図.svg", exists)).toEqual({ path: "tmp/sub/図.svg" });
		expect(fileRenameTarget("a.html", "b.htm", exists)).toEqual({ path: "b.htm" });
	});

	it("拡張子も変えられる", () => {
		expect(fileRenameTarget("tmp/a.html", "a.htm", exists)).toEqual({ path: "tmp/a.htm" });
	});

	it("同じ名前・すでにある名前は変えない", () => {
		expect(fileRenameTarget("tmp/a.html", "a.html", exists)).toEqual({ error: "同じ名前です" });
		expect(fileRenameTarget("tmp/a.html", "c.md", exists)).toEqual({ error: "tmp/c.md がすでにあります" });
	});

	it("大文字小文字だけを変えるのは、すでにあるとしない", () => {
		expect(fileRenameTarget("tmp/a.html", "A.html", (p) => p.toLowerCase() === "tmp/a.html")).toEqual({ path: "tmp/A.html" });
	});

	it("空・使えない文字・/・. で始まる名前は理由を返す", () => {
		expect(fileNameError("")).toBe("名前を入れてください");
		expect(fileNameError("sub/x.html")).not.toBeNull();
		expect(fileNameError("a#b.html")).not.toBeNull();
		expect(fileNameError(".x")).toBe("名前を . で始めると、隠しファイルになります");
		expect(fileNameError("報告 2.html")).toBeNull();
		expect(fileRenameTarget("tmp/a.html", "sub/a.html", exists)).toHaveProperty("error");
	});

	it("最初に選ぶのは拡張子の前まで", () => {
		expect(stemEnd("report.final.html")).toBe("report.final".length);
		expect(stemEnd("README")).toBe(6);
		expect(stemEnd(".env")).toBe(4);
	});
});
