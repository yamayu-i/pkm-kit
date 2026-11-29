# セキュリティチェック 2026-11-29

- 対象 commit: c0290fc
- 前回: 2026-11-27、0200d78（pass）
- 結果: pass

対象は、このブランチの origin/main からの差分。ADR-0258（pkm-template の @asset・/asset と、共通の検索ダイアログのプレビューの区画）。`src/obsidian/` の変更なので、期限内だが実施した。

## 機械的チェック

- `pnpm security:scan`: 8/8 passed（秘密情報、data.json、危険な API、依存の固定、lockfile、main.js と CLI の再現、require、pnpm audit）
- `pnpm check`: 型チェック・ビルド・全パッケージのテストが成功。1 回目は、並行するテストが vitest のキャッシュのフォルダを消し合う `ENOTEMPTY` で止まった（新しい worktree での初回。変更とは関係しない）。2 回目以降は、変更に起因する失敗（デザインの検査の `@media`、コマンドの一覧）を直して成功
- `pnpm --filter pkm-task preview:ui`: 問題なし（共通の CSS を pkm-task も含むため）

## 目視レビュー

- 認証情報: 触れていない。問題なし
- 通信: 増えていない。縮小画像とプレビューの `src` は `vault.getResourcePath` が返す Vault の中の資源だけで、外部の URL を読まない。問題なし
- ファイル書き込み: 増えていない。@asset・/asset はエディタのカーソルの位置に Markdown を入れるだけで、Vault のファイルを作らない・変えない。リンクは既存の `attachmentMarkdown`（`markdownLink` で表示テキストの `[` `]` を退避し、パスの空白などをエンコード）を使う。問題なし
- データ消失: 該当なし
- UI: DOM は `createEl` / `createDiv` の `text` と `attr` で作り、HTML 文字列を入れていない。ファイル名は `text` と `title` の属性にだけ入る。動画は `preload="metadata"`・消音で、自動で再生しない。問題なし
- サプライチェーン: 依存・lockfile・`pnpm-workspace.yaml`・ビルド設定の変更なし。バンドルは pkm-template の main.js が約 300 行、pkm-task が約 50 行増えた（検索ダイアログのプレビューと、asset の一覧・描画）。消えた行は import の番号の振り直しと、埋め込める拡張子の表を種類ごとにまとめた分だけ

## 依存

- 依存の変更なし（`pnpm outdated` の出力なし）

## 対応したこと / 残課題

- なし
