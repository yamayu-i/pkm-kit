## 変更の要約

- Tasks サイドバー（左サイドバーに常駐していた pkm-task の View）を削除した。端末のレイアウトに残ったタブは、pkm-task が起動時に閉じる（ADR-0260）
- ショートカットノート（Vault ルートの `shortcuts.md`、type `shortcuts`）を足した。ヘッダーに pkm の各 View を開くボタンをプラグインごとに並べ（pkm-view-selector）、本文には自由にノートや issue へのリンクを書ける
- リボンの先頭に「Open shortcuts」を足した。押すと `shortcuts.md` を開き、なければテンプレートから作る（pkm-template）。スマホで Mod+K の代わりに使う
- ステータスバーで 2 件以上記録中のとき、押すと Tasks サイドバーではなく Tasks Now を開く
- サイドバーにあった件数は、どこにも出さない

子への影響: 移行なし。`shortcuts.md` は、初めてリボンのボタンを押したときに作られる。モバイルでは、リボンのメニューから「Open shortcuts」を押して、ボタンで View が開くことを確かめる
