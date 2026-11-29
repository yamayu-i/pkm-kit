/** リボンのバッジ（ADR-0262）。pkm-ribbon に返す値で、数のない（count が null の）バッジは点だけを出す */
export type RibbonBadge = { count: number | null; tone: "error" | "warning" } | null;

const HOUR = 3_600_000;

/**
 * Open Organize のバッジ。整理するカードがあれば赤で数、なければ Next を見ていない時間が hours を超えたら黄の点。
 * Next が 0 件なら黄は出さない。見た記録がなければ、見ていないとみなす
 */
export function organizeBadge(queue: number, next: number, lastViewedMs: number | null, nowMs: number, hours: number): RibbonBadge {
	if (queue > 0) return { count: queue, tone: "error" };
	if (next > 0 && (lastViewedMs === null || nowMs - lastViewedMs >= hours * HOUR)) return { count: null, tone: "warning" };
	return null;
}

/** Open Today のバッジ。Calendar の段階の行（期限切れと Missed）があれば赤で数。段取り済みかどうかによらない */
export function todayBadge(rows: number): RibbonBadge {
	return rows > 0 ? { count: rows, tone: "error" } : null;
}

export function sameBadge(a: RibbonBadge | number | null, b: RibbonBadge | number | null): boolean {
	if (a === null || b === null || typeof a === "number" || typeof b === "number") return a === b;
	return a.count === b.count && a.tone === b.tone;
}
