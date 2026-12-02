# ADR-0273: Projects を Planner にし、Next の Project と単発の issue を Next と Calendar の枠で計画する

- 状態: 承認
- 日付: 2026-12-02

## 背景

#273。

- Projects（[ADR-0231](0231-projects-timeline-and-load.md)）は closed・canceled でない Project（[ADR-0210](0210-gtd-list-badge-and-project-rules.md)）をすべて出す。Inbox の Project のサブは動かせず、Someday の Project のサブは期間が消されている（ADR-0210）。動かせない行が並んでいる
- 週の見直し（task-review-week）でこの画面を使ってしたいのは、Next として扱う Project の計画を見て組み直すこと。ところが単発の issue（Project でない issue）は画面に出ず、Load にも入らない。見積もりのある単発の Calendar の issue があっても、その週の Load は軽く見える
- 単発の issue と親の deadline・soft deadline、単発の Calendar の日は、この画面で入れることも動かすこともできない。issue 画面やリストのダイアログから入れることになる
- 「Copy as list」（`projectListText`）は Project しか出さない。親に soft deadline しかないときも `(Deadline: …)` と書く

GTD では、行動に日付を付けるのはその日でないといけないもの（Calendar）だけにする。Project の段取りを期間で引くのは、GTD の外にある拡張になる。このキットはボードで工数を測る流儀をすでに入れている（[ADR-0262](0262-daily-plan-once-and-next-in-organize.md)）ので、この画面は Next の計画を見て組む場所として位置づける。ただし、Next・Calendar・Tickler の意味は変えない。

## 決定

### 名前

- View の表示名を「Projects」から「Planner」にする。コマンドは「Open Planner」。View の種類の ID（`pkm-task-projects`）は変えない（保存された画面の配置を壊さない）
- 「Next」を名前に入れない。Calendar の日を入れた issue は Next でなくなる（`isNext` は `scheduled` がないことを条件にする）ので、Next を名乗ると挙動と食い違う

### 枠と、出すもの

画面を 2 つの枠に分ける。日の列・目盛り・Load の行は 2 つの枠で共有する。

| 枠 | 出すもの | 並び |
|---|---|---|
| Next | 下の「Next の Project」と、`gtdList` が `next` の単発の issue | 今の Projects と同じ（期限 → いちばん早い日付 → ID）。Project と単発を混ぜて並べる |
| Calendar | `gtdList` が `calendar` の単発の issue | Calendar の日の順 → ID |

- Next の Project: `gtdList` が `next` の Project と、`tickler` が今日より後でも閉じていないサブに期間を持つ（`hasPlannedSubs`）Project。後者は Tickler の日を迎えると Next として扱われ（ADR-0210）、サブの期間は Tickler の日以降にしか置けないので、計画の対象に入れる
- 出さない Project: Inbox・Someday・waiting・delegated・closed・canceled。Inbox の Project の計画は、整理してから行う（ADR-0210）
- 出さない単発: Inbox・Tickler（今日より後）・Someday・waiting・delegated・closed・canceled
- Next の単発は、日付（deadline・soft deadline）か `estimated` のあるものを、Project と同じ並びに混ぜる。どちらもないものは、Next の枠の末尾のまとまり「Undated N」に入れ、既定で畳む。開くと行が出て、日付を押して登録できる。日付を入れると上の並びに移る
- Calendar の日を持つサブは、今までどおり Project の中（Next の枠）に出す。Project は Calendar にならない（[ADR-0203](0203-pick-and-start-follow-next.md)）ので、親ごと Calendar の枠に移ることはない
- 単発に Calendar の日を入れると、その行は Next の枠から Calendar の枠に移る。Calendar の日を消すと Next に戻る。移った行は、移った先で一瞬強調する
- 枠が空なら、その枠の見出しと「No items」を出す。両方が空なら「Nothing to plan」

### 単発の行

- 左の列に題（ID のバッジと題）。押すと issue のノートを開く
- 日の列に、Calendar の日（菱形。サブの Calendar の印と同じ。[ADR-0255](0255-calendar-lane-and-sub-calendar-or-period.md)）、deadline（red）、soft deadline（amber）の印を出す。印の形と色は親の行の期限の印と同じ
- 単発に期間（`start`・`end`）は持たせない。項目を足さない。期間を引きたいときはサブを持つ Project にする（下の「期間を引こうとしたとき」）

### 日付の登録（押す）

- 単発の行と Project の行の、日の列を押すと、その日で入れる種類を選ぶ小さなメニューを出す。押しただけでは書き込まない（スマホで横にスクロールするときの誤タップで書かないため）
  - 単発の行: `Calendar`（補足「Leaves Next」）・`Soft deadline`・`Deadline`
  - Project の行: `Soft deadline`・`Deadline`
- その行にもう印がある種類はメニューに出さない（1 行に同じ種類の印は 1 つ。動かすのはドラッグ）
- Project の行のまとめの棒（読むだけ）の上を押しても、日付の登録として受ける
- Calendar の枠の単発の行も同じメニューを出す（Calendar の日はもうあるので、Soft deadline・Deadline だけ）

### 日付の更新（ドラッグ）

- 印をドラッグして日を変え、指を離したときに 1 回だけ保存する。キーボードでは、印を選んで左右の矢印キーで 1 日ずつ動かし、Enter で保存し、Escape で戻す（棒は矢印キーのたびに保存するが、deadline の確認を 1 回で済ませるため、印は Enter でまとめて保存する）
- Calendar の日・soft deadline は、確認なしで保存する
- deadline を後ろにずらすときは、離したときに確認のダイアログを出す（「Deadline を 12/10 → 12/17 に変える」、`Change`・`Cancel`）。Cancel なら印を戻す。deadline は外との約束なので、Load の赤を消すために動かしてしまうのを防ぐ。前に倒すときは確認しない
- 印のメニュー（印を押す・長押し）から `Remove` で消す。deadline を消すときも確認を出す
- 期限は Tickler・Inbox の制約を受けない（今の issue 画面と同じ）。この画面では、Calendar の日を今日より前に置けないようにする（新しい制約。過ぎた Calendar は Today の Calendar の段階で決め直す。ほかの画面の入力は変えない）
- soft deadline と deadline の前後は制約しない（今の規則にもない）

### 期間を引こうとしたとき

- 単発の行の日の列をドラッグしても棒は作らない。ドラッグしたら、「期間を持てるのはサブだけです。この issue をサブ 1 つの Project にしますか」と出し、`Make project` で、その issue に同じ題のサブを 1 つ作り、ドラッグした期間を入れる（`estimated` は親に残す。ADR-0231 の割り振りでサブに配られる）。`Cancel` なら何もしない

### Load

- 今の Project のサブに加えて、Calendar の枠の単発の `estimated` を、その Calendar の日に数える。見積もりがなければ、その列に `?` を付ける（未見積もりの件数に数える）。delegated は枠に出ないので数えない
- Next の単発は、日付（deadline・soft deadline）があっても数えない（いつやるか決まっていないため。ADR-0231 の「期間のないサブは数えない」と同じ）
- 出さなくなった Project（Inbox・Someday・waiting・delegated）のサブは数えない

### 親の期限を越えるサブ

- Project に deadline があり、閉じていないサブの期間の終わり（または Calendar の日）がそれより後なら、その棒の右に印「Past deadline」を出す（error の色。文字も出し、色だけで伝えない）。止めはしない
- soft deadline を越えるものには出さない（印が増えすぎるため）

### Copy as list

枠に合わせて、次の形にする。

```
Next
- 親の題 (Deadline: 11/30 MON)
  - -12/04 FRI サブの題
  - 12/02 WED Calendar のサブの題
  - 日付のないサブの題
- 単発の題 (Soft deadline: 12/05 SAT)
Calendar
- 12/03 THU 単発の題
```

- 見出しは md の見出しにせず、`Next`・`Calendar` だけの行にする（計画表に貼ったときに記号が残らないため）。中身のない枠は見出しも出さない
- 親と Next の単発: 期限を末尾に付ける。deadline は `(Deadline: …)`、soft deadline は `(Soft deadline: …)`。両方あれば `(Deadline: …, Soft deadline: …)`。今の「deadline がなければ soft deadline を Deadline と書く」をやめる
- サブ: 期間があれば終わりの日（`end`、`start` だけならその日）の前に `-` を付ける（`-12/04 FRI`。「その日まで」を表す）。Calendar の日だけのサブは、その日を `-` なしで付ける。日付のないサブは題だけ
- Calendar の単発: 日付を先頭に付ける（`12/03 THU 題`）
- Next の単発のうち「Undated」のものも入れる（題だけ）。並びは画面と同じ。閉じたサブは入れない（今と同じ）

### MCP

- 書き込みは今の `update_issue`（`deadline`・`soft_deadline`・`scheduled`）と `create_sub_issues` で足りるので、道具を足さない

## 理由

- 画面の役目を「Next の計画」に絞ると、動かせない行が消え、Load が計画できる作業だけの合計になる
- 単発の issue に期間を足すと、`start` は Tickler（その日まで隠す）と、`end` は soft deadline と意味がかぶる。同じことを表す項目が 2 つずつになり、どちらを使うか毎回迷う。ADR-0210 の不変条件（Tickler ≤ サブの期間）と lint も単発の分を作り直すことになる。期間はサブだけが持つ、という規則を守る
- Next と Calendar の枠を分けるのは、Calendar の日を入れた単発が Next から外れることを画面で見せるため。同じ並びに混ぜると、日付を入れた行が Next のままに見える
- 日付を押したときにメニューを挟むのは、種類を選ぶためと、誤タップで書かないため
- deadline だけドラッグに確認を付けるのは、外との約束を、Load の赤を消すための手軽な操作にしないため。ダイアログで入れ直すより手早く、確認 1 回で済む

## 却下した案

- 名前を「Next Actions」にする: GTD の Next Action（今すぐ手を付けられる行動。`gtdList` の `next`、Pick と Organize の一覧）と食い違う。この画面には、来週以降に始まるサブや Calendar の issue が出る
- 名前を「Next Scheduler」にする: Calendar の日を入れると Next でなくなるので、名前と挙動が食い違う
- Next の単発をすべて並べる: 日付も見積もりもない単発が多く、棒のない行で Project が埋もれる。「Undated」に畳む
- 日付も見積もりもない Next の単発を出さない: この画面で日付を登録できなくなる
- 単発の issue に `start`・`end` を足す: 上の理由
- Calendar の日として期間を表す（複数日）: Calendar は 1 日（ADR-0255）
- 日付を押したら、すぐ soft deadline で保存する: 種類を選べず、誤タップで書く
- deadline をドラッグで動かせなくし、ダイアログだけにする: 入れ直しの手間が大きく、思った日に動かしにくい。確認 1 回で約束を守る効果は十分
- 親の棒を動かして、サブをまとめてずらす: 便利だが別の機能。必要になってから考える
- soft deadline が deadline より後になるのを止める: 今の規則にない。必要になってから考える

## 影響

- pkm-task: `core/projects.ts`（枠の分類、`projectListText`、Load の対象）、`views/ProjectsView.tsx`、`header/SubTimeline.tsx`・`core/timeline.ts`（単発の行、印の登録・ドラッグ・メニュー）、`main.ts`（表示名・コマンド名）。View の種類の ID は変えない
- ADR-0231 の「出す Project」「Load の対象」と、`projectListText` の書式（2026-11-30 の Copy as list）を置換する。ADR-0231 を「一部置換: 0273」にする
- 文書: `.kit/harness/docs/product/surfaces/task-projects.md`（Planner に書き直す）、`view-selector.md`・`surfaces/README.md`・`jobs/task-review-week.md`（名前）、`.kit/changes/` に 1 件
- 移行なし（保存する項目を足さない。View の種類の ID も変えない）
- 開いている PR #268（Timeline の期間のつまみの当たり判定）と、同じ部品（`TimelineChart`）に触れる。先にマージされたら取り込んでから実装する
