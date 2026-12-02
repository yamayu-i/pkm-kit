import { TASK_BOARD_SECTION } from "../../../shared/src/daily-review.ts";
import { findMarkdownLinks, type FoundLink } from "../../../shared/src/link-query.ts";

/**
 * デイリーノートの振り返りとタスクの要約を、共有用の平文にする（ADR-0271）。
 * 振り返りの節と `## Task board` の節だけを本文の順に取り出し、Vault の中へのリンクを文字だけにする。
 * タスクの一覧では親とサブを箇条書きの階層で、worklog と振り返りではサブを `親 › サブ` の 1 行で書く
 */

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;
const THEMATIC_BREAK = /^ {0,3}-{3,}[ \t]*$/;
const HEADING = /^(#{1,6}) /;
/** リンクの文字の先頭の ID（`i-12 `、`r-3 `、`i-12#k3f9a2 `） */
const LEADING_ID = /^[a-z]+-\d+(?:#[\w-]+)?(?:\s+|$)/;
const SEP = " › ";

/** issue のパスから親の題（frontmatter の summary）を引く。分からなければ null */
export type ParentTitle = (issuePath: string) => string | null;

/** 共有用の平文。振り返りの節も Task board の節もなければ null */
export function dailyShareText(text: string, reviewMarker: string | null, parentTitle: ParentTitle): string | null {
	const body = text.replace(FRONTMATTER_RE, "");
	const lines = body.split(/\r?\n/);
	const sections: { start: number; lines: string[]; board: boolean }[] = [];
	const review = reviewMarker === null ? -1 : lines.findIndex((l) => l.trimEnd() === reviewMarker);
	if (review >= 0) sections.push({ start: review, lines: lines.slice(review, sectionEnd(lines, review)), board: false });
	const board = lines.findIndex((l) => l.trim() === TASK_BOARD_SECTION);
	if (board >= 0) {
		let end = lines.findIndex((l, i) => i > board && (/^## /.test(l) || THEMATIC_BREAK.test(l)));
		if (end < 0) end = lines.length;
		sections.push({ start: board, lines: lines.slice(board, end), board: true });
	}
	if (sections.length === 0) return null;
	const out = sections
		.sort((a, b) => a.start - b.start)
		.map((s) => trimBlank(s.board ? boardLines(s.lines, parentTitle) : s.lines.map((l) => plainLine(l, parentTitle))).join("\n"));
	return `${out.join("\n\n")}\n`;
}

/** 見出しの節の終わり（`---` か、同じ以上の階層の見出しの前） */
function sectionEnd(lines: readonly string[], start: number): number {
	const level = HEADING.exec(lines[start]!)?.[1]!.length ?? null;
	const end = lines.findIndex((l, i) => {
		if (i <= start) return false;
		if (THEMATIC_BREAK.test(l)) return true;
		const h = HEADING.exec(l);
		return h !== null && level !== null && h[1]!.length <= level;
	});
	return end < 0 ? lines.length : end;
}

function trimBlank(lines: string[]): string[] {
	let a = 0;
	let b = lines.length;
	while (a < b && lines[a]!.trim() === "") a++;
	while (b > a && lines[b - 1]!.trim() === "") b--;
	return lines.slice(a, b);
}

/** リンクが指すもの。サブは親と分けて持つ */
interface Plain {
	text: string;
	/** サブなら親の issue のパスと題 */
	parent: { path: string; title: string } | null;
}

function plainOf(link: FoundLink, parentTitle: ParentTitle): Plain {
	const task = /^(issue|routine|member)\//.test(link.path);
	const text = task ? link.text.replace(LEADING_ID, "") : link.text;
	if (!link.path.startsWith("issue/")) return { text, parent: null };
	const own = parentTitle(link.path);
	// サブ: # でサブを指すもの（新しい形と @sub-issue）と、古い形（`i-1 › 題`。# なし）
	const oldForm = link.anchor === "" && link.text.replace(LEADING_ID, "").startsWith("› ");
	if (link.anchor === "" && !oldForm) return { text, parent: null };
	let sub = text;
	let title = own;
	if (sub.startsWith("› ")) sub = sub.slice(2);
	else if (own !== null && sub.startsWith(own + SEP)) sub = sub.slice(own.length + SEP.length);
	else if (sub.includes(SEP)) {
		const at = sub.indexOf(SEP);
		title ??= sub.slice(0, at);
		sub = sub.slice(at + SEP.length);
	}
	return { text: sub, parent: { path: link.path, title: title ?? idOf(link.path) } };
}

function idOf(path: string): string {
	return path.replace(/^.*\//, "").replace(/\.md$/, "");
}

/** 行の中の Vault のリンクを文字にする。サブは `親 › サブ` */
function plainLine(line: string, parentTitle: ParentTitle): string {
	const links = findMarkdownLinks(line);
	let out = "";
	let at = 0;
	for (const link of links) {
		const p = plainOf(link, parentTitle);
		out += line.slice(at, link.from) + (p.parent ? `${p.parent.title}${SEP}${p.text}` : p.text);
		at = link.to;
	}
	return out + line.slice(at);
}

/** Task board の節。worklog 以外の小見出しの箇条書きは、親とサブを階層にする */
function boardLines(lines: readonly string[], parentTitle: ParentTitle): string[] {
	const out: string[] = [];
	let worklog = false;
	let run: string[] = [];
	const flush = () => {
		out.push(...nestRun(run, parentTitle));
		run = [];
	};
	for (const line of lines) {
		const h = HEADING.exec(line);
		if (h) worklog = line.trim().toLowerCase() === "### worklog";
		if (!worklog && line.startsWith("- ")) {
			run.push(line);
			continue;
		}
		flush();
		out.push(plainLine(line, parentTitle));
	}
	flush();
	return out;
}

/** 箇条書きの続き。行の先頭のリンクが issue かサブなら、親ごとにまとめる。並びは親が最初に出た位置 */
function nestRun(items: readonly string[], parentTitle: ParentTitle): string[] {
	const groups: { head: string | null; parentTitle: string | null; subs: string[] }[] = [];
	const byParent = new Map<string, (typeof groups)[number]>();
	const groupOf = (path: string) => {
		let g = byParent.get(path);
		if (!g) {
			g = { head: null, parentTitle: null, subs: [] };
			byParent.set(path, g);
			groups.push(g);
		}
		return g;
	};
	for (const item of items) {
		const link = findMarkdownLinks(item).find((l) => l.from === 2);
		if (!link || !link.path.startsWith("issue/")) {
			groups.push({ head: plainLine(item, parentTitle), parentTitle: null, subs: [] });
			continue;
		}
		const p = plainOf(link, parentTitle);
		const rest = plainLine(item.slice(link.to), parentTitle);
		if (p.parent) {
			const g = groupOf(link.path);
			g.parentTitle ??= p.parent.title;
			g.subs.push(`  - ${p.text}${rest}`);
		} else {
			const g = groupOf(link.path);
			g.head = `- ${p.text}${rest}`;
		}
	}
	return groups.flatMap((g) => [g.head ?? `- ${g.parentTitle ?? ""}`, ...g.subs]);
}
