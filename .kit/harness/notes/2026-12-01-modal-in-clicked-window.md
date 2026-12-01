# 2026-12-01 ダイアログを押したウィンドウに出す

## つまずき

- 起きたこと: 「Tickler を押しても入力ダイアログが出ない」という報告を、コードの不具合として追った。実際はダイアログが別ウィンドウ（popout）に出ていた。Obsidian の Modal#open は activeWindow に出すが、別ウィンドウでの振る舞いについて、プラグインの設計と開発の文書に記述がなかった
- 改善案: プラグインの設計と開発の文書に「モーダルとメニューは activeWindow に出る。別ウィンドウでは shared/src/modal-window.ts の openInInteractionWindow を使う」と書く。ほかのプラグイン（pkm-template、pkm-git など）のモーダルにも広げるかを決める

## つまずき

- 起きたこと: preview:ui のモック（preview/obsidian-mock.ts）の Modal には modalEl.addClass がなく、画面のボタンからダイアログを開くと実行時のエラーになった。確かめるのに、ページに addClass を足す一時のスクリプトが要った
- 改善案: モックの Modal の modalEl を、Obsidian が HTMLElement に足す addClass などを持つものにする

## 迂回

- 起きたこと: UI のモーダルの変更（pkm-task/src/obsidian/modals.ts）が、パスが `src/obsidian/` に当たるので、認証・通信・ファイル書き込みと同じくセキュリティチェックの対象になった。規則どおり実施した
- 改善案: 対象をパスでなく中身（認証・通信・書き込み）で決めるか、パスを pkm-git の `src/obsidian/` に絞るかを検討する
