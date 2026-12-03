## 変更の要約

- Temporary files の一覧で、行の Delete のボタンを「…」のメニューにした。Rename…・Copy vault path・Copy absolute path（PC だけ）・Delete を選べる（ADR-0275）
  - Rename… は同じフォルダの中で名前を変える。拡張子も変えられる。使えない文字やすでにある名前はダイアログで止める
- HTML の View のタブの「…」とタブの見出しのメニューに、Rename…・Copy vault path・Copy absolute path を足した

## 子への影響

- 移行なし
- Temporary files の「…」と、HTML を開いたタブの「…」から、改名とパスのコピーができることを確かめる（スマホでは Copy absolute path は出ない）
