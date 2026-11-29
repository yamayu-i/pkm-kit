# セキュリティチェック 2026-11-29

- 対象 commit: 64a44cd
- 前回: 2026-11-29 cf68cea（2026-11-29-shortcuts-note.md）
- 結果: pass

## 機械的チェック

- `pnpm security:scan`: 8/8 passed（秘密情報・data.json・危険な API・依存の固定・lockfile・ビルドの再現性・require・pnpm audit）
- `pnpm check`: 成功（型チェック・ビルド・テスト）

## 目視レビュー

対象は #264（識別子のコピー）の差分。#262 の差分は 2026-11-29-daily-plan-once.md で確認済み。

- 認証情報: 問題なし。トークンに触れない
- 通信: 問題なし。外部への通信を足していない
- ファイル書き込み: 問題なし。ノートに書かない。書くのはクリップボード（`navigator.clipboard.writeText`）だけで、中身はノートの frontmatter の `id`・サブの合成キー・Vault ルートからのパス。クリップボードは読まない
- データ消失: 問題なし。データを変える経路がない
- UI: 問題なし。Preact の JSX と Obsidian の `Menu`・`Notice` だけで、HTML 文字列を DOM に入れていない
- サプライチェーン: 依存の追加・更新なし（lockfile の差分なし）。バンドルの増分は小さい（pkm-template の main.js で約 50 行）

## 依存

- 変更なし

## 対応したこと / 残課題

- なし
