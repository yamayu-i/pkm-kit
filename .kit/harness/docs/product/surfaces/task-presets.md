# Presets とプリセット画面

- 種類: 一覧 View・ノートのヘッダー
- 開き方: コマンド「Open Presets」、[ショートカットノート](shortcuts.md)の Presets、issue 画面の Apply preset のメニューの「Manage presets…」
- 場面: [作業しながら残す](../jobs/task-work.md)

## 今の振る舞い

プリセットは、サブイシューの題の一覧と本文のひとまとめです。Presets で一覧から探し、「Create preset」で名前を入れて作ります。作ると `preset/` のノートが開き、ヘッダーで名前とサブの題を直し、その下のエディタで本文を書きます。issue 画面の Sub-issues の見出しの「Apply preset」から選ぶと、そのサブが末尾に追加され、本文が issue の本文の末尾に追記されます。

## 使う概念

[サブイシュー](../concepts/task-sub-issue.md)、[issue](../concepts/task-issue.md)、[ノートの type](../concepts/note-type.md)

## 根拠

[ADR-0186](../../../../src/docs/adr/0186-issue-presets.md)、[ADR-0231](../../../../src/docs/adr/0231-projects-timeline-and-load.md)

## 入力と制約

プリセットは p-N の ID、名前、サブの題の一覧（`sub_issues`）、本文を持ちます。サブは題と、見積もりの既定値（行の S・M・L のチップ。もう一度押すと外す）を持ち、追加すると open になり、既定値が estimated に入ります。日付・委任先は持ちません。題は空・改行・`-->` を含められません。本文の行頭に `<!-- sub-issue` は書けません。

## 操作と保存

名前とサブの題はプリセットのノートの frontmatter に、本文はノートの本文に保存します。呼び出すと、issue のノートを 1 回で書き換えます（サブを末尾に足し、本文を末尾に追記）。既存の本文とサブは変えません。

## 失敗時と戻し方

書けない題は保存せず、欄の下に理由を出します。呼び出しで検査に通らないときは何も書きません。追加したサブや追記した本文は、issue 画面でサブを消す・本文を直すことで戻します。

## 端末の違い

PC とスマホで同じ画面です。プリセットはノートなので、ほかのノートと同じく端末間で同期します。
