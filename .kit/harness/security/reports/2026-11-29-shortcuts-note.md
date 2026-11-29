# セキュリティチェック 2026-11-29

- 対象 commit: cf68cea
- 前回: 2026-11-29、c0290fc（pass）
- 結果: pass

対象は、このブランチの origin/main からの差分。ADR-0260（Tasks サイドバーの削除、ショートカットノート）。`src/obsidian/` とビルド設定（pkm-view-selector の esbuild.config.mjs に styles.css の出力を足した）を変えたので、期限内だが実施した。

## 機械的チェック

- `pnpm security:scan`: 8/8 passed（秘密情報、data.json、危険な API、依存の固定、lockfile、main.js と CLI の再現、require、pnpm audit）。pkm-view-selector の検査対象に styles.css を足した
- `pnpm check`（`verify.mjs --plugin`）: 型チェック・ビルド・全パッケージのテストが成功
- `pnpm --filter pkm-task preview:ui`、`pnpm --filter product-guide preview:ui`: 問題なし

## 目視レビュー

- 認証情報: 触れていない。問題なし
- 通信: 増えていない。問題なし
- ファイル書き込み: 増えたのは、pkm-template の「Open shortcuts」が `shortcuts.md` を Vault ルートに作る経路だけ。既存の `createNoteFromTemplate`（同じ名前のファイルがあれば上書きしない）を通り、パスは固定。ノートがあれば開くだけで書き換えない。pkm-task が起動時に閉じるのは、端末のレイアウトに残った `pkm-task-sidebar` のタブだけで、ファイルには書かない。問題なし
- データ消失: 該当なし（既存の shortcuts.md を上書きしないことをテストで確かめた）
- UI: ショートカットのヘッダーの DOM は `createEl` / `createDiv` の `text` と `attr` で作り、HTML 文字列を入れていない。ボタンはコマンドを ID で実行するだけ（候補は Obsidian に登録された `open-*` のコマンドと View の種類から集める。Mod+K と同じ）。問題なし
- サプライチェーン: 依存・lockfile・`pnpm-workspace.yaml` の変更なし。バンドルは pkm-view-selector の main.js が 133 行から 412 行に増えた（共有のヘッダーの差し込み `shared/src/header-mount.ts` を取り込んだため）。pkm-task・pkm-template・pkm-ribbon の main.js は合わせて 67 行減った（サイドバーの削除）

## 依存

- 依存の変更なし（`pnpm outdated` の出力なし）

## 対応したこと / 残課題

- なし
