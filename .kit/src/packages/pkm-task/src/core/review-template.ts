/**
 * 振り返りの型（ADR-0206）。スニペット `daily-review.md` の本文を、デイリーノートの本文の冒頭に入れる。
 * 上流の既定（.kit/templates/snippet/）に、その Vault のもの（template/snippet/）を同じ名前で重ねる（ADR-0060）
 */

export { DEFAULT_REVIEW_TEMPLATE, REVIEW_SNIPPET, REVIEW_SNIPPET_PATHS, snippetBody, templateMarker } from "../../../shared/src/daily-review.ts";
import { templateMarker } from "../../../shared/src/daily-review.ts";

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;

/**
 * 本文の先頭（frontmatter の直後）に型を入れた内容を返す。既にある内容は変えない。
 * 型の目印の行が本文にすでにあれば、そのまま返す
 */
export function insertReviewTemplate(text: string, template: string): string {
	const marker = templateMarker(template);
	if (marker === null) return text;
	const fm = FRONTMATTER_RE.exec(text);
	const head = fm ? fm[0] : "";
	const body = text.slice(head.length);
	if (body.split(/\r?\n/).some((l) => l.trimEnd() === marker)) return text;
	const block = template.endsWith("\n") ? template : `${template}\n`;
	const rest = body.replace(/^(?:[ \t]*\r?\n)+/, "");
	const headSep = head && !head.endsWith("\n") ? "\n" : "";
	return `${head}${headSep}${rest ? `${block}\n${rest}` : block}`;
}
