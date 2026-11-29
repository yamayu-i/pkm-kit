import { describe, expect, it } from "vitest";
import { assetEntries, assetKind, formatBytes, kindIcon, searchAssets, type AssetInfo } from "../src/core/asset-pick";

const file = (path: string, mtime = 0, size = 0) => ({ path, mtime, size });

describe("assetEntries（ADR-0258）", () => {
	it("asset/ 直下のファイルだけを出す", () => {
		const list = assetEntries([file("asset/a.png"), file("asset/sub/b.png"), file("daily/asset/c.png"), file("note.md"), file("assets/d.png")]);
		expect(list.map((a) => a.path)).toEqual(["asset/a.png"]);
	});

	it("図のソース（.d2）は出さない。描いた SVG と以前の Draw.io の図は出す", () => {
		const list = assetEntries([file("asset/flow.d2"), file("asset/flow.svg"), file("asset/old.drawio.svg"), file("asset/X.D2")]);
		expect(list.map((a) => a.name)).toEqual(["flow.svg", "old.drawio.svg"]);
	});

	it("名前・大きさ・変更日時を持つ", () => {
		expect(assetEntries([file("asset/a.pdf", 5, 10)])).toEqual([{ path: "asset/a.pdf", name: "a.pdf", mtime: 5, size: 10 }]);
	});
});

describe("searchAssets（ADR-0258）", () => {
	const assets: AssetInfo[] = assetEntries([
		file("asset/old-photo.png", 1),
		file("asset/new-photo.JPG", 3),
		file("asset/report.pdf", 2),
	]);

	it("空の検索では、変更日時の新しい順", () => {
		expect(searchAssets(assets, "").map((a) => a.name)).toEqual(["new-photo.JPG", "report.pdf", "old-photo.png"]);
	});

	it("ファイル名の部分一致で絞る（大文字と小文字を区別しない）", () => {
		expect(searchAssets(assets, "photo").map((a) => a.name)).toEqual(["new-photo.JPG", "old-photo.png"]);
		expect(searchAssets(assets, "jpg").map((a) => a.name)).toEqual(["new-photo.JPG"]);
		expect(searchAssets(assets, "PDF").map((a) => a.name)).toEqual(["report.pdf"]);
	});

	it("空白で区切った語はすべてを含むもの", () => {
		expect(searchAssets(assets, "old png").map((a) => a.name)).toEqual(["old-photo.png"]);
		expect(searchAssets(assets, "old pdf")).toEqual([]);
	});
});

describe("assetKind（ADR-0258）", () => {
	it("拡張子で種類を分ける（大文字でも）", () => {
		expect(assetKind("a.png")).toBe("image");
		expect(assetKind("a.SVG")).toBe("image");
		expect(assetKind("a.drawio.svg")).toBe("image");
		expect(assetKind("a.mp4")).toBe("video");
		expect(assetKind("a.mp3")).toBe("audio");
		expect(assetKind("a.pdf")).toBe("pdf");
		expect(assetKind("a.zip")).toBe("other");
		expect(assetKind("README")).toBe("other");
	});

	it("種類ごとのアイコン", () => {
		expect(kindIcon("image")).toBe("image");
		expect(kindIcon("video")).toBe("file-video");
		expect(kindIcon("audio")).toBe("file-audio");
		expect(kindIcon("pdf")).toBe("file-text");
		expect(kindIcon("other")).toBe("file");
	});
});

describe("formatBytes", () => {
	it("B・KB・MB で、KB 以上は小数 1 桁", () => {
		expect(formatBytes(0)).toBe("0 B");
		expect(formatBytes(1023)).toBe("1023 B");
		expect(formatBytes(1024)).toBe("1.0 KB");
		expect(formatBytes(1536)).toBe("1.5 KB");
		expect(formatBytes(20 * 1024 * 1024)).toBe("20.0 MB");
		expect(formatBytes(3 * 1024 * 1024 * 1024)).toBe("3.0 GB");
	});
});
