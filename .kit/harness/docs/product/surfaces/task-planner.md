# Planner

- 種類: View
- 開き方: [ショートカットノート](shortcuts.md)、[Find and open a View](view-selector.md)、コマンド「Open Planner」
- 場面: [週の見直し](../jobs/task-review-week.md)、[朝の計画](../jobs/task-plan-day.md)

## 今の振る舞い

- Next として扱う Project と単発の issue（サブを持たない issue）を、1 ページのタイムラインに、枠「Next」と「Calendar」に分けて並べる。日の列・目盛り・Load の行は 2 つの枠で共有する
- Next の枠: Next の Project（Tickler が先でも、閉じていないサブに期間を持つ Project を含む）と、日付（deadline・soft deadline）か見積もりのある Next の単発。並びは期限（deadline、なければ soft deadline）の早い順 → 閉じていないサブの終わりのいちばん早い順 → ID の順で、Project と単発を混ぜる。Project の行の下に、そのサブの行が続く
- 日付も見積もりもない Next の単発は、Next の枠の末尾の「Undated N」にまとめ、既定で畳む。開くと行が出て、日付を入れると上の並びに移る
- Calendar の枠: Calendar の日を持つ単発を、日付の順に出す。Calendar の日を持つサブは Project の中に出す
- Inbox・Someday・waiting・delegated・閉じた Project と単発、Tickler 中の単発は出さない
- Project の行には、出しているサブの期間をまとめた棒（読むだけ）と、親の deadline（赤）・soft deadline（黄）の印を出す。単発の行には、Calendar の日（菱形）と期限の印を出す。題を押すと issue 画面を開く
- サブの行は、issue 画面の Timeline と同じ（棒・Calendar の菱形の印・依存の矢印・今日の線。印の移動と、1 日の棒との切り替えもできる。ADR-0255）。題を押すと issue のノートを開き、そのサブのカードを上端に出す。親の deadline より後に終わる閉じていないサブには「Past deadline」の印を出す（止めはしない）
- 日付の見出しの下の行「Load」に、列ごと（Day は 1 日、Week は 1 週）の見積もりの合計を時間で出す。数えるのは Next の枠の Project のサブと、Calendar の単発（その日に、その issue の見積もり）。使える時間（設定）を超えた列は赤い面になる。見積もりのないものがかかる列は `?` を付ける（ツールチップに件数）。見積もりのない delegated のサブは他人の作業なので、負荷にも `?` にも数えない（ADR-0247）
- サブに見積もりがなければ、親の estimated の残りを、見積もりのない閉じていないサブ（delegated を除く）で等分して数える。estimated が 0 のサブは見積もり済み
- 見積もりがなく（delegated を除く）、期間が今日から 14 日のうちにかかるサブには、棒の右に「Estimate」の印を出す。見出しにその件数（No estimate N）を出す
- 親に estimated がなく、その「Estimate」の印のサブを持つ Project の行には「Budget」の印を出す。押すと親の estimated の入力欄が開く
- 「Copy as list」で、枠ごとの箇条書きをコピーする（`Next`・`Calendar` の見出しの行。親と Next の単発は期限を末尾に、サブは期間の終わりの日に `-` を付けて先頭に、Calendar のサブと単発はその日を先頭に）
- closed・canceled のサブは既定で隠し、見出しの「Show N closed」で出す。目盛りの既定は Week

## 入力と制約

使える時間は端末ごとの設定（平日・土日。既定は 6h・0h）です。負荷は期間か Calendar の日を持つものだけを数え、実績は引きません。依存は同じ Project のサブの間だけ引けます。単発の issue は期間を持てません（期間はサブだけ）。Calendar の日は、この画面では今日より前に置けません。

## 操作と保存

- サブ: 棒のドラッグ・両端のつまみ・矢印キーで期間を直し、指を離したときに 1 回だけ保存します。棒の右端から別の棒へドラッグして依存を引き、矢印を選んで × か Delete で消します。「Estimate」を押すと S（30m）・M（2h）・L（4h）から選んで、そのサブの estimated に保存します
- Project と単発の行: 日の列を押すと、その日で入れる種類のメニュー（単発は Calendar・Soft deadline・Deadline、Project は Soft deadline・Deadline。もう印がある種類は出ない）が出ます。押しただけでは書きません
- 印をドラッグして日を変え、離したときに保存します。キーボードでは印を選んで左右の矢印キーで動かし、Enter で保存、Escape で戻し、Delete で消します。印を動かさずに押すと、Remove のメニューが出ます
- deadline を後ろにずらすときと消すときは、確認のダイアログ（Change / Remove と Cancel）を出します。前に倒すときは確認しません
- 単発に Calendar の日を入れると Next の枠から Calendar の枠に移り、消すと戻ります。移った行は一瞬強調します
- 単発の行の日の列をドラッグすると、「Make project」の確認を出し、同じ題のサブを 1 つ作ってドラッグした期間を入れます（見積もりは親に残ります）

## 失敗時と戻し方

Tickler より前に始まるサブの期間は置けません。Calendar の issue は Project にできず、理由を出します。動かし間違いはドラッグで戻し、消した期限は日を押して入れ直します。

## 端末の違い

PC はドラッグ・キーボード、スマホは指でドラッグします。日の列を押すとメニューを挟むので、横にスクロールするときの誤タップでは書きません。狭い画面では題の列を細くし、日の列を横にスクロールします。

## 使う概念

[estimated と実績](../concepts/task-estimate.md)、[deadline と soft deadline](../concepts/task-deadline.md)、[Tickler](../concepts/task-tickler.md)

## 根拠

[ADR-0273](../../../../src/docs/adr/0273-planner-next-and-calendar.md)、[ADR-0231](../../../../src/docs/adr/0231-projects-timeline-and-load.md)、[ADR-0143](../../../../src/docs/adr/0143-sub-issue-timeline.md)、[ADR-0210](../../../../src/docs/adr/0210-gtd-list-badge-and-project-rules.md)、[ADR-0255](../../../../src/docs/adr/0255-calendar-lane-and-sub-calendar-or-period.md)
