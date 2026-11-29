/**
 * AI に渡せる識別子（ADR-0264）。AI がその種類を扱う道具に、そのまま渡せる文字列にする。
 * タスク管理のデータは MCP の task_ の群が受け取る ID、それ以外のノートは Vault ルートからのパス。
 * サブイシューは合成キー（i-12#k3f9a2）をそのまま使うので、ここでは扱わない
 */

const TASK_TYPES = new Set(["issue", "routine", "member", "preset"]);

export function identifierFor(path: string, frontmatter: Record<string, unknown> | null | undefined): string {
	const type = frontmatter?.type;
	const id = frontmatter?.id;
	if (typeof type === "string" && TASK_TYPES.has(type) && typeof id === "string" && id.trim() !== "") return id.trim();
	return path;
}

export interface ClipboardLike {
	writeText(text: string): Promise<void>;
}

/** 識別子だけをクリップボードに書き、結果を知らせる。書けなければ失敗を知らせる（成功したふりをしない） */
export async function copyIdentifier(identifier: string, clipboard: ClipboardLike | undefined, notify: (message: string) => void): Promise<boolean> {
	try {
		if (!clipboard) throw new Error("この環境ではクリップボードを使えません");
		await clipboard.writeText(identifier);
		notify(`${identifier} をコピーしました`);
		return true;
	} catch (e) {
		notify(`コピーできませんでした: ${e instanceof Error ? e.message : String(e)}`);
		return false;
	}
}

/** ボタンとメニューの名前 */
export const COPY_IDENTIFIER_LABEL = "Copy identifier";
