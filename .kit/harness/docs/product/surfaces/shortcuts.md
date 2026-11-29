# ショートカットノート

- 種類: 画面（Vault ルートの `shortcuts.md`）
- 開き方: リボンの「Open shortcuts」、コマンド「Open shortcuts」。[ノートペイン](layout-panes.md)に開く
- 場面: [朝の計画](../jobs/task-plan-day.md)、[作業しながら残す](../jobs/task-work.md)、[前に書いたノートを探す](../jobs/note-find.md)

## 今の振る舞い

1 枚のノートで、上に各 View を開くボタン、下に自由なリンクを置く。

- ヘッダー（pkm-view-selector が描く）: タイトルと、View を開くボタン。ボタンはプラグインごとのまとまり（Tasks、Notes、Updates、Slides）に分けて、ペインの幅に合わせて格子に並べる。候補は [Find and open a View](view-selector.md) と同じ。押した View は[一覧ペイン](layout-panes.md)に開く
- 本文: 普通の Markdown。よく開くノートや issue へのリンクを自由に書く。`@issue` や `@note` で探して入れられ、issue などへのリンクはチップで出る
- 件数は出さない
- Properties 欄は隠す。frontmatter はソースモードで直す

## 使う概念

[ノートの type](../concepts/note-type.md)

## 根拠

[ADR-0260](../../../../src/docs/adr/0260-shortcuts-note.md)、[ADR-0072](../../../../src/docs/adr/0072-view-selector.md)

## 入力と制約

パスは `shortcuts.md` に固定です。type が `shortcuts` のノートにだけヘッダーが出ます。ボタンは有効なプラグインの View を開くコマンドから集め、手で並べ替えられません。

## 操作と保存

ボタンは View を開くだけで、ノートを変えません。本文はふつうに編集し、保存もふつうのノートと同じです。ノートがないときにリボンのボタンを押すと、テンプレートから作って開きます（テンプレートの選択肢には出しません）。

## 失敗時と戻し方

ボタンのまとまりが足りないときは、そのプラグインが有効かを確かめます。ノートを消したら、もう一度リボンのボタンを押すとテンプレートから作り直します（書いたリンクは戻らないので、git の履歴から戻します）。

## 端末の違い

PC とスマホで同じノートを開きます。スマホでは Mod+K がないので、ここが View への入口になります。PC でも Mod+K と同じ View に移れます。
