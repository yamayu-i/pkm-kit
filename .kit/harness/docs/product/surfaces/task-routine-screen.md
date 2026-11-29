# routine 画面

- 種類: 画面（`routine/r-N.md` を開いたときのヘッダー）
- 開き方: [Routines](task-routines.md) の行、ボードのカード
- 場面: [朝の計画](../jobs/task-plan-day.md)

## 今の振る舞い

1. created と更新日時。右端に、AI に渡せる識別子（`r-3` の ID）をコピーする小さなボタン
2. ID と summary（押して編集）、active のスイッチ
3. くり返し、start、end
4. category（default / closing。出す場所）、priority、label
5. 直近 14 日の結果（closed / canceled / 未記録 / 予定なし）。読み取りだけ
6. estimated（入力欄に単位付きで入れる）/ total / average
7. worklog、本文

status、Calendar の日、期限、親子は持たない。

issue 画面と同じく、ページの一番上に出る。編集の画面とリーディングビューの両方に出て、どちらでも編集できる。

## 使う概念

[routine](../concepts/task-routine.md)、[estimated と実績](../concepts/task-estimate.md)

## 根拠

[ADR-0010](../../../../src/docs/adr/0010-routine.md)、[ADR-0018](../../../../src/docs/adr/0018-list-edit-routine-screen.md)、[ADR-0021](../../../../src/docs/adr/0021-routine-effort-and-sidebar.md)、[ADR-0077](../../../../src/docs/adr/0077-task-header-dom-mount.md)、[ADR-0264](../../../../src/docs/adr/0264-copy-identifier.md)

## 入力と制約

繰り返しの every・interval・on、開始日・終了日、有効かどうか、見積もりを扱います。routine 自体に issue の status や期限はありません。

## 操作と保存

項目は routine ノートへ、その日の完了・中止は board の routine 操作へ、時間は worklog へ保存します。無効化しても過去の実績を消しません。

## 失敗時と戻し方

意図しない日に出る場合は開始・終了と繰り返し条件を確認します。一時停止したものを戻すには active を有効にします。ログの誤りは worklog の編集で直します。

## 端末の違い

PC とスマホで同じ項目を扱います。ホバーを必要とする入力はありません。
