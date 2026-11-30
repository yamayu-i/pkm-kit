## 変更の要約

- Next の一覧（Today の Pick と Organize の空の画面）で、soft deadline だけが過ぎた行の印を Overdue（赤）から Late（黄）に変えた。deadline が過ぎた行は今までどおり Overdue（赤）
- Next の一覧で、期限が今日の行に Today の印を付けた。deadline（サブは end）が今日なら濃い赤、soft deadline が今日ならピンク。Today の Pick の末尾の「Not next yet」にも、期限が今日のものが出る
- Next actions の表で、ID のバッジを出さず、status の列をやめて status のアイコンを題の前に置いた。アイコンを押すと今までどおり status のメニューが出る。題が見切れにくくなる
- Today の Calendar の段階も、issue の行を同じ形（status のアイコンと題。ID なし）にした。Routines の行も ID を出さず、狭い画面では Close・Cancel を 2 行目に回して題を見せる
- 日付の曜日を `11/26 (thu)` から `11/26 THU` に変えた（Today の見出し、期限・Calendar の日、routine と worklog の日付など、pkm-task の短い日付すべて）。routine 画面の直近の結果の曜日も大文字にした。ADR-0228 の「曜日は英大文字 3 字」に揃える

## 子への影響

- 移行なし
- モバイル（幅の狭い画面）で、Next actions の行の status のアイコンが押せること、題が見切れすぎないことを確かめる
