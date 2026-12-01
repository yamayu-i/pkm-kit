# セキュリティチェック 2026-12-01

- 対象 commit: d2978be
- 前回: 2026-11-29 cf68cea
- 結果: pass

## 機械的チェック

- `pnpm security:scan`: 8/8 passed（秘密情報、data.json、危険な API、依存の固定、lockfile、ビルドの再現性、require、pnpm audit）
- `pnpm check`（`verify.mjs --plugin`）: 成功

## 目視レビュー

差分は cf68cea 以降の `.kit/src` と `.obsidian/plugins`。今回の変更は `pkm-task/src/obsidian/modals.ts`（モーダルの open の差し替え）と `shared/src/modal-window.ts`。

- 認証情報: 問題なし（トークンを扱うコードの変更なし）
- 通信: 問題なし（通信の経路の変更なし。外部 URL の追加なし）
- ファイル書き込み: 問題なし（書き込みの経路の変更なし）。クリップボードへの書き込み（識別子のコピー、Projects のコピー）が増えたが、ユーザーの操作で issue の ID・題を書くだけで、秘密情報を含まない
- データ消失: 問題なし（マージ・ブランチの処理の変更なし）
- UI: 問題なし（HTML 文字列を DOM に入れる箇所はない）。今回の変更は pointerdown・keydown を capture で聞いてウィンドウを覚えるだけで、イベントの中身（押したキーなど）は保持しない。`registerDomEvent` で登録するので、プラグインを止めると外れる
- サプライチェーン: 問題なし（lockfile・`pnpm-workspace.yaml` の変更なし）。バンドルの増加は小さい

## 依存

`pnpm outdated`: vitest 5.1.2、preact 11.2.0、node-diff3 4.0.0 などがある。脆弱性の修正ではないので、今は上げない。lockfile の差分なし。

## 対応したこと / 残課題

- なし
