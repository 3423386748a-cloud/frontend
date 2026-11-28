/* Attendance (Online Leave + 7-Day Retroactive Window), School-Team Roll-Call,
 * Teacher Weight Editor, and Printable A4 Semester Grade Sheet.
 */
(function () {
  const byId = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  function fmtDate(ts) {
    if (!ts) return '';
    const d = new Date(ts * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  let currentTeacherClassId = null;

  // ==================== 1. Teacher Rules & Weight Editor ====================
  function syncRuleInputs(rules) {
    if (!rules) return;
    const setVal = (id, v) => { const el = byId(id); if (el && v != null) el.value = String(v); };
    setVal('pe-rule-w-ai', Math.round((rules.weight_ai_score ?? 0.4) * 100));
    setVal('pe-rule-w-hw', Math.round((rules.weight_homework ?? 0.3) * 100));
    setVal('pe-rule-w-lp', Math.round((rules.weight_lepao ?? 0.3) * 100));
    setVal('pe-rule-target', Math.round(rules.semester_lepao_target_runs ?? 50));
    setVal('pe-rule-hr', Math.round(rules.min_avg_hr ?? 120));
    setVal('pe-rule-min', Math.round(rules.min_valid_minutes ?? 30));
    updateWeightSumHint();
  }

  function updateWeightSumHint() {
    const hint = byId('pe-weight-sum-hint');
    if (!hint) return;
    const sum = (Number(byId('pe-rule-w-ai')?.value || 0)
      + Number(byId('pe-rule-w-hw')?.value || 0)
      + Number(byId('pe-rule-w-lp')?.value || 0));
    hint.textContent = sum === 100 ? '当前权重之和：100%' : `当前权重之和：${sum}%（保存时将自动按比例归一化至 100%）`;
  }

  ['pe-rule-w-ai', 'pe-rule-w-hw', 'pe-rule-w-lp'].forEach(id => {
    byId(id)?.addEventListener('input', updateWeightSumHint);
  });

  byId('pe-rules-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentTeacherClassId) return;
    const msg = byId('pe-rules-msg');
    if (msg) { msg.textContent = '正在保存…'; msg.hidden = false; }
    try {
      const payload = {
        weight_ai_score: Number(byId('pe-rule-w-ai')?.value || 40) / 100,
        weight_homework: Number(byId('pe-rule-w-hw')?.value || 30) / 100,
        weight_lepao: Number(byId('pe-rule-w-lp')?.value || 30) / 100,
        semester_lepao_target_runs: Number(byId('pe-rule-target')?.value || 50),
        min_avg_hr: Number(byId('pe-rule-hr')?.value || 120),
        min_valid_minutes: Number(byId('pe-rule-min')?.value || 30),
      };
      const res = await fetch(`/api/classes/${encodeURIComponent(currentTeacherClassId)}/process-eval/rules`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : '保存失败');
      syncRuleInputs(data.rules);
      if (msg) { msg.textContent = '规则与权重已保存，正在重算全班过程性成绩…'; msg.hidden = false; }
      if (typeof window.renderClassProcessEval === 'function') {
        await window.renderClassProcessEval(currentTeacherClassId);
      }
      if (msg) msg.textContent = '已保存并完成重算。';
    } catch (err) {
      if (msg) { msg.textContent = err.message; msg.hidden = false; }
    }
  });

  // ==================== 2. Printable A4 Semester Grade Sheet ====================
  byId('pe-print-report-btn')?.addEventListener('click', () => {
    const cache = window.__lastClassProcessEval;
    if (!cache || !Array.isArray(cache.rows)) {
      alert('请先等待班级过程性评价数据加载完成。');
      return;
    }
    const classTitle = byId('class-title')?.textContent || '体育课程班级';
    const r = cache.rules || {};
    const wAi = Math.round((r.weight_ai_score ?? 0.4) * 100);
    const wHw = Math.round((r.weight_homework ?? 0.3) * 100);
    const wLp = Math.round((r.weight_lepao ?? 0.3) * 100);
    const targetRuns = r.semester_lepao_target_runs ?? 50;
    const rowsHtml = cache.rows.map((row, idx) => `<tr>
      <td>${idx + 1}</td>
      <td>${esc(row.username)}</td>
      <td>${row.ai_average == null ? '—' : row.ai_average}</td>
      <td>${row.checkins_done} / ${row.checkins_target}</td>
      <td>${row.effective_lepao_runs ?? row.lepao_offset_runs} / ${targetRuns}</td>
      <td>${row.team_bonus_points ? '+' + row.team_bonus_points : '0'}</td>
      <td>${row.approved_leaves_count || 0}</td>
      <td><strong>${row.composite_score == null ? '—' : row.composite_score}</strong></td>
      <td>${esc(row.grade_level || '—')}</td>
    </tr>`).join('');
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
      <title>${esc(classTitle)} · 学期过程性评价与期末成绩单</title>
      <style>
        body{font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#1b1b1b;margin:28px;font-size:13px}
        h1{font-size:20px;text-align:center;margin:0 0 6px}
        .meta{text-align:center;color:#555;margin:0 0 18px;font-size:12px}
        table{width:100%;border-collapse:collapse;margin-bottom:24px}
        th,td{border:1px solid #444;padding:6px 8px;text-align:center}
        th{background:#f3f1ec;font-weight:600}
        .sign{display:flex;justify-content:space-between;margin-top:34px;font-size:13px}
        @media print{.no-print{display:none}}
      </style></head><body>
      <h1>高校体育学期过程性评价与期末成绩单</h1>
      <p class="meta">班级：${esc(classTitle)} ｜ 学期：${esc(cache.term || '')} ｜ 权重：动作评分 ${wAi}% + 课后打卡 ${wHw}% + 乐跑抵扣 ${wLp}%（目标 ${targetRuns} 次）</p>
      <table><thead><tr>
        <th>序号</th><th>学生账号</th><th>AI 规则均分</th><th>课后打卡</th><th>有效乐跑（含校队）</th>
        <th>校队加分</th><th>已批请假</th><th>综合成绩</th><th>等级</th>
      </tr></thead><tbody>${rowsHtml}</tbody></table>
      <div class="sign"><span>任课教师签字：____________________</span><span>学院教务核验：____________________</span><span>打印日期：${todayIso()}</span></div>
      <p class="no-print" style="margin-top:20px;text-align:center"><button onclick="window.print()" style="padding:8px 20px;font-size:14px;cursor:pointer">立即打印 / 另存为 PDF</button></p>
    </body></html>`;
    const w = window.open('', '_blank', 'width=960,height=720');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      setTimeout(() => { try { w.print(); } catch {} }, 350);
    }
  });

  // ==================== 3. Teacher Leave Approvals & Team Roll-Call ====================
  async function loadClassLeaves(classId) {
    const box = byId('class-leaves-list');
    if (!box) return;
    box.innerHTML = '<p class="small muted">正在加载请假申请…</p>';
    try {
      const res = await fetch(`/api/classes/${encodeURIComponent(classId)}/leaves`, { cache: 'no-store' });
      if (!res.ok) throw new Error('请假列表加载失败');
      const data = await res.json();
      const items = data.leaves || [];
      if (!items.length) {
        box.innerHTML = '<p class="small muted">本学期暂无学生线上请假申请。</p>';
        return;
      }
      box.innerHTML = items.map(lv => {
        const badge = lv.status === 'approved'
          ? `<span class="pe-pill ok">已批准${lv.retroactive_active ? ' · 7天补录中(至' + fmtDate(lv.retroactive_until) + ')' : ''}</span>`
          : (lv.status === 'rejected'
            ? '<span class="pe-pill bad">已驳回</span>'
            : '<span class="pe-pill is-pending">待审批</span>');
        const actions = lv.status === 'pending'
          ? `<div class="gov-actions">
              <button type="button" class="button dark" data-leave-act="approved" data-leave-id="${esc(lv.id)}">批准（开7天补录）</button>
              <button type="button" class="button subtle" data-leave-act="rejected" data-leave-id="${esc(lv.id)}">驳回</button>
            </div>`
          : (lv.review_note ? `<p class="small muted" style="margin:4px 0 0">审批备注：${esc(lv.review_note)}</p>` : '');
        return `<div class="gov-row">
          <div class="gov-row-main">
            <strong>${esc(lv.username)} · ${esc(lv.leave_type_label)}</strong>${badge}
            <p class="small muted" style="margin:4px 0 0">${esc(lv.start_date)} 至 ${esc(lv.end_date)} ｜ ${esc(lv.reason)}</p>
          </div>
          ${actions}
        </div>`;
      }).join('');
    } catch (err) {
      box.innerHTML = `<p class="small muted">${esc(err.message)}</p>`;
    }
  }

  byId('class-leaves-list')?.addEventListener('click', async event => {
    const btn = event.target.closest && event.target.closest('[data-leave-act]');
    if (!btn || !currentTeacherClassId) return;
    btn.disabled = true;
    const decision = btn.dataset.leaveAct;
    const lid = btn.dataset.leaveId;
    try {
      const res = await fetch(`/api/classes/${encodeURIComponent(currentTeacherClassId)}/leaves/${encodeURIComponent(lid)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          review_note: decision === 'approved' ? '已批准请假，自动开启 7 天作业/乐跑补录窗口' : '暂未批准',
        }),
      });
      if (!res.ok) throw new Error('审批操作失败');
      await loadClassLeaves(currentTeacherClassId);
      if (typeof window.renderClassProcessEval === 'function') {
        await window.renderClassProcessEval(currentTeacherClassId);
      }
    } catch {
      btn.disabled = false;
    }
  });

  async function loadClassRollcalls(classId) {
    const membersBox = byId('rc-members-list');
    const histBox = byId('rc-history-list');
    const dateInput = byId('rc-date');
    if (dateInput && !dateInput.value) dateInput.value = todayIso();
    if (!membersBox || !histBox) return;
    try {
      const res = await fetch(`/api/classes/${encodeURIComponent(classId)}/rollcalls`, { cache: 'no-store' });
      if (!res.ok) throw new Error('点名数据加载失败');
      const data = await res.json();
      const members = data.members || [];
      membersBox.innerHTML = members.length
        ? members.map(m => `<label class="rc-member-row">
            <span>${esc(m.username)}</span>
            <select data-rc-uid="${esc(m.user_id)}">
              <option value="present" selected>出勤（全额抵扣）</option>
              <option value="late">迟到（减半抵扣）</option>
              <option value="excused">请假（0 抵扣）</option>
              <option value="absent">缺勤（0 抵扣）</option>
            </select>
          </label>`).join('')
        : '<p class="small muted">该班暂无加入学生，学生扫码/输邀请码加入后即可点名。</p>';

      const history = data.rollcalls || [];
      histBox.innerHTML = history.length
        ? history.map(rc => `<div class="gov-row">
            <div class="gov-row-main">
              <strong>${esc(rc.session_title)}</strong>
              <span class="pe-pill ok">出勤 ${rc.present_count} / ${rc.total_marked}</span>
              <p class="small muted" style="margin:4px 0 0">${esc(rc.session_date)} ｜ 抵扣 ${rc.lepao_credit_runs} 次乐跑${rc.bonus_points ? ` · 过程加分 +${rc.bonus_points}` : ''}</p>
            </div>
          </div>`).join('')
        : '<p class="small muted">暂无校队 / 社团点名记录。</p>';
    } catch (err) {
      histBox.innerHTML = `<p class="small muted">${esc(err.message)}</p>`;
    }
  }

  byId('rc-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentTeacherClassId) return;
    const msg = byId('rc-msg');
    if (msg) { msg.textContent = '正在提交点名…'; msg.hidden = false; }
    const selects = Array.from(document.querySelectorAll('#rc-members-list select[data-rc-uid]'));
    const entries = selects.map(sel => ({ user_id: sel.dataset.rcUid, status: sel.value }));
    if (!entries.length) {
      if (msg) { msg.textContent = '暂无可点名学生。'; msg.hidden = false; }
      return;
    }
    try {
      const payload = {
        session_title: byId('rc-title')?.value?.trim() || '校队专项训练点名',
        session_date: byId('rc-date')?.value || todayIso(),
        lepao_credit_runs: Number(byId('rc-runs')?.value || 1.0),
        bonus_points: Number(byId('rc-bonus')?.value || 0.0),
        entries,
      };
      const res = await fetch(`/api/classes/${encodeURIComponent(currentTeacherClassId)}/rollcalls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : '点名提交失败');
      if (msg) { msg.textContent = `已记录点名（出勤 ${data.rollcall.present_count} 人），乐跑与过程加分已自动同步！`; msg.hidden = false; }
      await loadClassRollcalls(currentTeacherClassId);
      if (typeof window.renderClassProcessEval === 'function') {
        await window.renderClassProcessEval(currentTeacherClassId);
      }
    } catch (err) {
      if (msg) { msg.textContent = err.message; msg.hidden = false; }
    }
  });

  window.renderClassGovernance = function (classId, rules) {
    currentTeacherClassId = classId;
    if (rules) syncRuleInputs(rules);
    loadClassLeaves(classId);
    loadClassRollcalls(classId);
  };

  // ==================== 4. Student Leave Request & Retroactive Window ====================
  window.refreshStudentAttendance = async function () {
    const classSel = byId('pe-leave-class');
    const listBox = byId('pe-leave-list');
    const banner = byId('pe-retro-banner');
    const sd = byId('pe-leave-start');
    const ed = byId('pe-leave-end');
    if (sd && !sd.value) sd.value = todayIso();
    if (ed && !ed.value) ed.value = todayIso();

    try {
      const [clsRes, lvRes] = await Promise.all([
        fetch('/api/classes', { cache: 'no-store' }),
        fetch('/api/attendance/my-leaves', { cache: 'no-store' }),
      ]);
      if (clsRes.ok && classSel) {
        const clsData = await clsRes.json();
        const joined = (clsData.classes || []).filter(c => c.role === 'member');
        classSel.innerHTML = joined.length
          ? joined.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')
          : '<option value="">请先通过班级邀请码加入课程班级</option>';
      }
      if (lvRes.ok) {
        const lvData = await lvRes.json();
        const retro = lvData.retroactive_window || {};
        if (banner) {
          if (retro.active && retro.until) {
            banner.hidden = false;
            banner.textContent = `已开启请假后 7 天补录窗口（有效至 ${fmtDate(retro.until)}）：支持补交逾期 ≤7 天作业/考试，并支持补录近 14 天手环有效运动。`;
          } else {
            banner.hidden = true;
          }
        }
        if (listBox) {
          const leaves = lvData.leaves || [];
          listBox.innerHTML = leaves.length
            ? leaves.map(lv => {
                const st = lv.status === 'approved'
                  ? `<span class="pe-pill ok">已批准${lv.retroactive_active ? ' · 7天补录中' : ''}</span>`
                  : (lv.status === 'rejected'
                    ? '<span class="pe-pill bad">已驳回</span>'
                    : '<span class="pe-pill is-pending">待教师审批</span>');
                return `<div class="pe-workout-row"><div>
                  <strong>${esc(lv.class_name)} · ${esc(lv.leave_type_label)}</strong>${st}
                  <p class="small muted" style="margin:4px 0 0">${esc(lv.start_date)} 至 ${esc(lv.end_date)} ｜ ${esc(lv.reason)}${lv.review_note ? ' ｜ 批注：' + esc(lv.review_note) : ''}</p>
                </div></div>`;
              }).join('')
            : '<p class="small muted">暂无请假申请记录。</p>';
        }
      }
    } catch { /* ignore when signed out */ }
  };

  byId('pe-leave-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const errEl = byId('pe-leave-error');
    if (errEl) errEl.hidden = true;
    const classId = byId('pe-leave-class')?.value;
    if (!classId) {
      if (errEl) { errEl.textContent = '请先加入至少一个课程班级后再发起请假。'; errEl.hidden = false; }
      return;
    }
    try {
      const payload = {
        leave_type: byId('pe-leave-type')?.value || 'sick',
        start_date: byId('pe-leave-start')?.value || todayIso(),
        end_date: byId('pe-leave-end')?.value || todayIso(),
        reason: byId('pe-leave-reason')?.value?.trim() || '',
      };
      const res = await fetch(`/api/classes/${encodeURIComponent(classId)}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : '请假提交失败');
      if (byId('pe-leave-reason')) byId('pe-leave-reason').value = '';
      await window.refreshStudentAttendance();
    } catch (err) {
      if (errEl) { errEl.textContent = err.message; errEl.hidden = false; }
    }
  });
})();
