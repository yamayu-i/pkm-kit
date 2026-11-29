# ADR-0260: Tasks サイドバーをやめ、View へのボタンと自由なリンクを持つショートカットノートをリボンから開く

- 状態: 承認
- 日付: 2026-11-29

## 背景

- Tasks サイドバー（`pkm-task-sidebar`。ADR-0021）は左サイドバーに常駐し、Capture issues のボタン、記録中のタイマー、各 View への移動と件数を出している。実際にはあまり使われていない。PC では Cmd+K のダイアログ（pkm-view-selector。ADR-0072）で View を探して開いている
- サイドバーの役割の多くは、ほかの場所でもできるようになった。Capture issues と Tasks Now（記録中のタスクと停止。ADR-0154）はリボンにある
- スマホにはホットキーがないので、Cmd+K の代わりになる入口が要る。コマンドパレットから「Find and open a View」を探すのは手数が多い
- View だけでなく、よく開くノートや issue にもすぐ移りたい。入口の並びは人によって違う

## 決定

### 1. Tasks サイドバーを削除する

- pkm-task から View `pkm-task-sidebar`、コマンド `open-sidebar`、起動時に左サイドバーに開く処理、`SidebarView` と `sidebarCounts` を消す
- 端末のレイアウト（`.obsidian/workspace.json`、`workspace-mobile.json`。git で管理しない）に残ったサイドバーのタブは、pkm-task が起動時（`onLayoutReady`）に閉じる。登録のない View のタブを種類で見つけられるかは実装で確かめる
- ステータスバー（ADR-0075）で 2 件以上が記録中のとき、押すとサイドバーではなく Tasks Now のダイアログを開く
- 件数は、ほかの場所には移さない。件数を見るには入口を開く必要があり、常に見える場所ではなくなる。Cmd+K のダイアログにも件数はなく、それで困っていない

### 2. ショートカットノート

- Vault ルートの `shortcuts.md` を、1 つだけのショートカットノートにする。パスは固定で、設定は持たない
- 新しい type `shortcuts` を使う。テンプレート `.kit/templates/file/shortcuts.md` を足し、`.kit/templates/config.json` では `enabled: false`（テンプレートの選択肢に出さない）にする。type の一覧（`.claude/docs/vault-conventions.md`）にも足す
- 本文は普通の Markdown。ノートや issue へのリンクを自由に書き、ショートカットとして使う。`@issue` などのリンクの挿入とチップの表示（ADR-0194）もそのまま使える
- テンプレートの本文には、リンクを書く場所だと分かる短い説明だけを置く

### 3. ヘッダーのボタン（pkm-view-selector）

- type が `shortcuts` のノートを開くと、pkm-view-selector がページの一番上にヘッダーを差し込む（差し込みの仕組みは shared の header-mount。ADR-0077）。編集（ソース / Live Preview）とリーディングの両方に出す
- ヘッダーには、タイトルと、各 View を開くボタンを出す。ボタンの候補は Cmd+K のダイアログと同じ集め方（`collectViews`）で、実行時のコマンドの登録から集める。View を足したプラグインは、これまでどおり `open-<名前>` のコマンドを登録するだけでボタンにも載る
- ボタンはプラグインごとのまとまりに分け、まとまりに見出しを付ける（Tasks、Notes、Updates、Slides）。並びは `SOURCE_PLUGINS` の順、その中はコマンドの登録順。ボタンはアイコンと名前で、押すとコマンドを ID で実行する（一覧ペインに開く。ADR-0033）
- 有効でないプラグインのまとまりは出さない。候補が 1 つもないときは、その旨を 1 行出す
- pkm-template は type `shortcuts` のノートにヘッダーを出さない（task の type と同じく除く）。Properties 欄は CSS で隠す

### 4. リボン

- pkm-template にコマンド「Open shortcuts」（`pkm-template:open-shortcuts`、アイコン `layout-grid`）を足す。`shortcuts.md` をノートペインに開く。なければテンプレートから作ってから開く（`created` と `updated` を入れる）。今日のデイリーノートを開くコマンドと同じく、テンプレートの展開は pkm-template が持つ。ヘッダーを描くのは pkm-view-selector で、どちらも相手を import しない
- pkm-ribbon の並びの表（`core/buttons.ts`）に、このコマンドのボタンを足す。位置は先頭（今日のデイリーノートの前）

### 5. 子への影響

- 子のファイルを変えないので、移行は付けない。`shortcuts.md` は、子が初めてリボンのボタンを押したときに作られる
- 子から見える変更なので、`.kit/changes/` に書く
- 今の体験の正本（`.kit/harness/docs/product/`）を書き換える: `surfaces/task-sidebar.md` を消して `surfaces/shortcuts.md` を足し、ステータスバー・リボン・一覧ペイン・場面（jobs）のサイドバーへの言及を直す。体験定義書（pkm-guide）も生成し直す

## 理由

- サイドバーの役割はリボン（Capture issues、Tasks Now）と Cmd+K で足りていて、使われていない常駐の View は左サイドバーの幅を取るだけになっている
- ノートにすれば、自由な入口を本文に書くだけで足せる。設定画面やリンクの編集 UI を作らずに済み、端末間でも git で同期される
- ボタンを Cmd+K と同じ集め方で作れば、View の一覧を 2 か所で持たない。pkm-view-selector は「View を探して開く入口」の役割のままで、ショートカットノートはその入口がもう 1 つ増えるだけ
- パスを固定すれば、リボンのボタンが開くノートが端末ごとにずれない

## 却下した案

- **Tasks サイドバーを残し、自由なリンクを足す**: 左サイドバーに常駐させても使われていない。リンクの編集 UI も要る
- **ボタンに件数を出す（今のサイドバーと同じ）**: 件数を見るにはノートを開く必要があり、常に見える場所ではない。Cmd+K で件数なしで困っていない。要るとわかったら足す
- **ショートカットを pkm-ribbon に置く**: pkm-ribbon の役割はリボンのボタンを並べることで、ノートのヘッダーを描くのは役割の外になる
- **pkm-template がヘッダーを描く**: pkm-template が pkm-task や pkm-updates の View を知ることになる（ADR-0029、ADR-0072 で避けた依存）。集め方を pkm-view-selector と二重に持つことにもなる
- **type を持たず、パス（`shortcuts.md`）だけでショートカットノートと見なす**: type は役割を表す決まり（ADR-0007）で、ほかの仕組み（ヘッダー、一覧、検査）も type で判断している
- **パスを設定で選べるようにする**: 設定項目が増え、端末ごとに違う値になりうる。固定で困る場面がない
- **一覧ペイン（左）に開く**: サイドバーの代わりのように置けるが、ボタンで View を開くとショートカットノートが置き換わる

## 影響

- ADR-0021 のうち「左サイドバーのナビゲーション View」を置き換える
- ADR-0072 の候補から Tasks サイドバーがなくなる
- ADR-0075 のステータスバーを押したときの開き先が、2 件以上のとき Tasks Now になる
- ADR-0029 のリボンの並びに「Open shortcuts」が加わる
- type の一覧に `shortcuts` が加わる
