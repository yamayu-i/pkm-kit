# 2026-12-03 Temporary files と HTML の View の改名・パスのコピー

## つまずき

- 起きたこと: shared に obsidian の値（Modal、Setting、FileSystemAdapter）を import するモジュールを足し、pkm-html から使ったら、pkm-html のバンドルのテスト（擬似の obsidian に要るクラスだけを置く）が `Class extends value undefined` で落ちた。擬似の obsidian に 3 つを足して直した
- 改善案: プラグインの設計と開発の文書に「shared から obsidian の値を使うと、それを取り込む各プラグインの bundle.test.ts の擬似の obsidian にも足す必要がある」と書く

## 質問

- 起きたこと: 計画でユーザーに「Issue と ADR の正式なルートか、チャットの承認だけか」を聞いたが、答えは機能の追加の指示だけで、進め方への答えはなかった。迷ったら大きい変更という規則に従い Issue と ADR にした
- 改善案: なし（規則どおりに判断できた）
