/**
 * デイリーノートの振り返りの型（ADR-0206）と、ボードの要約の節（ADR-0009）の目印。
 * pkm-task（書く側）と pkm-template（共有用にコピーする側。ADR-0271）の両方から使う
 */

/** ボードを締めたときにデイリーノートへ書く要約の見出し */
export const TASK_BOARD_SECTION = "## Task board";

export const REVIEW_SNIPPET = "daily-review.md";
/** 振り返りの型のスニペット。上流の既定（.kit/templates/snippet/）に、その Vault のもの（template/snippet/）を同じ名前で重ねる（ADR-0060） */
export const REVIEW_SNIPPET_PATHS = [`template/snippet/${REVIEW_SNIPPET}`, `.kit/templates/snippet/${REVIEW_SNIPPET}`] as const;

/** スニペットが読めないときの型（上流の既定と同じ） */
export const DEFAULT_REVIEW_TEMPLATE = "## 日次振り返り\n\n### 何をしたか\n- \n\n### Keep\n- \n\n### Problem → Try\n- \n\n---\n";

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;

/** スニペットのファイルから本文だけを取り出す（frontmatter を除く。前後の空行を詰めて、末尾は改行 1 つ） */
export function snippetBody(text: string): string {
	const body = text.replace(FRONTMATTER_RE, "").replace(/^(?:[ \t]*\r?\n)+/, "").replace(/\s+$/, "");
	return body ? `${body}\n` : "";
}

/** 型の最初の見出しの行（何度押しても 1 回だけ入れるための目印）。見出しがなければ最初の空でない行 */
export function templateMarker(template: string): string | null {
	const lines = template.split(/\r?\n/).map((l) => l.trimEnd());
	return lines.find((l) => /^#{1,6} /.test(l)) ?? lines.find((l) => l.trim() !== "") ?? null;
}

interface AdapterLike {
	exists(path: string): Promise<boolean>;
	read(path: string): Promise<string>;
}

/** 振り返りの型を読む。Vault のもの → 上流の既定 → 組み込みの型の順 */
export async function readReviewTemplate(adapter: AdapterLike): Promise<string> {
	for (const path of REVIEW_SNIPPET_PATHS) {
		try {
			if (!(await adapter.exists(path))) continue;
			const body = snippetBody(await adapter.read(path));
			if (body) return body;
		} catch {
			// 読めなければ次へ
		}
	}
	return DEFAULT_REVIEW_TEMPLATE;
}
