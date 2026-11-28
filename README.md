# 高校智体 · 前端开发交接包（前后端分离版）

本目录仅包含**前端静态源码 + 本地联调代理脚本 + 已上线后端接口契约**。
后端（Python/FastAPI/AI 模型/数据库）已统一部署在测试服务器 `http://42.193.122.115:8000`，**无需在本地配置 Python 依赖、YOLO 模型或数据库**。

---

## 一、1 分钟本地启动与联调

1. 确保本机有任意版本 Python 3（仅用标准库，无需 `pip install`）：
   ```bash
   python dev_server.py
   ```
2. 浏览器访问：`http://127.0.0.1:8080`
   - 所有静态文件直接从本目录 `./static/` 读取（禁用了缓存，改完直接 `F5` 生效）；
   - 所有 `/api/*` 请求自动代理到线上测试环境 `http://42.193.122.115:8000`（登录态 Cookie 自动透传）。
3. 联调体验账号（线上测试环境）：
   - 教师端与学生端体验账号密码请向项目负责人私聊获取（为保障测试环境安全，不在公开仓库明文存放）。

---

## 二、目录结构与核心文件说明

```
frontend/
├── dev_server.py                 # 本地静态服务 + /api/* 代理脚本
├── FRONTEND_HANDOFF.md           # 本文档（接口契约与开发规范）
└── static/                       # 前端静态源码（所有改动只在这里进行）
    ├── index.html                # 主页面与弹窗结构
    ├── css-v2/bundle.css         # 唯一样式表（@layer 分层）
    ├── app.js                    # 核心交互、班级/作业/报告渲染
    ├── multisport.js             # 多项目选择、过程性评价、成绩单打印
    └── attendance.js             # 班级请假审批、点名考勤模块（重点改动文件）
```

---

## 三、本次课堂端 4 项功能改造清单 & 已上线后端 API 契约

以下 4 项对应的**后端数据库字段与 API 已全部开发完成并部署上线**，前端直接对接即可：

### 任务 1：新建班级支持「周几 + 第几节」→ 自动生成班名 & 教师周课表

- **创建班级**：`POST /api/classes`
  - 请求体（`name` 可留空，留空时后端会自动按 `学期 + 课程类型 + 项目 + 周几节次` 拼接；前端也可以在下拉变化时实时预填到输入框供教师微调）：
    ```json
    {
      "name": "",
      "sport": "basketball",
      "course_type": "public_pe",
      "term": "2026 秋季",
      "weekday": 3,
      "period": "3-4节"
    }
    ```
  - 响应新增字段：
    ```json
    {
      "id": "...",
      "name": "2026 秋季 公体篮球 周三 3-4节",
      "role": "teacher",
      "invite_code": "...",
      "sport": "basketball",
      "course_type": "public_pe",
      "term": "2026 秋季",
      "weekday": 3,
      "period": "3-4节",
      "schedule_label": "周三 3-4节"
    }
    ```
- **获取班级列表**：`GET /api/classes`
  - 每条班级记录均已返回 `term`、`weekday`（`1`–`7` 或 `null`）、`period`（如 `"3-4节"`）、`schedule_label`（如 `"周三 3-4节"`）。
- **前端改造点**：
  1. 新建班级弹窗增加「上课星期（周一至周日）」「节次（1-2节 / 3-4节 / 5-6节 / 7-8节 / 晚训）」下拉框；
  2. 切换课程类型 / 项目 / 星期 / 节次时自动生成建议班级名（仍允许教师手动改）；
  3. 教师工作台增加「周课表」视图（按 `weekday` × `period` 展示，点击课表格子直接进入对应班级）。

---

### 任务 2：布置作业 / 考试自动带出班级学期（免手动输入）

- **布置作业 / 考试**：`POST /api/classes/{class_id}/exams`
  - 后端已支持：`term` 传空字符串或不传时，**自动继承当前班级的 `term`**（老班级无 `term` 时自动兜底当前学期）。
- **前端改造点**：
  - 布置作业 / 考试弹窗不再要求老师手填「学期」，改为自动读取当前班级的 `term` 只读展示（或折叠为默认当前学期）。

---

### 任务 3 & 4：公体课 vs 校队点名分流 + 全班名单短按/长按交互 + 已批假条自动联动

- **拉取某日点名名单与状态**：`GET /api/classes/{class_id}/rollcalls?date=YYYY-MM-DD`
  - 新增/升级响应字段：
    ```json
    {
      "term": "2026 秋季",
      "session_date": "2026-11-28",
      "course_type": "public_pe",
      "supports_lepao_credit": false,
      "classroom": {
        "id": "...",
        "name": "2026 秋季 公体篮球 周三 3-4节",
        "sport": "basketball",
        "course_type": "public_pe",
        "term": "2026 秋季",
        "weekday": 3,
        "period": "3-4节",
        "schedule_label": "周三 3-4节"
      },
      "statuses": {
        "present": "出勤",
        "late": "迟到",
        "early_leave": "早退",
        "excused": "请假",
        "absent": "旷课"
      },
      "members": [
        {
          "user_id": "u_001",
          "username": "pe_student2",
          "has_approved_leave": true,
          "approved_leave": {
            "leave_id": "...",
            "leave_type": "sick",
            "leave_type_label": "病假",
            "start_date": "2026-11-27",
            "end_date": "2026-11-29",
            "reason": "发烧校医院就诊"
          },
          "default_status": "excused"
        }
      ],
      "rollcalls": [
        {
          "id": "...",
          "session_title": "2026-11-28 课堂点名",
          "session_date": "2026-11-28",
          "total_marked": 30,
          "present_count": 27,
          "late_count": 1,
          "early_leave_count": 1,
          "excused_count": 1,
          "absent_count": 0
        }
      ]
    }
    ```
- **提交点名记录**：`POST /api/classes/{class_id}/rollcalls`
  - 请求体：
    ```json
    {
      "session_title": "",
      "session_date": "2026-11-28",
      "lepao_credit_runs": 0,
      "bonus_points": 0,
      "entries": [
        { "user_id": "u_001", "status": "excused" },
        { "user_id": "u_002", "status": "present" },
        { "user_id": "u_003", "status": "early_leave" }
      ]
    }
    ```
  - **后端规则说明**：
    - `status` 合法值：`present`（出勤）、`late`（迟到）、`early_leave`（早退）、`excused`（请假）、`absent`（旷课）；
    - 当 `supports_lepao_credit == false`（普通公体课 / 专项课）时：`session_title` 可不填（后端自动生成 `"YYYY-MM-DD 课堂点名"`），且后端会强制锁定 `lepao_credit_runs = 0`、`bonus_points = 0`，普通课程教师不会误改学生乐跑抵扣；
    - 当 `supports_lepao_credit == true`（校队 / 社团）时：保留乐跑抵扣次数（`0–5`）与过程加分（`0–10`）。
- **前端改造点（主要在 `static/attendance.js` 和 `static/css-v2/bundle.css`）**：
  1. 根据 `supports_lepao_credit` 分流界面：普通公体课隐藏「训练主题」「抵扣乐跑」「过程加分」输入框，直接显示「课堂考勤点名」全班名单；仅校队/社团班级显示抵扣项；
  2. 切换点名日期时重新请求 `GET /api/classes/{class_id}/rollcalls?date=<所选日期>`，依据 `default_status` 与 `has_approved_leave` 自动将当天假条已批通过的学生默认标为「请假」（并显示假条类型徽标，支持查看请假事由）；
  3. 交互体验：**短按**学生卡片一键切为「出勤（到了）」，**长按**（桌面端同时兼容右键/辅助小按钮，方便电脑操作）弹出「迟到 / 旷课 / 早退 / 请假」4 项菜单。

---

## 四、前端代码与样式合入规范（必读）

为避免合入主线时破坏现有自动化测试与页面布局，请务必遵守以下 3 条底线：

1. **禁止在 `static/css-v2/bundle.css` 中新增任何 `!important`**（主线自动化测试会严格校验 `!important` 数量，新增会导致合入失败）；
2. **保留原有 DOM `id` 与全局挂载点**（例如 `#pe-rules-form`、`#pe-print-report-btn`、`#class-leaves-list`、`#rc-form`、`#pe-leave-form`、`#pe-retro-banner`、`window.renderClassGovernance`）；
3. 改动完成后，仅将修改过的 `static/` 下对应文件（如 `attendance.js`、`app.js`、`index.html`、`css-v2/bundle.css`）打包发回即可，由架构侧统一跑通自动化测试后合入上线。
