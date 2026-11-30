# Organize

- 種類: View
- 開き方: [ショートカットノート](shortcuts.md)、[Find and open a View](view-selector.md)、コマンド
- 場面: [スキマ時間の整理](../jobs/task-organize.md)

## 今の振る舞い

- 1 件ずつカードで出す。対象は Inbox と、revisit を迎えた someday だけ（revisit のない・先の someday は出さない）。順は Inbox の古い順 → revisit の古い順
- カード: summary、作成日、本文の冒頭。priority と label はカードの上で変えられる
- 操作（スワイプ・ボタン・矢印キー）: Next（→。日付を決めずに整理済み（`clarified: true`）にする）、To Someday（←）、Tickler（↑。日付を 1 つ選び、その日に Inbox に戻す）、Cancel（↓）。revisit を迎えた someday で To Someday を選ぶと revisit を消す。ボタンだけ: Calendar（その日にやらなければならない日を 1 つ選ぶ。整理済みにもする。estimated は求めない）、Already done。整理の操作はどれも Tickler を消す
- ボタンだけ: Next + Today（Next と同じ書き込みのあと、今日のボードにも載せる。サブを持つ issue には出せない）。戻すとボードからも外す
- 整理したカードは reviewed を今日にする。1 つ前に戻せる
- カードがなくなったら（開いた時点で空のときも）、空の画面に Next の一覧を出す。カードが残っているあいだは出さない（Organize を空にできる場所に保つ）
- リボンの Open Organize には、カードの数が赤いバッジで、カードがなく Next の一覧を設定の時間（既定 5 時間）以上見ていなければ黄色い点が出る（赤が優先。Next が 0 件なら黄は出ない）

### Next の一覧

Today の Pick と同じ部品（[ADR-0262](../../../../src/docs/adr/0262-daily-plan-once-and-next-in-organize.md)）。Next の issue とサブを、今日のボードに載っているものも含めて出し、行の先頭のチェックボックスで載せ外しする（着手したものは外せない）。行は status のアイコンと題で始まり、ID は出さない。期限切れか期限が近い行には印（Overdue・Today・Late・Due soon。Today の Pick と同じ）。行の「…」で Tickler・status などを 1 件ずつ変える。一覧が画面に出て Obsidian が前面にあるあいだ、見た時刻をこの端末の設定に書く（リボンの黄色い点に使う）

## 使う概念

[Inbox](../concepts/task-inbox.md)、[Someday](../concepts/task-someday.md)、[Calendar](../concepts/task-do-date.md)、[Tickler](../concepts/task-tickler.md)、[estimated と実績](../concepts/task-estimate.md)

## 根拠

[ADR-0009](../../../../src/docs/adr/0009-views.md)、[ADR-0030](../../../../src/docs/adr/0030-organize-schedule-calendar.md)、[ADR-0148](../../../../src/docs/adr/0148-inbox-clarified.md)、[ADR-0152](../../../../src/docs/adr/0152-calendar-and-tickler.md)、[ADR-0212](../../../../src/docs/adr/0212-organize-inbox-and-revisit-only.md)、[ADR-0262](../../../../src/docs/adr/0262-daily-plan-once-and-next-in-organize.md)

## 入力と制約

整理対象は Inbox と revisit を迎えた Someday。ほかの Someday の見直しは週次で [Someday](task-someday.md) の一覧で行います。Calendar と Tickler は日付を 1 つ選びます。estimated は必須ではありません。

## 操作と保存

Next は clarified、Next + Today は clarified と今日のボードの add、Calendar は scheduled と clarified、Tickler は tickler を保存します。Next の一覧のチェックはボードの add / remove を書きます。整理の記録として reviewed を更新します。本文を書き直す操作ではありません。

## 失敗時と戻し方

直前の整理は戻す操作で取り消せます。空なら未整理のものも revisit を迎えた Someday もない状態です。選び間違えた日付は対象の issue でも直せます。

## 端末の違い

PC の矢印キー・ボタン、タッチのスワイプ・ボタンで操作します。本文の入力中のキー操作と混同しないようボタンも使えます。
