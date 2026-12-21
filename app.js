(() => {
  'use strict';

  // =========================================================
  // Constants
  // =========================================================
  const STORAGE_KEY = 'shijie.kaoyan.v1';
  const APP_VERSION = 1;
  const TAB_IDS = ['today', 'plan', 'focus', 'mistake', 'me'];
  const TIMER_PRESETS = [25, 45, 60, 90];
  const TIMER_RING_R = 116;
  const TIMER_CIRC = 2 * Math.PI * TIMER_RING_R;
  const REVIEW_INTERVALS = [1, 2, 4, 7, 15, 30];
  const REASONS = ['概念不清', '审题失误', '思路卡壳', '计算粗心', '记忆不牢', '其他'];

  const SUBJECT_COLORS = [
    { color: '#B8553F', soft: '#F6E2D9' },
    { color: '#2F7D6C', soft: '#DDEFE9' },
    { color: '#4F6B9A', soft: '#E2E9F4' },
    { color: '#A17A37', soft: '#F4EAD7' },
    { color: '#8A5A8E', soft: '#F0E3F1' },
    { color: '#3B7C8C', soft: '#DDEEF2' },
    { color: '#B06A3B', soft: '#F6E5D7' },
    { color: '#6B7D4E', soft: '#E9EFDD' },
    { color: '#9A5470', soft: '#F3E1EA' },
    { color: '#5D6B78', soft: '#E5EBF0' }
  ];

  const SUBJECT_PRESETS = [
    { id: 'politics', name: '政治', color: '#B8553F', soft: '#F6E2D9' },
    { id: 'english', name: '英语', color: '#2F7D6C', soft: '#DDEFE9' },
    { id: 'math', name: '数学', color: '#4F6B9A', soft: '#E2E9F4' },
    { id: 'major', name: '专业课', color: '#A17A37', soft: '#F4EAD7' }
  ];

  const QUOTES = [
    { text: '慢一点没关系，只要今天这一步，是朝着想去的地方。', by: '拾阶手记' },
    { text: '不积跬步，无以至千里。', by: '荀子《劝学》' },
    { text: '把书翻到今天这一页，把路走到脚下这一步。', by: '拾阶手记' },
    { text: '道虽迩，不行不至；事虽小，不为不成。', by: '《荀子·修身》' },
    { text: '真正拉开差距的，常常不是某一天的努力，而是每一天都没有停下。', by: '拾阶手记' },
    { text: '日拱一卒，功不唐捐。', by: '拾阶手记' },
    { text: '别急着看终点。先专注眼前这一页、这一题、这二十五分钟。', by: '拾阶手记' },
    { text: '山高自有客行路，水深自有渡船人。', by: '古语' }
  ];

  const DAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

  const app = document.getElementById('app');
  const overlayRoot = document.getElementById('overlay-root');
  const toastEl = document.getElementById('toast');

  // =========================================================
  // Small utilities
  // =========================================================
  let uidCounter = 0;
  function uid(prefix = 'id') {
    uidCounter += 1;
    return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function sum(list, getter = (item) => item) {
    return list.reduce((total, item) => total + (Number(getter(item)) || 0), 0);
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  function icon(name, extraClass = '') {
    return `<svg class="icon ${extraClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function isSafeHex(value) {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
  }

  function pad2(number) {
    return String(number).padStart(2, '0');
  }

  function isDateStr(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  }

  function toDateStr(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function todayStr() {
    return toDateStr(new Date());
  }

  function parseDateStr(value) {
    const [y, m, d] = String(value).split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDaysStr(dateStr, days) {
    const date = parseDateStr(dateStr);
    date.setDate(date.getDate() + days);
    return toDateStr(date);
  }

  function diffDays(fromDateStr, toDateStrValue) {
    const [ay, am, ad] = fromDateStr.split('-').map(Number);
    const [by, bm, bd] = toDateStrValue.split('-').map(Number);
    return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
  }

  function msAt(dateStr, hour = 0, minute = 0) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d, hour, minute, 0, 0).getTime();
  }

  function defaultExamDate() {
    const now = new Date();
    const today = toDateStr(now);
    let year = now.getFullYear();
    let candidate = `${year}-12-20`;
    if (today >= candidate) {
      year += 1;
      candidate = `${year}-12-20`;
    }
    return candidate;
  }

  function formatMonthDay(dateStr) {
    if (!isDateStr(dateStr)) return '';
    const date = parseDateStr(dateStr);
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function formatDateWithWeek(dateStr) {
    if (!isDateStr(dateStr)) return '';
    const date = parseDateStr(dateStr);
    return `${date.getMonth() + 1}月${date.getDate()}日 · 周${DAY_LABELS[date.getDay()]}`;
  }

  function formatDateFull(dateStr) {
    if (!isDateStr(dateStr)) return '';
    const date = parseDateStr(dateStr);
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 · 周${DAY_LABELS[date.getDay()]}`;
  }

  function formatDateDots(dateStr) {
    if (!isDateStr(dateStr)) return '';
    const date = parseDateStr(dateStr);
    return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`;
  }

  function formatClock(timestamp) {
    const date = new Date(timestamp);
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }

  function formatDuration(minutes) {
    if (minutes <= 0) return '0 分钟';
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (!hours) return `${rest} 分钟`;
    return rest ? `${hours} 小时 ${rest} 分` : `${hours} 小时`;
  }

  function formatHours(minutes) {
    if (minutes <= 0) return '0 分钟';
    if (minutes < 60) return `${minutes} 分钟`;
    const hours = minutes / 60;
    const rounded = Math.round(hours * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} 小时`;
  }

  function formatMonthDayFromDate(date) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 5) return '夜深了';
    if (hour < 11) return '早上好';
    if (hour < 14) return '中午好';
    if (hour < 18) return '下午好';
    return '晚上好';
  }

  function weekdayLabelsMondayFirst() {
    return ['一', '二', '三', '四', '五', '六', '日'];
  }

  // =========================================================
  // State, storage & normalisation
  // =========================================================
  function createEmptyState() {
    const defaultSubjects = SUBJECT_PRESETS.map((subject) => ({ ...subject }));
    return {
      version: APP_VERSION,
      onboarded: false,
      createdAt: Date.now(),
      profile: {
        name: '',
        school: '',
        major: '',
        examDate: defaultExamDate(),
        dailyGoal: 300
      },
      subjects: defaultSubjects,
      tasks: [],
      sessions: [],
      mistakes: [],
      timer: {
        subjectId: defaultSubjects[0].id,
        durationSec: 1500,
        remainingSec: 1500,
        running: false,
        endAt: null,
        startedAt: null
      }
    };
  }

  function normalizeState(raw, options = {}) {
    const { resetTimer = false } = options;
    const base = createEmptyState();
    if (!raw || typeof raw !== 'object') return base;

    const today = todayStr();
    const profile = { ...base.profile };
    if (raw.profile && typeof raw.profile === 'object') {
      if (typeof raw.profile.name === 'string') profile.name = raw.profile.name.trim().slice(0, 12);
      if (typeof raw.profile.school === 'string') profile.school = raw.profile.school.trim().slice(0, 30);
      if (typeof raw.profile.major === 'string') profile.major = raw.profile.major.trim().slice(0, 30);
      if (isDateStr(raw.profile.examDate)) profile.examDate = raw.profile.examDate;
      const goal = Number(raw.profile.dailyGoal);
      if (Number.isFinite(goal) && goal > 0) profile.dailyGoal = clamp(Math.round(goal), 30, 900);
    }

    const subjects = [];
    const seenSubjectIds = new Set();
    if (Array.isArray(raw.subjects)) {
      for (const item of raw.subjects) {
        if (!item || typeof item !== 'object' || subjects.length >= 12) continue;
        let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : uid('subject');
        if (seenSubjectIds.has(id)) id = uid('subject');
        seenSubjectIds.add(id);
        const palette = SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length];
        const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 12) : '科目';
        subjects.push({
          id,
          name,
          color: isSafeHex(item.color) ? item.color : palette.color,
          soft: isSafeHex(item.soft) ? item.soft : palette.soft
        });
      }
    }
    const finalSubjects = subjects.length ? subjects : base.subjects;
    const subjectIds = new Set(finalSubjects.map((subject) => subject.id));
    const fallbackSubjectId = finalSubjects[0].id;

    function uniqueId(value, prefix, seen) {
      let id = typeof value === 'string' && value.trim() ? value.trim().slice(0, 80) : uid(prefix);
      if (seen.has(id)) id = uid(prefix);
      seen.add(id);
      return id;
    }

    const tasks = [];
    const taskIds = new Set();
    if (Array.isArray(raw.tasks)) {
      for (const item of raw.tasks) {
        if (!item || typeof item !== 'object') continue;
        const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : '';
        if (!title) continue;
        const done = Boolean(item.done);
        const createdAt = Number(item.createdAt);
        const doneAt = Number(item.doneAt);
        const minutes = Number(item.minutes);
        tasks.push({
          id: uniqueId(item.id, 'task', taskIds),
          title,
          subjectId: subjectIds.has(item.subjectId) ? item.subjectId : fallbackSubjectId,
          date: isDateStr(item.date) ? item.date : today,
          minutes: clamp(Math.round(Number.isFinite(minutes) ? minutes : 45), 5, 600),
          done,
          doneAt: done ? (Number.isFinite(doneAt) && doneAt > 0 ? doneAt : Date.now()) : null,
          createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now()
        });
      }
    }

    const sessions = [];
    const sessionIds = new Set();
    if (Array.isArray(raw.sessions)) {
      for (const item of raw.sessions) {
        if (!item || typeof item !== 'object') continue;
        const endedAt = Number(item.endedAt);
        const minutes = Number(item.minutes);
        if (!Number.isFinite(endedAt) || endedAt <= 0 || !Number.isFinite(minutes) || minutes <= 0) continue;
        const safeMinutes = clamp(Math.round(minutes), 1, 720);
        const startedAt = Number(item.startedAt);
        sessions.push({
          id: uniqueId(item.id, 'session', sessionIds),
          subjectId: subjectIds.has(item.subjectId) ? item.subjectId : fallbackSubjectId,
          minutes: safeMinutes,
          startedAt: Number.isFinite(startedAt) && startedAt > 0 ? startedAt : endedAt - safeMinutes * 60000,
          endedAt
        });
      }
    }

    const mistakes = [];
    const mistakeIds = new Set();
    if (Array.isArray(raw.mistakes)) {
      for (const item of raw.mistakes) {
        if (!item || typeof item !== 'object') continue;
        const question = typeof item.question === 'string' ? item.question.trim().slice(0, 4000) : '';
        if (!question) continue;
        const mastered = Boolean(item.mastered);
        const stageValue = Number(item.stage);
        const stage = mastered ? 6 : clamp(Number.isFinite(stageValue) ? Math.floor(stageValue) : 0, 0, 5);
        const createdAt = Number(item.createdAt);
        const lastReviewedAt = item.lastReviewedAt;
        mistakes.push({
          id: uniqueId(item.id, 'mistake', mistakeIds),
          subjectId: subjectIds.has(item.subjectId) ? item.subjectId : fallbackSubjectId,
          question,
          analysis: typeof item.analysis === 'string' ? item.analysis.trim().slice(0, 6000) : '',
          reason: typeof item.reason === 'string' && item.reason.trim() ? item.reason.trim().slice(0, 24) : '其他',
          createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now(),
          nextReviewAt: mastered ? null : (isDateStr(item.nextReviewAt) ? item.nextReviewAt : today),
          stage,
          mastered,
          lastReviewedAt: isDateStr(lastReviewedAt) ? lastReviewedAt : null
        });
      }
    }

    const timer = { ...base.timer, subjectId: fallbackSubjectId };
    if (!resetTimer && raw.timer && typeof raw.timer === 'object') {
      const timerSubject = subjectIds.has(raw.timer.subjectId) ? raw.timer.subjectId : fallbackSubjectId;
      const rawDuration = Number(raw.timer.durationSec);
      const durationSec = clamp(Number.isFinite(rawDuration) && rawDuration > 0 ? Math.round(rawDuration) : 1500, 60, 7200);
      const rawRemaining = Number(raw.timer.remainingSec);
      let remainingSec = clamp(Number.isFinite(rawRemaining) ? Math.round(rawRemaining) : durationSec, 0, durationSec);
      if (remainingSec <= 0) remainingSec = 0;
      const rawEndAt = Number(raw.timer.endAt);
      const rawStartedAt = Number(raw.timer.startedAt);
      const canRun = Boolean(raw.timer.running) && Number.isFinite(rawEndAt) && rawEndAt > 0 && Number.isFinite(rawStartedAt) && rawStartedAt > 0;
      timer.subjectId = timerSubject;
      timer.durationSec = durationSec;
      timer.remainingSec = canRun ? remainingSec : (remainingSec >= durationSec ? durationSec : remainingSec);
      timer.running = canRun;
      timer.endAt = canRun ? rawEndAt : null;
      timer.startedAt = canRun ? rawStartedAt : (Number.isFinite(rawStartedAt) && rawStartedAt > 0 && remainingSec < durationSec ? rawStartedAt : null);
      if (!canRun && timer.remainingSec >= timer.durationSec) timer.startedAt = null;
    }

    return {
      version: APP_VERSION,
      onboarded: Boolean(raw.onboarded),
      createdAt: Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0 ? Number(raw.createdAt) : Date.now(),
      profile,
      subjects: finalSubjects,
      tasks,
      sessions,
      mistakes,
      timer
    };
  }

  let state = createEmptyState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      showToast('本地存储空间不足或被禁用，请尽快导出备份。');
    }
  }

  function loadState() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      appNotice = '当前浏览器禁止本地存储，学习记录可能无法保存。';
      return createEmptyState();
    }
    if (!raw) return createEmptyState();
    try {
      return normalizeState(JSON.parse(raw));
    } catch (error) {
      appNotice = '本地学习数据无法读取，已显示初始工作台。如果有备份，请重新导入。';
      return createEmptyState();
    }
  }

  // =========================================================
  // Domain helpers
  // =========================================================
  function subjectById(id) {
    return state.subjects.find((subject) => subject.id === id) || {
      id: '__unknown__', name: '未分类', color: '#7C857C', soft: '#ECEDE8'
    };
  }

  function subjectVars(subject) {
    return `--dot:${subject.color};--subject-color:${subject.color};--subject-soft:${subject.soft}`;
  }

  function pickSubjectColor(existing) {
    const used = new Set(existing.map((subject) => String(subject.color).toLowerCase()));
    return SUBJECT_COLORS.find((item) => !used.has(item.color.toLowerCase())) || SUBJECT_COLORS[existing.length % SUBJECT_COLORS.length];
  }

  function tasksForDate(dateStr) {
    return state.tasks.filter((task) => task.date === dateStr);
  }

  function sessionsForDate(dateStr) {
    return state.sessions.filter((session) => toDateStr(new Date(session.endedAt)) === dateStr);
  }

  function minutesOnDate(dateStr) {
    return sum(sessionsForDate(dateStr), (session) => session.minutes);
  }

  function dueMistakes() {
    const today = todayStr();
    return state.mistakes.filter((mistake) => !mistake.mastered && (!mistake.nextReviewAt || mistake.nextReviewAt <= today));
  }

  function pendingMistakes() {
    return state.mistakes.filter((mistake) => !mistake.mastered);
  }

  function activeDaysSet() {
    const active = new Set();
    for (const session of state.sessions) active.add(toDateStr(new Date(session.endedAt)));
    for (const task of state.tasks) {
      if (task.done) active.add(toDateStr(new Date(task.doneAt || task.createdAt)));
    }
    return active;
  }

  function getStreak() {
    const active = activeDaysSet();
    if (!active.size) return 0;
    let cursor = todayStr();
    if (!active.has(cursor)) cursor = addDaysStr(cursor, -1);
    let streak = 0;
    while (active.has(cursor)) {
      streak += 1;
      cursor = addDaysStr(cursor, -1);
    }
    return streak;
  }

  function weekDaysFor(dateStr) {
    const date = parseDateStr(dateStr);
    const dow = date.getDay();
    const offset = dow === 0 ? -6 : 1 - dow;
    const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
      return toDateStr(day);
    });
  }

  function getWeekLabel(days) {
    const first = parseDateStr(days[0]);
    const last = parseDateStr(days[6]);
    const firstYear = first.getFullYear();
    const lastYear = last.getFullYear();
    const firstMonth = first.getMonth() + 1;
    const lastMonth = last.getMonth() + 1;
    if (firstYear === lastYear) {
      if (firstMonth === lastMonth) return `${firstYear}年${firstMonth}月`;
      return `${firstYear}年${firstMonth}月 – ${lastMonth}月`;
    }
    return `${firstYear}年${firstMonth}月 – ${lastYear}年${lastMonth}月`;
  }

  function quoteOfDay() {
    const now = new Date();
    const dayNumber = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86400000);
    return QUOTES[((dayNumber % QUOTES.length) + QUOTES.length) % QUOTES.length];
  }

  function nextReviewLabel(mistake) {
    if (mistake.mastered) return '已掌握';
    if (!mistake.nextReviewAt) return '今天';
    const today = todayStr();
    if (mistake.nextReviewAt <= today) return '今天';
    if (mistake.nextReviewAt === addDaysStr(today, 1)) return '明天';
    return formatMonthDay(mistake.nextReviewAt);
  }

  function mistakeStatus(mistake) {
    const today = todayStr();
    if (mistake.mastered) return { key: 'mastered', cls: 'is-mastered', icon: 'check', label: '已掌握' };
    if (!mistake.nextReviewAt || mistake.nextReviewAt <= today) return { key: 'due', cls: 'is-due', icon: 'clock', label: '今天复习' };
    return { key: 'scheduled', cls: 'is-scheduled', icon: 'calendar', label: `${nextReviewLabel(mistake)}复习` };
  }

  function statusPill(mistake) {
    const status = mistakeStatus(mistake);
    return `<span class="status-pill ${status.cls}">${status.key === 'scheduled' ? '' : icon(status.icon)}${escapeHtml(status.label)}</span>`;
  }

  function countSubjectUsage(subjectId) {
    return state.tasks.filter((task) => task.subjectId === subjectId).length
      + state.sessions.filter((session) => session.subjectId === subjectId).length
      + state.mistakes.filter((mistake) => mistake.subjectId === subjectId).length;
  }

  // =========================================================
  // Demo workspace
  // =========================================================
  function createDemoState() {
    const now = Date.now();
    const today = todayStr();
    const demo = createEmptyState();
    demo.onboarded = true;
    demo.createdAt = msAt(addDaysStr(today, -24), 8, 0);
    demo.profile = {
      name: '知夏',
      school: '华东师范大学',
      major: '新闻与传播',
      examDate: defaultExamDate(),
      dailyGoal: 360
    };
    demo.subjects = SUBJECT_PRESETS.filter((subject) => ['politics', 'english', 'major'].includes(subject.id)).map((subject) => ({ ...subject }));
    demo.timer = { subjectId: 'politics', durationSec: 1500, remainingSec: 1500, running: false, endAt: null, startedAt: null };

    // Past six days: a believable rhythm, with sessions and completed tasks.
    const agenda = [
      { offset: -6, sessions: [['english', 70, 9, 0], ['politics', 40, 14, 0]], tasks: [['english', '单词 List 3 + 长难句 2 句', 40], ['politics', '马原第 2 章选择题 30 题', 40]] },
      { offset: -5, sessions: [['major', 90, 9, 0], ['english', 45, 14, 30]], tasks: [['major', '传播学教程 第 5 章', 50], ['english', '阅读 Text 1 精读', 50]] },
      { offset: -4, sessions: [['politics', 55, 8, 30], ['english', 60, 14, 0], ['major', 40, 19, 0]], tasks: [['politics', '毛中特 第 4 章', 40], ['english', '小作文：建议信', 40], ['major', '整理传播效果笔记', 40]] },
      { offset: -3, sessions: [['english', 80, 9, 0], ['major', 50, 15, 0]], tasks: [['english', '真题阅读 2019 Text 3', 60], ['major', '传播学教程 第 6 章', 45]] },
      { offset: -2, sessions: [['politics', 45, 8, 30], ['major', 70, 14, 0], ['english', 35, 20, 0]], tasks: [['politics', '时政专题 1 小时', 45], ['major', '论述题：媒介融合', 60], ['english', '单词复习 80 个', 30]] },
      { offset: -1, sessions: [['major', 90, 9, 0], ['politics', 50, 14, 0], ['english', 50, 19, 30]], tasks: [['major', '新闻实务：评论提纲', 60], ['politics', '肖八选择题 1 套', 45], ['english', '大作文：图表描述', 50]] }
    ];

    let taskCounter = 0;
    for (const day of agenda) {
      const date = addDaysStr(today, day.offset);
      for (const [subjectId, minutes, hour, minute] of day.sessions) {
        const startedAt = msAt(date, hour, minute);
        demo.sessions.push({
          id: uid('session'), subjectId, minutes, startedAt, endedAt: startedAt + minutes * 60000
        });
      }
      day.tasks.forEach(([subjectId, title, minutes], index) => {
        taskCounter += 1;
        demo.tasks.push({
          id: `demo_task_${taskCounter}`,
          subjectId, title, minutes, date, done: true,
          doneAt: msAt(date, 20, 20 + index * 12),
          createdAt: msAt(date, 7, 30) + index * 60000
        });
      });
    }

    // Today: two things already done, three still ahead.
    const todayTasks = [
      ['english', '阅读 Text 2 精读：整理转折句与态度词', 60, true],
      ['politics', '背诵手册 第 3 章：认识论核心考点', 35, true],
      ['major', '传播学教程 第 8 章：传播效果研究', 60, false],
      ['english', '大作文素材整理：科技与生活', 30, false],
      ['politics', '1000 题 · 史纲多选错题重做', 40, false]
    ];
    const dayStart = msAt(today, 0, 0);
    todayTasks.forEach(([subjectId, title, minutes, done], index) => {
      taskCounter += 1;
      demo.tasks.push({
        id: `demo_task_${taskCounter}`,
        subjectId, title, minutes, date: today, done,
        doneAt: done ? Math.max(dayStart + 60000, now - (index + 1) * 18 * 60000) : null,
        createdAt: Math.max(dayStart + 1000, now - (5 - index) * 3600000)
      });
    });

    // Only add today's demo sessions once enough of the day has passed,
    // so the demo never shows focus time from the future.
    if (now - dayStart > 160 * 60000) {
      const secondEnd = now - 5 * 60000;
      const secondStart = secondEnd - 35 * 60000;
      const firstEnd = secondStart - 15 * 60000;
      const firstStart = firstEnd - 60 * 60000;
      if (firstStart > dayStart) {
        demo.sessions.push({ id: 'demo_today_1', subjectId: 'english', minutes: 60, startedAt: firstStart, endedAt: firstEnd });
        demo.sessions.push({ id: 'demo_today_2', subjectId: 'politics', minutes: 35, startedAt: secondStart, endedAt: secondEnd });
      }
    }

    // A couple of things planned for tomorrow.
    demo.tasks.push({
      id: 'demo_tomorrow_1', subjectId: 'major', title: '传播学教程 第 9 章', minutes: 60,
      date: addDaysStr(today, 1), done: false, doneAt: null, createdAt: now
    });
    demo.tasks.push({
      id: 'demo_tomorrow_2', subjectId: 'english', title: '阅读 Text 3 精读', minutes: 50,
      date: addDaysStr(today, 1), done: false, doneAt: null, createdAt: now + 1000
    });

    demo.mistakes = [
      {
        id: 'demo_mistake_1', subjectId: 'politics',
        question: '为什么说具体劳动和抽象劳动是同一劳动的两个方面？',
        reason: '概念不清',
        analysis: '具体劳动创造使用价值，抽象劳动形成价值。二者不是两次劳动，而是同一劳动的两个方面：前者回答“怎样生产”，后者回答“价值从哪里来”。答题时先点明统一性，再分别展开，最后扣回商品二因素。',
        createdAt: msAt(addDaysStr(today, -3), 21, 10),
        nextReviewAt: today, stage: 1, mastered: false,
        lastReviewedAt: addDaysStr(today, -1)
      },
      {
        id: 'demo_mistake_2', subjectId: 'english',
        question: '长难句：What the study fails to account for is why so many students abandon their plans halfway. 如何快速抓住主干？',
        reason: '思路卡壳',
        analysis: '先去掉 what 引导的主语从句内部成分，主干是：What ... is why ...。主语是 What the study fails to account for，系动词是 is，表语是 why 引导的表语从句。翻译时先译主干：“这项研究没有解释的是……”',
        createdAt: msAt(today, 8, 0),
        nextReviewAt: today, stage: 0, mastered: false, lastReviewedAt: null
      },
      {
        id: 'demo_mistake_3', subjectId: 'major',
        question: '简述“沉默的螺旋”假说的三个核心假设。',
        reason: '记忆不牢',
        analysis: '①个人意见表达是一种准统计官能，会观察意见气候；②意见表达有从众倾向，害怕被孤立；③大众媒介通过营造意见环境影响认知。答题时再补一句诺依曼对“多数意见”的强调。',
        createdAt: msAt(addDaysStr(today, -5), 21, 30),
        nextReviewAt: addDaysStr(today, 2), stage: 2, mastered: false,
        lastReviewedAt: today
      },
      {
        id: 'demo_mistake_4', subjectId: 'english',
        question: '作文开头如何避免模板感？',
        reason: '思路卡壳',
        analysis: '用一个具体现象或场景切入，再自然引出观点。不要急着写 With the development of society，先给读者一个画面或一个真实的问题，模板感就会少很多。',
        createdAt: msAt(addDaysStr(today, -10), 20, 10),
        nextReviewAt: null, stage: 6, mastered: true,
        lastReviewedAt: addDaysStr(today, -2)
      }
    ];

    return demo;
  }

  // =========================================================
  // UI runtime state
  // =========================================================
  const ui = {
    tab: 'today',
    setupStage: 'welcome',
    selectedDate: todayStr(),
    day: todayStr(),
    mistakeQuery: '',
    mistakeFilter: 'all',
    mistakeSubject: 'all'
  };

  function freshOnboardingSubjects() {
    return SUBJECT_PRESETS.map((subject) => ({ ...subject, selected: true }));
  }
  let onboardingSubjects = freshOnboardingSubjects();
  let deferredInstallPrompt = null;
  let pendingImport = null;
  let lastFocused = null;
  let toastTimer = null;
  let toastAction = null;
  let timerHandle = null;
  let dayRolloverTimer = null;
  let wakeLock = null;
  let audioCtx = null;
  let appNotice = '';
  let isFinishingTimer = false;

  // =========================================================
  // Toast, overlays, sheets, confirmations
  // =========================================================
  function hideToast() {
    clearTimeout(toastTimer);
    toastAction = null;
    if (!toastEl) return;
    toastEl.classList.remove('is-visible', 'is-action');
    const button = toastEl.querySelector('.toast-action');
    if (button) button.remove();
  }

  function showToast(message, duration = 2600, action = null) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastAction = action || null;
    toastEl.textContent = '';
    if (toastAction) {
      const text = document.createElement('span');
      text.className = 'toast-text';
      text.textContent = message;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast-action';
      button.dataset.toastAction = '';
      button.textContent = toastAction.label;
      toastEl.append(text, button);
      toastEl.classList.add('is-action');
    } else {
      toastEl.textContent = message;
      toastEl.classList.remove('is-action');
    }
    toastEl.classList.add('is-visible');
    toastTimer = setTimeout(hideToast, duration);
  }

  function runToastAction() {
    if (!toastAction) return;
    const action = toastAction;
    hideToast();
    if (typeof action.run === 'function') action.run();
  }

  function handleToastClick(event) {
    const button = event.target instanceof Element ? event.target.closest('[data-toast-action]') : null;
    if (button) runToastAction();
  }

  function isOverlayOpen() {
    return Boolean(overlayRoot.querySelector('.overlay'));
  }

  function setOverlay(markup) {
    overlayRoot.innerHTML = markup;
    document.body.classList.add('sheet-open');
  }

  function focusFirstInOverlay(selector = '[data-autofocus]') {
    requestAnimationFrame(() => {
      const target = overlayRoot.querySelector(selector) || overlayRoot.querySelector('.sheet') || overlayRoot.querySelector('.celebrate-card');
      if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
    });
  }

  function closeOverlay() {
    if (!overlayRoot.firstChild) return;
    overlayRoot.innerHTML = '';
    document.body.classList.remove('sheet-open');
    const restore = lastFocused;
    lastFocused = null;
    if (restore && restore.isConnected && typeof restore.focus === 'function') {
      restore.focus({ preventScroll: true });
    }
  }

  function openSheet({ title, subtitle = '', body = '', center = false }) {
    if (!isOverlayOpen()) {
      lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    const markup = `
      <div class="overlay ${center ? 'overlay--center' : ''}">
        <button type="button" class="overlay-backdrop" data-action="close-overlay" aria-label="关闭弹窗" tabindex="-1"></button>
        <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
          <div class="sheet-handle" aria-hidden="true"></div>
          <div class="sheet-head">
            <h2 id="sheet-title">${escapeHtml(title)}</h2>
            ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
            <button type="button" class="sheet-close" data-action="close-overlay" aria-label="关闭">${icon('x')}</button>
          </div>
          ${body}
        </section>
      </div>`;
    setOverlay(markup);
    focusFirstInOverlay();
  }

  function openConfirm({ title, message, confirmLabel = '确认', cancelLabel = '先不', confirmAction, id = '', danger = true, iconName = 'trash' }) {
    if (!isOverlayOpen()) {
      lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    const markup = `
      <div class="overlay">
        <button type="button" class="overlay-backdrop" data-action="close-overlay" aria-label="关闭弹窗" tabindex="-1"></button>
        <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
          <div class="sheet-handle" aria-hidden="true"></div>
          <div class="confirm-icon ${danger ? '' : 'ok'}">${icon(iconName)}</div>
          <h2 id="sheet-title">${escapeHtml(title)}</h2>
          <p class="confirm-copy">${message}</p>
          <div class="form-actions row">
            <button type="button" class="btn btn-secondary" data-action="close-overlay" data-autofocus>${escapeHtml(cancelLabel)}</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-yes" data-confirm="${escapeHtml(confirmAction)}"${id ? ` data-id="${escapeHtml(id)}"` : ''}>${escapeHtml(confirmLabel)}</button>
          </div>
        </section>
      </div>`;
    setOverlay(markup);
    focusFirstInOverlay();
  }

  function openCelebration(minutes, subjectId, options = {}) {
    const { early = false } = options;
    const subject = subjectById(subjectId);
    if (!isOverlayOpen()) {
      lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    const confettiColors = ['#E26A40', '#1F5A46', '#BD8B3A', '#4F6B9A', '#C9E3D4', '#F3C094'];
    const confetti = Array.from({ length: 10 }, (_, index) => {
      const left = 8 + index * 8.7;
      const delay = (index % 5) * 0.09;
      const color = confettiColors[index % confettiColors.length];
      return `<i class="confetti" style="left:${left}%;top:12%;background:${color};animation-delay:${delay}s"></i>`;
    }).join('');
    const notes = early
      ? '提前收工也没关系，重要的是你认真坐下来的这段时间。'
      : '专注的每一分钟都算数。站起来走走，喝口水，再继续。';
    const markup = `
      <div class="overlay overlay--center">
        <button type="button" class="overlay-backdrop" data-action="close-overlay" aria-label="关闭弹窗" tabindex="-1"></button>
        <section class="celebrate-card" role="dialog" aria-modal="true" aria-labelledby="celebrate-title" tabindex="-1">
          ${confetti}
          <div class="celebrate-badge">${icon('sparkle')}</div>
          <div class="celebrate-kicker">${early ? '提前收工，也很棒' : '专注完成'}</div>
          <h2 class="celebrate-title" id="celebrate-title">${early ? '这一段专注，算数。' : '又专注了一段好时光'}</h2>
          <div class="celebrate-minutes">+${minutes}<small>分钟</small></div>
          <p class="celebrate-copy">${escapeHtml(subject.name)} · 已记入今日专注。<br>${notes}</p>
          <button type="button" class="btn btn-primary btn-block" data-action="close-overlay" data-autofocus>收下这份专注</button>
        </section>
      </div>`;
    setOverlay(markup);
    focusFirstInOverlay();
  }

  // =========================================================
  // Timer, sound, wake lock
  // =========================================================
  function isTimerActive() {
    const timer = state.timer;
    return timer.running || timer.remainingSec < timer.durationSec;
  }

  function getRemainingSeconds() {
    const timer = state.timer;
    if (timer.running && Number.isFinite(timer.endAt)) {
      return Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    }
    return clamp(timer.remainingSec, 0, timer.durationSec);
  }

  function getElapsedSeconds() {
    const timer = state.timer;
    return clamp(timer.durationSec - getRemainingSeconds(), 0, timer.durationSec);
  }

  function resetTimerState(timer = state.timer) {
    timer.running = false;
    timer.endAt = null;
    timer.startedAt = null;
    timer.remainingSec = timer.durationSec;
  }

  function ensureAudio() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!audioCtx) audioCtx = new Audio();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    } catch (error) { /* audio is a nice-to-have */ }
  }

  function playChime() {
    try {
      ensureAudio();
      if (!audioCtx) return;
      const base = audioCtx.currentTime + 0.04;
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        const start = base + index * 0.16;
        const oscillator = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.11, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.85);
        oscillator.connect(gain);
        gain.connect(audioCtx.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.9);
      });
    } catch (error) { /* no-op */ }
  }

  async function requestWakeLock() {
    try {
      if (!('wakeLock' in navigator) || !state.timer.running || document.visibilityState !== 'visible') return;
      if (wakeLock) return;
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (error) { wakeLock = null; }
  }

  function releaseWakeLock() {
    try {
      if (wakeLock) {
        wakeLock.release().catch(() => {});
        wakeLock = null;
      }
    } catch (error) { wakeLock = null; }
  }

  function startTimerLoop() {
    if (timerHandle) return;
    timerHandle = setInterval(updateTimerDisplay, 250);
  }

  function stopTimerLoop() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function updateTimerDisplay() {
    if (!state.timer.running) return;
    const remaining = getRemainingSeconds();
    if (remaining <= 0) {
      finishTimerNaturally();
      return;
    }
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    const timeEl = document.getElementById('timer-time');
    if (timeEl) timeEl.textContent = `${pad2(minutes)}:${pad2(seconds)}`;
    const ring = document.getElementById('timer-progress');
    if (ring) {
      const progress = clamp((state.timer.durationSec - remaining) / state.timer.durationSec, 0, 1);
      ring.style.strokeDashoffset = String(TIMER_CIRC * (1 - progress));
    }
    document.title = `${pad2(minutes)}:${pad2(seconds)} · 专注中 — 拾阶`;
  }

  function recordSession(minutes, subjectId, startedAt, endedAt) {
    state.sessions.push({
      id: uid('session'),
      subjectId,
      minutes: Math.max(1, Math.round(minutes)),
      startedAt: Number.isFinite(startedAt) ? startedAt : endedAt - minutes * 60000,
      endedAt: Number.isFinite(endedAt) ? endedAt : Date.now()
    });
  }

  function startTimer() {
    const timer = state.timer;
    if (timer.running) return;
    if (!state.subjects.some((subject) => subject.id === timer.subjectId)) timer.subjectId = state.subjects[0].id;
    if (timer.remainingSec <= 0) timer.remainingSec = timer.durationSec;
    ensureAudio();
    timer.running = true;
    timer.endAt = Date.now() + timer.remainingSec * 1000;
    if (!timer.startedAt) timer.startedAt = Date.now();
    saveState();
    renderApp();
    requestWakeLock();
  }

  function pauseTimer() {
    const timer = state.timer;
    if (!timer.running) return;
    const remaining = getRemainingSeconds();
    if (remaining <= 0) {
      finishTimerNaturally();
      return;
    }
    timer.running = false;
    timer.remainingSec = remaining;
    timer.endAt = null;
    saveState();
    stopTimerLoop();
    releaseWakeLock();
    renderApp();
  }

  function finishTimerNaturally() {
    if (isFinishingTimer) return;
    const timer = state.timer;
    if (!timer.running) return;
    isFinishingTimer = true;
    const endedAt = Number.isFinite(timer.endAt) ? timer.endAt : Date.now();
    const minutes = Math.max(1, Math.round(timer.durationSec / 60));
    const subjectId = timer.subjectId;
    recordSession(minutes, subjectId, timer.startedAt || endedAt - timer.durationSec * 1000, endedAt);
    resetTimerState(timer);
    saveState();
    stopTimerLoop();
    releaseWakeLock();
    playChime();
    try { navigator.vibrate?.([90, 55, 90]); } catch (error) { /* no-op */ }
    renderApp();
    if (isOverlayOpen()) showToast(`专注完成，${minutes} 分钟已记入今日专注。`);
    else openCelebration(minutes, subjectId, { early: false });
    isFinishingTimer = false;
  }

  function reconcileTimerOnLoad() {
    const timer = state.timer;
    if (!timer.running) return '';
    if (!Number.isFinite(timer.endAt) || timer.endAt > Date.now()) return '';
    const endedAt = timer.endAt;
    const minutes = Math.max(1, Math.round(timer.durationSec / 60));
    recordSession(minutes, timer.subjectId, timer.startedAt || endedAt - timer.durationSec * 1000, endedAt);
    resetTimerState(timer);
    saveState();
    return `上次的 ${minutes} 分钟专注已完成，已自动记入学习记录。`;
  }

  function askTimerReset() {
    if (!isTimerActive()) return;
    openConfirm({
      title: '重新计时？',
      message: '这一段专注还没有记录，重新开始后会从当前时长重新倒数。',
      confirmLabel: '重新计时', confirmAction: 'timer-reset',
      danger: false, iconName: 'reset'
    });
  }

  function askTimerFinish() {
    if (!isTimerActive()) return;
    const elapsed = getElapsedSeconds();
    if (elapsed < 60) {
      resetTimerState();
      saveState();
      stopTimerLoop();
      releaseWakeLock();
      renderApp();
      showToast('不足 1 分钟，本次专注不记录。');
      return;
    }
    const minutes = Math.floor(elapsed / 60);
    openConfirm({
      title: '提前结束并记录？',
      message: `这一段专注已进行 ${minutes} 分钟，结束后会记入「今日专注」。`,
      confirmLabel: `记录 ${minutes} 分钟`,
      confirmAction: 'timer-finish-confirm',
      danger: false, iconName: 'check'
    });
  }

  function confirmTimerFinish() {
    const timer = state.timer;
    const elapsed = getElapsedSeconds();
    const subjectId = timer.subjectId;
    const startedAt = timer.startedAt;
    const minutes = Math.floor(elapsed / 60);
    if (minutes < 1) {
      resetTimerState(timer);
      saveState();
      stopTimerLoop();
      releaseWakeLock();
      closeOverlay();
      renderApp();
      showToast('不足 1 分钟，本次专注不记录。');
      return;
    }
    recordSession(minutes, subjectId, startedAt || Date.now() - minutes * 60000, Date.now());
    resetTimerState(timer);
    saveState();
    stopTimerLoop();
    releaseWakeLock();
    closeOverlay();
    renderApp();
    openCelebration(minutes, subjectId, { early: true });
  }

  // =========================================================
  // Rendering — shell & navigation
  // =========================================================
  function renderTopbar() {
    const name = state.profile.name.trim();
    const letter = (name ? Array.from(name)[0] : '拾').toUpperCase();
    return `
      <header class="topbar">
        <button type="button" class="brand" data-action="go" data-tab="today" aria-label="拾阶 · 回到今日">
          <svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><use href="#i-brand"></use></svg>
          <span class="brand-text"><span class="brand-name">拾阶</span><span class="brand-sub">考研工作台</span></span>
        </button>
        <button type="button" class="avatar-btn" data-action="go" data-tab="me" aria-label="打开我的学习桌">${escapeHtml(letter)}</button>
      </header>`;
  }

  function renderTabbar() {
    const dueCount = dueMistakes().length;
    const items = [
      { id: 'today', label: '今日', iconName: 'home' },
      { id: 'plan', label: '计划', iconName: 'calendar' },
      { id: 'focus', label: '专注', iconName: 'timer' },
      { id: 'mistake', label: '错题', iconName: 'book' },
      { id: 'me', label: '我的', iconName: 'user' }
    ];
    return `
      <nav class="tabbar" aria-label="主导航">
        ${items.map((item) => `
          <button type="button" class="tab ${ui.tab === item.id ? 'is-active' : ''}" data-action="go" data-tab="${item.id}" aria-current="${ui.tab === item.id ? 'page' : 'false'}">
            <span class="tab-icon">
              ${icon(item.iconName)}
              ${item.id === 'mistake' && dueCount > 0 ? `<span class="tab-badge" aria-label="${dueCount} 道今日待复习">${dueCount > 99 ? '99+' : dueCount}</span>` : ''}
            </span>
            <span class="tab-label">${item.label}</span>
          </button>`).join('')}
      </nav>`;
  }

  function escapeSelectorValue(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, '\\$&');
  }

  function selectorForElement(element) {
    const parts = [];
    if (element.id) parts.push(`#${escapeSelectorValue(element.id)}`);
    ['data-action', 'data-id', 'data-tab', 'data-date', 'data-filter', 'data-subject', 'data-seconds'].forEach((attribute) => {
      if (!element.hasAttribute(attribute)) return;
      parts.push(`[${attribute}="${escapeSelectorValue(element.getAttribute(attribute) || '')}"]`);
    });
    return parts.join('');
  }

  function captureAppFocus() {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !app.contains(active)) return null;
    const selector = selectorForElement(active);
    if (!selector) return { selector: '', index: -1 };
    const matches = Array.from(app.querySelectorAll(selector));
    return { selector, index: Math.max(0, matches.indexOf(active)) };
  }

  function focusActiveTab() {
    const target = app.querySelector(`.tabbar .tab[data-tab="${ui.tab}"]`);
    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
  }

  function restoreAppFocus(snapshot) {
    if (!snapshot) return;
    let target = null;
    if (snapshot.selector) target = app.querySelectorAll(snapshot.selector)[snapshot.index] || null;
    if (target instanceof HTMLElement && target.disabled) target = null;
    if (!(target instanceof HTMLElement)) {
      if (state.onboarded) focusActiveTab();
      return;
    }
    target.focus({ preventScroll: true });
  }

  function renderApp() {
    const focusSnapshot = captureAppFocus();
    if (!state.onboarded) {
      app.classList.add('is-onboarding');
      app.innerHTML = ui.setupStage === 'welcome' ? renderWelcome() : renderSetup();
      document.title = '拾阶 · 考研工作台';
      return;
    }
    app.classList.remove('is-onboarding');
    let content = '';
    if (ui.tab === 'today') content = renderToday();
    else if (ui.tab === 'plan') content = renderPlan();
    else if (ui.tab === 'focus') content = renderFocus();
    else if (ui.tab === 'mistake') content = renderMistakes();
    else content = renderMe();
    app.innerHTML = `${renderTopbar()}<main class="main" id="main-content">${content}</main>${renderTabbar()}`;
    if (state.timer.running) {
      startTimerLoop();
      updateTimerDisplay();
    } else {
      stopTimerLoop();
      document.title = '拾阶 · 考研工作台';
    }
    restoreAppFocus(focusSnapshot);
  }

  // =========================================================
  // Rendering — welcome & setup
  // =========================================================
  function renderWelcomeArt() {
    return `
      <svg viewBox="0 0 340 310" role="img" aria-label="层层向上的阶梯，顶端插着一面小旗">
        <defs>
          <linearGradient id="blockShade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="rgba(255,255,255,.13)"/>
            <stop offset="1" stop-color="rgba(0,0,0,.10)"/>
          </linearGradient>
        </defs>
        <circle cx="190" cy="152" r="126" fill="#F1DFC7"/>
        <circle cx="190" cy="152" r="99" fill="none" stroke="rgba(189,139,58,.32)" stroke-width="1.6" stroke-dasharray="2 9" stroke-linecap="round"/>
        <circle cx="280" cy="63" r="26" fill="#E26A40"/>
        <circle cx="280" cy="63" r="36" fill="none" stroke="rgba(226,106,64,.23)" stroke-width="2"/>
        <circle cx="280" cy="63" r="46" fill="none" stroke="rgba(226,106,64,.10)" stroke-width="2"/>
        <path d="M35 202 C 86 148, 171 118, 246 54" fill="none" stroke="rgba(31,90,70,.38)" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="2 10"/>
        <path d="M244 60l16-12 3 19-10-5z" fill="#1F5A46" opacity=".75"/>
        <ellipse cx="174" cy="284" rx="128" ry="12" fill="#21382E" opacity=".10"/>
        <rect x="47" y="230" width="67" height="52" rx="7" fill="#A9C4B5"/>
        <rect x="47" y="230" width="67" height="52" rx="7" fill="url(#blockShade)"/>
        <rect x="47" y="230" width="67" height="9" rx="4.5" fill="#D5E4DA"/>
        <rect x="114" y="198" width="67" height="84" rx="7" fill="#5E9480"/>
        <rect x="114" y="198" width="67" height="84" rx="7" fill="url(#blockShade)"/>
        <rect x="114" y="198" width="67" height="9" rx="4.5" fill="#9CC1B0"/>
        <rect x="181" y="164" width="67" height="118" rx="7" fill="#2D6C56"/>
        <rect x="181" y="164" width="67" height="118" rx="7" fill="url(#blockShade)"/>
        <rect x="181" y="164" width="67" height="9" rx="4.5" fill="#73A793"/>
        <rect x="248" y="130" width="67" height="152" rx="7" fill="#1B4E3D"/>
        <rect x="248" y="130" width="67" height="152" rx="7" fill="url(#blockShade)"/>
        <rect x="248" y="130" width="67" height="9" rx="4.5" fill="#4A816C"/>
        <rect x="122" y="186" width="38" height="7" rx="2.5" fill="#F3E6CE"/>
        <rect x="125" y="178" width="31" height="7" rx="2.5" fill="#E26A40"/>
        <rect x="128" y="170" width="24" height="7" rx="2.5" fill="#F3E6CE"/>
        <path d="M281 130V68" stroke="#173B30" stroke-width="3" stroke-linecap="round"/>
        <path d="M282 71c12 1 18 5 31 9-12 4-20 8-31 10z" fill="#E26A40"/>
        <circle cx="281" cy="65" r="4.2" fill="#F0B253"/>
        <path d="M75 110l3.2 8.6 8.6 3.2-8.6 3.2-3.2 8.6-3.2-8.6-8.6-3.2 8.6-3.2z" fill="#BD8B3A" opacity=".58"/>
        <path d="M121 55l2.3 6.2 6.2 2.3-6.2 2.3-2.3 6.2-2.3-6.2-6.2-2.3 6.2-2.3z" fill="#1F5A46" opacity=".36"/>
        <circle cx="305" cy="144" r="4.5" fill="#1F5A46" opacity=".30"/>
        <circle cx="53" cy="153" r="5" fill="#E26A40" opacity=".36"/>
        <circle cx="232" cy="256" r="3.5" fill="#FFF8EB" opacity=".75"/>
      </svg>`;
  }

  function renderWelcome() {
    return `
      <section class="welcome">
        <div class="welcome-top">
          <div class="welcome-brand">
            <svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><use href="#i-brand"></use></svg>
            <span>拾阶</span>
          </div>
          <span class="welcome-edition">考研工作台</span>
        </div>
        <div class="welcome-art">${renderWelcomeArt()}</div>
        <div class="welcome-copy">
          <span class="kicker">把每一天，走成上岸的路</span>
          <h1>把每一天，<br>走成<em>上岸</em>的路。</h1>
          <p>不用把一整年都扛在今天。安排好几件小事，专注二十五分钟，再回头看一眼错题——剩下的，交给重复。</p>
          <div class="welcome-chips">
            <span class="welcome-chip">${icon('check')}今日计划</span>
            <span class="welcome-chip">${icon('check')}专注计时</span>
            <span class="welcome-chip">${icon('check')}错题复习</span>
            <span class="welcome-chip">${icon('check')}学习报告</span>
          </div>
        </div>
        <div class="welcome-actions">
          <button type="button" class="btn btn-primary btn-block" data-action="start-setup">开始布置我的书桌 ${icon('arrow-right')}</button>
          <button type="button" class="demo-link" data-action="load-demo">先看看示例工作台 ${icon('arrow-up-right')}</button>
        </div>
      </section>`;
  }

  function renderOnboardingSubjects() {
    return onboardingSubjects.map((subject) => `
      <button type="button" class="subject-toggle ${subject.selected ? 'is-selected' : ''}" data-action="toggle-onboarding-subject" data-id="${escapeHtml(subject.id)}" aria-pressed="${subject.selected}" style="--subject-color:${subject.color};--subject-soft:${subject.soft}">
        <i class="subject-dot" style="--dot:${subject.color}"></i>
        <span>${escapeHtml(subject.name)}</span>
        <span class="check">${icon('check')}</span>
      </button>`).join('');
  }

  function refreshOnboardingSubjects() {
    const box = document.getElementById('onboarding-subjects');
    if (box) box.innerHTML = renderOnboardingSubjects();
  }

  function renderSetup() {
    const goalOptions = [
      { value: 180, label: '3 小时' },
      { value: 300, label: '5 小时' },
      { value: 420, label: '7 小时' },
      { value: 540, label: '9 小时' }
    ];
    return `
      <section class="setup">
        <div class="setup-top">
          <div class="welcome-brand">
            <svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><use href="#i-brand"></use></svg>
            <span>拾阶</span>
          </div>
          <button type="button" class="text-link" data-action="setup-back">${icon('chevron-left')}返回</button>
        </div>
        <div class="setup-head">
          <h1>先定下你的节奏</h1>
          <p>不用一次想得很远。把方向和每天的时间定下来，剩下的交给每一天。</p>
        </div>
        <form id="setup-form" data-form="setup" novalidate>
          <section class="form-section">
            <div class="form-section-title"><span class="step-no">01</span><h2>怎么称呼你</h2><span class="optional">院校与专业可不填</span></div>
            <div class="form-stack">
              <div class="field"><label for="setup-name">称呼<span class="req">*</span></label><input id="setup-name" name="name" type="text" maxlength="12" placeholder="比如：明楠" autocomplete="nickname" data-autofocus></div>
              <div class="field-row">
                <div class="field"><label for="setup-school">目标院校</label><input id="setup-school" name="school" type="text" maxlength="30" placeholder="比如：华东师范大学" autocomplete="off"></div>
                <div class="field"><label for="setup-major">目标专业</label><input id="setup-major" name="major" type="text" maxlength="30" placeholder="比如：新闻与传播" autocomplete="off"></div>
              </div>
            </div>
          </section>
          <section class="form-section">
            <div class="form-section-title"><span class="step-no">02</span><h2>定下考试日与节奏</h2></div>
            <div class="form-stack">
              <div class="field">
                <label for="setup-exam">目标考试日<span class="req">*</span></label>
                <input id="setup-exam" name="examDate" type="date" value="${defaultExamDate()}" required>
                <p class="field-hint">先用一个参考日期也没关系，之后可在设置里随时修改。请以官方通知为准。</p>
              </div>
              <fieldset class="field">
                <legend>每天希望学多久</legend>
                <div class="choice-row">
                  ${goalOptions.map((option) => `<label class="choice"><input type="radio" name="dailyGoal" value="${option.value}" ${option.value === 300 ? 'checked' : ''}><span>${option.label}</span></label>`).join('')}
                </div>
                <p class="field-hint">只是方向，不是枷锁。完成比完美更重要。</p>
              </fieldset>
            </div>
          </section>
          <section class="form-section">
            <div class="form-section-title"><span class="step-no">03</span><h2>你的学习科目</h2><span class="optional">可多选</span></div>
            <div class="subject-grid" id="onboarding-subjects">${renderOnboardingSubjects()}</div>
            <div class="custom-subject-row">
              <input id="onboarding-custom-subject" class="plain-input" type="text" maxlength="8" placeholder="没有你的科目？在这里添加" aria-label="自定义科目名称" autocomplete="off" data-enter-add>
              <button type="button" class="btn btn-secondary btn-small" data-action="add-onboarding-subject">添加</button>
            </div>
            <p class="field-hint">默认全选，不考数学可以点一下取消。之后也能在设置里增删。</p>
          </section>
          <div class="setup-footer">
            <button type="submit" class="btn btn-primary btn-block">布置好了，开始备考 ${icon('arrow-right')}</button>
            <p class="setup-footnote">${icon('lock')}数据只保存在这台设备上</p>
          </div>
        </form>
      </section>`;
  }

  function addOnboardingSubject() {
    const input = document.getElementById('onboarding-custom-subject');
    if (!input) return;
    const name = input.value.trim().slice(0, 8);
    if (!name) {
      showToast('先输入一个科目名称吧。');
      input.focus();
      return;
    }
    if (onboardingSubjects.some((subject) => subject.name.toLowerCase() === name.toLowerCase())) {
      showToast(`已经有「${name}」这个科目啦。`);
      input.select();
      return;
    }
    if (onboardingSubjects.length >= 10) {
      showToast('科目最多添加 10 个，够用就好。');
      return;
    }
    const palette = pickSubjectColor(onboardingSubjects);
    onboardingSubjects.push({ id: uid('subject'), name, color: palette.color, soft: palette.soft, selected: true });
    refreshOnboardingSubjects();
    input.value = '';
    input.focus();
  }

  function submitSetup(form) {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const examDate = String(data.get('examDate') || '');
    if (!name) {
      showToast('先告诉我怎么称呼你吧。');
      form.querySelector('[name="name"]')?.focus();
      return;
    }
    if (!isDateStr(examDate)) {
      showToast('请选择一个有效的目标考试日。');
      form.querySelector('[name="examDate"]')?.focus();
      return;
    }
    const chosen = onboardingSubjects.filter((subject) => subject.selected);
    if (!chosen.length) {
      showToast('至少选择或添加一个学习科目。');
      return;
    }
    const next = createEmptyState();
    next.onboarded = true;
    next.createdAt = Date.now();
    next.profile = {
      name: name.slice(0, 12),
      school: String(data.get('school') || '').trim().slice(0, 30),
      major: String(data.get('major') || '').trim().slice(0, 30),
      examDate,
      dailyGoal: clamp(Math.round(Number(data.get('dailyGoal')) || 300), 30, 900)
    };
    next.subjects = chosen.map((subject) => ({ id: subject.id, name: subject.name, color: subject.color, soft: subject.soft }));
    next.timer.subjectId = next.subjects[0].id;
    state = next;
    saveState();
    ui.tab = 'today';
    ui.selectedDate = todayStr();
    renderApp();
    window.scrollTo(0, 0);
    showToast('书桌布置好了，写下今天的第一件小事吧。');
  }

  // =========================================================
  // Rendering — today
  // =========================================================
  function renderTaskRow(task) {
    const subject = subjectById(task.subjectId);
    const id = escapeHtml(task.id);
    return `
      <div class="task-row ${task.done ? 'is-done' : ''}" data-task-id="${id}">
        <button type="button" class="task-check" role="checkbox" aria-checked="${task.done}" aria-label="${task.done ? '标记为未完成' : '标记为已完成'}：${escapeHtml(task.title)}" data-action="toggle-task" data-id="${id}">
          <span class="box">${icon('check')}</span>
        </button>
        <button type="button" class="task-body" data-action="edit-task" data-id="${id}" aria-label="编辑任务：${escapeHtml(task.title)}">
          <span class="task-title">${escapeHtml(task.title)}</span>
          <span class="task-meta">
            <span class="subject-name"><i class="subject-dot" style="--dot:${subject.color}"></i>${escapeHtml(subject.name)}</span>
            <span class="meta-sep">·</span>
            <span>${task.minutes} 分钟</span>
          </span>
        </button>
        <button type="button" class="row-edit" data-action="edit-task" data-id="${id}" aria-label="编辑任务">${icon('chevron-right')}</button>
      </div>`;
  }

  function renderToday() {
    const today = todayStr();
    const now = new Date();
    const profile = state.profile;
    const tasks = tasksForDate(today);
    const doneCount = tasks.filter((task) => task.done).length;
    const total = tasks.length;
    const percent = total ? Math.round((doneCount / total) * 100) : 0;
    const plannedMinutes = sum(tasks, (task) => task.minutes);
    const focusMinutes = minutesOnDate(today);
    const streak = getStreak();
    const daysLeft = diffDays(today, profile.examDate);
    const overdue = daysLeft < 0;
    const examDate = parseDateStr(profile.examDate);
    const target = [profile.school, profile.major].filter(Boolean).join(' · ') || '目标院校与专业待定';
    const quote = quoteOfDay();

    let kicker = '距离考试还有';
    let number = daysLeft;
    let targetLine = target;
    if (overdue) {
      kicker = '目标考试日已过去';
      number = Math.abs(daysLeft);
      targetLine = `${formatDateDots(profile.examDate)} · 可在设置中更新考试日`;
    } else if (daysLeft === 0) {
      kicker = '今天就是考试日';
      number = 0;
      targetLine = '稳住。你走过的每一步，都算数。';
    }

    const sortedForHome = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || a.createdAt - b.createdAt);
    const homeTasks = sortedForHome.slice(0, 5);
    const nextTask = sortedForHome.find((task) => !task.done);

    let tasksHtml = '';
    if (!total) {
      tasksHtml = `
        <div class="empty-state">
          <div class="empty-art">${icon('flag')}</div>
          <h3>今天还是一张白纸</h3>
          <p>先写下最重要的一件事。不用多，开始了就好。</p>
          <button type="button" class="btn btn-primary btn-small" data-action="new-task" data-date="${today}">${icon('plus')}添加第一项任务</button>
        </div>`;
    } else {
      tasksHtml = `<div class="task-list">${homeTasks.map(renderTaskRow).join('')}</div>`;
    }

    let nextHtml = '';
    if (nextTask) {
      nextHtml = `
        <div class="next-card">
          <div class="next-icon">${icon('clock')}</div>
          <div class="next-copy">
            <div class="next-kicker">下一件小事</div>
            <div class="next-title">${escapeHtml(nextTask.title)}</div>
          </div>
          <button type="button" class="pill-btn" data-action="focus-task" data-id="${escapeHtml(nextTask.id)}">去专注</button>
        </div>`;
    } else if (total) {
      nextHtml = `
        <div class="next-card is-clear">
          <div class="next-icon">${icon('check')}</div>
          <div class="next-copy">
            <div class="next-kicker">今日计划已全部完成</div>
            <div class="next-title">把剩下的时间，交给复盘和休息。</div>
          </div>
        </div>`;
    }

    return `
      <section class="home-head">
        <div>
          <p class="eyebrow">${formatDateFull(today)}</p>
          <h1>${getGreeting()}，${escapeHtml(profile.name || '同学')}</h1>
          <p class="home-date">${focusMinutes > 0 ? `今天已经专注了 ${focusMinutes} 分钟` : '新的一天，从一件小事开始'}</p>
        </div>
        <span class="streak-pill">${icon('flame')}${streak > 0 ? `连续 ${streak} 天` : '从今天开始'}</span>
      </section>

      <section class="countdown-card ${overdue ? 'is-past' : ''}" aria-label="考试倒计时">
        <svg class="countdown-art" viewBox="0 0 225 205" aria-hidden="true">
          <circle class="sun" cx="188" cy="42" r="37"/>
          <circle class="arc" cx="160" cy="56" r="88"/>
          <circle class="arc" cx="160" cy="56" r="62"/>
          <path class="steps" d="M104 205v-24h20v-24h20v-24h20v-24h22V85h22"/>
        </svg>
        <div class="countdown-left">
          <span class="countdown-kicker">${kicker}</span>
          <div class="countdown-number"><strong>${number}</strong><span>天</span></div>
          <div class="countdown-target">${icon('flag')}<span>${escapeHtml(targetLine)}</span></div>
        </div>
        <div class="exam-stamp" aria-hidden="true">
          <span class="stamp-month">${examDate.getMonth() + 1}月</span>
          <span class="stamp-day">${pad2(examDate.getDate())}</span>
          <span class="stamp-year">${examDate.getFullYear()}</span>
        </div>
      </section>

      <section class="glance-card" aria-label="今日进度">
        <div class="glance-top">
          <div>
            <div class="glance-title">今日进度</div>
            <div class="glance-sub">${total ? `${doneCount} / ${total} 项已完成 · 计划 ${plannedMinutes} 分钟` : '今天还没有计划'}</div>
          </div>
          <div class="glance-percent">${percent}<small>%</small></div>
        </div>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="今日计划完成度"><div class="progress-fill" style="width:${percent}%"></div></div>
        <div class="glance-meta">
          <span>已完成 <b>${doneCount}</b> 项</span>
          <span>今日专注 <b>${focusMinutes}</b> 分钟</span>
        </div>
      </section>

      <div class="section-head">
        <h2>今日计划<span class="section-sub">${total ? `${doneCount} / ${total}` : '慢慢来'}</span></h2>
        <button type="button" class="pill-btn" data-action="new-task" data-date="${today}">${icon('plus')}加一项</button>
      </div>
      ${tasksHtml}
    ${total > homeTasks.length ? `<div style="text-align:center;margin-top:10px"><button type="button" class="text-link" data-action="view-today-plan">查看全部 ${total} 项 ${icon('arrow-right')}</button></div>` : ''}
      ${nextHtml}

      <section class="quote-card" aria-label="今日一句">
        <div class="quote-mark" aria-hidden="true">“</div>
        <div class="quote-head">${icon('sparkle')}今日一句</div>
        <p class="quote-text">${escapeHtml(quote.text)}</p>
        <p class="quote-by">—— ${escapeHtml(quote.by)}</p>
      </section>`;
  }

  // =========================================================
  // Rendering — plan
  // =========================================================
  function renderPlan() {
    const today = todayStr();
    let selected = isDateStr(ui.selectedDate) ? ui.selectedDate : today;
    ui.selectedDate = selected;
    const weekDays = weekDaysFor(selected);
    const weekLabel = getWeekLabel(weekDays);
    const selectedDate = parseDateStr(selected);
    const isToday = selected === today;
    const dayTasks = tasksForDate(selected)
      .slice()
      .sort((a, b) => Number(a.done) - Number(b.done) || a.createdAt - b.createdAt);
    const doneCount = dayTasks.filter((task) => task.done).length;
    const plannedMinutes = sum(dayTasks, (task) => task.minutes);
    const overdue = state.tasks.filter((task) => !task.done && task.date < today);

    const dayButtons = weekDays.map((dateStr, index) => {
      const date = parseDateStr(dateStr);
      const count = tasksForDate(dateStr).length;
      const selectedClass = dateStr === selected ? 'is-selected' : '';
      const todayClass = dateStr === today ? 'is-today' : '';
      const hasTasksClass = count ? 'has-tasks' : '';
      return `
        <button type="button" class="day-btn ${selectedClass} ${todayClass} ${hasTasksClass}" data-action="pick-date" data-date="${dateStr}" aria-pressed="${dateStr === selected}" ${dateStr === today ? 'aria-current="date"' : ''} aria-label="${formatDateWithWeek(dateStr)}，${count ? `共 ${count} 个任务` : '暂无任务'}">
          <span class="dow">${DAY_LABELS[date.getDay()]}</span>
          <span class="dnum">${date.getDate()}</span>
          <span class="dot" aria-hidden="true"></span>
        </button>`;
    }).join('');

    const tasksHtml = dayTasks.length
      ? `<div class="task-list">${dayTasks.map(renderTaskRow).join('')}</div>`
      : `<div class="empty-state">
          <div class="empty-art">${icon('calendar')}</div>
          <h3>${isToday ? '今天还是一张白纸' : '这一天还没有安排'}</h3>
          <p>${isToday ? '先写下最重要的一件事，不用多，开始了就好。' : '提前想好要做什么，到时候就少一点犹豫。'}</p>
          <button type="button" class="btn btn-primary btn-small" data-action="new-task" data-date="${selected}">${icon('plus')}添加一项任务</button>
        </div>`;

    const overdueHtml = isToday && overdue.length
      ? `<div class="overdue-card">
          <div class="overdue-copy"><strong>有 ${overdue.length} 项旧计划还停在之前</strong><span>不必重新开始，把它们带回今天就好。</span></div>
          <button type="button" class="pill-btn" data-action="move-overdue">移到今天</button>
        </div>`
      : '';

    return `
      <section class="page-head">
        <p class="eyebrow">PLAN</p>
        <h1>把大目标，拆成小步</h1>
        <p class="head-note">按周安排，按天完成。旧计划可以一键带回今天。</p>
      </section>

      <section class="week-card" aria-label="按周选择日期">
        <div class="week-top">
          <button type="button" class="week-nav" data-action="shift-week" data-days="-7" aria-label="上一周">${icon('chevron-left')}</button>
          <span class="week-label">${weekLabel}</span>
          <button type="button" class="week-nav" data-action="shift-week" data-days="7" aria-label="下一周">${icon('chevron-right')}</button>
        </div>
        <div class="week-days">${dayButtons}</div>
      </section>

      <div class="day-heading">
        <div>
          <h2>${formatMonthDay(selected)} · 周${DAY_LABELS[selectedDate.getDay()]}</h2>
          <p class="day-note">${isToday ? '今天 · ' : ''}${dayTasks.length ? `共 ${dayTasks.length} 项 · 已完成 ${doneCount} 项 · 预计 ${plannedMinutes} 分钟` : '还没有安排'}</p>
        </div>
        <div class="day-head-actions">
          ${!isToday ? `<button type="button" class="text-link" data-action="go-today">今天</button>` : ''}
          <button type="button" class="text-link" data-action="new-task" data-date="${selected}">${icon('plus')}添加</button>
        </div>
      </div>
      ${overdueHtml}
      ${tasksHtml}`;
  }

  // =========================================================
  // Rendering — focus
  // =========================================================
  function renderFocus() {
    const timer = state.timer;
    if (!state.subjects.some((subject) => subject.id === timer.subjectId)) timer.subjectId = state.subjects[0].id;
    const subject = subjectById(timer.subjectId);
    const active = isTimerActive();
    const running = timer.running;
    const paused = !running && active;
    const remaining = getRemainingSeconds();
    const elapsed = timer.durationSec - remaining;
    const progress = clamp(elapsed / timer.durationSec, 0, 1);
    const dashOffset = TIMER_CIRC * (1 - progress);
    const timeText = `${pad2(Math.floor(remaining / 60))}:${pad2(remaining % 60)}`;
    const durationMinutes = Math.round(timer.durationSec / 60);
    const presets = TIMER_PRESETS.includes(durationMinutes)
      ? TIMER_PRESETS
      : [...TIMER_PRESETS, durationMinutes].sort((a, b) => a - b);
    const today = todayStr();
    const todaySessions = sessionsForDate(today).slice().sort((a, b) => b.endedAt - a.endedAt);
    const todayMinutes = sum(todaySessions, (session) => session.minutes);
    const caption = running ? '专注中' : (paused ? '已暂停' : '准备专注');
    const stateNote = running ? '保持节奏，结束时会提醒你' : (paused ? '时间已停住，休息一下再继续' : '一次只做一件事');
    const mainAction = running ? 'timer-pause' : 'timer-start';
    const mainLabel = running ? '暂停一下' : (paused ? '继续专注' : '开始专注');
    const mainIcon = running ? 'pause' : 'play';

    const subjectChips = state.subjects.map((item) => `
      <button type="button" class="subject-chip ${item.id === timer.subjectId ? 'is-active' : ''}" data-action="pick-focus-subject" data-id="${escapeHtml(item.id)}" aria-pressed="${item.id === timer.subjectId}" aria-disabled="${active}" style="${subjectVars(item)}">
        <i class="subject-dot"></i>${escapeHtml(item.name)}
      </button>`).join('');

    const durationChips = presets.map((minutes) => `
      <button type="button" class="duration-chip ${minutes === durationMinutes ? 'is-active' : ''}" data-action="pick-duration" data-seconds="${minutes * 60}" ${active ? 'disabled' : ''} aria-pressed="${minutes === durationMinutes}">${minutes} 分钟</button>`).join('');

    const sessionRows = todaySessions.map((session) => {
      const item = subjectById(session.subjectId);
      const timeRange = `${formatClock(session.startedAt)} – ${formatClock(session.endedAt)}`;
      return `
        <div class="session-row">
          <div class="session-icon" style="${subjectVars(item)}">${icon('clock')}</div>
          <div class="session-copy">
            <div class="session-subject">${escapeHtml(item.name)}</div>
            <div class="session-time">${timeRange}</div>
          </div>
          <div class="session-min">+${session.minutes} 分钟</div>
        </div>`;
    }).join('');

    return `
      <section class="page-head">
        <p class="eyebrow">FOCUS</p>
        <h1>专注这一页</h1>
        <p class="head-note">把手机放远一点，让这一段时间只属于眼前的一件事。</p>
      </section>

      <div class="focus-subjects" role="group" aria-label="选择专注科目">${subjectChips}</div>

      <section class="timer-stage ${running ? 'is-running' : ''} ${paused ? 'is-paused' : ''}" aria-label="专注计时器">
        <div class="timer-subject-line" style="${subjectVars(subject)}"><i class="subject-dot"></i>${escapeHtml(subject.name)}</div>
        <div class="timer-ring-wrap">
          <svg class="timer-ring" viewBox="0 0 264 264" aria-hidden="true">
            <circle class="ring-track" cx="132" cy="132" r="${TIMER_RING_R}"></circle>
            <circle id="timer-progress" class="ring-progress" cx="132" cy="132" r="${TIMER_RING_R}" stroke-dasharray="${TIMER_CIRC.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}"></circle>
          </svg>
          <div class="timer-center">
            <div class="timer-caption">${caption}</div>
            <div class="timer-time" id="timer-time" role="timer" aria-label="专注倒计时">${timeText}</div>
            <div class="timer-state-note">${stateNote}</div>
          </div>
        </div>
        <div class="duration-row" role="group" aria-label="选择专注时长">${durationChips}</div>
        <div class="timer-actions">
          <button type="button" class="btn btn-primary timer-main-btn" data-action="${mainAction}">${icon(mainIcon)}${mainLabel}</button>
          ${active ? `<button type="button" class="timer-reset-btn" data-action="timer-reset" aria-label="重新计时">${icon('reset')}</button>` : ''}
        </div>
        ${active ? `<button type="button" class="timer-finish" data-action="timer-finish">提前结束并记录</button>` : ''}
      </section>

      <p class="focus-tip">${icon('sparkle')}<span>专注结束时会有提示音。中途切到别的页面或锁屏，计时也不会停。</span></p>

      <div class="section-head compact">
        <h2>今日专注记录<span class="section-sub">${todayMinutes} 分钟</span></h2>
      </div>
      ${todaySessions.length ? sessionRows : `<div class="session-empty">今天还没有专注记录。<br>从一段 25 分钟的专注开始吧。</div>`}`;
  }

  // =========================================================
  // Rendering — mistakes
  // =========================================================
  function getFilteredMistakes() {
    const today = todayStr();
    let list = state.mistakes.slice();
    if (ui.mistakeFilter === 'pending') list = list.filter((mistake) => !mistake.mastered);
    else if (ui.mistakeFilter === 'mastered') list = list.filter((mistake) => mistake.mastered);
    if (ui.mistakeSubject !== 'all') list = list.filter((mistake) => mistake.subjectId === ui.mistakeSubject);
    const query = ui.mistakeQuery.trim().toLowerCase();
    if (query) {
      list = list.filter((mistake) => {
        const subject = subjectById(mistake.subjectId);
        return `${mistake.question} ${mistake.analysis} ${mistake.reason} ${subject.name}`.toLowerCase().includes(query);
      });
    }
    return list.sort((a, b) => {
      const rank = (mistake) => mistake.mastered ? 2 : ((!mistake.nextReviewAt || mistake.nextReviewAt <= today) ? 0 : 1);
      const rankDiff = rank(a) - rank(b);
      if (rankDiff) return rankDiff;
      if (rank(a) === 0) return (a.nextReviewAt || '').localeCompare(b.nextReviewAt || '') || b.createdAt - a.createdAt;
      if (rank(a) === 1) return (a.nextReviewAt || '').localeCompare(b.nextReviewAt || '') || b.createdAt - a.createdAt;
      return b.createdAt - a.createdAt;
    });
  }

  function renderMistakeResults() {
    const list = getFilteredMistakes();
    if (!state.mistakes.length) {
      return `
        <div class="empty-state" style="margin-top:4px">
          <div class="empty-art coral">${icon('book')}</div>
          <h3>错题本还空着</h3>
          <p>错题不是失败，是下一次得分的线索。记下卡住你的那一点，定期回来看看它。</p>
          <button type="button" class="btn btn-primary btn-small" data-action="new-mistake">${icon('plus')}录入第一道错题</button>
        </div>`;
    }
    if (!list.length) {
      return `<div class="no-results">没有符合条件的错题。<br>换一个关键词或筛选条件试试。</div>`;
    }
    const cards = list.map((mistake) => {
      const subject = subjectById(mistake.subjectId);
      return `
        <article class="mistake-card" role="button" tabindex="0" data-action="open-mistake" data-id="${escapeHtml(mistake.id)}" aria-label="查看错题：${escapeHtml(mistake.question.slice(0, 50))}" style="${subjectVars(subject)}">
          <div class="mistake-top">
            <span class="subject-tag"><i class="subject-dot"></i>${escapeHtml(subject.name)}</span>
            ${statusPill(mistake)}
          </div>
          <p class="mistake-question">${escapeHtml(mistake.question)}</p>
          <div class="mistake-foot">
            <span class="reason-tag">${escapeHtml(mistake.reason || '未标注错因')}</span>
            <span class="mistake-more">查看复盘 ${icon('arrow-right')}</span>
          </div>
        </article>`;
    }).join('');
    return `<div class="mistake-meta"><span>共 ${list.length} 道题</span><span>${dueMistakes().length ? `${dueMistakes().length} 道今天到期` : '今天没有到期错题'}</span></div>${cards}<p class="list-end-note">按间隔重复安排复习 · 记住了就往后放一放</p>`;
  }

  function renderMistakes() {
    if (ui.mistakeSubject !== 'all' && !state.subjects.some((subject) => subject.id === ui.mistakeSubject)) ui.mistakeSubject = 'all';
    const total = state.mistakes.length;
    const pending = pendingMistakes().length;
    const mastered = total - pending;
    const due = dueMistakes().length;
    const statusTabs = [
      { key: 'all', label: `全部 ${total}` },
      { key: 'pending', label: `待复习 ${pending}` },
      { key: 'mastered', label: `已掌握 ${mastered}` }
    ].map((tab) => `<button type="button" class="status-tab ${ui.mistakeFilter === tab.key ? 'is-active' : ''}" data-action="filter-mistakes" data-filter="${tab.key}" aria-pressed="${ui.mistakeFilter === tab.key}">${tab.label}</button>`).join('');
    const subjectChips = [{ id: 'all', name: '全部科目' }, ...state.subjects].map((subject) => {
      const isAll = subject.id === 'all';
      return `<button type="button" class="filter-chip ${ui.mistakeSubject === subject.id ? 'is-active' : ''}" data-action="filter-mistake-subject" data-subject="${escapeHtml(subject.id)}" aria-pressed="${ui.mistakeSubject === subject.id}" style="${isAll ? '' : subjectVars(subject)}">${isAll ? '' : '<i class="subject-dot"></i>'}${escapeHtml(subject.name)}</button>`;
    }).join('');

    return `
      <div class="page-head">
        <div class="page-head-row">
          <div>
            <p class="eyebrow">REVIEW</p>
            <h1>错题本</h1>
          </div>
          <button type="button" class="pill-btn" data-action="new-mistake">${icon('plus')}记一道</button>
        </div>
        <p class="head-note">不抄答案，只记录下一次不会再错的地方。</p>
      </div>

      <section class="review-banner" aria-label="错题复习概况">
        <div>
          <div class="review-kicker">今日待复习</div>
          <div class="review-number"><strong>${due}</strong><span>道</span></div>
        </div>
        <div class="review-side">
          <span>待攻克 <b>${pending}</b> 道</span>
          <span>已掌握 <b>${mastered}</b> 道</span>
        </div>
      </section>

      <div class="search-box">
        ${icon('search')}
        <input id="mistake-search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="搜索题目、复盘或错因" aria-label="搜索错题" value="${escapeHtml(ui.mistakeQuery)}" data-search-mistakes>
      </div>
      <div class="status-tabs" role="group" aria-label="按复习状态筛选">${statusTabs}</div>
      <div class="filter-row" role="group" aria-label="按科目筛选">${subjectChips}</div>
      <div id="mistake-results">${renderMistakeResults()}</div>`;
  }

  // =========================================================
  // Rendering — me & report
  // =========================================================
  function renderMe() {
    const today = todayStr();
    const profile = state.profile;
    const totalMinutes = sum(state.sessions, (session) => session.minutes);
    const streak = getStreak();
    const completedTasks = state.tasks.filter((task) => task.done).length;
    const mistakesTotal = state.mistakes.length;
    const masteredCount = state.mistakes.filter((mistake) => mistake.mastered).length;
    const masteryRate = mistakesTotal ? Math.round((masteredCount / mistakesTotal) * 100) : null;
    const daysLeft = diffDays(today, profile.examDate);
    const target = [profile.school, profile.major].filter(Boolean).join(' · ') || '目标院校与专业待定';
    const letter = (profile.name.trim() ? Array.from(profile.name.trim())[0] : '拾').toUpperCase();
    const examLabel = daysLeft >= 0 ? (daysLeft === 0 ? '今天就是考试日' : `还有 ${daysLeft} 天`) : `已过去 ${Math.abs(daysLeft)} 天`;

    const weekDays = weekDaysFor(today);
    const weekValues = weekDays.map((day) => minutesOnDate(day));
    const weekTotal = sum(weekValues);
    const scale = Math.max(...weekValues, profile.dailyGoal, 60);
    const labels = weekdayLabelsMondayFirst();
    const todayIndex = weekDays.indexOf(today);
    const chartBars = weekDays.map((day, index) => {
      const value = weekValues[index];
      const height = value > 0 ? Math.max(6, Math.round((value / scale) * 100)) : 0;
      const isToday = day === today;
      return `
        <div class="bar-col ${isToday ? 'is-today' : ''}" title="${formatDateWithWeek(day)}：${value} 分钟">
          <span class="bar-number ${isToday ? 'is-today' : ''}">${value > 0 ? value : ''}</span>
          <div class="bar-track"><div class="bar-fill ${isToday ? 'is-today' : ''} ${value <= 0 ? 'is-zero' : ''}" style="height:${height}%"></div></div>
          <span class="bar-day">${labels[index]}</span>
        </div>`;
    }).join('');
    const chartSummary = weekDays.map((day, index) => `周${labels[index]} ${weekValues[index]} 分钟`).join('，');

    const weekSet = new Set(weekDays);
    const subjectTotals = new Map();
    for (const session of state.sessions) {
      const dateKey = toDateStr(new Date(session.endedAt));
      if (!weekSet.has(dateKey)) continue;
      subjectTotals.set(session.subjectId, (subjectTotals.get(session.subjectId) || 0) + session.minutes);
    }
    const distribution = [...subjectTotals.entries()]
      .map(([subjectId, minutes]) => ({ subject: subjectById(subjectId), minutes }))
      .sort((a, b) => b.minutes - a.minutes);
    const maxSubjectMinutes = Math.max(1, ...distribution.map((item) => item.minutes));
    const distributionHtml = distribution.length
      ? distribution.map((item) => `
          <div class="dist-row">
            <span class="dist-name" title="${escapeHtml(item.subject.name)}"><i class="subject-dot" style="--dot:${item.subject.color}"></i>${escapeHtml(item.subject.name)}</span>
            <div class="dist-track"><div class="dist-fill" style="--dot:${item.subject.color};width:${Math.max(4, Math.round((item.minutes / maxSubjectMinutes) * 100))}%"></div></div>
            <span class="dist-min">${item.minutes} 分钟</span>
          </div>`).join('')
      : `<p class="dist-empty">开始一次专注后，这里会出现你这周的时间分布。</p>`;

    const metricMastery = masteryRate === null ? '—' : `${masteryRate}<small>%</small>`;

    return `
      <section class="page-head" style="margin-bottom:14px">
        <p class="eyebrow">MY DESK</p>
        <h1>我的学习桌</h1>
      </section>

      <section class="profile-card">
        <div class="profile-top">
          <div class="profile-avatar">${escapeHtml(letter)}</div>
          <div class="profile-copy">
            <div class="profile-name">${escapeHtml(profile.name || '同学')}</div>
            <div class="profile-target">${icon('target')} ${escapeHtml(target)}</div>
          </div>
          <button type="button" class="profile-edit" data-action="open-settings" aria-label="调整目标与设置">${icon('edit')}</button>
        </div>
        <div class="profile-exam">
          <span>目标考试日 · ${formatDateDots(profile.examDate)}</span>
          <strong>${icon('flag')}${examLabel}</strong>
        </div>
      </section>

      <div class="section-head compact"><h2>学习报告<span class="section-sub">每一分钟都算数</span></h2></div>
      <div class="metrics-grid">
        <div class="metric-card">
          <span class="metric-label">${icon('clock')}累计专注</span>
          <span class="metric-value">${formatHours(totalMinutes)}</span>
        </div>
        <div class="metric-card">
          <span class="metric-label">${icon('flame')}连续学习</span>
          <span class="metric-value">${streak}<small>天</small></span>
        </div>
        <div class="metric-card">
          <span class="metric-label">${icon('check')}完成计划</span>
          <span class="metric-value">${completedTasks}<small>项</small></span>
        </div>
        <div class="metric-card">
          <span class="metric-label">${icon('book')}错题掌握</span>
          <span class="metric-value">${metricMastery}</span>
        </div>
      </div>

      <section class="chart-card" aria-label="本周专注柱状图">
        <div class="chart-head">
          <h3>本周专注</h3>
          <span>共 ${weekTotal} 分钟 · 每日目标 ${profile.dailyGoal} 分钟</span>
        </div>
        <div class="bar-chart" role="img" aria-label="本周专注时长：${chartSummary}">
          ${chartBars}
        </div>
      </section>

      <section class="dist-card" aria-label="本周各科专注时长">
        <div class="chart-head">
          <h3>各科投入</h3>
          <span>本周</span>
        </div>
        ${distributionHtml}
      </section>

      <div class="section-head compact"><h2>数据与设置</h2></div>
      <div class="menu-card">
        <button type="button" class="menu-item" data-action="open-settings">
          <span class="menu-icon">${icon('settings')}</span>
          <span class="menu-copy"><strong>调整目标与设置</strong><small>称呼、考试日、每日目标与学习科目</small></span>
          <span class="menu-arrow">${icon('chevron-right')}</span>
        </button>
        <button type="button" class="menu-item" data-action="export-data">
          <span class="menu-icon">${icon('download')}</span>
          <span class="menu-copy"><strong>导出学习备份</strong><small>生成一份 JSON 备份文件，随时可以恢复</small></span>
          <span class="menu-arrow">${icon('chevron-right')}</span>
        </button>
        <button type="button" class="menu-item" data-action="import-data">
          <span class="menu-icon">${icon('upload')}</span>
          <span class="menu-copy"><strong>导入备份</strong><small>从备份文件恢复，会覆盖当前设备数据</small></span>
          <span class="menu-arrow">${icon('chevron-right')}</span>
        </button>
        <button type="button" class="menu-item" data-action="install-app">
          <span class="menu-icon">${icon('phone')}</span>
          <span class="menu-copy"><strong>安装到手机主屏</strong><small>像 App 一样打开，支持离线使用</small></span>
          <span class="menu-arrow">${icon('chevron-right')}</span>
        </button>
      </div>
      <input type="file" id="import-file" accept="application/json,.json" hidden>

      <p class="account-note">${icon('lock')}<span>拾阶是本地优先工具，学习数据只保存在这台设备上。<br>更换设备或清理浏览器前，记得先导出备份。</span></p>
<p class="version-note">SHIJIE · v1.1</p>`;
  }

  // =========================================================
  // Task interactions
  // =========================================================
  function toggleTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    task.done = !task.done;
    task.doneAt = task.done ? Date.now() : null;
    saveState();
    renderApp();
    try { navigator.vibrate?.(8); } catch (error) { /* no-op */ }
    if (task.done) {
      const dayTasks = tasksForDate(task.date);
      if (dayTasks.length > 0 && dayTasks.every((item) => item.done)) {
        showToast(dayTasks.length > 1 ? '这一天的计划全部完成，做得很好。' : '完成了一件小事，继续按自己的节奏来。');
      }
    }
  }

  function openTaskSheet(taskId = '', dateStr = '') {
    const existing = taskId ? state.tasks.find((task) => task.id === taskId) : null;
    if (taskId && !existing) {
      showToast('这项任务已经不在计划里了。');
      return;
    }
    const defaultDate = existing?.date || (isDateStr(dateStr) ? dateStr : (ui.tab === 'plan' ? ui.selectedDate : todayStr()));
    const defaultSubjectId = existing?.subjectId && state.subjects.some((subject) => subject.id === existing.subjectId)
      ? existing.subjectId : state.subjects[0].id;
    const defaultMinutes = existing?.minutes || 45;
    const minuteChoices = [25, 45, 60, 90];
    if (!minuteChoices.includes(defaultMinutes)) minuteChoices.push(defaultMinutes);
    minuteChoices.sort((a, b) => a - b);
    const subjectOptions = state.subjects.map((subject) => `<option value="${escapeHtml(subject.id)}" ${subject.id === defaultSubjectId ? 'selected' : ''}>${escapeHtml(subject.name)}</option>`).join('');
    const body = `
      <form data-form="task" data-id="${existing ? escapeHtml(existing.id) : ''}" novalidate>
        <div class="form-stack">
          <div class="field">
            <label for="task-title">要做的事<span class="req">*</span></label>
            <input id="task-title" name="title" type="text" maxlength="60" placeholder="比如：精读一篇英语阅读" value="${existing ? escapeHtml(existing.title) : ''}" autocomplete="off" data-autofocus>
          </div>
          <div class="field-row">
            <div class="field">
              <label for="task-subject">科目</label>
              <select id="task-subject" name="subjectId">${subjectOptions}</select>
            </div>
            <div class="field">
              <label for="task-date">日期</label>
              <input id="task-date" name="date" type="date" value="${defaultDate}">
            </div>
          </div>
          <fieldset class="field">
            <legend>预计用时</legend>
            <div class="choice-row">
              ${minuteChoices.map((minutes) => `<label class="choice"><input type="radio" name="minutes" value="${minutes}" ${minutes === defaultMinutes ? 'checked' : ''}><span>${minutes} 分钟</span></label>`).join('')}
            </div>
          </fieldset>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary btn-block">${existing ? '保存修改' : '加入计划'}</button>
          ${existing ? `<button type="button" class="danger-link" data-action="ask-delete-task" data-id="${escapeHtml(existing.id)}">${icon('trash')}删除这项任务</button>` : ''}
        </div>
      </form>`;
    openSheet({
      title: existing ? '编辑任务' : '添加任务',
      subtitle: existing ? '调整一下时间或内容，让计划更贴合今天的你。' : '一次只安排一件具体的小事，会更容易开始。',
      body
    });
  }

  function submitTask(form) {
    const data = new FormData(form);
    const taskId = form.dataset.id || '';
    const title = String(data.get('title') || '').trim();
    if (!title) {
      showToast('写一下要做的事吧。');
      form.querySelector('[name="title"]')?.focus();
      return;
    }
    const subjectId = state.subjects.some((subject) => subject.id === data.get('subjectId')) ? String(data.get('subjectId')) : state.subjects[0].id;
    const dateValue = String(data.get('date') || '');
    const date = isDateStr(dateValue) ? dateValue : todayStr();
    const minutesValue = Number(data.get('minutes'));
    const minutes = clamp(Number.isFinite(minutesValue) ? Math.round(minutesValue) : 45, 5, 600);
    if (taskId) {
      const task = state.tasks.find((item) => item.id === taskId);
      if (!task) {
        closeOverlay();
        showToast('这项任务已经不在计划里了。');
        renderApp();
        return;
      }
      task.title = title.slice(0, 60);
      task.subjectId = subjectId;
      task.date = date;
      task.minutes = minutes;
    } else {
      state.tasks.push({
        id: uid('task'), title: title.slice(0, 60), subjectId, date, minutes,
        done: false, doneAt: null, createdAt: Date.now()
      });
    }
    if (ui.tab === 'plan') ui.selectedDate = date;
    saveState();
    closeOverlay();
    renderApp();
    showToast(taskId ? '任务已保存。' : '已加入计划。');
  }

  function askDeleteTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    openConfirm({
      title: '删除这项任务？',
      message: `「${escapeHtml(task.title)}」将从计划中移除，删除后 6 秒内仍可撤销。`,
      confirmLabel: '删除任务', confirmAction: 'delete-task', id,
      danger: true, iconName: 'trash'
    });
  }

  function deleteTask(id) {
    const index = state.tasks.findIndex((task) => task.id === id);
    if (index < 0) return;
    const removed = state.tasks[index];
    state.tasks = state.tasks.filter((task) => task.id !== id);
    saveState();
    closeOverlay();
    renderApp();
    showToast('任务已删除。', 6000, {
      label: '撤销',
      run: () => {
        if (state.tasks.some((task) => task.id === removed.id)) return;
        state.tasks.splice(Math.min(index, state.tasks.length), 0, removed);
        saveState();
        renderApp();
        focusActiveTab();
        showToast('任务已恢复。');
      }
    });
  }

  function moveOverdueTasks() {
    const today = todayStr();
    let moved = 0;
    for (const task of state.tasks) {
      if (!task.done && task.date < today) {
        task.date = today;
        moved += 1;
      }
    }
    if (!moved) return;
    saveState();
    renderApp();
    showToast(`已把 ${moved} 项旧计划移到今天。`);
  }

  // =========================================================
  // Mistake interactions
  // =========================================================
  function openMistakeSheet(mistakeId = '') {
    const existing = mistakeId ? state.mistakes.find((mistake) => mistake.id === mistakeId) : null;
    if (mistakeId && !existing) {
      showToast('这道错题已经不在错题本里了。');
      return;
    }
    const defaultSubjectId = existing?.subjectId && state.subjects.some((subject) => subject.id === existing.subjectId)
      ? existing.subjectId : state.subjects[0].id;
    const defaultReason = existing?.reason || REASONS[0];
    const reasonOptions = REASONS.includes(defaultReason) ? REASONS : [defaultReason, ...REASONS];
    const subjectOptions = state.subjects.map((subject) => `<option value="${escapeHtml(subject.id)}" ${subject.id === defaultSubjectId ? 'selected' : ''}>${escapeHtml(subject.name)}</option>`).join('');
    const body = `
      <form data-form="mistake" data-id="${existing ? escapeHtml(existing.id) : ''}" novalidate>
        <div class="form-stack">
          <div class="field-row">
            <div class="field">
              <label for="mistake-subject">科目</label>
              <select id="mistake-subject" name="subjectId">${subjectOptions}</select>
            </div>
            <div class="field">
              <label for="mistake-reason">错因</label>
              <select id="mistake-reason" name="reason">${reasonOptions.map((reason) => `<option value="${escapeHtml(reason)}" ${reason === defaultReason ? 'selected' : ''}>${escapeHtml(reason)}</option>`).join('')}</select>
            </div>
          </div>
          <div class="field">
            <label for="mistake-question">题目 / 卡住你的点<span class="req">*</span></label>
            <textarea id="mistake-question" name="question" maxlength="1000" rows="4" placeholder="不用抄整道题，写下题干关键信息或你卡住的地方。" data-autofocus>${existing ? escapeHtml(existing.question) : ''}</textarea>
          </div>
          <div class="field">
            <label for="mistake-analysis">我的复盘 / 正确思路</label>
            <textarea id="mistake-analysis" name="analysis" maxlength="1500" rows="5" placeholder="下次遇到同类题，应该从哪里入手？">${existing ? escapeHtml(existing.analysis) : ''}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary btn-block">${existing ? '保存修改' : '收入错题本'}</button>
          ${existing ? `<button type="button" class="danger-link" data-action="ask-delete-mistake" data-id="${escapeHtml(existing.id)}">${icon('trash')}删除这道错题</button>` : ''}
        </div>
      </form>`;
    openSheet({
      title: existing ? '编辑错题' : '记一道错题',
      subtitle: existing ? '把复盘写清楚，比把答案抄一遍更有用。' : '不用抄整道题。写下卡住你的那一点，下次就能更快认出来。',
      body
    });
  }

  function submitMistake(form) {
    const data = new FormData(form);
    const mistakeId = form.dataset.id || '';
    const question = String(data.get('question') || '').trim();
    if (!question) {
      showToast('写下题目或卡住你的那个点吧。');
      form.querySelector('[name="question"]')?.focus();
      return;
    }
    const subjectId = state.subjects.some((subject) => subject.id === data.get('subjectId')) ? String(data.get('subjectId')) : state.subjects[0].id;
    const reasonValue = String(data.get('reason') || '其他').trim().slice(0, 24) || '其他';
    const analysis = String(data.get('analysis') || '').trim();
    if (mistakeId) {
      const mistake = state.mistakes.find((item) => item.id === mistakeId);
      if (!mistake) {
        closeOverlay();
        showToast('这道错题已经不在错题本里了。');
        renderApp();
        return;
      }
      mistake.subjectId = subjectId;
      mistake.question = question.slice(0, 1000);
      mistake.analysis = analysis.slice(0, 1500);
      mistake.reason = reasonValue;
    } else {
      state.mistakes.push({
        id: uid('mistake'), subjectId, question: question.slice(0, 1000), analysis: analysis.slice(0, 1500), reason: reasonValue,
        createdAt: Date.now(), nextReviewAt: todayStr(), stage: 0, mastered: false, lastReviewedAt: null
      });
    }
    saveState();
    closeOverlay();
    renderApp();
    showToast(mistakeId ? '错题已更新。' : '已收入错题本，今天先复习一次吧。');
  }

  function openMistakeDetail(id) {
    const mistake = state.mistakes.find((item) => item.id === id);
    if (!mistake) {
      showToast('这道错题已经不在错题本里了。');
      return;
    }
    const subject = subjectById(mistake.subjectId);
    const idAttr = escapeHtml(mistake.id);
    const stageText = mistake.mastered ? '已掌握' : `第 ${mistake.stage + 1} 轮 / 6`;
    const actions = mistake.mastered
      ? `<div class="review-actions single"><button type="button" class="btn btn-secondary" data-action="relearn-mistake" data-id="${idAttr}">${icon('reset')}重新加入今日复习</button></div>`
      : `<div class="review-actions">
          <button type="button" class="btn btn-outline" data-action="review-fuzzy" data-id="${idAttr}">还模糊</button>
          <button type="button" class="btn btn-primary" data-action="review-known" data-id="${idAttr}">${icon('check')}记住了</button>
        </div>`;
    const body = `
      <div class="detail-tags">
        <span class="subject-tag" style="${subjectVars(subject)}"><i class="subject-dot"></i>${escapeHtml(subject.name)}</span>
        ${statusPill(mistake)}
      </div>
      <div class="detail-question">${escapeHtml(mistake.question)}</div>
      <div class="detail-section">
        <h3>${icon('sparkle')}我的复盘</h3>
        ${mistake.analysis ? `<div class="detail-analysis">${escapeHtml(mistake.analysis)}</div>` : `<div class="detail-analysis is-empty">还没有写下复盘。趁现在还记得，补上一两句吧。</div>`}
      </div>
      <div class="detail-facts">
        <div class="fact"><span>错因</span><strong>${escapeHtml(mistake.reason || '其他')}</strong></div>
        <div class="fact"><span>复习进度</span><strong>${stageText}</strong></div>
        <div class="fact"><span>下次复习</span><strong>${escapeHtml(nextReviewLabel(mistake))}</strong></div>
      </div>
      ${actions}
      <div class="detail-links">
        <button type="button" class="text-link" data-action="edit-mistake" data-id="${idAttr}">${icon('edit')}编辑</button>
        <button type="button" class="danger-link" data-action="ask-delete-mistake" data-id="${idAttr}">${icon('trash')}删除</button>
      </div>`;
    openSheet({
      title: mistake.mastered ? '已掌握的错题' : '错题复盘',
      subtitle: mistake.mastered ? '掌握不是再也不忘，而是需要时能更快想起来。' : '先自己回想一遍，再往下看复盘。想清楚了，再选择「记住了」。',
      body
    });
  }

  function reviewMistake(id, known) {
    const mistake = state.mistakes.find((item) => item.id === id);
    if (!mistake) { closeOverlay(); renderApp(); return; }
    const today = todayStr();
    let message;
    if (known) {
      mistake.lastReviewedAt = today;
      if (mistake.stage >= REVIEW_INTERVALS.length - 1 || mistake.stage >= 5) {
        mistake.stage = 6;
        mistake.mastered = true;
        mistake.nextReviewAt = null;
        message = '太棒了，这道题已收入「已掌握」。';
      } else {
        mistake.stage += 1;
        const interval = REVIEW_INTERVALS[mistake.stage - 1] || 1;
        mistake.nextReviewAt = addDaysStr(today, interval);
        message = `记住了。下次复习：${nextReviewLabel(mistake)}。`;
      }
    } else {
      mistake.stage = Math.max(0, mistake.stage - 1);
      mistake.nextReviewAt = addDaysStr(today, 1);
      mistake.lastReviewedAt = today;
      message = '没关系，明天再和它见一面。';
    }
    saveState();
    closeOverlay();
    renderApp();
    showToast(message);
  }

  function relearnMistake(id) {
    const mistake = state.mistakes.find((item) => item.id === id);
    if (!mistake) return;
    mistake.mastered = false;
    mistake.stage = 0;
    mistake.nextReviewAt = todayStr();
    mistake.lastReviewedAt = null;
    saveState();
    closeOverlay();
    renderApp();
    showToast('已重新加入今日复习，和它再交一次手。');
  }

  function askDeleteMistake(id) {
    const mistake = state.mistakes.find((item) => item.id === id);
    if (!mistake) return;
    const shortQuestion = mistake.question.length > 26 ? `${mistake.question.slice(0, 26)}…` : mistake.question;
    openConfirm({
      title: '删除这道错题？',
      message: `「${escapeHtml(shortQuestion)}」将从错题本中移除，复习进度也会一并清除；6 秒内仍可撤销。`,
      confirmLabel: '删除错题', confirmAction: 'delete-mistake', id,
      danger: true, iconName: 'trash'
    });
  }

  function deleteMistake(id) {
    const index = state.mistakes.findIndex((mistake) => mistake.id === id);
    if (index < 0) return;
    const removed = state.mistakes[index];
    state.mistakes = state.mistakes.filter((mistake) => mistake.id !== id);
    saveState();
    closeOverlay();
    renderApp();
    showToast('错题已删除。', 6000, {
      label: '撤销',
      run: () => {
        if (state.mistakes.some((mistake) => mistake.id === removed.id)) return;
        state.mistakes.splice(Math.min(index, state.mistakes.length), 0, removed);
        saveState();
        renderApp();
        focusActiveTab();
        showToast('错题已恢复。');
      }
    });
  }

  // =========================================================
  // Settings, subjects, backup & install
  // =========================================================
  function renderSettingsSubjects() {
    return state.subjects.map((subject) => {
      const usage = countSubjectUsage(subject.id);
      const activeTimerHere = state.timer.subjectId === subject.id && isTimerActive();
      const locked = usage > 0 || activeTimerHere;
      const usageText = usage > 0 ? `${usage} 条记录` : (activeTimerHere ? '正在计时' : '未使用');
      return `
        <div class="settings-subject-row">
          <i class="subject-dot" style="--dot:${subject.color}"></i>
          <span class="s-name">${escapeHtml(subject.name)}</span>
          <span class="s-usage">${usageText}</span>
          <button type="button" class="s-remove" data-action="remove-subject" data-id="${escapeHtml(subject.id)}" ${locked ? 'disabled' : ''} aria-label="删除科目：${escapeHtml(subject.name)}">${icon('x')}</button>
        </div>`;
    }).join('');
  }

  function refreshSettingsSubjects() {
    const box = document.getElementById('settings-subjects');
    if (box) box.innerHTML = renderSettingsSubjects();
  }

  function openSettings() {
    const profile = state.profile;
    const body = `
      <form data-form="settings" novalidate>
        <div class="form-stack">
          <div class="field">
            <label for="settings-name">称呼<span class="req">*</span></label>
            <input id="settings-name" name="name" type="text" maxlength="12" value="${escapeHtml(profile.name)}" autocomplete="nickname">
          </div>
          <div class="field-row">
            <div class="field"><label for="settings-school">目标院校</label><input id="settings-school" name="school" type="text" maxlength="30" value="${escapeHtml(profile.school)}" placeholder="目标院校" autocomplete="off"></div>
            <div class="field"><label for="settings-major">目标专业</label><input id="settings-major" name="major" type="text" maxlength="30" value="${escapeHtml(profile.major)}" placeholder="目标专业" autocomplete="off"></div>
          </div>
          <div class="field-row">
            <div class="field"><label for="settings-exam">目标考试日</label><input id="settings-exam" name="examDate" type="date" value="${profile.examDate}"></div>
            <div class="field"><label for="settings-goal">每日目标</label><div class="input-suffix"><input id="settings-goal" name="dailyGoal" type="number" inputmode="numeric" min="30" max="900" step="10" value="${profile.dailyGoal}"><span>分钟</span></div></div>
          </div>
        </div>

        <div class="sheet-divider"></div>
        <div class="sheet-subtitle">学习科目<span>最多 10 个 · 有记录的不能删</span></div>
        <div class="settings-subjects" id="settings-subjects">${renderSettingsSubjects()}</div>
        <div class="add-subject-row">
          <input id="settings-new-subject" class="plain-input" type="text" maxlength="8" placeholder="添加自定义科目" aria-label="新科目名称" autocomplete="off" data-enter-add-subject>
          <button type="button" class="btn btn-secondary btn-small" data-action="add-subject">添加</button>
        </div>
        <p class="field-hint">已有计划、专注或错题的科目不能删除，避免历史和统计丢失。正在计时的科目也暂时不能删除。</p>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary btn-block">保存设置</button>
        </div>
        <div class="sheet-divider"></div>
        <button type="button" class="btn btn-danger btn-block" data-action="ask-reset-all">${icon('trash')}清空所有数据</button>
      </form>`;
    openSheet({
      title: '目标与设置',
      subtitle: '按你的节奏调整，不用一次定得完美。',
      body
    });
  }

  function submitSettings(form) {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    if (!name) {
      showToast('称呼不能为空。');
      form.querySelector('[name="name"]')?.focus();
      return;
    }
    const examDate = String(data.get('examDate') || '');
    if (!isDateStr(examDate)) {
      showToast('请选择一个有效的目标考试日。');
      form.querySelector('[name="examDate"]')?.focus();
      return;
    }
    const rawGoal = Number(data.get('dailyGoal'));
    if (!Number.isFinite(rawGoal) || rawGoal < 30 || rawGoal > 900) {
      showToast('每日目标请设置在 30 到 900 分钟之间。');
      form.querySelector('[name="dailyGoal"]')?.focus();
      return;
    }
    state.profile = {
      name: name.slice(0, 12),
      school: String(data.get('school') || '').trim().slice(0, 30),
      major: String(data.get('major') || '').trim().slice(0, 30),
      examDate,
      dailyGoal: Math.round(rawGoal)
    };
    saveState();
    closeOverlay();
    renderApp();
    showToast('设置已保存。');
  }

  function addSettingsSubject() {
    const input = document.getElementById('settings-new-subject');
    if (!input) return;
    const name = input.value.trim().slice(0, 8);
    if (!name) {
      showToast('先输入一个科目名称吧。');
      input.focus();
      return;
    }
    if (state.subjects.length >= 10) {
      showToast('科目最多 10 个，够用就好。');
      return;
    }
    if (state.subjects.some((subject) => subject.name.toLowerCase() === name.toLowerCase())) {
      showToast(`已经有「${name}」这个科目啦。`);
      input.select();
      return;
    }
    const palette = pickSubjectColor(state.subjects);
    state.subjects.push({ id: uid('subject'), name, color: palette.color, soft: palette.soft });
    saveState();
    refreshSettingsSubjects();
    input.value = '';
    input.focus();
    showToast(`已添加科目「${name}」。`);
  }

  function removeSubject(id) {
    if (state.subjects.length <= 1) {
      showToast('至少保留一个学习科目。');
      return;
    }
    const subject = state.subjects.find((item) => item.id === id);
    if (!subject) return;
    const usage = countSubjectUsage(id);
    const activeTimerHere = state.timer.subjectId === id && isTimerActive();
    if (usage > 0) {
      showToast(`「${subject.name}」下还有 ${usage} 条学习记录，暂时不能删除。`);
      return;
    }
    if (activeTimerHere) {
      showToast('这个科目正在计时，先结束当前专注再删除。');
      return;
    }
    state.subjects = state.subjects.filter((item) => item.id !== id);
    if (state.timer.subjectId === id) state.timer.subjectId = state.subjects[0].id;
    saveState();
    refreshSettingsSubjects();
    showToast(`已删除科目「${subject.name}」。`);
  }

  function exportData() {
    const payload = { app: 'shijie', version: APP_VERSION, exportedAt: new Date().toISOString(), data: state };
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `拾阶学习备份_${todayStr()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('备份文件已生成，请保存到常用的位置。');
    } catch (error) {
      showToast('导出失败，请换一个浏览器再试试。');
    }
  }

  function isValidBackupData(data) {
    return Boolean(data && typeof data === 'object'
      && data.profile && typeof data.profile === 'object'
      && typeof data.profile.name === 'string' && data.profile.name.trim()
      && Array.isArray(data.subjects) && data.subjects.length > 0
      && data.subjects.some((subject) => subject && typeof subject === 'object'
        && typeof subject.name === 'string' && subject.name.trim())
      && Array.isArray(data.tasks) && Array.isArray(data.sessions) && Array.isArray(data.mistakes));
  }

  async function handleImportFile(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      showToast('备份文件过大，无法导入。');
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (error) {
      showToast('这不是有效的备份文件。');
      return;
    }
    const data = parsed && parsed.app === 'shijie' ? parsed.data : parsed;
    if (!isValidBackupData(data)) {
      showToast('备份文件格式不兼容，请选择拾阶导出的 JSON 文件。');
      return;
    }
    pendingImport = normalizeState(data, { resetTimer: true });
    pendingImport.onboarded = true;
    openConfirm({
      title: '用备份替换当前数据？',
      message: `将恢复 ${pendingImport.tasks.length} 项计划、${pendingImport.sessions.length} 条专注记录和 ${pendingImport.mistakes.length} 道错题。当前设备上的数据会被覆盖，且无法撤销。`,
      confirmLabel: '替换并导入', confirmAction: 'confirm-import',
      danger: true, iconName: 'upload'
    });
  }

  function applyImport() {
    if (!pendingImport) {
      closeOverlay();
      return;
    }
    state = pendingImport;
    pendingImport = null;
    saveState();
    closeOverlay();
    ui.tab = 'today';
    ui.selectedDate = todayStr();
    ui.day = todayStr();
    ui.mistakeQuery = '';
    ui.mistakeFilter = 'all';
    ui.mistakeSubject = 'all';
    renderApp();
    window.scrollTo(0, 0);
    showToast('备份已恢复，欢迎回来。');
  }

  function openInstallGuide() {
    const body = `
      <div class="guide-box">
        <h4>iPhone / iPad</h4>
        <p>用 <strong>Safari</strong> 打开本页 → 点底部「分享」按钮 → 选择「添加到主屏幕」。</p>
      </div>
      <div class="guide-box">
        <h4>Android</h4>
        <p>用 <strong>Chrome / Edge</strong> 打开本页 → 点右上角菜单 → 选择「安装应用」或「添加到主屏幕」。</p>
      </div>
      <p class="field-hint" style="margin-top:12px">安装与离线使用需要 HTTPS 访问（本机 localhost 也可以）。如果现在是通过电脑的局域网 IP 预览，可以先用浏览器当网页使用。</p>
      <p class="field-hint">数据只保存在当前设备的浏览器中。卸载应用或清除浏览器数据前，请先在「我的」里导出备份。</p>
      <div class="form-actions"><button type="button" class="btn btn-primary btn-block" data-action="close-overlay" data-autofocus>知道了</button></div>`;
    openSheet({ title: '把拾阶放到手机桌面', subtitle: '像打开一个 App 一样，回到你的学习桌。', body });
  }

  async function handleInstallApp() {
    try {
      const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
      if (standalone) {
        showToast('拾阶已经在你的主屏幕上了。');
        return;
      }
    } catch (error) { /* continue */ }
    if (deferredInstallPrompt) {
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      try {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') showToast('正在把拾阶安装到你的设备…');
        else showToast('已取消安装，需要时可以在「安装到手机主屏」查看步骤。');
      } catch (error) {
        openInstallGuide();
      }
      return;
    }
    openInstallGuide();
  }

  // =========================================================
  // Navigation & action dispatch
  // =========================================================
  function goTab(tab) {
    if (!TAB_IDS.includes(tab)) return;
    if (ui.tab === tab && !isOverlayOpen()) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    closeOverlay();
    ui.tab = tab;
    renderApp();
    window.scrollTo(0, 0);
  }

  function scheduleDayRollover() {
    clearTimeout(dayRolloverTimer);
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 200);
    dayRolloverTimer = setTimeout(checkDayRollover, Math.max(1000, next.getTime() - now.getTime()));
  }

  function checkDayRollover() {
    const current = todayStr();
    if (ui.day !== current) {
      const previous = ui.day;
      ui.day = current;
      if (ui.selectedDate === previous) ui.selectedDate = current;
      if (state.onboarded) renderApp();
    }
    scheduleDayRollover();
  }

  function focusOnTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    ui.tab = 'focus';
    if (!isTimerActive()) {
      if (state.subjects.some((subject) => subject.id === task.subjectId)) {
        state.timer.subjectId = task.subjectId;
        saveState();
      }
      renderApp();
      window.scrollTo(0, 0);
      return;
    }
    renderApp();
    window.scrollTo(0, 0);
    if (task.subjectId !== state.timer.subjectId) {
      showToast('当前专注结束后，再切换到下一项任务的科目。');
    }
  }

  function handleAction(event) {
    const element = event.target.closest ? event.target.closest('[data-action]') : null;
    if (!element || element.disabled) return;
    const action = element.dataset.action;
    const id = element.dataset.id || '';
    switch (action) {
      case 'close-overlay':
        closeOverlay();
        break;
      case 'go':
        goTab(element.dataset.tab || 'today');
        break;
      case 'view-today-plan':
        ui.selectedDate = todayStr();
        goTab('plan');
        break;
      case 'start-setup':
        ui.setupStage = 'form';
        renderApp();
        window.scrollTo(0, 0);
        break;
      case 'setup-back':
        ui.setupStage = 'welcome';
        renderApp();
        window.scrollTo(0, 0);
        break;
      case 'load-demo':
        loadDemo();
        break;
      case 'toggle-onboarding-subject': {
        const subject = onboardingSubjects.find((item) => item.id === id);
        if (!subject) break;
        subject.selected = !subject.selected;
        element.classList.toggle('is-selected', subject.selected);
        element.setAttribute('aria-pressed', String(subject.selected));
        break;
      }
      case 'add-onboarding-subject':
        addOnboardingSubject();
        break;
      case 'new-task':
        openTaskSheet('', element.dataset.date || '');
        break;
      case 'edit-task':
        openTaskSheet(id);
        break;
      case 'toggle-task':
        toggleTask(id);
        break;
      case 'ask-delete-task':
        askDeleteTask(id);
        break;
      case 'focus-task':
        focusOnTask(id);
        break;
      case 'pick-date':
        if (isDateStr(element.dataset.date)) {
          ui.selectedDate = element.dataset.date;
          renderApp();
        }
        break;
      case 'shift-week':
        ui.selectedDate = addDaysStr(isDateStr(ui.selectedDate) ? ui.selectedDate : todayStr(), Number(element.dataset.days) || 0);
        renderApp();
        break;
      case 'go-today':
        ui.selectedDate = todayStr();
        renderApp();
        break;
      case 'move-overdue':
        moveOverdueTasks();
        break;
      case 'pick-focus-subject':
        if (isTimerActive()) {
          showToast('先结束当前专注，再切换科目。');
          break;
        }
        if (state.subjects.some((subject) => subject.id === id)) {
          state.timer.subjectId = id;
          saveState();
          renderApp();
        }
        break;
      case 'pick-duration':
        if (isTimerActive()) {
          showToast('正在专注中，结束后再调整时长。');
          break;
        }
        {
          const seconds = Number(element.dataset.seconds);
          if (Number.isFinite(seconds) && seconds >= 60 && seconds <= 7200) {
            state.timer.durationSec = Math.round(seconds);
            state.timer.remainingSec = Math.round(seconds);
            state.timer.startedAt = null;
            state.timer.endAt = null;
            state.timer.running = false;
            saveState();
            renderApp();
          }
        }
        break;
      case 'timer-start':
        startTimer();
        break;
      case 'timer-pause':
        pauseTimer();
        break;
      case 'timer-reset':
        askTimerReset();
        break;
      case 'timer-finish':
        askTimerFinish();
        break;
      case 'filter-mistakes':
        ui.mistakeFilter = ['all', 'pending', 'mastered'].includes(element.dataset.filter) ? element.dataset.filter : 'all';
        renderApp();
        break;
      case 'filter-mistake-subject':
        ui.mistakeSubject = element.dataset.subject || 'all';
        renderApp();
        break;
      case 'new-mistake':
        openMistakeSheet('');
        break;
      case 'open-mistake':
        openMistakeDetail(id);
        break;
      case 'edit-mistake':
        openMistakeSheet(id);
        break;
      case 'ask-delete-mistake':
        askDeleteMistake(id);
        break;
      case 'review-known':
        reviewMistake(id, true);
        break;
      case 'review-fuzzy':
        reviewMistake(id, false);
        break;
      case 'relearn-mistake':
        relearnMistake(id);
        break;
      case 'open-settings':
        openSettings();
        break;
      case 'add-subject':
        addSettingsSubject();
        break;
      case 'remove-subject':
        removeSubject(id);
        break;
      case 'ask-reset-all':
        openConfirm({
          title: '清空所有数据？',
          message: '计划、专注记录、错题和设置都会被删除，且无法恢复。如果只是想把设备换新，建议先导出备份。',
          confirmLabel: '确认清空', confirmAction: 'reset-all',
          danger: true, iconName: 'trash'
        });
        break;
      case 'export-data':
        exportData();
        break;
      case 'import-data':
        document.getElementById('import-file')?.click();
        break;
      case 'install-app':
        handleInstallApp();
        break;
      case 'confirm-yes':
        handleConfirm(element.dataset.confirm || '', id);
        break;
      default:
        break;
    }
  }

  function handleConfirm(confirmAction, id) {
    switch (confirmAction) {
      case 'delete-task':
        deleteTask(id);
        break;
      case 'delete-mistake':
        deleteMistake(id);
        break;
      case 'timer-reset':
        resetTimerState();
        saveState();
        stopTimerLoop();
        releaseWakeLock();
        closeOverlay();
        renderApp();
        showToast('已重新计时。');
        break;
      case 'timer-finish-confirm':
        confirmTimerFinish();
        break;
      case 'confirm-import':
        applyImport();
        break;
      case 'reset-all':
        resetAllData();
        break;
      default:
        closeOverlay();
        break;
    }
  }

  function resetAllData() {
    state = createEmptyState();
    saveState();
    closeOverlay();
    stopTimerLoop();
    releaseWakeLock();
    onboardingSubjects = freshOnboardingSubjects();
    pendingImport = null;
    ui.tab = 'today';
    ui.setupStage = 'welcome';
    ui.selectedDate = todayStr();
    ui.day = todayStr();
    ui.mistakeQuery = '';
    ui.mistakeFilter = 'all';
    ui.mistakeSubject = 'all';
    renderApp();
    window.scrollTo(0, 0);
    showToast('已清空，一切可以重新开始。');
  }

  function loadDemo() {
    closeOverlay();
    stopTimerLoop();
    releaseWakeLock();
    state = createDemoState();
    saveState();
    onboardingSubjects = freshOnboardingSubjects();
    ui.tab = 'today';
    ui.setupStage = 'welcome';
    ui.selectedDate = todayStr();
    ui.day = todayStr();
    ui.mistakeQuery = '';
    ui.mistakeFilter = 'all';
    ui.mistakeSubject = 'all';
    renderApp();
    window.scrollTo(0, 0);
    showToast('已载入示例工作台。可在「我的」里清空，或导入自己的数据。');
  }

  // =========================================================
  // Event wiring
  // =========================================================
  function handleSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const kind = form.dataset.form;
    if (!kind) return;
    event.preventDefault();
    if (kind === 'setup') submitSetup(form);
    else if (kind === 'task') submitTask(form);
    else if (kind === 'mistake') submitMistake(form);
    else if (kind === 'settings') submitSettings(form);
  }

  function handleInput(event) {
    const input = event.target.closest ? event.target.closest('[data-search-mistakes]') : null;
    if (!input) return;
    ui.mistakeQuery = input.value;
    const results = document.getElementById('mistake-results');
    if (results) results.innerHTML = renderMistakeResults();
  }

  function handleFocusKeydown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') {
      if (event.key !== 'Tab') return;
    }
    if (!isOverlayOpen()) {
      const target = event.target;
      if ((event.key === 'Enter' || event.key === ' ') && target instanceof HTMLElement && target.matches('.mistake-card')) {
        event.preventDefault();
        target.click();
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeOverlay();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(overlayRoot.querySelectorAll('button:not([disabled]):not(.overlay-backdrop), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter((node) => node instanceof HTMLElement && node.offsetParent !== null);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !overlayRoot.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !overlayRoot.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleDocumentKeydown(event) {
    if (event.isComposing) return;
    const target = event.target;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
      && event.key && event.key.toLowerCase() === 'z' && toastAction && !isOverlayOpen()
      && !(target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable="true"]'))) {
      event.preventDefault();
      runToastAction();
      return;
    }
    if (event.key === 'Escape' && isOverlayOpen()) {
      event.preventDefault();
      closeOverlay();
      return;
    }
    if (event.key === 'Enter' && target instanceof HTMLElement) {
      if (target.matches('[data-enter-add]')) {
        event.preventDefault();
        addOnboardingSubject();
        return;
      }
      if (target.matches('[data-enter-add-subject]')) {
        event.preventDefault();
        addSettingsSubject();
        return;
      }
      if (target.matches('.mistake-card') && !isOverlayOpen()) {
        event.preventDefault();
        target.click();
        return;
      }
    }
    if (event.key === ' ' && target instanceof HTMLElement && target.matches('.mistake-card') && !isOverlayOpen()) {
      event.preventDefault();
      target.click();
      return;
    }
    if (event.key === 'Tab' && isOverlayOpen()) handleFocusKeydown(event);
  }

  async function handleFileChange(event) {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.id === 'import-file') {
      await handleImportFile(input);
    }
  }

  function setupServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }

  // =========================================================
  // Boot
  // =========================================================
  function init() {
    state = loadState();
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1' && !state.onboarded) {
      state = createDemoState();
      saveState();
      appNotice = '已载入示例工作台，所有数据只保存在本机。';
    }
    const requestedTab = params.get('tab');
    if (requestedTab && TAB_IDS.includes(requestedTab) && state.onboarded) ui.tab = requestedTab;
    ui.selectedDate = todayStr();
    ui.day = todayStr();
    ui.mistakeSubject = 'all';
    const restoredNotice = reconcileTimerOnLoad();
    if (restoredNotice) appNotice = restoredNotice;
    if (state.onboarded && !state.subjects.some((subject) => subject.id === state.timer.subjectId)) {
      state.timer.subjectId = state.subjects[0].id;
    }
    renderApp();

    app.addEventListener('click', handleAction);
    overlayRoot.addEventListener('click', handleAction);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('keydown', handleDocumentKeydown);
    document.addEventListener('change', handleFileChange);
    app.addEventListener('input', handleInput);
    if (toastEl) toastEl.addEventListener('click', handleToastClick);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkDayRollover();
        if (state.timer.running) {
          updateTimerDisplay();
          requestWakeLock();
        }
      }
    });
    window.addEventListener('focus', () => {
      checkDayRollover();
      if (state.timer.running) updateTimerDisplay();
    });

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
    });
    window.addEventListener('appinstalled', () => { deferredInstallPrompt = null; });

    setupServiceWorker();
    scheduleDayRollover();

    if (state.timer.running) {
      updateTimerDisplay();
      requestWakeLock();
    }
    if (appNotice) {
      const message = appNotice;
      appNotice = '';
      setTimeout(() => showToast(message, 3200), 220);
    }
  }

  // Register install listeners before init so early prompts are not missed.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });
  window.addEventListener('appinstalled', () => { deferredInstallPrompt = null; });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
