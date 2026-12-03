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

---

---

---

---

---

---

## 五、2026-11-28 新增后端接口契约（按学期查历史 · 学生体测成绩 · 细分运动与新增动作）

以下 3 组后端接口已全部开发完成并部署至线上测试环境 `http://42.193.122.115:8000`（本地 `python dev_server.py` 自动代理可用）：

### 5.1 按学年/学期查询历史（学生端 & 教师端通用）

以下接口均已新增可选查询参数 `?term=<学期>`（如 `?term=2026秋季`），并在响应顶层统一返回 **`available_terms`**（按倒序排列的可选学期数组，直接用于前端顶部「学期切换下拉框」）：

- **`GET /api/classes?term=`**
  - 不传 `term` 返回全部班级；传 `term` 仅返回该学期班级。
  - 返回：`{ "term": "", "available_terms": ["2026秋季"], "classes": [...] }`
- **`GET /api/account/history?term=`**
  - 每条历史记录新增 `term` 字段；传 `term` 按学期过滤。
  - 返回：`{ "term": "", "available_terms": ["2026秋季"], "records": [...] }`
- **`GET /api/process-eval/my-summary?term=`**（学生个人过程性评价）
  - 响应新增 `available_terms`，并且内部的 AI 练习均分、作业打卡统计、手环乐跑与校队抵扣全部按所选 `term` 精确汇总。
- **`GET /api/classes/{class_id}/process-eval?term=`**（教师班级过程性评价总表）
  - 响应新增 `available_terms`。

---

### 5.2 学生个人体测成绩汇总接口（用于学生端主页「体测成绩」卡片）

- **`GET /api/fitness/my-records?term=`**（需登录）
  - 自动汇总当前登录学生在 5 项国家体测（引体向上、仰卧起坐、立定跳远、坐位体前屈、肺活量）的测试状态、最新成绩与最高国标单项分。
  - 响应示例：
    ```json
    {
      "username": "pe_student2",
      "term": "",
      "available_terms": ["2026秋季"],
      "tested_count": 1,
      "total_items": 5,
      "avg_national_score": 80.0,
      "avg_training_score": 86.0,
      "items": [
        {
          "action_id": "pull_up",
          "label": "引体向上",
          "tested": true,
          "attempt_count": 1,
          "best_national_score": 80.0,
          "best_training_score": 86.0,
          "latest": {
            "task_id": "...",
            "action": "pull_up",
            "action_label": "引体向上",
            "created_at": 1795870000.0,
            "term": "2026秋季",
            "overall_score": 86.0,
            "rep_summary": { "count": 15, "unit": "次" },
            "national_standard": { "score": 80, "level": "良好", "gender": "男", "grade_group": "大一大二" }
          }
        }
      ],
      "records": []
    }
    ```

---

### 5.3 运动目录重构、删掉操舞、体测单开一项与新增动作

- **`GET /api/sports`**
  - 已从目录中移除 **`aerobics`（操舞）**；
  - 响应新增分组字段，方便前端将「AI 动作分析」与「体测」拆成两个独立一级菜单：
    - `ai_sports`：仅含 8 大 AI 运动项目（不含体测）
    - `fitness`：单独返回体测对象（含 5 项国家体测）
    - `sports`：保留全量数组（兼容旧逻辑）
- **最新支持的运动与细分动作 ID 一览（全部可直接调用 `POST /api/analyze` 与 `POST /api/analyze-pose`）**：

| 运动 (`sport`) | 动作 (`action`) | 名称 | 说明 |
|---|---|---|---|
| `basketball` | `shooting` | 投篮（站姿） | 已有 |
| `basketball` | `layup` | **三步上篮** | 新增（初版启发式规则） |
| `football` | `juggling` | 颠球 | 已有 |
| `football` | `power_shot` | **抽射** | 新增（初版启发式规则） |
| `football` | `push_pass` | **推射** | 新增（初版启发式规则） |
| `volleyball` | `passing` | 垫球 / 连续颠球 | 已有 |
| `badminton` | `high_clear` | **高远球** | 独立拆出 |
| `badminton` | `serve` | **发球** | 独立拆出 |
| `table_tennis` | `forehand_drive` | **正手攻球** | 独立拆出 |
| `table_tennis` | `backhand_drive` | **反手攻球** | 独立拆出 |
| `tennis` | `forehand_drive` | 正手攻球 | 已有 |
| `wushu` | `taolu` | 套路练习 | 已有 |
| `yoga` | `sun_salutation` | **拜日式套路** | 瑜伽套路 1 |
| `yoga` | `balance_flow` | **平衡体式套路** | 瑜伽套路 2 |
| `yoga` | `stretch_flow` | **核心柔韧套路** | 瑜伽套路 3 |
| `fitness_test` | `pull_up` / `sit_up` / `standing_long_jump` / `sit_and_reach` / `vital_capacity` | 5 项国家体测 | 独立分组 `fitness` |

---

### 5.4 体测防代测：测试前 2 秒近景正脸核验 + 全程锁定单人防中途换人

1. **测试前近景正脸核验**：`POST /api/fitness/face-verify`（需登录，`multipart/form-data`）
   - 字段：
     - `frames`：1–3 张测试前 2 秒内采集的近景正脸图片（JPG/PNG，单张 ≤ 5 MB）
     - `action`（可选）：体测项目 ID，如 `pull_up`
   - 通过时返回（有效期 15 分钟，强绑定当前登录账号）：
     ```json
     {
       "verified": true,
       "verify_token": "...",
       "expires_in_seconds": 900,
       "face_count": 1,
       "face_ratio": 0.21,
       "clarity_score": 88.5,
       "snapshot_file": "face_xxxxxxxxxxxx.jpg",
       "mode": "pretest_closeup_plus_continuous_single_person",
       "notice": "已通过测试前 2 秒近景正脸核验并绑定本次账号，上传体测视频时附带 verify_token 即可联动全程防中途换人核验；正式进校后可对接教务底库扩展 1:1 实名比对。"
     }
     ```
   - 未通过时同样返回 HTTP 200，`{ "verified": false, "reason_code": "no_face_detected | multiple_faces | face_too_small | not_frontal_face | low_clarity | bad_lighting", "detail": "中文引导提示" }`，前端直接按 `detail` 引导重拍即可。
2. **上传体测视频时关联核验令牌**：`POST /api/analyze` 新增可选 Form 字段 **`face_verify_token`**
   - 即使学生未提前调 `face-verify` 接口，只要在体测视频**开头 2 秒正对镜头近景露脸再退后测试**，后端也会自动检出开场 2 秒正脸。
3. **体测报告自动附带 `identity_guard` 防换人核验结果**（全部 5 项体测统一返回）：
   ```json
   "identity_guard": {
     "status": "passed",
     "pretest_face_verified": true,
     "pretest_face_source": "pretest_api",
     "single_person_continuous": true,
     "in_frame_ratio": 0.96,
     "max_dropout_seconds": 0.12,
     "teleport_events": 0,
     "clothing_consistency": 0.89,
     "summary": "测试前近景正脸核验通过，测试全程单人连续在框（在框率 96%，最长离框 0.12 秒，未检出中途换人或剪辑跳变）。"
   }
   ```
4. **体测反复测自动取最高分**：`GET /api/fitness/my-records` 中每项 `items[*]` 已新增 **`best`** 对象（自动保留该项历史最高国标分/最高训练分的完整记录），前端可直接展示「最佳成绩」卡片。
5. **引体向上细粒度犯规核验 `foul_audit`**（随引体向上报告返回）：
   - `hand_released_terminated` / `terminated_time`：单手或双手松开单杠持续 ≥0.4 秒自动终止后续计数；
   - `jump_assisted_count` / `foot_touchdown_count`：蹬地跳拉借力自动剔除不计入有效次数，中途脚点地标出提示；
   - `initial_hang_image` / `grip_zoom_image` / `grip_status` / `grip_foul`：自动留存首次悬垂全身图与双腕握杠放大图供核对正反手（接入视觉模型判定首次为反手时自动置 0 分无效）。

---

### 5.5 账号绑定性别/年级防作弊 + 教师端班级体测查分/登分接口

1. **性别与年级绑定注册账号（防止男生选女生标准刷高分）**：
   - **`POST /api/account/register`**：请求 JSON 新增可选字段 **`gender`**（`"male"` / `"female"`，也兼容 `"男"` / `"女"`）与 **`grade_group`**（`"lower"` 大一大二 / `"upper"` 大三大四），注册时写入账号表并永久锁定。
   - **`GET /api/account/me`、`POST /api/account/login`、`POST /api/account/register`**：返回体均新增 **`gender`** 与 **`grade_group`** 字段。
   - **`POST /api/account/fitness-profile`**（老账号一次性补录）：若老学生账号尚未填写性别或年级，可调此接口补填一次并锁定；已锁定的字段学生自行修改会返回 HTTP `400` 拒绝（仅允许授课教师更正）。
   - **后端强制兜底**：学生调用 `POST /api/analyze` 或 `POST /api/analyze-pose` 提交 `sport=fitness_test` 时，后端**无视请求表单里的性别/年级参数，强制使用该学生账号绑定的 `gender` 与 `grade_group` 查国标表**。
   - **前端配合**：
     - 学生注册弹窗增加「性别（男/女）」「年级（大一大二 / 大三大四）」必填选择；
     - 体测上传页**彻底去掉**性别与年级下拉框（改为只读展示账号绑定信息，若老账号未完善则弹窗一次性补录）；
     - 教师端（`role === 'coach'`）**隐藏体测视频上传窗口**，在体测板块直接展示班级体测查分/登分表。
2. **教师端班级体测成绩总表 & 线下项目登分接口**：
   - **`GET /api/classes/{class_id}/fitness-records?term=`**（仅该班授课教师可访问）：
     - 汇总全班每个学生的账号 `gender`/`grade_group`、5 项 AI 体测自动取最高分（含 `identity_guard` 核验状态）、以及教师手工登记/复核的 8 项体测全表（5 项 AI + 3 项线下：`bmi`、`run_50m`、`endurance_run`）。
     - 响应字段：`class_id`、`class_name`、`term`、`available_terms`、`items_catalog`（8 项目录）、`students_count`、`rows`（含每生 `ai_items`、`manual_records`、`final_items`、`tested_count`、`avg_national_score`）。
   - **`PUT /api/classes/{class_id}/fitness-records/{user_id}`**（仅该班授课教师可操作）：
     - 请求 JSON：`{ "term": "2026秋季", "item_key": "run_50m", "raw_value": 7.1, "national_score": 85, "level": "良好", "note": "田径场实测", "gender": null, "grade_group": null }`
     - 若登记的是 5 项 AI 体测之一且只传 `raw_value` 不传 `national_score`，后端会根据该生锁定的性别与年级自动查《国家学生体质健康标准（2014）》换算单项分与等级；同时支持教师在登记表里顺手更正学生填错的 `gender` / `grade_group`。
   - **`GET /api/fitness/my-records?term=`**（学生端同步增强）：新增返回 `gender`、`grade_group`、`profile_locked` 与 `manual_records`（教师帮学生登记的 50 米、BMI、耐力跑等线下体测成绩也会同步显示在学生个人体测页）。

---

### 5.6 师生消息功能（私聊 + 班级群）正式接口（已上线）

完全按《师生消息功能：后端对接建议》协议实现并已部署上线，所有接口复用现有 Cookie / Bearer 登录鉴权，发送人与时间（北京时间 `YYYY-MM-DD HH:MM`）均由服务端生成，每次读写均实时校验班级成员身份（退班即刻收回访问权限）：

1. **`GET /api/messages/contacts`**
   - 返回：`{ "classes": [{ "class_id": "...", "class_name": "...", "role": "teacher|member", "members": [{ "user_id": "...", "name": "...", "role": "student|coach" }] }] }`
   - 权限隔离：学生仅返回同班授课教师；教师仅返回自己所带班级的学生。
2. **`GET /api/messages/conversations`**
   - 返回：`{ "conversations": [{ "id": "...", "type": "direct|group", "class_id": "...", "class_name": "...", "title": "...", "peer_user_id": "...|null", "peer_name": "...|null", "last_message": "...", "last_message_at": "2026-11-30 18:15", "unread_count": 0 }] }`
   - 按最新消息倒序排列，仅返回当前仍具成员资格的会话。
3. **`POST /api/messages/conversations`**
   - 请求：`{ "type": "direct|group", "class_id": "...", "user_id": "...|null" }`（群聊时 `user_id` 传 `null`）
   - 返回：`{ "conversation": { "id": "...", "type": "...", "title": "...", "last_message": "...", "unread_count": 0 } }`
   - 幂等复用：同一班级群、同一班级内同一对师生重复请求始终返回同一个 `conversation.id`，不产生副本；跨班或学生间私聊返回 `403`。
4. **`GET /api/messages/conversations/{conversation_id}/messages?limit=100&before_id=`**
   - 返回：`{ "conversation": {...}, "messages": [{ "id": 1, "sender_id": "...", "sender_name": "...", "content": "...", "created_at": "2026-11-30 18:15", "timestamp": 1796000000.0, "is_mine": true }], "has_more": false, "next_before_id": null }`
   - 按发送时间正序返回；默认拉取最新 100 条（上限 200），支持传 `before_id` 向上翻页加载更早历史；打开最新一页自动标记已读（清零 `unread_count`）。
5. **`POST /api/messages/conversations/{conversation_id}/messages`**
   - 请求：`{ "content": "..." }`（去首尾空白后须 1–2000 字，超长或为空返回 `400`）
   - 返回：`{ "status": "sent", "message": { "id": 2, "sender_id": "...", "sender_name": "...", "content": "...", "created_at": "2026-11-30 18:16", "is_mine": true } }`
6. **关于建议文档里待确认的 4 项约定**：
   - **分页**：`GET .../messages` 已原生支持 `?limit=100&before_id=<首条消息id>`，返回 `has_more` 与 `next_before_id`。
   - **未读状态**：服务端持久化 `message_reads`，`GET /api/messages/conversations` 已返回每个会话的 `unread_count`，进入会话加载消息时自动清零。
   - **历史保留期限**：消息随账号与班级长期保存在服务端持久化 SQLite 库（不随 24 小时视频清理任务删除）。
   - **群成员变动规则**：退班后即时生效，退班学生无法再读取或发送该班班级群及该班师生私聊（接口返回 `403` 且会话自动从列表隐藏）。
   - **工作台待办复核**：`GET /api/classes/{class_id}/exams` 已严格按当前登录 `user_id` 隔离 `my_submission`；`GET /api/classes/{class_id}/dashboard` 与 `POST /api/classes/{class_id}/exams` 均已就绪可用。

---

### 5.7 2026-12-02 PRD P0 后端全量接口（已上线）

以下接口已全部上线至 `http://42.193.122.115:8000`：

1. **体测满血版（完整 8 项国标总评 · 性别过滤 · 出画严判 · 免测 · DDL）**
   - `GET /api/fitness/my-records?term=`：自动按学生锁定性别过滤项目（男隐仰卧起坐/800米、女隐引体向上/1000米），每项 `attempts` 第一条恒为历史最佳成绩，附带官方 100 分加权 `national_total`（BMI 15% + 肺活量 15% + 50米 20% + 体前屈 10% + 跳远 10% + 引体/仰卧 10% + 耐力跑 20%）、`exempted` 免测状态与 `ddl_at`。
   - `POST /api/fitness/exemptions`（`multipart/form-data`：`diagnosis` + `application` + `reason` + `term`）、`GET /api/fitness/exemptions`、`PUT /api/fitness/exemptions/{id}/review`（审核通过即标记免测）。
   - `GET / PUT /api/fitness/settings`（配置学期体测 `ddl_at` 截止时间、`block_web_upload` 禁网页直传体测开关、`strict_out_of_frame` 头/手/脚出画严判开关）；`GET /api/fitness/admin/roster`（校管/教师查全量学生体测与免测名单）。
2. **账号完整档案 · 游客/毕业生身份 · 交换生学籍变更**
   - `GET / PUT /api/account/profile`（真实姓名、昵称、学校、学院、专业班级、学号、部门、年龄、电话、紧急联系人、身高体重及自动 BMI）；`POST /api/account/register` 同步支持传入上述字段与 `role: "guest"`（`guest_type: "visitor"|"graduate"|"merchant"`）。
   - `POST /api/account/teacher-cert`（教师上传工作证）、`POST /api/admin/teachers/{user_id}/verify`、`POST /api/admin/users/{user_id}/graduate`（毕业自动转为游客）。
   - `POST / GET /api/account/exchange-requests`、`PUT /api/admin/exchange-requests/{id}/review`（审核通过自动切换 `school_name`；入班自动校验同校限制）。
3. **运动抵扣升级（去“乐跑”化 + BMI 动态心率 + 连续心率校验）**
   - `POST /api/process-eval/workouts` 新增 `hr_continuous`、`max_hr_gap_seconds`（中断 >30 秒判无效）、`location`（指定运动地点）；自动按学生 BMI 个性化调整心率达标线；`GET /api/process-eval/my-summary` 新增中性字段 `exercise_offset`（保留 `lepao` 兼容）。
4. **考勤预请假 · 旷课补正 · 扣分配置**
   - `POST /api/classes/{class_id}/leaves` 新增 `is_pre_leave`、`proof_deadline`；`POST /api/attendance/leaves/{leave_id}/proof` 补传正式假条；假条获批后自动将该日期内已记「旷课」更正为「请假」；`GET /api/classes/{class_id}/attendance-summary` 与 `PUT /api/classes/{class_id}/attendance-rules` 支持按班自定义请假（默认 `-1`）/ 旷课（默认 `-5`）扣分。
5. **班级配置模板记忆 · 自定义评分表 · 协会分级权限 · 电子章证明 · Word/PDF 题库考试**
   - `GET /api/classes/{class_id}/qr-payload`（实时入班二维码载荷）；`PUT /api/classes/{class_id}/config`（教学周数默认 18 周、成绩构成与评分表同项目记忆复用）；`POST /api/classes/{class_id}/scoring-table/evaluate`（按上传评分表自动算分）。
   - `GET / PUT /api/classes/{class_id}/org-roles/{user_id}`（校队/协会 `level1` / `level2` / `member` 授权）；`POST /api/classes/{class_id}/activities` & `GET /api/activities` & `POST /api/activities/{id}/register`（校园活动发布与报名）。
   - `POST / GET /api/seals`（电子章录入）、`POST /api/activities/{id}/certificates`（一级权限拟稿）、`PUT /api/certificates/{id}/approve`（教师选章盖章签发）、`GET /api/my-certificates`。
   - `POST /api/classes/{class_id}/quizzes/import`（上传 `.docx` / `.pdf` / `.txt` 自动解析生成题库）、`GET /api/classes/{class_id}/quizzes`、`GET /api/quizzes/{id}?practice=false`、`POST /api/quizzes/{id}/attempts`（限时/限次，`tab_switched: true` 触发强制交卷）。
6. **证明材料受权预览/下载**
   - `GET /api/files/{category}/{filename}`（需登录；`category` 支持 `certs` / `exemptions` / `leave_proofs` / `seals`）：仅允许本人、对应任课教师或管理员查看下载，非本人学生返回 `403`，响应头附 `Cache-Control: private, no-store`。

---

### 5.8 2026-12-03 PRD P1/P2 平台化全量接口（本地开发就绪）

> 说明：以下 4 大模块后端接口已全部完成并集成在主后端（本地启动后端即可直连联调）。

1. **虚拟小猫养成 · 日常锻炼日历 · `muscle` 积分商城**
   - `GET /api/pet`（获取我的小猫完整状态：健康度/心情/等级/体态 `fit|tired|weak`/皮肤/小屋装饰/口粮/复活卡/`can_revive`/督促提醒 `reminder`/背包与 `muscle_balance`）。
   - `GET /api/pet/widget`（网页与 App 全局浮窗小球专用轻量载荷）。
   - `PUT /api/pet/name`（`{ "name": "闪电橘猫" }` 修改宠物昵称）。
   - `POST /api/pet/checkin`（`{ "sport": "basketball", "duration_minutes": 30, "calories": 240, "note": "" }` 日常锻炼打卡，每日首次自动发放口粮与 `muscle` 积分并写入日历；虚弱状态下连续打卡满 3 天解锁复活）。
   - `GET /api/pet/calendar?month=YYYY-MM`（返回当月每日锻炼记录、打卡天数与总时长）。
   - `POST /api/pet/feed`（`{ "item_id": null }` 使用口粮或背包罐头投喂；虚弱时需先复活）、`POST /api/pet/revive`（连续打卡满 3 天后消耗复活卡满血复苏）、`PUT /api/pet/equip`（`{ "skin_id": "...", "decor_id": "..." }` 切换已解锁皮肤/小屋装饰）、`GET /api/pet/leaderboard?scope=school`。
   - `GET /api/muscle/wallet`（余额与流水账本；完成 AI 动作分析自动奖励 +10、锻炼打卡 +12/+20、社区发帖 +5、搭子成团 +8）。
   - `GET /api/mall/items?category=`（内置猫粮/罐头/复活卡/皮肤/小屋装饰/品牌折扣券）、`POST /api/mall/items`（教师/管理员上架商品）、`POST /api/mall/redeem`（`{ "item_id": "...", "quantity": 1 }` 原子扣币扣库存，券类返回 `redeem_code`）、`GET /api/mall/orders`。
2. **校园墙社区 · 运动小圈子 · 同好推荐**
   - `POST /api/community/upload-image`（`multipart/form-data` 上传帖子图片，返回 `url: "/api/community/media/..."`）、`GET /api/community/media/{filename}`。
   - `GET /api/community/posts?school_name=&scope=&sport=&post_type=&circle_id=&keyword=`：默认优先展示本校帖子，并在首屏顶层返回 **`pinned_activity`**（本校最新开放校内活动，用于左上角第一张固定活动卡片）。
   - `POST /api/community/posts`：支持 `post_type`（`campus_wall` / `general` / `poll` / `flea_market` / `workout_share` / `promo`）、实名/匿名（`is_anonymous`）、多图、标签、投票选项、二手价格、运动数据卡片；内置敏感词过滤并严格执行游客角色权限（普通游客禁发帖评论；毕业生可评论禁发帖；商户仅可发 `promo` 贴并记录 `is_paid`/`is_pinned_paid`；学校主页下仅本校师生可作楼主）。
   - `GET / DELETE /api/community/posts/{post_id}`、`POST /api/community/posts/{post_id}/like`、`POST /api/community/posts/{post_id}/vote`（`{ "option_idx": 0 }` 防重投）、`POST /api/community/posts/{post_id}/comments`（支持匿名与楼中楼 `parent_id`）、`POST /api/community/posts/{post_id}/report`。
   - `GET / POST /api/community/circles`（运动小圈子列表与创建）、`POST /api/community/circles/{circle_id}/join`（申请加入）、`PUT /api/community/circles/{circle_id}/members/{target_user_id}`（圈主审批 `approved|rejected`）。
   - `GET /api/community/recommendations`（基于刷帖/点赞运动标签偏好的同好账号推荐）。
3. **运动搭子匹配（顺风车式双选 + 自动匹配分 + 场馆联动）**
   - `GET /api/buddies?sport=&activity_date=&skill_level=`：按同校、同项目、日期、水平、性别偏好与是否已订场地自动计算 `match_score`（0–100）排序推荐。
   - `POST /api/buddies`：提交寻搭帖（支持传 `booking_id` 自动带出场馆名、场地号与预约时段）。
   - `GET /api/buddies/{post_id}`、`POST /api/buddies/{post_id}/apply`（发起匹配申请）、`PUT /api/buddies/matches/{match_id}`（`{ "decision": "accepted"|"rejected" }` 发帖人确认即双选成团并各奖 +8 `muscle`）。
4. **运动场馆图形化预约（影院式选座 + 防超卖 + 签退自动释放空位）**
   - `GET /api/venues?school_name=&sport=`（默认内置羽毛球馆 2×4 共 8 片场与篮球馆 1×4 共 4 片半场）、`POST /api/venues`（教师/管理员新建本校场馆并按 `map_rows × map_cols` 自动生成坐标场地）。
   - `GET /api/venues/{venue_id}/slots?date=YYYY-MM-DD`：返回每片场地的图形坐标 `(row_idx, col_idx, court_code)` 及各小时段状态（`available` / `booked` / `checked_in` / `maintenance`）。
   - `POST /api/venues/{venue_id}/bookings`（`{ "court_id", "booking_date", "start_hour", "end_hour", "payment_method": "mock_pay"|"muscle"|"free" }`）：事务锁严格防超卖（冲突返回 `409`）；成功返回咖啡号式预约号（如 `YM-001`）、核销码 `checkin_code`，并附带 `suggest_find_buddy: true` 与 `buddy_prefill` 直接弹窗联动运动搭子。
   - `GET /api/venues/my-bookings`、`POST /api/venues/bookings/{booking_id}/check-in`（签到）、`POST /api/venues/bookings/{booking_id}/check-out`（签退后立即释放该场地空位 `slot_released: true`）、`POST /api/venues/bookings/{booking_id}/cancel`（取消释放空位，若用 `muscle` 抵扣则自动原路退还）。
