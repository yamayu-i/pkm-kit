## 変更の要約

- AI（Claude Code など）にそのまま渡せる識別子を、ボタンやコマンドでコピーできるようにした（ADR-0264）
  - issue・routine・member・preset: ID（`i-12` など）。ヘッダー右上の created / updated の行の右端に、小さなコピーのボタンを置いた（pkm-task）
  - サブイシュー: 合成キー（`i-12#k3f9a2`）。行の「More actions」のメニューに `Copy identifier` を足した（pkm-task）
  - それ以外のノート（note・daily・source・wiki のページなど）: Vault ルートからのパス。ヘッダーのタイトルの行に、小さなコピーのボタンを置いた（pkm-template）
- コマンド「Copy identifier of current note」を足した。開いている md の識別子をコピーする（pkm-template）

子への影響: 移行なし。モバイルでも、ボタンを押すと Notice に「〜をコピーしました」が出ることを確かめる
