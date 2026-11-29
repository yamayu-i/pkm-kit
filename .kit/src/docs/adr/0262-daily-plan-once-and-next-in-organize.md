# ADR-0262: Today の段取りを朝 1 回にし、日中は Organize から Next を選べるようにする

- 状態: 承認
- 日付: 2026-11-29

## 背景

#262。

- Today（DailyTaskView。[ADR-0150](0150-daily-engage-steps.md)）は Calendar → Pick → Board の段階を、件数のある最初の段階から始める（`currentStep`）。「Next」で飛ばした記録（`passed`）は画面の状態だけで、View を開き直すと消える。件数が 0 になって Board に着いたときは飛ばしたことにならない。そのため、日中に Inbox を整理して Next が 1 件増えると Pick に、期限を付けると Calendar に引き戻される。日中に件数が増えるのは、ほとんどが自分の操作か別の端末からの同期で、日付が変わらなければ期限切れ（Overdue）も Missed も増えない
- 毎日のボードを朝に Pick で作る方式は、GTD の原則（その場で Next から選ぶ。日ごとのリストを作らない）とは違う。ボードで工数と持ち越しを測るために、意図して混ぜている（Personal Kanban などの、その日の作業を絞る流儀）。この方式では Next が目に入るのが 1 日 1 回になり、朝の Pick のあとに整理した Next は翌朝まで見えない
- Organize（[ADR-0212](0212-organize-inbox-and-revisit-only.md)）は日中のスキマ時間に開く画面だが、リボンに入口がない（[ADR-0029](0029-ribbon-plugin.md)）。Inbox が溜まっていることも、Next をしばらく見ていないことも、開くまで分からない
- Calendar の段階を飛ばすと、期限切れはその日一日見えない
- 表示が重複している
  - Due soon（`cautionIssues`）は整理の状態を問わず期限が 3 日以内の issue をすべて拾うので、Next のものは Pick にも出る
  - Calendar の段階の中でも、deadline と soft deadline の両方が当たる issue は 2 つの表に、期限も Calendar の日も過ぎた issue は Overdue と Missed の両方に出る

## 決定

### 段階は Calendar → Pick の 2 つにし、Board は段取りのあとに移る画面にする

- 段階表示は Calendar・Pick の 2 つにする。Board は段階表示から外し、Closing（[ADR-0206](0206-closing-view-and-routine-category.md)）と同じく段階の外の画面にする
- Pick の「Next」（最後の段階なので文言は `Done`）を押すと Board に移り、今日のボードを**段取り済み**にする
- 段取り済みの日は、Today を開くと Board から始まる。Board の見出しの `Plan` から Calendar・Pick に戻れる（段階表示も出す）。戻っても段取り済みは消さない。`Plan` には、Calendar の段階に件数があるあいだ赤い点を付ける
- 段取り済みでない日は、これまでどおり件数のある最初の段階から始める。Calendar も Pick も 0 件なら Board を開き、段取り済みにする
- 締めの猶予の間（0 時から `closingGraceHour` の時刻まで。[ADR-0226](0226-closing-date-across-midnight.md)）は、段取り済みでなくても Board から始める（夜中に作業を続けたときに、新しい日の段取りを始めない）。ボードの日付は ADR-0226 のとおり暦の今日のまま
- `passed` は残す（段取りの途中で飛ばした段階）。`currentStep` は「段取り済みなら Board、そうでなければ今までどおり」にする

### 段取り済みの記録

- ボードの操作ログ（[ADR-0020](0020-board-oplog.md)）に操作 `{ op: "plan" }` を足す。その日のボードに 1 件でもあれば段取り済み。端末をまたいで同期されるので、PC で段取りした日はスマホでも Board から始まる
- 取り消しの操作は持たない（`Plan` で段階に戻れるので要らない）
- `BoardState` に `planned: boolean` を足す。検査（`lint`）と MCP のボードの読み取りも `plan` を受け付ける。MCP は `planned` を返す

### Calendar の段階は「過ぎたもの」だけにし、1 つの対象は 1 行にする

- Calendar の段階に出すのは、期限切れ（deadline・soft deadline・サブの end）と Missed（Calendar の日を過ぎたもの。routine の Missed の節は今のまま）だけにする。Due soon は Pick に移す（下）
- issue とサブは、理由が複数あっても 1 行にまとめる。理由を印で並べる（`Overdue`・`Soft overdue`・`Missed`）。deadline と soft deadline の表は分けない。並びはいちばん古い日付の順
- 行の操作は、当たっている理由の操作を合わせたもの。Add to today's board（主）、期限があれば Change Deadline / Change Soft Deadline、Missed なら Move date・Back to Next・Close、どれにも Tickler・Someday・Cancel・行の編集
- 段階の件数は行の数（同じ issue を 2 回数えない）

### Pick と Organize に、同じ Next の一覧をチェックボックスで出す

- Next の一覧を 1 つの部品にして、Today の Pick と Organize の両方で使う
- 一覧に出すのは、Next の issue と Next のサブ（ADR-0150・0203 の条件）。**今日のボードに載っているものも出す**（チェック済み）。サブを持つ親を行にしない・親の見出しの下にサブをまとめる・並び順・「Projects without a next action」は今までどおり
- 行の先頭のチェックボックスが、今日のボードに載っているかを表す
  - 入れる: 今日のボードに載せる（`add`）。日付は書かない
  - 外す: 今日のボードから外す（`remove`。同じ日に自動で載せ直さない規則はそのまま）
  - その日に worklog があるもの、in-progress のものは外せない（チェックボックスを押せなくし、理由を `title` で出す）
- 今の Pick は、行の先頭のチェックボックスで選んでまとめて操作する（Add to board・Tickler・Someday・Cancel）。この選ぶためのチェックボックスを、ボードに載っているかのチェックボックスに置き換える。1 行に 2 つのチェックボックスを並べない
  - Add to board はなくす（チェックボックスで載せる）
  - Tickler・Someday・Cancel は、行ごとの「…」のメニューに移す（1 件ずつ）。まとめて操作したいときは Issues の一覧を使う
- 期限切れか期限が近い（3 日以内）行には印を付ける（`Overdue`・`Due soon`。soft deadline とサブの end も同じ）。並びは今までどおり priority → deadline → 見直しが古い順なので、表は分けない
- Calendar の段階で期限切れを飛ばしても、Next なら Pick に印付きで出る。段階の役割が違う（Calendar は決め直す、Pick は選ぶ）ので、これは重複として扱わない

### Pick の末尾の「Next でないもの」

- Due soon のうち Next でないものは、次のとおり扱う

  | Due soon のうち | 扱い |
  |---|---|
  | Next（ボードにある・ないとも） | Next の一覧に印付きで出る |
  | Project（サブを持つ親） | 親の見出しに印を付ける |
  | Inbox、Tickler で隠れているもの | 下の節に出す |
  | waiting / delegated | ボードの Watch の欄で見張る（[ADR-0184](0184-pick-in-progress-and-watch-lane.md)）。Pick には出さない |
  | Calendar の日が先にあるもの | やる日が決まっているので出さない |

- Pick の末尾に、小さい節「Not next yet」を置く。期限が 3 日以内の Inbox と Tickler の issue（とサブ）を、理由（`Inbox`・`Tickler`）を添えて出す。期限切れのものは Calendar の段階にあるので出さない
- 操作は `To Next`（`clarified` にし、`tickler` を消す。Organize の Next と同じ書き込み）と、issue を開くことだけ。Next になった行は上の一覧に移る
- この節は Organize の一覧には出さない（Organize には Inbox のカードがあるので）
- Pick の段階の件数は、Next の一覧のうちボードにないものと、この節の行の数

### Organize

- カード（Inbox と revisit を迎えた Someday）が空になったら、空の画面に Next の一覧（上の部品）を出す。開いた時点で空のときも同じ。カードが残っているあいだは出さない（Organize を空にできる場所に保つ。ADR-0212）。Organize の件数は今までどおりカードの数
- カードの操作に `Next + Today` を足す（ボタンだけ。スワイプには割り当てない。サブを持つ issue（Project）は行動ではないので押せない）。Next と同じ書き込みのあと、今日のボードに載せる。Tickler を消し、`reviewed` を今日にするのも Next と同じ。1 つ前に戻す操作は、両方を取り消す

### Next を見た時刻

- Next の一覧（Pick か Organize の空の画面）を表示したら、その時刻を端末ごとの設定 `lastNextViewedAt` に書く（`data.json`。Tasks Now の `lastOrganizedAt` と同じ扱い。[ADR-0154](0154-tasks-now-dialog.md)）。書くのは、一覧が画面に出て、Obsidian の窓が前面にあるときだけ。1 分に 1 回までにする
- 設定「Next を見ていないと知らせるまでの時間（時）」を足す。端末ごと、既定は 5

### リボン

- ボタンの表（`BUTTONS`）の Open Today の後に `Open Organize`（`inbox`）を足す。押すと Organize を開く
- バッジに色を持たせる。`getRibbonBadge` は、今の数（`number | null`）に加えて `{ count: number | null; tone: "error" | "warning" }` を返せるようにする。数だけを返すプラグインは今までどおり（色は今のバッジのまま）。色はデザイントークンの `error`・`warning` の名前で付ける
- Open Organize のバッジ
  - 赤（`error`）: Organize のカードの数（`organizeQueue`）。1 件以上なら数を出す
  - 黄（`warning`）: カードが 0 件で、Next が 1 件以上あり、`lastNextViewedAt` から設定の時間以上たっている（記録がないときも）。数を出さず点だけにする
  - 赤があれば赤だけを出す
- Open Today のバッジ: Calendar の段階の行の数（期限切れと Missed。routine の Missed を含む）があれば、赤で数を出す。段取り済みかどうかによらない
- 数が変わったら、今までどおり `BADGE_CHANGED_EVENT` で知らせる。黄は時間で変わるので、pkm-task は 1 分ごとに確かめて、変わったときだけ知らせる

## 理由

- 日中に段階の件数が増えるのは自分の操作の結果で、それに画面を奪われる理由はない。段取りを 1 日 1 回の儀式にすれば、朝は Calendar（GTD の毎日のカレンダーの確認）と Pick、日中は Board（実行）と分かれる
- 段取り済みを画面の状態ではなく操作ログに置くのは、開き直し・再読み込み・端末の切り替えで消えないようにするため。ボードは日ごとなので、日が変われば自然に新しい段取りが始まる
- Board を段階から外すのは、段階は「片付けて進むもの」、Board は「一日いる場所」で、性質が違うから。Closing もすでに段階の外にある
- 日中に Next を見る場所を Organize にするのは、日中に開く画面であり、GTD の整理 → 実行の流れにも合うため。空の画面に限るのは、ADR-0212 の「空にできる場所」を崩さないため。整理を終えたあとに選ぶ、という順になる
- チェックボックスにすると、朝も日中も同じ操作で、今日のボードに何が載っているかも一覧で分かる。外せる範囲を着手前に限るのは、worklog とボードが食い違わないようにするため
- 期限切れを知らせる仕組みを段階の外（リボン）に置くのは、Board に固定すると、Calendar を飛ばした日に期限切れが見えなくなるため。片付ける場所は Calendar の段階に残す。期限切れと Missed は日付が変わったときにしか増えず、決め直す作業が要るので、朝にまとめるのが合う
- Due soon を Pick に移すのは、決めることがなく、選ぶときの手がかりになる情報だから。行の印にすれば重複しない。Inbox と Tickler は Next の一覧に出ないので、末尾の節で拾う（今は「期限は Tickler があっても Today に出る」と決めており、それを保つ）
- 黄のバッジの時刻を端末ごとにするのは、Tasks Now の `lastOrganizedAt` と同じ仕組みで足り、新しい同期の形式が要らないから

## 却下した案

- **段取り済みを端末の中だけに記録する（localStorage・`data.json`）**: 作るのは簡単だが、端末ごとに朝の段取りをやり直すことになる
- **今日のボードの中身から段取り済みかを推し量る**: 今日が Calendar の日のものは自動で載るので、手で段取りしたかを見分けられない
- **日ごとに選ばず、GTD どおりその場で Next から選ぶ**: 状況（コンテキスト）で絞れない仕事（ほとんどが PC の上）では Next の一覧が長いままで、選ぶ負担が大きい。ボードで工数と持ち越しを測る価値もなくなる
- **Organize のカードの下に Next の一覧を常に出す**: Organize が空にならなくなり、決める作業と選ぶ作業が 1 つの画面に混ざる
- **Board に Next の一覧を常に出す**: いちばん目に触れるが、実行の画面に選ぶ候補がいつも見えていると集中が途切れる
- **日中に増えた Calendar の件数を Board の上の 1 行で知らせる**: リボンの Open Today のバッジと Board の `Plan` の点で足りる
- **Due soon を Pick の中の表として持ち込む**: Next のものが一覧と表の両方に出る
- **Due soon の Inbox と Tickler を Today から消し、Organize のカードに期限を出す**: Tickler を付けたものは日付まで見えなくなり、「期限は Tickler があっても Today に出る」と食い違う
- **黄のバッジの時刻を同期する**: 新しい記録の形式が要る。端末ごとで困ったら、ボードの操作ログに載せる形に変える

## 影響

- pkm-task
  - `core/daily.ts`（`currentStep`、Calendar の行のまとめ、Pick の印と「Not next yet」）、`core/board.ts`・`core/board-log.ts`（`plan`・`planned`）、`core/lint.ts`、`views/DailyView.tsx`（段階、Board への移動、`Plan`）、Organize の View（空の画面、`Next + Today`）、Next の一覧の部品（新設）、設定（`lastNextViewedAt`、知らせるまでの時間）、`getRibbonBadge`、MCP のボードの読み取り、`styles.css`、`preview/fixture.tsx`、テスト（stepper・daily・board-log）
- pkm-ribbon: `BUTTONS` に Open Organize、バッジの色（`core/buttons.ts`・描画・styles）
- 子のデータの形: ボードの操作ログに `plan` が増える。移行は要らない。この版より前の pkm-task と `lint` は `plan` の行を読めない操作として問題に出すので、端末をそろえて更新する（`.kit/changes/` に書く）
- 文書: `docs/design.md`（部品の表）、プロダクトの文書（`surfaces/task-today.md`・`task-organize.md`・`ribbon.md`・`task-board.md`、`jobs/task-plan-day.md`・`task-organize.md`、概念の Tickler・deadline）、`.kit/changes/`
- 一部置換: ADR-0150（段階、Calendar の表、Pick の操作）、ADR-0212（Organize の空の画面）、ADR-0029（リボンのボタンの表とバッジ）
