# ADR（Architecture Decision Records）

自作プラグインとそのデータ配置について、決めたことと理由を残す。

- 1 決定 = 1 ファイル。`NNNN-短い名前.md`
- 番号は、その変更の GitHub Issue の番号（4 桁のゼロ埋め）。ADR を書く前に Issue を作る。1 つの Issue に ADR は 1 つ。ハーネスの ADR（`.kit/harness/docs/adr/`）と共通なので、並行する PR でも重ならない（[ハーネスの ADR-0056](../../../harness/docs/adr/0056-conflict-free-numbering.md)）。0038 までは、このディレクトリだけの連番
- 状態: `提案`（未確定）→ `承認` → 必要なら `廃止` / `置換（ADR-NNNN）` / `一部置換（ADR-NNNN）`
- 承認済みの ADR は書き換えない。決定を変えるときは新しい ADR を作り、古い方の状態を `置換` にする（状態の行は書き換えてよい）
- 書式は [template.md](template.md)

## 一覧

各 ADR の見出しと `- 状態:` の行から `node .claude/scripts/adr-index.mjs --write` で作る。手で書かない（`verify.mjs` が検査する）。

<!-- adr-index:start -->
| ADR | 状態 | 内容 |
|---|---|---|
| [0001](0001-task-plugin.md) | 承認 | タスク管理を自作プラグイン vault-task として作る |
| [0002](0002-frontmatter-as-source-of-truth.md) | 承認（一部置換: 0032, 0135） | issue の正本は md の frontmatter。派生値は保存しない |
| [0003](0003-issue-id.md) | 承認 | issue の ID は `i-N` の連番 |
| [0004](0004-worklog-storage.md) | 承認 | worklog は端末別・月別の jsonl |
| [0005](0005-effort-proration.md) | 承認 | 実績工数は重複を按分して都度計算する |
| [0006](0006-status-inbox-someday.md) | 承認（一部置換: 0032, 0148） | status の定義、Inbox と Someday |
| [0007](0007-labels-and-members.md) | 承認（一部置換: 0024, 0035） | label の定義ファイルと、委任先（member） |
| [0008](0008-ui-preact.md) | 承認（一部置換: 0077） | UI は Preact。issue 画面は CodeMirror の widget |
| [0009](0009-views.md) | 承認（一部置換: 0018, 0021, 0024, 0030, 0032, 0033, 0034, 0135, 0150, 0152, 0212） | View の一覧と各 View の振る舞い |
| [0010](0010-routine.md) | 承認 | 繰り返しタスク（routine, `r-N`） |
| [0011](0011-quick-capture.md) | 承認 | ショートカットでの issue 一括登録 |
| [0012](0012-issue-screen.md) | 承認（一部置換: 0034, 0077, 0135） | issue 画面の構成と、親子関係の編集 |
| [0013](0013-design-system.md) | 一部置換（ADR-0016） | UI のデザインは Material 3 を参考にし、ルールを docs/design.md に残す |
| [0014](0014-daily-board.md) | 承認（グループの並べ方は [ADR-0015](0015-board-layout-simplified.md)、ボードの状態の保存先は [ADR-0020](0020-board-oplog.md)、「今日の予定」の段階とカードの置き場所は [ADR-0034](0034-duration-input-auto-board-sticky-groups.md) で置換。一部置換: 0137, 0189） | DailyTaskView と task board の保存形式・細部 |
| [0015](0015-board-layout-simplified.md) | 承認（一部置換: 0137） | task board のグループの並べ方を簡単にし、カードの ID を外す |
| [0016](0016-design-under-control.md) | 承認 | デザインを管理下に置く（トークンの一元化、Obsidian の外観の固定、検査） |
| [0017](0017-date-input.md) | 承認（一部置換: 0078, 0228） | 日付の入力は自作のカレンダーと、短い書き方の入力欄にする |
| [0018](0018-list-edit-routine-screen.md) | 承認（一部置換: 0021, 0032, 0077, 0152, 0183） | リストからの issue 編集、routine 画面、Do Today / Do Tomorrow |
| [0019](0019-soften-theme.md) | 承認 | 目に優しくするため、ニュートラルな面と文字の色を抑える |
| [0020](0020-board-oplog.md) | 承認 | ボードの状態を端末別の操作ログに置く |
| [0021](0021-routine-effort-and-sidebar.md) | 承認（一部置換: 0024, 0033, 0260） | routine 画面の total / average と左サイドバーのナビゲーション View |
| [0022](0022-template-plugin.md) | 承認（一部補足: 0023、一部置換: 0061） | テンプレートからのノート作成を自作プラグイン vault-template として作る |
| [0023](0023-template-id-and-daily.md) | 承認 | テンプレートの ID 採番と、今日のデイリーノートを開くコマンド |
| [0024](0024-label-manager.md) | 承認 | label を編集する画面（Labels） |
| [0025](0025-mcp-and-task-coach.md) | 承認（一部置換: 0189） | MCP サーバーによるタスク参照・編集とタスクコーチ |
| [0026](0026-note-views.md) | 承認（一部置換: 0027, 0033, 0035, 0077, 0238。一部補足: 0213） | 主要なノートの一覧 View とノートの View(ヘッダー)を vault-template に足す |
| [0027](0027-hide-properties-english-labels.md) | 承認（一部置換: 0238） | 専用ヘッダーのある type は Properties 欄を隠し、ラベルを英語にする |
| [0028](0028-auto-updated.md) | 承認（一部置換: ハーネスの ADR-0009。規則を 2 か所に持つ部分。[ADR-0038](0038-tmp-folder.md)。対象から除くフォルダ） | コミット時に変更ノートの updated を自動付与する |
| [0029](0029-ribbon-plugin.md) | 承認（一部置換: 0262） | デイリーノートと Daily のリボンを、軽量なプラグイン vault-ribbon にまとめる |
| [0030](0030-organize-schedule-calendar.md) | 承認（ADR-0009 の Organize の「右: 予定を入れる」を一部置換。一部置換: 0078, 0148, 0152） | Organize の予定入れを、複数日を選べるカレンダーにする |
| [0031](0031-status-quick-change.md) | 承認（一部置換: 0032, 0137, 0183。ADR-0009 のカードの status の変え方と、ADR-0014 の task board のカードの並べ方を一部置換） | ボードからの status の 1 クリック変更、status のアイコン、取り消し、status の記録 |
| [0032](0032-action-names-soft-deadline-board-delegate.md) | 承認（ADR-0002 と ADR-0006 の `mid_due` の名前、ADR-0009 / ADR-0014 / ADR-0018 のアクション名、ADR-0031 のカードの status メニューを一部置換。一部置換: 0152, 0183） | 日付のアクション名の整理、mid_due の改名（soft_deadline）、ボードからの delegated |
| [0033](0033-list-pane.md) | 承認 | 一覧の View を左の固定ペインに、そこから開くノートを右のノートペインに出す |
| [0034](0034-duration-input-auto-board-sticky-groups.md) | 承認（ADR-0012 の estimated の入力と換算、ADR-0009 / ADR-0014 の DailyTaskView の「今日の予定」の段階、ADR-0014 のカードの置き場所を一部置換。一部置換: 0137, 0152, 0247） | estimated の単位入力と 1d = 24h、今日の予定の自動のボード入り、カードの置き場所の記憶 |
| [0035](0035-member-view-and-fields.md) | 承認（一部置換: 0077） | member の項目（name / nickname / alias）と、member の専用 View |
| [0036](0036-member-labels-and-list-sort.md) | 承認 | member の label と、Members の一覧の絞り込み・並べ替え |
| [0037](0037-html-viewer.md) | 承認 | Vault の中の HTML を、新しいプラグイン vault-html で読み取り専用で表示する |
| [0038](0038-tmp-folder.md) | 承認 | git で管理しない一時ファイルの置き場 tmp/ を作り、temporary/ は使わない |
| [0044](0044-html-standalone-export.md) | 承認 | Vault の中の HTML を、トークンと画像を埋め込んだ 1 ファイルにして tmp/ に書き出す |
| [0045](0045-tmp-list-view.md) | 承認 | tmp/ のファイルの一覧 View を pkm-template に足し、一覧から開く・消す |
| [0058](0058-pkm-plugin-names.md) | 承認 | 自作プラグインの名前を vault-* から pkm-* にする |
| [0060](0060-snippet-slash-insert.md) | 承認（一部置換: 0094） | 行頭の / でスニペットを挿入する |
| [0061](0061-fixed-template-config.md) | 承認 | テンプレートの設定を上流で固定し、設定タブと子の template/config.json をなくす |
| [0064](0064-drawio-diagrams.md) | 置換（ADR-0111） | Draw.io の図を、編集用 XML を内包した SVG（asset/*.drawio.svg）として持ち、pkm-drawio で表示・コピー・編集・書き出しする |
| [0065](0065-date-prompt.md) | 承認 | テンプレートとスニペットで、ダイアログから日付を選んで入れる |
| [0067](0067-inline-template.md) | 承認 | 行頭か空白の後の @ で、インラインテンプレートを行の中に挿入する |
| [0070](0070-pkm-updates.md) | 承認（一部置換: [ADR-0089](0089-git-auto-sync.md)。Git の pull と push のボタンを「Git: Sync」の 1 つにした） | 一覧 View の前回からの変更を新しいプラグイン pkm-updates の 1 ページで見て、リボンのボタンを pkm-ribbon にまとめる |
| [0072](0072-view-selector.md) | 承認 | Cmd+K で一覧の View を探して開くダイアログを、新しいプラグイン pkm-view-selector にする |
| [0075](0075-running-timer-status-bar.md) | 承認 | 記録中のタイマーを、PC のステータスバーに出す |
| [0076](0076-ui-language.md) | 承認 | 自作プラグインの UI の言語を英語に寄せ、読ませる文だけ日本語にする |
| [0077](0077-task-header-dom-mount.md) | 一部置換（ADR-0165） | issue / routine / member のヘッダーを、ノートのヘッダーと同じ DOM の差し込みにする |
| [0078](0078-simple-month-calendar.md) | 承認（ADR-0017・ADR-0030 のカレンダーの見た目と、ADR-0017 の入力の表を一部置換。一部置換: 0228） | 月のカレンダーを 1 つの部品にしてシンプルにし、すべての日付の選択で入力とカレンダーを使えるようにする |
| [0085](0085-drawio-cli-build-render.md) | 置換（ADR-0111） | Claude Code が図を作る・直せるように、CLI に build / render / inspect を足し、描画を XML から自前で作る |
| [0089](0089-git-auto-sync.md) | 承認 | PKM Git は自動で同期し、Git のコミットは共有の区切りだけで作る |
| [0094](0094-snippet-command.md) | 承認（一部置換: 0111, 0194） | スニペットからコマンドを実行し、行頭の /drawio で新しい図とその参照を作る |
| [0102](0102-diagram-three-methods.md) | 承認（一部置換: 0111） | AI が描く図を Mermaid / D2 / SVG の 3 方式にし、デザイン規約・PNG のコピーと保存・大きい図の拡大を共通にする |
| [0103](0103-git-conflict-records.md) | 承認 | PKM Git は、中身から分からない衝突を記録に残し、共通祖先が複数あっても変更を黙って戻さない |
| [0106](0106-git-shallow-clone.md) | 承認 | PKM Git の clone は最新の版だけを取る（shallow clone） |
| [0110](0110-git-resolve-and-history.md) | 承認 | PKM Git で、衝突を Obsidian の中で解き、ファイルの前の版に戻せるようにする |
| [0111](0111-remove-drawio.md) | 承認 | Draw.io 関連をすべて除き、既存の .drawio.svg は普通の SVG の図として扱う |
| [0114](0114-board-manual-order.md) | 承認（一部置換: 0137） | task board のグループの中でカードを手で並べ替える |
| [0117](0117-slides.md) | 承認 | スライドを slide/ に HTML で作り、共通の閲覧機能をビルドで入れ、デザインは規約とパターンのスキルで決める |
| [0120](0120-slide-list-view-and-patterns.md) | 承認（一部置換: 0124） | スライドのプラグイン pkm-slide の一覧の View でフォルダを作ってデッキを動かし、パターンを増やす |
| [0121](0121-vault-theme.md) | 承認（一部置換: 0125, 0129） | 子の Vault ごとに基本の色を変えられるようにする |
| [0124](0124-slide-list-tree.md) | 承認 | Slides の一覧を、フォルダを展開する木とデッキの行にする |
| [0125](0125-slide-vault-primary.md) | 承認（一部置換: 0129） | 子の基本の色の primary を、スライドの既定の primary にする |
| [0128](0128-markdown-view.md) | 承認 | ノートの表示を自作プラグイン pkm-markdown で整える（インラインコードのコピー、本文のタグを文字に、見出しと箇条書き） |
| [0129](0129-vault-theme-follow-primary.md) | 承認 | 基本の色の primary に、選んだものの面・primary の上の文字・HTML の閲覧画面・Mermaid を追従させる |
| [0132](0132-slide-notes-editor.md) | 承認 | スライドの発表者ノートを pkm-slide で編集し、プラグインの中でビルドし直す |
| [0135](0135-sub-issues-in-issue-file.md) | 承認（一部置換: 0152, 0190） | issue の親子関係を廃止し、issue の md の中にサブイシューを持つ |
| [0137](0137-board-lanes-and-sub-issue-cards.md) | 承認（一部置換: 0150, 0152, 0184, 0255） | task board のグループを廃止し、status とタイマーで決まる 1 列の欄とサブイシューのカードにする |
| [0142](0142-sub-issues-in-issue-screen.md) | 一部置換（ADR-0165, ADR-0179, ADR-0181, ADR-0190） | 親の issue 画面でサブイシューを見る・作る・並べる |
| [0143](0143-sub-issue-timeline.md) | 承認（一部置換: 0190, 0231, 0255） | サブイシューのガントチャート（Timeline） |
| [0148](0148-inbox-clarified.md) | 承認（一部置換: 0189, 0210） | Inbox は日付ではなく clarified（整理済み）で決める |
| [0150](0150-daily-engage-steps.md) | 承認（一部置換: 0184, 0189, 0190, 0203, 0262） | DailyTaskView を GTD の Engage に合わせ、段階を整理して Next から選べるようにする |
| [0152](0152-calendar-and-tickler.md) | 承認（一部置換: 0189, 0203, 0210） | scheduled を Calendar（その日にやる）に絞り、Tickler を別の項目にする |
| [0154](0154-tasks-now-dialog.md) | 承認（一部置換: 0184） | リボンの「Tasks Now」ダイアログ |
| [0156](0156-pkm-mcp.md) | 承認 | MCP を PKM 全体に広げ、子での利用ログを貯める |
| [0158](0158-sub-issues-in-body.md) | 承認（一部置換: 0161, 0190, 0197, 0239） | 本文のサブ領域をアコーディオンに描き、その場で編集する |
| [0161](0161-sub-issue-cards-in-body.md) | 一部置換（ADR-0165, ADR-0197, ADR-0239） | サブの項目だけをカードにし、本文は issue 本体の Live Preview で直接編集する |
| [0163](0163-timeline-edit-dependencies.md) | 承認 | Timeline で依存（depends_on）を引く・消す |
| [0165](0165-issue-screen-pick-and-reading.md) | 承認（一部置換: 0203） | issue の本文表示を下部に集約し、Pick の後にタイマーを出す |
| [0167](0167-markdown-view-parity.md) | 承認 | 通常の改行を残し、本文の余白を両モードに適用する |
| [0179](0179-sub-note-out-of-dialog-and-toggle-scroll.md) | 承認 | サブの編集ダイアログから Note を外し、開閉でスクロール位置を保つ |
| [0181](0181-sub-done-to-bottom-and-hidden.md) | 承認（一部置換: 0197） | 終わったサブを md の末尾へ送り、本文では押すまで隠す |
| [0183](0183-status-transition-rules.md) | 承認（一部置換: 0189, 0190, 0203） | status の遷移表を規則として固定し、遷移に沿ったボタンを 1 つ置く |
| [0184](0184-pick-in-progress-and-watch-lane.md) | 承認（一部置換: 0183, 0203） | Pick に in-progress を含め、ボードの Waiting の欄を Watch に差し替える |
| [0186](0186-issue-presets.md) | 承認（一部置換: 0231） | issue のプリセット（サブイシューの一覧と本文）を md で持ち、issue 画面から呼び出す |
| [0189](0189-gtd-inbox-and-optional-close.md) | 承認 | 「Inbox に戻す」を GTD に合わせて絞り、ボードの締めを記録だけにする |
| [0190](0190-sub-end-as-due.md) | 承認（一部置換: 0210） | サブイシューの期限を end にまとめ、deadline と soft_deadline をなくす |
| [0193](0193-worklog-quick-edit.md) | 承認（一部置換: 0228） | ボードと Tasks Now から、記録の開始・終了を短い書き方で直す |
| [0194](0194-at-link-insert-and-inline-chips.md) | 承認 | @ で issue・ノートなどを探してリンクを入れ、本文のリンクをインラインビューで描く |
| [0197](0197-one-open-sub-not-saved.md) | 承認 | issue 画面で開けるサブを 1 つだけにし、開閉の状態を保存しない |
| [0203](0203-pick-and-start-follow-next.md) | 承認（一部置換: 0210） | issue 画面の Pick と Start を Next に沿わせ、Calendar とサブを同時に持たせない |
| [0206](0206-closing-view-and-routine-category.md) | 承認（一部置換: 0234, 0240） | ボードの締めを Closing の画面にし、routine に category・並び・積み残しを足す |
| [0210](0210-gtd-list-badge-and-project-rules.md) | 承認 | issue 画面に GTD の分類を読み取り専用で出し、Project のサブの期間と Tickler の規則を決める |
| [0212](0212-organize-inbox-and-revisit-only.md) | 承認（一部置換: 0262） | Organize に出す Someday を revisit を迎えたものに絞り、Someday の見直しを週次レビューに移す |
| [0213](0213-note-list-folders.md) | 承認 | Notes の一覧に、note/ のフォルダの木の表示を足す |
| [0226](0226-closing-date-across-midnight.md) | 承認 | 締めの日付を Close board で決め、夜中の 0 時から決めた時刻までは前日を締める |
| [0228](0228-date-time-input-language.md) | 承認 | 日付・時刻・期間の入力を 1 つの書き方（入力言語）にまとめる |
| [0230](0230-input-language-help.md) | 提案 | 入力言語の書き方を、入力欄の横の ? から開く説明画面で見せる |
| [0231](0231-projects-timeline-and-load.md) | 承認（一部置換: 0255, 0273） | Project を横断するタイムライン（Projects）と、見積もりの入れやすさ・負荷の見通し |
| [0234](0234-routine-missed-carry.md) | 承認 | 積み残したら今日やる routine を、今日のボードに持ち越す（missed: carry） |
| [0238](0238-note-header-inline-edit.md) | 承認 | note・source・wiki のヘッダーで、表示している項目をその場で編集する |
| [0239](0239-sub-card-title-edit-button.md) | 承認 | 本文のサブのカードの題は、題の横の編集アイコンボタンでその場で直す |
| [0240](0240-routine-step-buttons-and-done-fold.md) | 承認 | routine の遷移ボタンを closed / canceled の 2 つにし、片付いた routine をたたむ |
| [0244](0244-bulk-cancel-sub-issues.md) | 承認 | issue 画面のサブを一括でキャンセルし、日付を消す |
| [0245](0245-sub-period-pair-and-range-dialog.md) | 承認（一部置換: 0255） | サブの期間は start と end を必ずそろえ、1 つのダイアログで選ぶ |
| [0247](0247-zero-estimate-and-delegated.md) | 承認（ADR-0034 の「0 以下は受け付けない」を一部置換） | estimated の 0 の入力と、delegated を未見積もりに数えないこと |
| [0249](0249-attach-local-file.md) | 承認 | @file と /file で、ローカルのファイルを asset/ に置いてリンク・埋め込みを入れる |
| [0251](0251-quote-paste-and-copy.md) | 承認 | 引用の中への複数行の貼り付けと、引用・コールアウトのコピーボタン（pkm-markdown） |
| [0253](0253-html-open-in-browser.md) | 承認 | スライド以外の HTML も OS のブラウザで開けるようにする（pkm-html） |
| [0255](0255-calendar-lane-and-sub-calendar-or-period.md) | 承認 | 今日の Calendar をボードの最上部の欄に出し、サブの Calendar と期間を両立させない |
| [0258](0258-asset-picker-with-preview.md) | 承認 | /asset と @asset で、asset/ にあるファイルをプレビューしながら選んで入れる |
| [0260](0260-shortcuts-note.md) | 承認 | Tasks サイドバーをやめ、View へのボタンと自由なリンクを持つショートカットノートをリボンから開く |
| [0262](0262-daily-plan-once-and-next-in-organize.md) | 承認 | Today の段取りを朝 1 回にし、日中は Organize から Next を選べるようにする |
| [0264](0264-copy-identifier.md) | 承認 | 独自のヘッダーを持つノートに、AI に渡せる識別子をコピーするボタンとコマンドを置く |
| [0271](0271-daily-share-copy.md) | 承認 | デイリーノートの振り返りとタスクの要約を、共有用の平文でコピーする |
| [0273](0273-planner-next-and-calendar.md) | 承認 | Projects を Planner にし、Next の Project と単発の issue を Next と Calendar の枠で計画する |
| [0275](0275-tmp-and-html-file-actions.md) | 承認 | Temporary files の一覧と HTML の View で、ファイルの改名とパスのコピーをする |
<!-- adr-index:end -->
