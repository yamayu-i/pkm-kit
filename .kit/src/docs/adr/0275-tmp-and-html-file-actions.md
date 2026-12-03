# ADR-0275: Temporary files の一覧と HTML の View で、ファイルの改名とパスのコピーをする

- 状態: 承認
- 日付: 2026-12-03

## 背景

[Issue #275](https://github.com/yamayu-i/pkm-kit/issues/275)。Temporary files の一覧（[ADR-0045](0045-tmp-list-view.md)）は、行から開く・消すしかできない。書き出したファイルの名前を変えるにはファイル一覧で `tmp/` を探す必要があり、パス（Vault からのパス、OS の絶対パス）を AI や他のアプリに渡すためにコピーする手段もない。

pkm-html の View（[ADR-0037](0037-html-viewer.md)）で開いた HTML は、Markdown と違って題を押しても改名できず、名前を変える手段が見つからなかった。

## 決定

### 1. 操作

次の 3 つを、ファイルのメニューの項目として 1 か所（`shared/src/file-menu.ts`）に置き、pkm-template と pkm-html の両方から使う。判定は `shared/src/file-actions.ts`（純粋な関数）。

- **Rename…**: 名前を入れるダイアログを出す。初期値は今のファイル名（拡張子を含む）で、拡張子の前までを選んだ状態にする。拡張子も変えられる。入れるたびに検査し、だめなら理由を出してボタンを止める（空、`\ / : * ? " < > | # ^ [ ]`、`.` で始まる、すでにある名前）。同じフォルダの中だけで名前を変え、フォルダはまたがない。改名は `app.fileManager.renameFile`
- **Copy vault path**: Vault ルートからのパスをコピーする
- **Copy absolute path**: OS の絶対パスをコピーする。PC だけ（公開の API で絶対パスを返すのは PC のアダプターだけ）。スマホでは項目を出さない

コピーは識別子のコピー（[ADR-0264](0264-copy-identifier.md)）と同じ扱い（Notice で「… をコピーしました」、失敗したら理由）。

### 2. Temporary files の一覧

- 行の右端の Delete のボタンを、「…」（`more-horizontal`）のボタンに替える。押すとメニューに Rename…・Copy vault path・Copy absolute path、区切り、Delete（警告の色）を出す。Notes の Folders の「…」と同じ見た目
- Delete は今までどおり確認のダイアログの後に消す

### 3. HTML の View

- タブの「…」（More options）とタブの見出しのメニューに、区切りの後で同じ 3 つを足す（`HtmlView.onPaneMenu`）

## 理由

- **「…」にまとめる**: 行の操作が増えても行が混まない。押し間違いで消すことも減る
- **2 つのプラグインで 1 つの実装を使う**: 判定とダイアログを二重に持たない。shared はすでに両方が使っている
- **同じフォルダの中だけ**: 一覧の目的は名前を整えること。動かすにはフォルダを作る・選ぶ操作が要り、`tmp/` では必要が薄い
- **絶対パスを PC だけにする**: スマホで取れるのは公開されていない API で、端末の外で使う場面もない

## 却下した案

- **一覧の行に Rename・Copy のボタンを並べる**: 行が混み、狭いペインで入らない
- **名前に `/` を入れて `tmp/` の中のフォルダへ動かす**: フォルダを作る処理と、`tmp/` の外へ出さない検査が要る。必要になったら考える
- **拡張子を固定する**: 書き出したファイルの拡張子を直したい場面がある（`.htm` → `.html` など）
- **HTML の View の題を押して改名できるようにする**: Obsidian の内部の振る舞いに頼ることになる。メニューなら公開の API（`onPaneMenu`）で足りる

## 影響

- shared: `file-actions.ts`（判定）と `file-menu.ts`（メニューとダイアログ）を足す。テストは判定の純粋な関数
- pkm-template: Temporary files の行の操作を「…」のメニューにする。使わなくなった Delete のボタンの CSS を消す
- pkm-html: View のメニューに 3 つを足す。バンドルのテストの擬似の obsidian に、使うクラスを足す
- 子の Vault: プラグインの更新だけで、子のものは変えない（移行なし）。`.kit/changes/` に書く
- 実機で確かめること: PC とスマホでの改名とコピー、開いているファイルを改名したときのタブの表示、HTML の View の「…」に Obsidian の標準の項目と重なりがないか
