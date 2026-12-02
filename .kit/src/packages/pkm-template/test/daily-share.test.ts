import { describe, expect, it } from "vitest";
import { dailyShareText } from "../src/core/daily-share";

/** ADR-0271: デイリーノートの振り返りとタスクの要約を、共有用の平文でコピーする */

const MARKER = "## 日次振り返り";
const titles: Record<string, string> = { "issue/i-1.md": "資料を作る", "issue/i-2.md": "連絡", "issue/i-3.md": "調べる" };
const parentTitle = (path: string) => titles[path] ?? null;
const share = (text: string, marker: string | null = MARKER) => dailyShareText(text, marker, parentTitle);

const review = ["## 日次振り返り", "", "### Keep", "- [設計メモ](topics/design.md) を見直した", "- 参考: [記事](https://example.com/a)", ""].join("\n");
const board = [
	"## Task board",
	"",
	"### 完了",
	"",
	"- [i-2 連絡](issue/i-2.md)",
	"- [i-1 資料を作る › 下書き](issue/i-1.md#aaaaaa)",
	"- [r-1 朝の確認](routine/r-1.md)",
	"- [i-1 資料を作る › 図](issue/i-1.md#bbbbbb)",
	"",
	"### 持ち越し・中止",
	"",
	"- [i-3 調べる](issue/i-3.md)（持ち越し）",
	"- [i-3 調べる › 比較](issue/i-3.md#cccccc)（持ち越し）",
	"",
	"### worklog",
	"",
	"- 10:00–10:45（30m） [i-1 資料を作る › 下書き](issue/i-1.md#aaaaaa) 構成",
	"- 10:30–11:00（15m） [i-2 連絡](issue/i-2.md)",
	"",
].join("\n");

describe("dailyShareText", () => {
	it("振り返りと Task board の 2 つの節だけを、本文の順に返す。ほかの本文と frontmatter は入れない", () => {
		const text = `---\ntype: daily\n---\n${review}\n${board}\n---\n\n## 会議\n- 秘密のメモ\n`;
		const out = share(text)!;
		expect(out.startsWith("## 日次振り返り\n")).toBe(true);
		expect(out).toContain("## Task board");
		expect(out).not.toContain("会議");
		expect(out).not.toContain("type: daily");
		expect(out).not.toContain("---");
		expect(out.endsWith("\n")).toBe(true);
	});

	it("Vault の中へのリンクは文字だけにし、外部の URL のリンクは残す", () => {
		const out = share(review)!;
		expect(out).toContain("- 設計メモ を見直した");
		expect(out).toContain("- 参考: [記事](https://example.com/a)");
	});

	it("タスクの一覧は ID を落とし、親とサブを箇条書きの階層で表す。親がなければ親の題の行を作る", () => {
		const out = share(board)!;
		expect(out).toContain(["### 完了", "", "- 連絡", "- 資料を作る", "  - 下書き", "  - 図", "- 朝の確認", ""].join("\n"));
		expect(out).toContain(["### 持ち越し・中止", "", "- 調べる（持ち越し）", "  - 比較（持ち越し）", ""].join("\n"));
	});

	it("worklog の行は 1 行のまま、サブは `親 › サブ` で書く", () => {
		const out = share(board)!;
		expect(out).toContain("- 10:00–10:45（30m） 資料を作る › 下書き 構成");
		expect(out).toContain("- 10:30–11:00（15m） 連絡");
	});

	it("古い形のサブのリンク（`i-1 › 題`、# なし）と @sub-issue の形（`i-1#id 題`）でも親の題を補う", () => {
		const old = ["## Task board", "", "### 完了", "", "- [i-1 › 下書き](issue/i-1.md)", "", "### worklog", "", "- 10:00–10:30（30m） [i-1#aaaaaa 図](issue/i-1.md#aaaaaa)", ""].join("\n");
		const out = share(old)!;
		expect(out).toContain(["- 資料を作る", "  - 下書き"].join("\n"));
		expect(out).toContain("- 10:00–10:30（30m） 資料を作る › 図");
	});

	it("親の題を引けなければ、リンクの文字から読む", () => {
		const out = dailyShareText(["## Task board", "", "### 完了", "", "- [i-9 消えた親 › 子](issue/i-9.md#zzzzzz)", ""].join("\n"), null, () => null)!;
		expect(out).toContain(["- 消えた親", "  - 子"].join("\n"));
	});

	it("振り返りだけ・Task board だけでも返す。どちらもなければ null", () => {
		expect(share(`${review}\n---\n`)).toBe(`${review.trimEnd().replace("[設計メモ](topics/design.md)", "設計メモ")}\n`);
		expect(share(`メモ\n\n${board}`)!.startsWith("## Task board")).toBe(true);
		expect(share("## 会議\n- a\n")).toBeNull();
		// 型の目印が分からなければ Task board だけ
		expect(share(`${review}\n${board}`, null)!.startsWith("## Task board")).toBe(true);
	});
});
