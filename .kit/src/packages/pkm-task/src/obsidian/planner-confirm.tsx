import { formatShortDate, type LocalDate } from "../core/dates";
import type { TaskContext } from "./context";
import { PreactModal } from "./modals";

/** 確かめるダイアログ。OK なら true、Cancel・閉じたら false（何も変えない） */
function confirm(ctx: TaskContext, title: string, message: string, ok: string): Promise<boolean> {
	return new Promise((resolve) => {
		let done = false;
		const finish = (yes: boolean, close: () => void) => {
			done = true;
			close();
			resolve(yes);
		};
		const modal = new PreactModal(ctx.app, title, (close) => (
			<div>
				<p>{message}</p>
				<div class="vt-form">
					<button type="button" onClick={() => finish(false, close)}>
						Cancel
					</button>
					<button type="button" class="mod-warning" onClick={() => finish(true, close)}>
						{ok}
					</button>
				</div>
			</div>
		));
		const onClose = modal.onClose.bind(modal);
		modal.onClose = () => {
			onClose();
			if (!done) resolve(false);
		};
		modal.open();
	});
}

/**
 * deadline を後ろにずらす・消す前の確認（ADR-0273）。deadline は外との約束なので、
 * Load の赤を消すために動かしてしまうのを防ぐ
 */
export function confirmDeadline(ctx: TaskContext, summary: string, from: LocalDate, to: LocalDate | null): Promise<boolean> {
	const message = to === null ? `「${summary}」の Deadline（${formatShortDate(from)}）を消します。` : `「${summary}」の Deadline を ${formatShortDate(from)} → ${formatShortDate(to)} に変えます。`;
	return confirm(ctx, to === null ? "Remove deadline" : "Change deadline", `${message}約束した相手と合意できていますか。`, to === null ? "Remove" : "Change");
}

/** 単発の issue の行で期間を引こうとしたとき（ADR-0273）。期間を持てるのはサブだけなので、サブ 1 つの Project にするかを確かめる */
export function confirmMakeProject(ctx: TaskContext, summary: string, start: LocalDate, end: LocalDate): Promise<boolean> {
	const period = start === end ? formatShortDate(start) : `${formatShortDate(start)} – ${formatShortDate(end)}`;
	return confirm(ctx, "Make project", `期間を持てるのはサブだけです。「${summary}」に同じ題のサブを 1 つ作り、期間 ${period} を入れて Project にしますか。見積もりは親に残ります。`, "Make project");
}
