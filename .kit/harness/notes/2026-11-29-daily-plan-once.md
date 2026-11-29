# 2026-11-29 Today の段取りを朝 1 回にする

## 訂正

- 起きたこと: Today の段階から Board を外した。手元では `verify.mjs --plugin` と `pnpm --filter pkm-task preview:ui` を通して PR を出したが、CI の preview-ui（`pnpm --filter product-guide capture --check`）が落ち、ユーザーに「CI 落ちてるよ」と言われた。体験定義書の画面例（product-guide の preview/fixture.tsx と capture.mjs）が、段階表示の 3 つ目の丸（Board）を押して Board を写し、`aria-current="step"` が Board であることを確かめていた
- 改善案: dev-implement の「検査を通す」に、Today・Board など画面例のある View を変えたら `pnpm --filter product-guide capture --check` と `preview:ui` も実行すると書く。上流の CLAUDE.md のコマンドにも足す
