# 週に一度、溜まったものと止まったものを見直す

- 端末: PC / AI 経由
- 望む成果: [1](../strategy.md#望む成果)、[2](../strategy.md#望む成果)

## ジョブ

週の区切りに、止まっている issue と何度も持ち越している issue、溜まった Inbox、Someday を見直したい。計画が現実からずれたままにならないように。

## 今の流れ

1. AI と行うときは、task-coach の週次の手順で、停滞（in-progress なのに作業がない、waiting・delegated の放置）と持ち越し常連、見積もりのずれを見る（[MCP と task-coach](../surfaces/task-mcp.md)）
2. 分ける・Someday にする・期限を変えるなどを決め、[Issues](../surfaces/task-issues.md) や [issue 画面](../surfaces/task-issue-screen.md) で直す
3. Inbox は [Organize](../surfaces/task-organize.md) で片付ける
4. [Planner](../surfaces/task-planner.md) で、Next の Project と単発の issue の期限と週ごとの負荷（Load）を見て、使える時間を超えた週の棒・Calendar の日・soft deadline をずらす。「Estimate」の印のある近いうちのサブに S・M・L を入れる（[ADR-0231](../../../../src/docs/adr/0231-projects-timeline-and-load.md)、[ADR-0273](../../../../src/docs/adr/0273-planner-next-and-calendar.md)）
5. [Someday](../surfaces/task-someday.md) の一覧を reviewed が古い順に見て、続けるものは Back to Inbox、日付を決めるものは Tickler、やめるものは Cancel、残すものは Reviewed にする（[ADR-0212](../../../../src/docs/adr/0212-organize-inbox-and-revisit-only.md)）

## 関わる概念

[status](../concepts/task-status.md)、[task board](../concepts/task-board.md)、[estimated](../concepts/task-estimate.md)、[Someday](../concepts/task-someday.md)

## うまくいっている兆し

- 持ち越し常連と停滞の件数が、見直しの後に減る

## 知られている困りごと

まだない。

## 始める条件

週の issue・board・worklog を参照できること。

## 期待する結果と、つまずいたとき

停滞や持ち越し、見積もりの差から次の行動を決められること。数字がおかしい場合は元の worklog と同時記録を確認する。
