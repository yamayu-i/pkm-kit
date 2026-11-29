import { PluginSettingTab, Setting, type App, type Plugin } from "obsidian";
import { DEFAULT_CLOSING_GRACE_HOUR } from "../core/closing";
import { formatMinutes, parseDurationInput } from "../core/format";
import { DEFAULT_CAPACITY, type Capacity } from "../core/projects";
import type { IssueQuery } from "../core/list";
import { sanitizeDeviceName } from "../core/worklog";

/** 端末ごとの設定（data.json。git には入れない） */
export interface TaskSettings {
	/** worklog を書くフォルダ名（ADR-0004）。端末ごとに違う名前にする */
	deviceName: string;
	/** Issue List の保存した条件 */
	presets: { name: string; query: IssueQuery }[];
	/** この端末で最後に Organize した時刻（ISO。Tasks Now の Organized に使う。ADR-0154） */
	lastOrganizedAt: string | null;
	/** この端末で最後に Next の一覧（Pick・Organize の空の画面）を見た時刻（ISO。リボンの Open Organize の黄のバッジに使う。ADR-0262） */
	lastNextViewedAt: string | null;
	/** Next を見ていないと知らせるまでの時間（時。1〜12。ADR-0262） */
	nextStaleHours: number;
	/** Tasks Now で一時停止した記録の群（鍵の一覧。再開で一括して始める。ADR-0154） */
	pausedTasks: string[];
	/** 締めの猶予（時。0〜6）。0 時からこの時刻までは、締めていない前日のボードを Close board で締める（ADR-0226） */
	closingGraceHour: number;
	/** 1 日に使える時間（分。平日と土日）。Projects の負荷の行で、見積もりの合計と比べる（ADR-0231） */
	capacity: Capacity;
}

export const DEFAULT_NEXT_STALE_HOURS = 5;

export const DEFAULT_SETTINGS: TaskSettings = { deviceName: "", presets: [], lastOrganizedAt: null, lastNextViewedAt: null, nextStaleHours: DEFAULT_NEXT_STALE_HOURS, pausedTasks: [], closingGraceHour: DEFAULT_CLOSING_GRACE_HOUR, capacity: { ...DEFAULT_CAPACITY } };

/** 締めの猶予として読める値（0〜6 の整数）。ほかは既定 */
export function sanitizeGraceHour(v: unknown): number {
	return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 6 ? v : DEFAULT_CLOSING_GRACE_HOUR;
}

/** Next を見ていないと知らせるまでの時間として読める値（1〜12 の整数）。ほかは既定 */
export function sanitizeStaleHours(v: unknown): number {
	return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 12 ? v : DEFAULT_NEXT_STALE_HOURS;
}

/** 使える時間として読める値（0〜24 時間の分）。ほかは既定 */
export function sanitizeCapacity(v: unknown): Capacity {
	const o = (typeof v === "object" && v !== null ? v : {}) as Record<string, unknown>;
	const ok = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 24 * 60;
	return { weekday: ok(o.weekday) ? o.weekday : DEFAULT_CAPACITY.weekday, weekend: ok(o.weekend) ? o.weekend : DEFAULT_CAPACITY.weekend };
}

export { sanitizeDeviceName } from "../core/worklog";

export class TaskSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		plugin: Plugin,
		private readonly settings: TaskSettings,
		private readonly save: () => Promise<void>,
	) {
		super(app, plugin);
	}

	override display(): void {
		this.containerEl.empty();
		new Setting(this.containerEl)
			.setName("端末名")
			.setDesc("worklog を worklog/<端末名>/ に書きます。端末ごとに違う名前にしてください（pkm-git の端末名と同じがおすすめ）")
			.addText((t) =>
				t
					.setPlaceholder("例: iphone")
					.setValue(this.settings.deviceName)
					.onChange(async (v) => {
						this.settings.deviceName = sanitizeDeviceName(v);
						await this.save();
					}),
			);
		new Setting(this.containerEl)
			.setName("締めの猶予（時）")
			.setDesc("0 時からこの時刻までに Close board を押すと、締めていない前日のボードを締めます。0 にすると、いつも今日を締めます")
			.addDropdown((d) => {
				for (let h = 0; h <= 6; h++) d.addOption(String(h), h === 0 ? "なし" : `${h}:00 まで`);
				d.setValue(String(this.settings.closingGraceHour)).onChange(async (v) => {
					this.settings.closingGraceHour = sanitizeGraceHour(Number(v));
					await this.save();
				});
			});
		new Setting(this.containerEl)
			.setName("Next を見ていないと知らせるまで（時）")
			.setDesc("Next の一覧（Today の Pick か Organize の空の画面）をこの時間見ていないと、リボンの Open Organize に黄色い点を出します")
			.addDropdown((d) => {
				for (let h = 1; h <= 12; h++) d.addOption(String(h), `${h} 時間`);
				d.setValue(String(this.settings.nextStaleHours)).onChange(async (v) => {
					this.settings.nextStaleHours = sanitizeStaleHours(Number(v));
					await this.save();
				});
			});
		for (const [key, name] of [
			["weekday", "1 日に使える時間（平日）"],
			["weekend", "1 日に使える時間（土日）"],
		] as const) {
			new Setting(this.containerEl)
				.setName(name)
				.setDesc("Projects の負荷の行で、見積もりの合計と比べる時間です（例: 6h、4h30m、0）")
				.addText((t) =>
					t.setValue(formatMinutes(this.settings.capacity[key])).onChange(async (v) => {
						const minutes = parseDurationInput(v);
						if (minutes === null || minutes > 24 * 60) return;
						this.settings.capacity = { ...this.settings.capacity, [key]: minutes };
						await this.save();
					}),
				);
		}
	}
}
