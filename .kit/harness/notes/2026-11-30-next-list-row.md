# 2026-11-30 Next の一覧の行と期限の印

## 繰り返し

- 起きたこと: `.kit/harness/docs/product/` の文書を直したあとに `node .kit/bin/product-guide.mjs build` を実行せず、verify.mjs の「体験定義書」が失敗した。検査とコミット・push を 1 つのコマンドでつないでいたため、失敗に気づく前に push まで進んだ（後で作り直すコミットを足した）。2026-11-27 の記録（closing-record-position）と同じ失敗
- 改善案: 2026-11-27 の改善案（dev-implement に「product/ を変えたら product-guide.mjs build」と書く）がまだ入っていない。あわせて、verify.mjs が失敗したらコミットしないよう、検査とコミットを同じコマンドでつながないことを dev-implement に書く。pre-commit フックで体験定義書の古さを止めるのも手
