# 2026-11-29 /asset と @asset（ADR-0258）

## 食い違い

- 起きたこと: SessionStart フックが「security-check の期限切れ（前回 2026-11-20、9 日経過）」と出したが、実際の前回は origin/main にある 2026-11-27 の pass で、期限内だった。セッションを始めた作業ツリー（親の main のチェックアウト）が fetch されておらず古く、`git fetch` するまで origin/main のレポートが見えていなかった
- 改善案: フックが origin/main を読む前に fetch されているかを確かめるか、古い可能性があるときは「origin/main が古いかもしれない（最後の fetch: …）」と添える

## つまずき

- 起きたこと: `/asset` があるかを、まず古いローカルの main で探して見つからず、`/file`（ADR-0249）も無いように見えた。origin/main を見て初めて `/file` があると分かった
- 改善案: 機能の有無を調べる前に `git fetch origin` し、origin/main を見る（常駐 worktree の運用では親のチェックアウトは更新されない）

- 起きたこと: 依存を入れたばかりの worktree で `pnpm check` を回すと、並行するパッケージのテストが `node_modules/.vitest-cache` を同時に消し合い、`ENOTEMPTY` で止まった。もう一度回すと再現しなかった
- 改善案: vitest のキャッシュのフォルダをパッケージごとに分けるか、`pnpm check` のテストの段でキャッシュを使わない

- 起きたこと: デザインの検査（`layout/no-viewport-media`）が、検索ダイアログを狭い画面で縦に並べる `@media (max-width: …)` を止めた。ダイアログ自身の幅は `@container` で測れないので、`.is-phone` で切り替えることにした
- 改善案: docs/design.md に、モーダルのように自分の幅で並びを変えたいときの書き方（`.is-phone`、または中に包む要素を container にする）を書く
