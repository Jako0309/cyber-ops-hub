# SIEM/SOC MVP 人机互动 Demo 脚本（60–90 秒）

## 前置
- 本地运行：`npm run dev`，浏览器打开 `/dashboard`。
- 确保右侧 **SOC Copilot** 面板可见（Dashboard / Alerts 页均有）。

---

## 演示步骤

### 1. Simulate → 弹提示（约 10s）
- **操作**：在 Dashboard 右上角点击 **「Simulate activity」**。
- **预期**：约 4 秒后出现可关闭提示条：「Detected 1 new alert(s) (0 critical)」，右侧有 **「Investigate now」** 和 **「Dismiss」**。
- **操作**：点击 **「Investigate now」**。
- **预期**：跳转到 Alerts 页，列表中有新告警。

### 2. 点 Investigate → Copilot 解释 + 证据 + 建议（约 25s）
- **操作**：在 Alerts 列表中找到任意一条告警，点击该告警卡片上的 **「Investigate」** 按钮（不要只点卡片打开 Drawer）。
- **预期**：右侧 **SOC Copilot** 面板自动生成：
  - **Explain**：1–2 段自然语言总结（优先级、来源、源 IP、规则等）。
  - **Evidence**：3 条可点击证据（如 Source IP、Related logs、Asset），点击任一条可跳转到 Logs 并带对应过滤。
  - **Next actions**：3 条建议（含 P1/P2/P3、confidence），每条旁有一键按钮（Acknowledge / Open logs / Assign to me / Suppress / Mark False Positive）。
- **操作**：展开 **「Why this?」**。
- **预期**：展示规则名、时间范围、相关日志条数等依据。
- **操作**：点击 **「Regenerate」**。
- **预期**：Explain / Evidence / Next actions 文案刷新（模板随机组合）。

### 3. 一键执行 + Toast + Undo（约 20s）
- **操作**：在 Copilot 的 **Next actions** 中点击任一一键按钮（例如 **「Acknowledge」** 或 **「Assign to me」**）。
- **预期**：告警状态/负责人更新，列表与顶部计数刷新；左下角出现 **Toast**：「Alert acknowledged」或「Assigned to SOC ANALYST」，右侧有 **「Undo」**。
- **操作**：在约 5 秒内点击 **「Undo」**。
- **预期**：该告警恢复为操作前状态，Toast 消失，列表与计数再次更新。

### 4. Guided Triage（约 25s）
- **操作**：在 Alerts 页 **Filters & Selection** 区域点击 **「Guided Triage」**。
- **预期**：打开 3-step 弹窗，顶部有进度条（Step 1 高亮）。
- **Step 1**：从下拉框选择一条告警（或保持当前已选），点击 **「Next」**。
- **Step 2**：回答/查看 2–3 个关键问题：
  - 「是否为关键资产？」勾选 Yes/No；
  - 「同 IP 在 1h 内重复触发？」系统自动检测并显示 Yes/No；
  - 「是否存在相似历史？」系统自动检测并显示 Yes/No。  
  点击 **「Get recommendation」**。
- **Step 3**：查看推荐处置方案（含理由），点击 **「Acknowledge」** / **「Assign to me」** / **「Resolve」** / **「False Positive」** 任一一键执行。
- **预期**：执行后弹窗关闭，列表与计数更新；若该操作会触发 Toast，则同样支持 **Undo**（5 秒内）。

### 5. 收尾（可选，约 10s）
- **操作**：回到 Dashboard，再次点击 **「Stop Simulate」** 停止模拟；或点击任意 KPI/饼图/资产/威胁组织，验证跳转到 Alerts 并带筛选。
- **操作**：在 Dashboard 的 **Top Attacked Assets** 或 **Active Threat Actors** 上 **hover**。
- **预期**：有「View related alerts」提示（title）及轻微高亮（ring），点击后跳转 Alerts 并带对应 asset/search 筛选。

---

## 时间分配建议
| 环节 | 时间 |
|------|------|
| Simulate + 提示 + Investigate now | ~10s |
| Investigate + Copilot（Explain/Evidence/Next + Why + Regenerate） | ~25s |
| 一键执行 + Toast + Undo | ~20s |
| Guided Triage（3 步 + 执行） | ~25s |
| 收尾（可选） | ~10s |
| **合计** | **约 60–90s** |

---

## 注意事项
- Copilot 文案为规则/模板生成，无外部 LLM；刷新 **Regenerate** 会得到不同组合。
- 所有计数与列表均来自统一 store（`/api/mock/*`），操作后 Dashboard / Alerts 会一致更新。
- Undo 仅在 Toast 出现后约 5 秒内有效，过期后 Toast 自动消失且不可撤销。
