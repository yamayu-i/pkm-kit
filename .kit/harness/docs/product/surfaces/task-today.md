# Today

- 種類: View
- 開き方: リボンの「Open Today」、[ショートカットノート](shortcuts.md)、コマンド。[一覧ペイン](layout-panes.md)に開く
- 場面: [朝の計画](../jobs/task-plan-day.md)、[一日の締め](../jobs/task-close-day.md)

## 今の振る舞い

- 朝の段取り（**Calendar → Pick**）を 1 日 1 回して、[task board](task-board.md) に移る。段取りでは件数のある段階を順に通り、「Next」で飛ばせる。最後の段階のボタンは「Done」で、押すと Board に移り、今日のボードを段取り済みにする（ボードの操作ログの `plan`。端末をまたいで効く）。Calendar も Pick も 0 件なら、そのまま Board を開いて段取り済みにする。上の段階表示は、今の段階だけ名前と件数を出し、ほかは番号（済みはチェック）の丸に縮める。残りがある段階には赤い点が付き、名前と件数はツールチップで分かる。丸を押すといつでも移れる
- 段取り済みの日は、Today を開くと Board から始まる。日中に件数が増えても段取りに戻されない。Board の見出しの「Plan」で段取りに戻れ（Calendar に件数があれば赤い点）、「← Board」で段階を通らずに戻れる。0 時から締めの猶予の時刻（既定は 4 時）までは、段取り済みでなくても Board から始める（[ADR-0262](../../../../src/docs/adr/0262-daily-plan-once-and-next-in-organize.md)）
- Calendar: 期限切れ（deadline・soft deadline・サブの end）と Missed（[Calendar](../concepts/task-do-date.md) の日が過ぎて片付いていないもの）。1 つの issue・サブは 1 行にまとめ、理由を印（Overdue・Soft overdue・Missed）で並べ、いちばん古い日付の順に出す。issue の行は Pick と同じく status のアイコンと題で始まり、ID は出さない。issue は選んでまとめて操作する: Add to today's board、Change Deadline / Change Soft Deadline（その理由のある行だけのとき）、Move date・Back to Next・Close（Missed の行だけのとき）、Tickler、Someday、Cancel、行の編集（守れない期限は結び直す）。サブイシューは親の小さい見出し（ID と題）の下にまとまり、Add to today's board と、Missed なら Move date・Back to Next。Routines の節（予定日に結果を付けなかった routine の積み残し。予定日ごとに 1 行で、行の先頭にどの日の分かを出す。ID は出さず、狭い画面では Close・Cancel を 2 行目に回す）は Close、Cancel で、もとの日の結果を書く（`missed: carry` の routine はここに出さず、今日のボードに持ち越す。ADR-0234）。期限が近い（3 日以内）だけのものは出さない（Pick の行の印になる）
- Pick: [Next の一覧](task-organize.md#next-の一覧)（Organize の空の画面と同じ部品）。Next（整理済みで、Calendar の日も Tickler もない open の issue）を priority → deadline → 見直しが古い順に出す。今日のボードに載っているものも出し、行の先頭のチェックボックスが載っているかを表す（入れると載せ、外すと外す。日付は書かない）。着手したもの（記録中・in-progress・今日 worklog がある）は外せない。行の先頭に status のアイコン（押すと status を変える）と題を出し、ID は出さない（題を広く見せる）。期限切れか期限が近い（3 日以内）行には印を付ける: deadline（サブは end）が過ぎたら Overdue（赤）、今日なら Today（濃い赤）、soft deadline だけが過ぎたら Late（黄）、soft deadline が今日なら Today（ピンク）、それ以外で 3 日以内なら Due soon（黄）。Tickler・Someday・Cancel などは行の「…」から 1 件ずつ。サブイシュー（Calendar の日がなく、親が Next で、今日が期間に入るもの）は、親の小さい見出しの下にチェックボックスで並べる。サブを持つ親（Project。サブがすべて閉じても）は行に出さない。Next のサブが 1 つもなく、先に始まる期間のサブもない Next の親は「Projects without a next action」に出し、Open で issue 画面を開いて期間を決めるかサブを足す。サブがすべて閉じた親には Close も出す（押したときだけ閉じる）。末尾の「Not next yet」には、期限が近いのに Next の一覧に出ない Inbox と Tickler の issue（とサブ）を理由付きで出し、To Next（整理済みにして Tickler を消す）か Open で扱う
- リボンの Open Today には、Calendar の段階の行（期限切れと Missed）の数が赤いバッジで出る。段取り済みかどうかによらない
- 開いているあいだ、今日が Calendar の日の issue とサブイシューを自動で今日のボードに載せる（その日に外したものは載せない）
- [task board](task-board.md) と [Closing の画面](task-closing.md) は段階表示の外の画面。ボードの末尾の Close board で Closing に移る

## 使う概念

[deadline と soft deadline](../concepts/task-deadline.md)、[Calendar](../concepts/task-do-date.md)、[Tickler](../concepts/task-tickler.md)、[task board](../concepts/task-board.md)、[Inbox](../concepts/task-inbox.md)

## 根拠

[ADR-0009](../../../../src/docs/adr/0009-views.md)、[ADR-0014](../../../../src/docs/adr/0014-daily-board.md)、[ADR-0018](../../../../src/docs/adr/0018-list-edit-routine-screen.md)、[ADR-0032](../../../../src/docs/adr/0032-action-names-soft-deadline-board-delegate.md)、[ADR-0034](../../../../src/docs/adr/0034-duration-input-auto-board-sticky-groups.md)、[ADR-0150](../../../../src/docs/adr/0150-daily-engage-steps.md)、[ADR-0152](../../../../src/docs/adr/0152-calendar-and-tickler.md)、[ADR-0190](../../../../src/docs/adr/0190-sub-end-as-due.md)、[ADR-0262](../../../../src/docs/adr/0262-daily-plan-once-and-next-in-organize.md)。段階表示を縮めたのは変更の記録（`.kit/CHANGELOG.md` の「Daily の段階表示を縮める」）

## 入力と制約

Calendar の日は必須の予定です。今日やりたいだけのものは Pick で選び、scheduled を書きません。

## 操作と保存

今日の予定と routine をボードに自動で載せます。同じ日に手で外したものは再追加しません。Pick のチェックは board の add / remove 操作として、段取りを終えたことは plan 操作として記録されます。

## 失敗時と戻し方

前の日の未完了は、Next に残っていれば Pick から、Calendar の日を過ぎていれば Missed から選び直します（締めていないボードを催促しません）。期限と作業日の意味を混同した場合は Calendar を直します。

## 端末の違い

同じ段階を PC とスマホで進めます。幅が狭くなると操作が折り返されます。AI には MCP から同じ状態を読ませます。
