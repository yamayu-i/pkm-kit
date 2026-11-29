# ADR-0264: 独自のヘッダーを持つノートに、AI に渡せる識別子をコピーするボタンとコマンドを置く

- 状態: 承認
- 日付: 2026-11-29

## 背景

[Issue #264](https://github.com/yamayu-i/pkm-kit/issues/264)。Claude Code などの AI に「このノート」「このサブイシュー」を指して頼むとき、ID やパスを自分で調べて打つ必要がある。pkm-task（issue・routine・member・preset。[ADR-0012](0012-issue-screen.md) ほか）と pkm-template（note・daily・source・wiki のページ。[ADR-0026](0026-note-views.md)）は独自のヘッダーを出しているので、そこから AI がそのまま使える文字列をコピーできるようにする。

AI が Vault のものを指すときに受け取る引数は、すでに決まっている。

- タスク管理のデータ: MCP の `task_` の群は ID（`i-12`、`r-3`、`m-2`、`p-1`）と、サブイシューの合成キー（`i-12#k3f9a2`。[ADR-0135](0135-sub-issues-in-issue-file.md)）で指す
- それ以外のノート: MCP の `note_get` などと、ファイルを直接読む道具は、Vault ルートからのパス（`.md` まで）で指す

## 決定

### 1. 識別子

識別子は「AI がその種類を扱う道具に、そのまま渡せる文字列」とする。新しい ID は作らず、frontmatter にも項目を足さない。

| 対象 | 識別子 | 例 |
|---|---|---|
| issue / routine / member / preset | frontmatter の `id` | `i-12` |
| サブイシュー | 合成キー | `i-12#k3f9a2` |
| それ以外のノート（note・daily・source・wiki のページ・型のないものも含む） | Vault ルートからのパス（`.md` まで） | `wiki/llm-wiki.md` |

- コピーするのは識別子だけ（前後に説明や記号を付けない）。貼った先で人が「`i-12` を進めて」のように文に混ぜて使う
- `id` を読めない issue などは、パスで代える
- 判定の規則は 1 か所（`shared/src/identifier.ts`）に置き、pkm-task と pkm-template の両方から使う（パッケージ間の依存は作らない。shared はすでに両方が使っている）

### 2. 置き場所（邪魔にならないこと）

画面の項目は増やさず、既存の控えめな場所に、文字のない小さなアイコン（`copy`）のボタンを 1 つ足す。押すと識別子をクリップボードに入れ、Notice で「`i-12` をコピーしました」と出す。ツールチップは `Copy identifier (i-12)`。

- pkm-task の issue・routine・member・preset のヘッダー: 右上の `created … updated …` の行（`.vt-meta`）の右端。色と大きさはその行の文字に合わせる
- サブイシュー: 行には足さず、既存の「More actions」のメニューに `Copy identifier` を足す（`Edit` の下）
- pkm-template のノートのヘッダー: タイトルの行の末尾（題の編集のボタンの後ろ。daily は 7 枠の左）。既存のアイコンボタン（`.vt-tpl-icon-button`。弱い文字の色で、ホバーで濃くなる）を使う。ホバーのない端末でも常に出す
- コマンド「Copy identifier of current note」（pkm-template）: 開いている Markdown のノートの識別子をコピーする。ヘッダーの有無に関わらず、どの md でも使える。ホットキーは既定で割り当てない（使う人が決める）

### 3. 共通

- クリップボードへの書き込みは `navigator.clipboard.writeText`。失敗したら Notice で理由を出す（pkm-markdown のコピーボタンと同じ扱い）
- モバイルでも動かす
- ボタンの見た目は [デザインルール](../design.md) とトークンに従う

## 理由

- 識別子を「AI の道具の引数」と一致させると、貼ったものを AI が言い換えなしに使える。タスク管理は `task_` の群だけで読み書きする規約（子の `vault-conventions.md`）なので、issue にパスではなく ID を渡すのが正しい道筋になる
- ノートは Vault ルートからのパスが Vault の中で一意で、MCP にもファイルの道具にも、Markdown のリンクにもそのまま使える。title は一意でなく、変わる
- 既存のメタの行とメニューに寄せると、見た目の情報量がほとんど増えない。サブイシューの行はすでにボタンが多いので、メニューにする
- コマンドがあれば、ヘッダーを出さない画面やキーボードだけの操作でも使える

## 却下した案

- **すべての種類でパスにする**: 1 つの規則で済むが、タスク管理を `task_` の群で扱う規約と合わず、サブイシューはパスでは指せない
- **ID とパスの両方をコピーする（`i-12 (issue/i-12.md)` など）**: AI には分かりやすいが、文に混ぜにくく、道具の引数として貼るときに削る手間が出る
- **Obsidian の URI（`obsidian://open?...`）やリンク（`[題](issue/i-12.md)`）をコピーする**: 人が開くための形で、AI の道具の引数ではない。リンクのコピーは本体の機能にもある
- **識別子を常に文字で表示する**: issue は題の横にすでに ID のバッジがあり、ノートのパスは長い。表示を増やさず、ツールチップと Notice で見せる
- **新しいプラグインにする / pkm-task から pkm-template を呼ぶ**: 小さい機能のためにプラグインやパッケージ間の依存を増やさない

## 影響

- 変更: `.kit/src/packages/shared/src/identifier.ts`（新規）、pkm-task の `header/IssueHeader.tsx`・`RoutineHeader.tsx`・`MemberHeader.tsx`・`PresetHeader.tsx`・`SubIssues.tsx`・`styles.css`、pkm-template の `obsidian/NoteHeader.tsx`・`main.ts`・`styles.css`、テスト、ビルドの成果物
- 依存の追加なし。子の Vault の移行なし（プラグインの更新だけ）。`.kit/changes/` に 1 件書く
- セキュリティ: クリップボードに書くだけで、読まない。外部に通信しない
