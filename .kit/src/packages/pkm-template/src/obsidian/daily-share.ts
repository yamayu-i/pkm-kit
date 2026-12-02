import { Notice, type App } from "obsidian";
import { readReviewTemplate, templateMarker } from "../../../shared/src/daily-review.ts";
import { dailyShareText } from "../core/daily-share";

/** ボタンの名前（ADR-0271） */
export const COPY_FOR_SHARING_LABEL = "Copy for sharing";

/** デイリーノートの振り返りと Task board の節を、共有用の平文にしてクリップボードに入れる（ADR-0271） */
export async function copyDailyShare(app: App, path: string): Promise<void> {
	try {
		const file = app.vault.getFileByPath(path);
		if (!file) throw new Error("ノートが見つかりません");
		const [text, template] = await Promise.all([app.vault.cachedRead(file), readReviewTemplate(app.vault.adapter)]);
		const parentTitle = (issuePath: string) => {
			const issue = app.vault.getFileByPath(issuePath);
			const summary: unknown = issue ? app.metadataCache.getFileCache(issue)?.frontmatter?.summary : undefined;
			return typeof summary === "string" && summary.trim() !== "" ? summary.trim() : null;
		};
		const share = dailyShareText(text, templateMarker(template), parentTitle);
		if (share === null) {
			new Notice("コピーする振り返りとタスクの要約がありません");
			return;
		}
		if (!navigator.clipboard) throw new Error("この環境ではクリップボードを使えません");
		await navigator.clipboard.writeText(share);
		new Notice("振り返りとタスクの要約をコピーしました");
	} catch (e) {
		new Notice(`コピーできませんでした: ${e instanceof Error ? e.message : String(e)}`);
	}
}
