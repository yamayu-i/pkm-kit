# 概念（concepts）

使う人が頭に置いておくもの。1 概念 = 1 ファイル（[育て方の規則](../README.md#育て方の規則)）。Norman の概念モデルと Jackson の概念設計にならい、概念ごとに目的・状態・操作・使い方の筋道を書く。画面やデータが概念とずれていたら、それは機会として起票する（[product-review](../../../skills/product-review/SKILL.md)）。

## 書式

```markdown
# <概念の名前>

## 目的

この概念があると、使う人は何ができるか。1〜2 文。

## 状態

何を覚えているか（データのキー）。

## 操作

使う人ができること。

## 使い方の筋道

「〜すると、〜になる」の形で、典型的な使われ方を書く。

## 根拠

ADR へのリンク。
```

## 一覧

### タスク

| 概念 | 目的（短く） |
|---|---|
| [issue](task-issue.md) | 1 つのやること |
| [routine](task-routine.md) | くり返すやること |
| [委任先（member）](task-member.md) | 任せた相手を覚える |
| [status](task-status.md) | やることが今どの状態か |
| [Inbox](task-inbox.md) | まだ決めていないやることの置き場 |
| [Someday](task-someday.md) | 今は考えたくないやることの置き場 |
| [Calendar（Do Date）](task-do-date.md) | その日にやらなければならない日 |
| [Tickler](task-tickler.md) | その日に考え直すまで目から外す |
| [deadline と soft deadline](task-deadline.md) | 間に合わせる日 |
| [estimated と実績](task-estimate.md) | どれくらいかかるか、かかったか |
| [worklog とタイマー](task-worklog.md) | いつ何をしたか |
| [task board](task-board.md) | その日にやることの盤面 |
| [ボードの欄と ★](task-board-lane.md) | 盤面を状態と大事さで分ける |
| [label](task-label.md) | やることの分類 |

### ノートと知識

| 概念 | 目的（短く） |
|---|---|
| [ノートの type](note-type.md) | ノートの役割 |
| [テンプレート](note-template.md) | ノートの初めの形 |
| [デイリーノート](note-daily.md) | その日のノート |
| [wiki](wiki-page.md) | AI がまとめる知識 |

### 端末

| 概念 | 目的（短く） |
|---|---|
| [同期と snapshot](sync-snapshot.md) | 端末をまたいで同じ Vault を使う |

## 用語の対応表

画面の表記・データのキー・文書の用語の対応。今の実際を書く（理想ではない）。同じ概念に複数の表記があるものは、機会として扱う。

| 概念 | 画面の表記 | データのキー・置き場所 | 文書の用語 |
|---|---|---|---|
| issue | Issues、issue | `issue/i-N.md`（`type: issue`） | issue |
| routine | Routines、routine | `routine/r-N.md`（`type: routine`） | routine、くり返しのタスク |
| 委任先 | delegated、委任先 | `member/m-N.md`、issue の `delegated_to` | member、委任先 |
| status | open / in-progress / waiting / delegated / someday / closed / canceled | `status`、補足は `status-detail` | status |
| status の取り消し | 「N件のステータスが変更されました。 元に戻す ›」 | `statuslog/` の `via: undo` | 取り消し |
| Inbox | Inbox、Next（整理済みにする）。issue 画面は読み取り専用のバッジ（Inbox・Next Action・Calendar・Tickler・Project） | `clarified`（真偽値。open で clarified でないものが Inbox） | Inbox |
| Someday | Someday、Someday へ | `status: someday`、`revisit`、`reviewed` | Someday |
| Calendar | Calendar、Move date、Back to Next、Add to today's board。一覧の View は Scheduled | `scheduled`（日付 1 つ） | Calendar、Do Date、scheduled |
| Tickler | Tickler | `tickler`（日付 1 つ） | Tickler |
| deadline | deadline、Change Deadline | `deadline` | deadline、固い締切 |
| soft deadline | soft_deadline、Change Soft Deadline | `soft_deadline` | 緩い締切 |
| estimated | estimated（`2h`、`1d` = 24h） | `estimated`（分） | 見積もり |
| 実績 | issue 画面の実績、routine 画面の total / average | 保存しない（worklog から按分） | 実績工数 |
| worklog | worklog、再生 / 停止 | `worklog/<端末名>/YYYY-MM.jsonl` | worklog、作業の記録 |
| task board | Today の段取りのあとの画面「Board」、Plan、Close board、Closing、Finish closing | `board/<端末名>/YYYY-MM.jsonl`、デイリーノートの `## Task board` 節 | task board、ボード |
| Today | Today（View の名前。2026-11-08 まで Daily）、段取りの段階「Calendar」「Pick」（2026-11-29 まで「Board」も段階だった。2026-11-16 まで「Previous boards」もあった）、段取り済み（`plan`） | — | DailyTaskView、Daily、Today |
| ボードの欄と ★ | Working、Top 3、Up next、Watch、Done、Add to Top 3 | 保存しない（status・タイマーから）。★ と並びは board の jsonl の `star`・`order` | 欄、★、今日の最重要 |
| label | Labels、label | `issue/labels.json`、`label` | label |
| デイリーノート | Daily notes、Open today's daily note | `daily/YYYY/MM/YYYY-MM-DD.md`（`type: daily`） | デイリーノート、DailyNote |
| テンプレート | テンプレートから新規ファイルを作成 | `.kit/templates/`、`template/` | テンプレート |
| 同期 | Git: Sync、Sync now、Keep this version、ステータスバーの Git: Synced / Not synced | `vault: snapshot (<端末名>)`・`vault: keep <名前> (<端末名>)` のコミット、`.git/pkm-git/log.jsonl`（同期の記録） | 同期、snapshot、共有済み、共有待ち |

## サブイシュー

- [サブイシュー](task-sub-issue.md)
