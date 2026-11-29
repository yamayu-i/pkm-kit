## 変更の要約

- Today の段階を Calendar → Pick の 2 つにし、Board を段取りのあとの画面にした。Pick の Done で Board に移り、今日のボードを段取り済みにする（ボードの操作ログに `plan` を書く）。段取り済みの日は、Today を開くと Board から始まり、日中に件数が増えても段取りに戻されない。Board の見出しの Plan で段取りに戻れる。0 時から締めの猶予の時刻までは Board から始める（ADR-0262）
- Calendar の段階は、期限切れと Missed を 1 つの issue・サブにつき 1 行にまとめ、理由を印で並べる。期限が近いだけのものは Pick の行の印（Due soon）にした
- Pick を、チェックボックスで今日のボードに載せ外しする Next の一覧にした。載っているものもチェック済みで出し、着手したものは外せない。まとめて Tickler・Someday・Cancel する操作はなくし、行の「…」で 1 件ずつ行う。末尾の「Not next yet」に、期限が近いのに Next でない Inbox と Tickler を出す
- Organize: カードがなくなったら空の画面に同じ Next の一覧を出す。カードの操作に Next + Today を足した
- リボンに Open Organize を足した。整理するカードの数を赤いバッジで、Next をしばらく（既定 5 時間。設定で変えられる）見ていなければ黄色い点を出す。Open Today には期限切れと Missed の数を赤いバッジで出す
- MCP の `task_get_board` が `planned` を返す

子への影響: 移行なし。ボードの操作ログに `plan` の行が増える。この版より前の pkm-task と `node .kit/bin/lint.mjs` は、この行を読めない行として問題に出すので、端末の pkm-task をそろえて更新する。モバイルでは、リボンのメニューに Open Organize とバッジが出ること、Today の Pick のチェックボックスが押せることを確かめる
