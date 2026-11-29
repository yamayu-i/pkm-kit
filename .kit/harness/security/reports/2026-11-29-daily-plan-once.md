# セキュリティチェック 2026-11-29

- 対象 commit: 408b0c7
- 前回: 2026-11-29、cf68cea（pass）
- 結果: pass

対象は、このブランチの origin/main からの差分。ADR-0262（Today の段取りを朝 1 回にする、Next の一覧、リボンの Open Organize と色付きのバッジ）。`src/obsidian/`（設定）を変えたので、期限内だが実施した。

## 機械的チェック

- `pnpm security:scan`: 8/8 passed（秘密情報、data.json、危険な API、依存の固定、lockfile、main.js と CLI の再現、require、pnpm audit）
- `pnpm check`（`verify.mjs --plugin`）: 型チェック・ビルド・全パッケージのテストが成功
- `pnpm --filter pkm-task preview:ui`: 問題なし（contrast・target-size・focus-visible・keyboard）

## 目視レビュー

- 認証情報: 触れていない。問題なし
- 通信: 増えていない。問題なし
- ファイル書き込み: 増えたのは、ボードの操作ログ（`board/<端末名>/YYYY-MM.jsonl`）への `plan`・`add`・`remove` の追記だけ。既存の `appendBoardOps` を通り、パスは端末名と日付から作る（`sanitizeDeviceName`）。設定（`data.json`）に Next を見た時刻と知らせるまでの時間を足した。秘密情報ではない。問題なし
- データ消失: ボードの操作ログは追記だけ。`plan` は取り消しを持たず、ほかの操作の再生を変えない（テストで確かめた）。チェックを外す操作は、着手したもの（記録中・in-progress・今日 worklog がある）には効かないので、worklog とボードが食い違わない。問題なし
- UI: Preact の JSX だけで描き、HTML 文字列を入れていない。リボンのバッジは `textContent` と `setAttribute` だけ。問題なし
- サプライチェーン: 依存・lockfile・`pnpm-workspace.yaml` の変更なし。バンドルは pkm-task の main.js が Next の一覧と段取りの処理で増えた（差分 +665 / -226 行の多くは esbuild の出力の並び替え）。pkm-updates の main.js は pkm-task の core（ボードの再生）を取り込んでいるため 5 行増えた

## 依存

- 依存の変更なし（`pnpm outdated` の出力なし）

## 対応したこと / 残課題

- なし
