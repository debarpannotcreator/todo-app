/* ==========================================================================
   alldone — a simple task list
   Vanilla JavaScript, no dependencies. All data stays in this browser.
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Constants
     ------------------------------------------------------------------------ */

  const STORAGE_KEY = 'tempo.state.v1';

  const LIST_COLORS = [
    { name: 'Blue', value: '#1A73E8' },
    { name: 'Red', value: '#D93025' },
    { name: 'Yellow', value: '#F9AB00' },
    { name: 'Green', value: '#188038' },
    { name: 'Purple', value: '#9334E6' },
    { name: 'Teal', value: '#007B83' }
  ];
  const COLOR_VALUES = LIST_COLORS.map(function (color) { return color.value; });
  const LEGACY_COLOR_MAP = {
    '#e8663d': '#D93025',
    '#d99a2b': '#F9AB00',
    '#6f9270': '#188038',
    '#4c8da8': '#1A73E8',
    '#9a6fb0': '#9334E6',
    '#d46a8a': '#007B83'
  };

  const PRIORITIES = ['none', 'low', 'medium', 'high'];
  const PRIORITY_RANK = { high: 0, medium: 1, low: 2, none: 3 };
  const PRIORITY_LABEL = { high: 'High', medium: 'Medium', low: 'Low', none: 'None' };
  const SORTS = ['smart', 'due', 'priority', 'newest', 'alpha'];

  const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const VIEW_META = {
    all: {
      title: 'All tasks',
      eyebrow: null,
      subtitle: 'All your tasks in one place.'
    },
    today: {
      title: 'Today',
      eyebrow: null,
      subtitle: 'Tasks due today and anything overdue.'
    },
    upcoming: {
      title: 'Upcoming',
      eyebrow: null,
      subtitle: 'Tasks with a future due date.'
    },
    completed: {
      title: 'Completed',
      eyebrow: null,
      subtitle: 'Tasks you have completed.'
    }
  };

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */

  function $(id) {
    return document.getElementById(id);
  }

  function pad2(number) {
    return String(number).padStart(2, '0');
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function icon(name, extraClass) {
    return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function uid(prefix) {
    var randomPart;
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      randomPart = window.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    } else {
      randomPart = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
    }
    return prefix + '_' + Date.now().toString(36) + randomPart;
  }

  function isSafeId(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(value);
  }

  function truncate(text, maxLength) {
    var value = String(text);
    if (value.length <= maxLength) return value;
    return value.slice(0, maxLength - 1).trimEnd() + '…';
  }

  function plural(count, singular, pluralForm) {
    return count === 1 ? singular : (pluralForm || singular + 's');
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ------------------------------------------------------------------------
     Date helpers (all calendar dates use local YYYY-MM-DD keys)
     ------------------------------------------------------------------------ */

  function dateKey(date) {
    var value = date instanceof Date ? date : new Date(date);
    return value.getFullYear() + '-' + pad2(value.getMonth() + 1) + '-' + pad2(value.getDate());
  }

  function todayKey() {
    return dateKey(new Date());
  }

  function keyToDate(key) {
    var parts = String(key).split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function shiftDateKey(key, days) {
    var date = keyToDate(key);
    date.setDate(date.getDate() + days);
    return dateKey(date);
  }

  function isDateKey(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var parts = value.split('-').map(Number);
    var date = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
    return date.getFullYear() === parts[0] && date.getMonth() === parts[1] - 1 && date.getDate() === parts[2];
  }

  function isValidIso(value) {
    return typeof value === 'string' && !Number.isNaN(new Date(value).getTime());
  }

  function dayDiff(fromKey, toKey) {
    return Math.round((keyToDate(toKey).getTime() - keyToDate(fromKey).getTime()) / 86400000);
  }

  function longToday() {
    var now = new Date();
    return DAYS_LONG[now.getDay()] + ', ' + now.getDate() + ' ' + MONTHS_LONG[now.getMonth()];
  }

  function formatShortDate(key) {
    var date = keyToDate(key);
    var suffix = date.getFullYear() !== new Date().getFullYear() ? ' ' + date.getFullYear() : '';
    return date.getDate() + ' ' + MONTHS_SHORT[date.getMonth()] + suffix;
  }

  function formatDueDate(key) {
    var diff = dayDiff(todayKey(), key);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    var date = keyToDate(key);
    var suffix = date.getFullYear() !== new Date().getFullYear() ? ' ' + date.getFullYear() : '';
    return DAYS_SHORT[date.getDay()] + ', ' + date.getDate() + ' ' + MONTHS_SHORT[date.getMonth()] + suffix;
  }

  function formatCompletedLabel(iso) {
    if (!isValidIso(iso)) return 'Done';
    var date = new Date(iso);
    var diff = dayDiff(todayKey(), dateKey(date));
    if (diff === 0) return 'Done today';
    if (diff === -1) return 'Done yesterday';
    var suffix = date.getFullYear() !== new Date().getFullYear() ? ' ' + date.getFullYear() : '';
    return 'Done ' + date.getDate() + ' ' + MONTHS_SHORT[date.getMonth()] + suffix;
  }

  function isCompletedToday(task) {
    if (!task.completed || !task.completedAt) return false;
    var date = new Date(task.completedAt);
    if (Number.isNaN(date.getTime())) return false;
    return dateKey(date) === todayKey();
  }

  /* ------------------------------------------------------------------------
     State: loading, normalising, saving, first-run seed
     ------------------------------------------------------------------------ */

  function normalizeColor(color, index) {
    if (typeof color === 'string') {
      var lowered = color.toLowerCase();
      var match = COLOR_VALUES.find(function (value) {
        return value.toLowerCase() === lowered;
      });
      if (match) return match;
      if (LEGACY_COLOR_MAP[lowered]) return LEGACY_COLOR_MAP[lowered];
    }
    return LIST_COLORS[index % LIST_COLORS.length].value;
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;

      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || !Array.isArray(data.lists) || !Array.isArray(data.tasks)) {
        return null;
      }

      var lists = [];
      var seenListIds = new Set();

      data.lists.forEach(function (rawList) {
        if (!rawList || typeof rawList !== 'object') return;
        var name = typeof rawList.name === 'string' ? rawList.name.trim().slice(0, 28) : '';
        if (!name) return;

        var id = isSafeId(rawList.id) && !seenListIds.has(rawList.id) ? rawList.id : uid('list');
        seenListIds.add(id);
        lists.push({
          id: id,
          name: name,
          color: normalizeColor(rawList.color, lists.length)
        });
      });

      if (lists.length === 0) return null;

      var tasks = [];
      var seenTaskIds = new Set();

      data.tasks.forEach(function (rawTask) {
        if (!rawTask || typeof rawTask !== 'object') return;
        var title = typeof rawTask.title === 'string' ? rawTask.title.trim().slice(0, 120) : '';
        if (!title) return;

        var id = isSafeId(rawTask.id) && !seenTaskIds.has(rawTask.id) ? rawTask.id : uid('task');
        seenTaskIds.add(id);

        var completed = Boolean(rawTask.completed);
        var completedAt = completed
          ? (isValidIso(rawTask.completedAt) ? rawTask.completedAt : new Date().toISOString())
          : null;

        tasks.push({
          id: id,
          title: title,
          notes: typeof rawTask.notes === 'string' ? rawTask.notes.slice(0, 500) : '',
          dueDate: isDateKey(rawTask.dueDate) ? rawTask.dueDate : null,
          listId: seenListIds.has(rawTask.listId) ? rawTask.listId : lists[0].id,
          priority: PRIORITIES.indexOf(rawTask.priority) !== -1 ? rawTask.priority : 'none',
          completed: completed,
          completedAt: completedAt,
          createdAt: isValidIso(rawTask.createdAt) ? rawTask.createdAt : new Date().toISOString()
        });
      });

      var view = { type: 'all' };
      if (data.view && typeof data.view === 'object') {
        if (['all', 'today', 'upcoming', 'completed'].indexOf(data.view.type) !== -1) {
          view = { type: data.view.type };
        } else if (data.view.type === 'list' && lists.some(function (list) { return list.id === data.view.listId; })) {
          view = { type: 'list', listId: data.view.listId };
        }
      }

      var sort = SORTS.indexOf(data.sort) !== -1 ? data.sort : 'smart';
      var theme = data.theme === 'dark' || data.theme === 'light'
        ? data.theme
        : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

      return { tasks: tasks, lists: lists, view: view, sort: sort, theme: theme };
    } catch (error) {
      return null;
    }
  }

  function createSeedState() {
    var now = new Date();
    var nowMs = now.getTime();
    var today = todayKey();

    var lists = [
      { id: uid('list'), name: 'Personal', color: '#1A73E8' },
      { id: uid('list'), name: 'Work', color: '#D93025' },
      { id: uid('list'), name: 'Errands', color: '#188038' }
    ];
    var personal = lists[0].id;
    var work = lists[1].id;
    var errands = lists[2].id;

    var startOfToday = keyToDate(today);
    startOfToday.setHours(0, 0, 0, 0);
    var doneTodayIso = new Date(Math.max(startOfToday.getTime(), nowMs - 75 * 60 * 1000)).toISOString();

    var yesterdayAfternoon = keyToDate(shiftDateKey(today, -1));
    yesterdayAfternoon.setHours(16, 20, 0, 0);
    var doneYesterdayIso = yesterdayAfternoon.toISOString();

    function minutesAgo(minutes) {
      return new Date(nowMs - minutes * 60 * 1000).toISOString();
    }

    var tasks = [
      {
        id: uid('task'),
        title: 'Review this week’s priorities',
        notes: 'Pick the three most important outcomes for this week.',
        dueDate: today,
        listId: personal,
        priority: 'high',
        completed: false,
        completedAt: null,
        createdAt: minutesAgo(12)
      },
      {
        id: uid('task'),
        title: 'Send the project update to the team',
        notes: 'Include the new timeline and any open questions.',
        dueDate: today,
        listId: work,
        priority: 'medium',
        completed: false,
        completedAt: null,
        createdAt: minutesAgo(37)
      },
      {
        id: uid('task'),
        title: 'Pick up oat milk & coffee beans',
        notes: '',
        dueDate: today,
        listId: errands,
        priority: 'low',
        completed: false,
        completedAt: null,
        createdAt: minutesAgo(68)
      },
      {
        id: uid('task'),
        title: 'Take a 10-minute walk',
        notes: '',
        dueDate: today,
        listId: personal,
        priority: 'none',
        completed: true,
        completedAt: doneTodayIso,
        createdAt: minutesAgo(150)
      },
      {
        id: uid('task'),
        title: 'Book a dentist appointment',
        notes: 'Ask about an early-morning slot.',
        dueDate: shiftDateKey(today, 1),
        listId: personal,
        priority: 'medium',
        completed: false,
        completedAt: null,
        createdAt: minutesAgo(190)
      },
      {
        id: uid('task'),
        title: 'Brainstorm a weekend day trip',
        notes: 'Somewhere under two hours away, with a good cafe nearby.',
        dueDate: shiftDateKey(today, 3),
        listId: personal,
        priority: 'low',
        completed: false,
        completedAt: null,
        createdAt: minutesAgo(245)
      },
      {
        id: uid('task'),
        title: 'Archive Q4 planning docs',
        notes: '',
        dueDate: shiftDateKey(today, -1),
        listId: work,
        priority: 'medium',
        completed: true,
        completedAt: doneYesterdayIso,
        createdAt: minutesAgo(60 * 26)
      }
    ];

    return {
      tasks: tasks,
      lists: lists,
      view: { type: 'all' },
      sort: 'smart',
      theme: window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    };
  }

  var state = loadState() || createSeedState();
  var searchQuery = '';
  var activeTaskId = null;
  var editingListId = null;
  var listDeleteConfirmOpen = false;
  var recentlyAddedId = null;
  var recentlyAddedTimer = null;
  var lastRenderedDay = todayKey();
  var storageWarned = false;
  var toastTimer = null;
  var toastCallback = null;
  var navOpen = false;

  /* ------------------------------------------------------------------------
     DOM references
     ------------------------------------------------------------------------ */

  var els = {
    sidebar: $('sidebar'),
    closeSidebarBtn: $('closeSidebarBtn'),
    listsNav: $('listsNav'),
    addListBtn: $('addListBtn'),
    countAll: $('countAll'),
    countToday: $('countToday'),
    countUpcoming: $('countUpcoming'),
    countCompleted: $('countCompleted'),
    scrim: $('scrim'),
    workspace: $('workspace'),
    menuBtn: $('menuBtn'),
    breadcrumbCurrent: $('breadcrumbCurrent'),
    searchInput: $('searchInput'),
    searchKbd: $('searchKbd'),
    searchClearBtn: $('searchClearBtn'),
    themeToggle: $('themeToggle'),
    viewEyebrow: $('viewEyebrow'),
    viewTitle: $('viewTitle'),
    viewSubtitle: $('viewSubtitle'),
    viewSummary: $('viewSummary'),
    quickAddCard: $('quickAddCard'),
    quickAddForm: $('quickAddForm'),
    quickAddInput: $('quickAddInput'),
    quickDueChip: $('quickDueChip'),
    quickDueLabel: $('quickDueLabel'),
    quickDue: $('quickDue'),
    quickListDot: $('quickListDot'),
    quickList: $('quickList'),
    quickPriorityChip: $('quickPriorityChip'),
    quickPriority: $('quickPriority'),
    resultSummary: $('resultSummary'),
    clearCompletedBtn: $('clearCompletedBtn'),
    clearCompletedLabel: $('clearCompletedLabel'),
    sortSelect: $('sortSelect'),
    taskGroups: $('taskGroups'),
    emptyState: $('emptyState'),
    toast: $('toast'),
    toastMessage: $('toastMessage'),
    toastAction: $('toastAction'),
    toastClose: $('toastClose'),
    taskDialog: $('taskDialog'),
    taskForm: $('taskForm'),
    taskDialogEyebrow: $('taskDialogEyebrow'),
    taskDialogTitle: $('taskDialogTitle'),
    taskId: $('taskId'),
    taskTitle: $('taskTitle'),
    taskTitleError: $('taskTitleError'),
    taskNotes: $('taskNotes'),
    taskDue: $('taskDue'),
    taskDateQuick: $('taskDateQuick'),
    taskList: $('taskList'),
    deleteTaskFromModal: $('deleteTaskFromModal'),
    taskSubmitBtn: $('taskSubmitBtn'),
    listDialog: $('listDialog'),
    listForm: $('listForm'),
    listDialogEyebrow: $('listDialogEyebrow'),
    listDialogTitle: $('listDialogTitle'),
    listId: $('listId'),
    listName: $('listName'),
    listNameError: $('listNameError'),
    listColorOptions: $('listColorOptions'),
    listDeleteZone: $('listDeleteZone'),
    deleteListBtn: $('deleteListBtn'),
    listDeleteConfirm: $('listDeleteConfirm'),
    listDeleteWarning: $('listDeleteWarning'),
    cancelDeleteListBtn: $('cancelDeleteListBtn'),
    confirmDeleteListBtn: $('confirmDeleteListBtn'),
    listSubmitBtn: $('listSubmitBtn')
  };

  var mobileQuery = window.matchMedia('(max-width: 980px)');

  /* ------------------------------------------------------------------------
     Persistence
     ------------------------------------------------------------------------ */

  function persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        tasks: state.tasks,
        lists: state.lists,
        view: state.view,
        sort: state.sort,
        theme: state.theme
      }));
    } catch (error) {
      if (!storageWarned) {
        storageWarned = true;
        showToast('Changes couldn’t be saved — browser storage is blocked or full.');
      }
    }
  }

  /* ------------------------------------------------------------------------
     Selectors & derived data
     ------------------------------------------------------------------------ */

  function getTask(id) {
    return state.tasks.find(function (task) { return task.id === id; }) || null;
  }

  function getList(id) {
    return state.lists.find(function (list) { return list.id === id; }) || state.lists[0];
  }

  function belongsToView(task, view) {
    var currentView = view || state.view;
    var today = todayKey();

    switch (currentView.type) {
      case 'today':
        return Boolean(
          (task.dueDate && task.dueDate <= today && !task.completed) ||
          isCompletedToday(task)
        );
      case 'upcoming':
        return Boolean(!task.completed && task.dueDate && task.dueDate > today);
      case 'completed':
        return Boolean(task.completed);
      case 'list':
        return task.listId === currentView.listId;
      case 'all':
      default:
        return true;
    }
  }

  function getBaseTasks() {
    return state.tasks.filter(function (task) { return belongsToView(task); });
  }

  function getCounts() {
    var today = todayKey();
    var counts = { all: 0, today: 0, upcoming: 0, completed: 0, byList: {} };

    state.lists.forEach(function (list) { counts.byList[list.id] = 0; });

    state.tasks.forEach(function (task) {
      if (task.completed) {
        counts.completed += 1;
        return;
      }
      counts.all += 1;
      if (Object.prototype.hasOwnProperty.call(counts.byList, task.listId)) {
        counts.byList[task.listId] += 1;
      }
      if (task.dueDate && task.dueDate <= today) {
        counts.today += 1;
      } else if (task.dueDate && task.dueDate > today) {
        counts.upcoming += 1;
      }
    });

    return counts;
  }

  function compareNewest(a, b) {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  }

  function compareDue(a, b) {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  }

  function comparePriority(a, b) {
    return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  }

  function compareAlpha(a, b) {
    return a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true });
  }

  function dueBucket(task, today) {
    if (!task.dueDate) return 3;
    if (task.dueDate < today) return 0;
    if (task.dueDate === today) return 1;
    return 2;
  }

  function getSortedActive(tasks) {
    var today = todayKey();
    var copy = tasks.slice();

    switch (state.sort) {
      case 'due':
        return copy.sort(function (a, b) {
          return compareDue(a, b) || comparePriority(a, b) || compareNewest(a, b);
        });
      case 'priority':
        return copy.sort(function (a, b) {
          return comparePriority(a, b) || compareDue(a, b) || compareNewest(a, b);
        });
      case 'newest':
        return copy.sort(compareNewest);
      case 'alpha':
        return copy.sort(function (a, b) {
          return compareAlpha(a, b) || compareNewest(a, b);
        });
      case 'smart':
      default:
        return copy.sort(function (a, b) {
          return (dueBucket(a, today) - dueBucket(b, today)) ||
            compareDue(a, b) ||
            comparePriority(a, b) ||
            compareNewest(a, b);
        });
    }
  }

  function getSortedCompleted(tasks) {
    return tasks.slice().sort(function (a, b) {
      var aTime = new Date(a.completedAt || a.createdAt).getTime();
      var bTime = new Date(b.completedAt || b.createdAt).getTime();
      return bTime - aTime;
    });
  }

  /* ------------------------------------------------------------------------
     Theme
     ------------------------------------------------------------------------ */

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    var isDark = state.theme === 'dark';
    els.themeToggle.innerHTML = icon(isDark ? 'sun' : 'moon');
    var label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    els.themeToggle.setAttribute('aria-label', label);
    els.themeToggle.title = label;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#1e1f20' : '#ffffff');
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    persist();
  }

  /* ------------------------------------------------------------------------
     Sidebar & mobile navigation
     ------------------------------------------------------------------------ */

  function setCount(element, count) {
    element.textContent = String(count);
    element.hidden = count === 0;
  }

  function renderSidebar() {
    var counts = getCounts();

    setCount(els.countAll, counts.all);
    setCount(els.countToday, counts.today);
    setCount(els.countUpcoming, counts.upcoming);
    setCount(els.countCompleted, counts.completed);

    document.querySelectorAll('.nav-item[data-smart-view]').forEach(function (button) {
      var isActive = state.view.type === button.dataset.smartView;
      button.classList.toggle('is-active', isActive);
      if (isActive) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });

    els.listsNav.innerHTML = state.lists.map(function (list) {
      var openCount = counts.byList[list.id] || 0;
      var isActive = state.view.type === 'list' && state.view.listId === list.id;

      return '<li class="nav-list-item">' +
        '<button class="nav-item' + (isActive ? ' is-active' : '') + '" type="button" data-view="list" data-list-id="' + list.id + '"' + (isActive ? ' aria-current="page"' : '') + '>' +
          '<span class="list-dot" style="--dot:' + list.color + '" aria-hidden="true"></span>' +
          '<span class="nav-item-text">' + escapeHtml(list.name) + '</span>' +
          (openCount > 0 ? '<span class="nav-count">' + openCount + '</span>' : '') +
        '</button>' +
        '<button class="nav-edit-btn" type="button" data-edit-list="' + list.id + '" aria-label="Edit list ' + escapeHtml(list.name) + '" title="Edit list">' + icon('pencil') + '</button>' +
      '</li>';
    }).join('');
  }

  function focusFirstNavItem() {
    var first = els.sidebar.querySelector('.nav-item');
    if (first) first.focus();
  }

  function syncSidebarInert() {
    var mobile = mobileQuery.matches;
    var sidebarHidden = mobile && !navOpen;

    els.sidebar.inert = sidebarHidden;
    if (sidebarHidden) els.sidebar.setAttribute('aria-hidden', 'true');
    else els.sidebar.removeAttribute('aria-hidden');

    // While the mobile drawer is open, everything behind it is off limits.
    els.workspace.inert = mobile && navOpen;
    els.menuBtn.setAttribute('aria-expanded', navOpen ? 'true' : 'false');
  }

  function openMobileNav() {
    if (!mobileQuery.matches || navOpen) return;
    navOpen = true;
    document.body.classList.add('nav-open');
    syncSidebarInert();
    els.closeSidebarBtn.focus();
  }

  function closeMobileNav(returnFocus) {
    if (!navOpen) {
      syncSidebarInert();
      return;
    }
    navOpen = false;
    document.body.classList.remove('nav-open');
    syncSidebarInert();
    if (returnFocus) els.menuBtn.focus();
  }

  function handleLayoutChange() {
    if (!mobileQuery.matches && navOpen) {
      navOpen = false;
      document.body.classList.remove('nav-open');
    }
    syncSidebarInert();
  }

  /* ------------------------------------------------------------------------
     Quick add
     ------------------------------------------------------------------------ */

  function renderQuickListOptions() {
    var current = els.quickList.value;
    var preferred = state.view.type === 'list' && state.lists.some(function (list) { return list.id === state.view.listId; })
      ? state.view.listId
      : current;

    els.quickList.innerHTML = state.lists.map(function (list) {
      return '<option value="' + list.id + '">' + escapeHtml(list.name) + '</option>';
    }).join('');

    els.quickList.value = state.lists.some(function (list) { return list.id === preferred; })
      ? preferred
      : state.lists[0].id;

    updateQuickListDot();
  }

  function updateQuickListDot() {
    var list = getList(els.quickList.value);
    els.quickListDot.style.setProperty('--quick-list-color', list.color);
  }

  function updateQuickPriorityChip() {
    els.quickPriorityChip.dataset.priority = els.quickPriority.value;
  }

  function syncQuickDateChip() {
    var value = els.quickDue.value;
    var valid = isDateKey(value);
    els.quickDueChip.classList.toggle('is-empty', !valid);

    var label = 'Due date';
    if (valid) {
      var diff = dayDiff(todayKey(), value);
      if (diff === 0) label = 'Today';
      else if (diff === 1) label = 'Tomorrow';
      else if (diff === -1) label = 'Yesterday';
      else label = formatShortDate(value);
    }
    els.quickDueLabel.textContent = label;
  }

  function applyViewDefaults() {
    var type = state.view.type;

    if (type === 'today') {
      els.quickDue.value = todayKey();
    } else if (type === 'upcoming') {
      els.quickDue.value = shiftDateKey(todayKey(), 1);
    } else {
      els.quickDue.value = '';
    }
    syncQuickDateChip();

    if (type === 'list' && state.lists.some(function (list) { return list.id === state.view.listId; })) {
      els.quickList.value = state.view.listId;
    }
    updateQuickListDot();

    els.quickPriority.value = 'none';
    updateQuickPriorityChip();
  }

  function addTaskFromQuick(event) {
    event.preventDefault();

    var title = els.quickAddInput.value.trim();
    if (!title) {
      els.quickAddCard.classList.remove('is-shaking');
      void els.quickAddCard.offsetWidth;
      els.quickAddCard.classList.add('is-shaking');
      els.quickAddInput.setAttribute('aria-invalid', 'true');
      els.quickAddInput.focus();
      window.setTimeout(function () { els.quickAddCard.classList.remove('is-shaking'); }, 420);
      return;
    }

    var listId = state.lists.some(function (list) { return list.id === els.quickList.value; })
      ? els.quickList.value
      : state.lists[0].id;
    var dueDate = isDateKey(els.quickDue.value) ? els.quickDue.value : null;
    var priority = PRIORITIES.indexOf(els.quickPriority.value) !== -1 ? els.quickPriority.value : 'none';

    var task = {
      id: uid('task'),
      title: title,
      notes: '',
      dueDate: dueDate,
      listId: listId,
      priority: priority,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString()
    };

    state.tasks.push(task);
    recentlyAddedId = task.id;
    window.clearTimeout(recentlyAddedTimer);
    recentlyAddedTimer = window.setTimeout(function () { recentlyAddedId = null; }, 700);

    els.quickAddInput.value = '';
    els.quickAddInput.removeAttribute('aria-invalid');

    if (searchQuery) resetSearch();

    // If the new task wouldn't show up in the current view, take the user to All tasks.
    if (!belongsToView(task, state.view)) {
      state.view = { type: 'all' };
    }

    persist();
    renderAll();
    els.quickAddInput.focus();
  }

  /* ------------------------------------------------------------------------
     Header & view summary
     ------------------------------------------------------------------------ */

  function renderHeader() {
    var meta;
    if (state.view.type === 'list') {
      var list = getList(state.view.listId);
      meta = {
        title: list.name,
        eyebrow: 'List',
        subtitle: 'Tasks in this list.'
      };
    } else {
      meta = VIEW_META[state.view.type] || VIEW_META.all;
    }

    els.viewEyebrow.textContent = meta.eyebrow || longToday();
    els.viewTitle.textContent = meta.title;
    els.viewSubtitle.textContent = meta.subtitle;
    els.breadcrumbCurrent.textContent = meta.title;

    renderViewSummary(getBaseTasks());
  }

  function renderViewSummary(baseTasks) {
    var viewType = state.view.type;

    if (viewType === 'upcoming') {
      var count = baseTasks.length;
      var value = count === 0 ? 'Nothing scheduled' : count + ' ' + plural(count, 'task') + ' scheduled';
      els.viewSummary.innerHTML = '<div class="summary-card" role="img" aria-label="' + escapeHtml(count + ' ' + plural(count, 'task') + ' scheduled') + '">' +
        '<span class="summary-icon" aria-hidden="true">' + icon('calendar') + '</span>' +
        '<div class="summary-copy"><span class="summary-value">' + escapeHtml(value) + '</span><span class="summary-label">Upcoming</span></div>' +
      '</div>';
      return;
    }

    var total = baseTasks.length;
    var done = baseTasks.filter(function (task) { return task.completed; }).length;
    var percent = total > 0 ? Math.round((done / total) * 100) : 0;

    var valueText;
    var labelText;
    var ariaText;

    if (viewType === 'completed') {
      valueText = total === 0 ? 'No completed tasks' : total + ' completed';
      labelText = 'Completed';
      ariaText = total + ' ' + plural(total, 'task') + ' completed';
    } else {
      valueText = total === 0 ? 'No tasks yet' : done + ' of ' + total + ' done';
      labelText = viewType === 'today' ? 'Today' : viewType === 'list' ? 'List progress' : 'Overall progress';
      ariaText = done + ' of ' + total + ' ' + plural(total, 'task') + ' done';
    }

    els.viewSummary.innerHTML = '<div class="summary-card" role="img" aria-label="' + escapeHtml(ariaText) + '">' +
      '<span class="ring" style="--pct:' + percent + '" aria-hidden="true"><span class="ring-inner">' + (total === 0 ? '–' : percent + '%') + '</span></span>' +
      '<div class="summary-copy"><span class="summary-value">' + escapeHtml(valueText) + '</span><span class="summary-label">' + escapeHtml(labelText) + '</span></div>' +
    '</div>';
  }

  /* ------------------------------------------------------------------------
     Tasks: rendering
     ------------------------------------------------------------------------ */

  function renderTask(task) {
    var list = getList(task.listId);
    var today = todayKey();
    var tomorrow = shiftDateKey(today, 1);
    var titleAttr = escapeHtml(task.title);
    var badges = [];

    badges.push('<span class="badge badge-list"><span class="dot" style="--dot:' + list.color + '" aria-hidden="true"></span>' + escapeHtml(list.name) + '</span>');

    if (task.dueDate) {
      if (task.completed) {
        badges.push('<span class="badge badge-date">' + icon('calendar') + escapeHtml(formatDueDate(task.dueDate)) + '</span>');
        badges.push('<span class="badge badge-date is-done">' + icon('check') + escapeHtml(formatCompletedLabel(task.completedAt)) + '</span>');
      } else if (task.dueDate < today) {
        badges.push('<span class="badge badge-date is-overdue">' + icon('clock') + 'Overdue · ' + escapeHtml(formatShortDate(task.dueDate)) + '</span>');
      } else if (task.dueDate === today) {
        badges.push('<span class="badge badge-date is-today">' + icon('calendar') + 'Today</span>');
      } else if (task.dueDate === tomorrow) {
        badges.push('<span class="badge badge-date is-soon">' + icon('calendar') + 'Tomorrow</span>');
      } else {
        badges.push('<span class="badge badge-date">' + icon('calendar') + escapeHtml(formatDueDate(task.dueDate)) + '</span>');
      }
    }

    if (task.priority !== 'none') {
      badges.push('<span class="badge badge-priority priority-' + task.priority + '">' + icon('flag') + PRIORITY_LABEL[task.priority] + '</span>');
    }

    var classes = 'task-card' + (task.completed ? ' is-completed' : '') + (task.id === recentlyAddedId ? ' is-new' : '');
    var checkLabel = task.completed
      ? 'Mark “' + titleAttr + '” as not completed'
      : 'Mark “' + titleAttr + '” as complete';

    return '<article class="' + classes + '" data-task-id="' + task.id + '" role="listitem">' +
      '<input class="task-check" type="checkbox" data-action="toggle"' + (task.completed ? ' checked' : '') + ' aria-label="' + checkLabel + '">' +
      '<button class="task-main" type="button" data-action="edit" aria-label="Edit “' + titleAttr + '”">' +
        '<span class="task-title">' + escapeHtml(task.title) + '</span>' +
        (task.notes ? '<span class="task-notes">' + escapeHtml(task.notes) + '</span>' : '') +
        '<span class="task-meta">' + badges.join('') + '</span>' +
      '</button>' +
      '<div class="task-actions">' +
        '<button class="icon-btn task-action task-action-edit" type="button" data-action="edit" aria-label="Edit “' + titleAttr + '”" title="Edit">' + icon('pencil') + '</button>' +
        '<button class="icon-btn task-action task-action-delete" type="button" data-action="delete" aria-label="Delete “' + titleAttr + '”" title="Delete">' + icon('trash') + '</button>' +
      '</div>' +
    '</article>';
  }

  function renderAllDone(viewType) {
    var copy;
    if (viewType === 'today') {
      copy = { title: 'All done for today', text: 'You have completed every task due today.' };
    } else if (viewType === 'list') {
      copy = {
        title: 'All tasks completed',
        text: 'Every task in this list is complete.'
      };
    } else {
      copy = { title: 'All caught up', text: 'Every task in this view is complete.' };
    }

    return '<div class="all-done" role="status">' +
      '<span class="all-done-icon" aria-hidden="true">' + icon('circle-check') + '</span>' +
      '<div><p class="all-done-title">' + escapeHtml(copy.title) + '</p><p class="all-done-text">' + escapeHtml(copy.text) + '</p></div>' +
    '</div>';
  }

  function renderEmpty(queryText) {
    var copy;

    if (queryText) {
      copy = {
        iconName: 'search',
        title: 'No tasks found',
        text: 'No tasks in ' + els.viewTitle.textContent + ' match “' + queryText + '”. Try another search or clear it.',
        action: 'clear-search',
        actionLabel: 'Clear search'
      };
    } else if (state.view.type === 'today') {
      copy = {
        iconName: 'sun',
        title: 'No tasks due today',
        text: 'Add a task above to plan your day.',
        action: 'focus-add',
        actionLabel: 'Add a task'
      };
    } else if (state.view.type === 'upcoming') {
      copy = {
        iconName: 'calendar',
        title: 'No upcoming tasks',
        text: 'Tasks with a future due date will appear here.',
        action: 'focus-add',
        actionLabel: 'Add a task'
      };
    } else if (state.view.type === 'completed') {
      copy = {
        iconName: 'circle-check',
        title: 'No completed tasks',
        text: 'Completed tasks will appear here.',
        action: 'go-all',
        actionLabel: 'View all tasks'
      };
    } else if (state.view.type === 'list') {
      copy = {
        iconName: 'list',
        title: 'No tasks in “' + getList(state.view.listId).name + '”',
        text: 'Add a task above to get started.',
        action: 'focus-add',
        actionLabel: 'Add a task'
      };
    } else {
      copy = {
        iconName: 'inbox',
        title: 'No tasks yet',
        text: 'Add your first task above to get started.',
        action: 'focus-add',
        actionLabel: 'Add a task'
      };
    }

    els.taskGroups.innerHTML = '';
    els.emptyState.hidden = false;
    els.emptyState.innerHTML = '<div class="empty-illustration" aria-hidden="true">' + icon(copy.iconName) + '</div>' +
      '<h2 class="empty-title">' + escapeHtml(copy.title) + '</h2>' +
      '<p class="empty-text">' + escapeHtml(copy.text) + '</p>' +
      (copy.action
        ? '<button class="btn btn-secondary btn-sm empty-action" type="button" data-empty-action="' + copy.action + '">' + escapeHtml(copy.actionLabel) + '</button>'
        : '');
  }

  function updateResultSummary(base, filtered, query, rawQuery) {
    var text;

    if (query) {
      var count = filtered.length;
      text = count + ' ' + plural(count, 'result') + ' for “' + rawQuery + '”';
    } else {
      var open = base.filter(function (task) { return !task.completed; }).length;
      var done = base.length - open;

      if (state.view.type === 'today') {
        if (open === 0 && done === 0) text = 'Nothing due today';
        else if (open === 0) text = 'All done for today · ' + done + ' completed';
        else text = open + ' to go · ' + done + ' done today';
      } else if (state.view.type === 'upcoming') {
        text = base.length > 0
          ? base.length + ' ' + plural(base.length, 'task') + ' scheduled'
          : 'Nothing scheduled yet';
      } else if (state.view.type === 'completed') {
        text = base.length > 0
          ? base.length + ' ' + plural(base.length, 'task') + ' completed'
          : 'No completed tasks yet';
      } else {
        if (open > 0 && done > 0) text = open + ' open · ' + done + ' completed';
        else if (open > 0) text = open + ' open ' + plural(open, 'task');
        else if (done > 0) text = done + ' completed ' + plural(done, 'task');
        else if (state.view.type === 'list') text = 'No tasks in ' + getList(state.view.listId).name + ' yet';
        else text = 'No tasks yet';
      }
    }

    els.resultSummary.textContent = text;
  }

  function renderTasksArea() {
    var base = getBaseTasks();
    var rawQuery = searchQuery.trim();
    var query = rawQuery.toLowerCase();
    var filtered = query
      ? base.filter(function (task) {
          return task.title.toLowerCase().indexOf(query) !== -1 ||
            (task.notes || '').toLowerCase().indexOf(query) !== -1;
        })
      : base;

    var active = getSortedActive(filtered.filter(function (task) { return !task.completed; }));
    var done = getSortedCompleted(filtered.filter(function (task) { return task.completed; }));
    var viewType = state.view.type;

    var completedInScope = base.filter(function (task) { return task.completed; }).length;
    var canClear = completedInScope > 0 && ['all', 'completed', 'list'].indexOf(viewType) !== -1;
    els.clearCompletedBtn.hidden = !canClear;
    els.clearCompletedLabel.textContent = viewType === 'completed' ? 'Clear all completed' : 'Clear completed';

    updateResultSummary(base, filtered, query, rawQuery);

    if (filtered.length === 0) {
      renderEmpty(rawQuery);
      return;
    }

    var html = '';

    if (active.length > 0) {
      html += '<div class="task-group" role="list" aria-label="Active tasks">' + active.map(renderTask).join('') + '</div>';
    } else if (!query && done.length > 0 && ['all', 'today', 'list'].indexOf(viewType) !== -1) {
      html += renderAllDone(viewType);
    } else if (query && done.length > 0) {
      html += '<p class="search-note">No active tasks match “' + escapeHtml(rawQuery) + '” — showing completed matches.</p>';
    }

    if (done.length > 0) {
      if (viewType !== 'completed') {
        html += '<div class="group-divider" aria-hidden="true">' +
          '<span>' + (query ? 'Completed matches' : 'Completed') + '</span>' +
          '<span class="group-divider-count">' + done.length + '</span>' +
          '<span class="group-divider-line"></span>' +
        '</div>';
      }
      html += '<div class="task-group" role="list" aria-label="Completed tasks">' + done.map(renderTask).join('') + '</div>';
    }

    els.emptyState.hidden = true;
    els.emptyState.innerHTML = '';
    els.taskGroups.innerHTML = html;
  }

  function renderAll() {
    lastRenderedDay = todayKey();
    els.sortSelect.value = state.sort;
    renderQuickListOptions();
    renderSidebar();
    renderHeader();
    renderTasksArea();
  }

  /* ------------------------------------------------------------------------
     Focus helpers
     ------------------------------------------------------------------------ */

  function focusTaskElement(id, part) {
    window.requestAnimationFrame(function () {
      var card = id ? els.taskGroups.querySelector('[data-task-id="' + id + '"]') : null;
      var target = card
        ? card.querySelector(part === 'check' ? '.task-check' : '.task-main')
        : null;
      if (target) target.focus({ preventScroll: false });
      else els.viewTitle.focus({ preventScroll: true });
    });
  }

  function focusAfterDelete(neighborId) {
    window.requestAnimationFrame(function () {
      var target = neighborId
        ? els.taskGroups.querySelector('[data-task-id="' + neighborId + '"] .task-main')
        : null;
      if (target) target.focus({ preventScroll: false });
      else els.viewTitle.focus({ preventScroll: true });
    });
  }

  function focusListEditButton(listId) {
    window.requestAnimationFrame(function () {
      var button = els.listsNav.querySelector('[data-edit-list="' + listId + '"]');
      if (button) button.focus({ preventScroll: true });
      else els.viewTitle.focus({ preventScroll: true });
    });
  }

  /* ------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */

  function showToast(message, action) {
    window.clearTimeout(toastTimer);
    els.toastMessage.textContent = message;

    if (action && typeof action.onClick === 'function') {
      els.toastAction.hidden = false;
      els.toastAction.textContent = action.label || 'Undo';
      toastCallback = action.onClick;
    } else {
      els.toastAction.hidden = true;
      els.toastAction.textContent = 'Undo';
      toastCallback = null;
    }

    els.toast.classList.add('is-visible');
    toastTimer = window.setTimeout(function () { hideToast(); }, action ? 7000 : 3000);
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    toastTimer = null;
    els.toast.classList.remove('is-visible');
    toastCallback = null;
  }

  /* ------------------------------------------------------------------------
     Task actions
     ------------------------------------------------------------------------ */

  function resetSearch() {
    searchQuery = '';
    els.searchInput.value = '';
    updateSearchUI();
  }

  function updateSearchUI() {
    var hasText = els.searchInput.value.length > 0;
    els.searchClearBtn.hidden = !hasText;
    els.searchKbd.hidden = hasText;
  }

  function scrollToTop() {
    var behavior = prefersReducedMotion() ? 'auto' : 'smooth';
    if (mobileQuery.matches) window.scrollTo({ top: 0, behavior: behavior });
    else els.workspace.scrollTo({ top: 0, behavior: behavior });
  }

  function setView(view) {
    var nextView = { type: view.type };
    if (view.type === 'list') {
      if (!state.lists.some(function (list) { return list.id === view.listId; })) nextView = { type: 'all' };
      else nextView.listId = view.listId;
    } else if (['all', 'today', 'upcoming', 'completed'].indexOf(view.type) === -1) {
      nextView = { type: 'all' };
    }

    var wasNavOpen = navOpen;
    state.view = nextView;
    resetSearch();
    closeMobileNav();
    renderAll();
    applyViewDefaults();
    persist();
    scrollToTop();

    if (wasNavOpen) {
      window.requestAnimationFrame(function () { els.viewTitle.focus({ preventScroll: true }); });
    }
  }

  function toggleTask(id, completed) {
    var task = getTask(id);
    if (!task) return;

    task.completed = completed;
    task.completedAt = completed ? new Date().toISOString() : null;
    persist();
    renderAll();
    focusTaskElement(id, 'check');
  }

  function undoDeleteTask(task) {
    if (!task || getTask(task.id)) return;

    var restored = Object.assign({}, task, {
      listId: state.lists.some(function (list) { return list.id === task.listId; })
        ? task.listId
        : state.lists[0].id
    });

    state.tasks.push(restored);
    recentlyAddedId = restored.id;
    window.clearTimeout(recentlyAddedTimer);
    recentlyAddedTimer = window.setTimeout(function () { recentlyAddedId = null; }, 700);

    if (searchQuery) resetSearch();
    if (!belongsToView(restored, state.view)) {
      state.view = { type: 'all' };
    }

    persist();
    renderAll();
    focusTaskElement(restored.id, 'main');
    showToast('Restored “' + truncate(restored.title, 36) + '”');
  }

  function deleteTask(id) {
    var index = state.tasks.findIndex(function (task) { return task.id === id; });
    if (index === -1) return;

    var cards = Array.prototype.slice.call(els.taskGroups.querySelectorAll('.task-card'));
    var cardIndex = cards.findIndex(function (card) { return card.dataset.taskId === id; });
    var neighborId = null;
    if (cardIndex !== -1) {
      var neighbor = cards[cardIndex + 1] || cards[cardIndex - 1];
      if (neighbor) neighborId = neighbor.dataset.taskId;
    }

    var removed = state.tasks.splice(index, 1)[0];
    if (els.taskDialog.open) els.taskDialog.close();

    persist();
    renderAll();
    focusAfterDelete(neighborId);

    showToast('Deleted “' + truncate(removed.title, 36) + '”', {
      label: 'Undo',
      onClick: function () { undoDeleteTask(removed); }
    });
  }

  function clearCompleted() {
    var removable = getBaseTasks().filter(function (task) { return task.completed; });
    if (removable.length === 0) return;

    var ids = new Set(removable.map(function (task) { return task.id; }));
    state.tasks = state.tasks.filter(function (task) { return !ids.has(task.id); });

    persist();
    renderAll();

    window.requestAnimationFrame(function () {
      if (els.clearCompletedBtn.hidden) els.viewTitle.focus({ preventScroll: true });
      else els.clearCompletedBtn.focus({ preventScroll: true });
    });

    showToast(removable.length + ' completed ' + plural(removable.length, 'task') + ' cleared', {
      label: 'Undo',
      onClick: function () {
        var restored = 0;
        removable.forEach(function (task) {
          if (getTask(task.id)) return;
          state.tasks.push(Object.assign({}, task, {
            listId: state.lists.some(function (list) { return list.id === task.listId; })
              ? task.listId
              : state.lists[0].id
          }));
          restored += 1;
        });
        if (restored === 0) return;

        persist();
        renderAll();
        var firstRestored = removable.find(function (task) {
          return els.taskGroups.querySelector('[data-task-id="' + task.id + '"]');
        });
        focusTaskElement(firstRestored ? firstRestored.id : null, 'main');
        showToast(restored + ' completed ' + plural(restored, 'task') + ' restored');
      }
    });
  }

  /* ------------------------------------------------------------------------
     Task dialog
     ------------------------------------------------------------------------ */

  function clearTaskErrors() {
    els.taskTitleError.hidden = true;
    els.taskTitle.classList.remove('is-invalid');
    els.taskTitle.removeAttribute('aria-invalid');
  }

  function showTaskTitleError() {
    els.taskTitleError.hidden = false;
    els.taskTitle.classList.add('is-invalid');
    els.taskTitle.setAttribute('aria-invalid', 'true');
  }

  function syncDateChips() {
    var value = els.taskDue.value;
    var today = todayKey();
    var presets = {
      today: value === today,
      tomorrow: value === shiftDateKey(today, 1),
      week: value === shiftDateKey(today, 7),
      clear: value === ''
    };

    els.taskDateQuick.querySelectorAll('[data-date-preset]').forEach(function (button) {
      button.classList.toggle('is-active', Boolean(presets[button.dataset.datePreset]));
    });
  }

  function openTaskDialog(id) {
    var task = getTask(id);
    if (!task) return;

    activeTaskId = id;
    els.taskId.value = id;
    els.taskDialogEyebrow.textContent = 'Task details';
    els.taskDialogTitle.textContent = 'Edit task';
    els.taskTitle.value = task.title;
    els.taskNotes.value = task.notes || '';
    els.taskDue.value = task.dueDate || '';

    els.taskList.innerHTML = state.lists.map(function (list) {
      return '<option value="' + list.id + '">' + escapeHtml(list.name) + '</option>';
    }).join('');
    els.taskList.value = state.lists.some(function (list) { return list.id === task.listId; })
      ? task.listId
      : state.lists[0].id;

    els.taskForm.querySelectorAll('input[name="priority"]').forEach(function (radio) {
      radio.checked = radio.value === task.priority;
    });

    clearTaskErrors();
    syncDateChips();

    if (typeof els.taskDialog.showModal === 'function') els.taskDialog.showModal();
    else els.taskDialog.setAttribute('open', '');

    window.setTimeout(function () {
      if (!els.taskDialog.open) return;
      els.taskTitle.focus();
      var length = els.taskTitle.value.length;
      try { els.taskTitle.setSelectionRange(length, length); } catch (error) { /* not fatal */ }
    }, 40);
  }

  function saveTaskFromDialog(event) {
    event.preventDefault();

    var title = els.taskTitle.value.trim();
    if (!title) {
      showTaskTitleError();
      els.taskTitle.focus();
      return;
    }

    var task = getTask(els.taskId.value);
    if (!task) {
      els.taskDialog.close();
      return;
    }

    task.title = title;
    task.notes = els.taskNotes.value.trim();
    task.dueDate = isDateKey(els.taskDue.value) ? els.taskDue.value : null;
    task.listId = state.lists.some(function (list) { return list.id === els.taskList.value; })
      ? els.taskList.value
      : state.lists[0].id;

    var checkedPriority = els.taskForm.querySelector('input[name="priority"]:checked');
    task.priority = checkedPriority && PRIORITIES.indexOf(checkedPriority.value) !== -1
      ? checkedPriority.value
      : 'none';

    var editedId = task.id;
    els.taskDialog.close();
    persist();
    renderAll();
    focusTaskElement(editedId, 'main');
    showToast('Changes saved');
  }

  /* ------------------------------------------------------------------------
     List dialog
     ------------------------------------------------------------------------ */

  function clearListError() {
    els.listNameError.hidden = true;
    els.listName.classList.remove('is-invalid');
    els.listName.removeAttribute('aria-invalid');
  }

  function showListError(message) {
    els.listNameError.textContent = message;
    els.listNameError.hidden = false;
    els.listName.classList.add('is-invalid');
    els.listName.setAttribute('aria-invalid', 'true');
    els.listName.focus();
  }

  function renderColorOptions(selectedColor) {
    els.listColorOptions.innerHTML = LIST_COLORS.map(function (color) {
      return '<label class="color-option" title="' + color.name + '">' +
        '<input type="radio" name="listColor" value="' + color.value + '" aria-label="' + color.name + '"' + (color.value === selectedColor ? ' checked' : '') + '>' +
        '<span class="color-swatch" style="--swatch:' + color.value + '">' + icon('check') + '</span>' +
      '</label>';
    }).join('');
  }

  function renderDeleteWarning() {
    if (!editingListId) {
      els.listDeleteWarning.textContent = '';
      return;
    }

    var list = state.lists.find(function (item) { return item.id === editingListId; });
    if (!list) return;

    var remaining = state.lists.filter(function (item) { return item.id !== list.id; });
    var taskCount = state.tasks.filter(function (task) { return task.listId === list.id; }).length;
    var text = 'Delete “' + list.name + '”?';

    if (taskCount > 0 && remaining.length > 0) {
      text += ' Its ' + taskCount + ' ' + plural(taskCount, 'task') + ' will move to “' + remaining[0].name + '”.';
    } else if (taskCount === 0) {
      text += ' This can’t be undone.';
    } else {
      text += ' This list can’t be deleted because it’s your only list.';
    }

    els.listDeleteWarning.textContent = text;
  }

  function setListDeleteConfirm(open, moveFocus) {
    listDeleteConfirmOpen = Boolean(open);
    els.listDeleteConfirm.hidden = !listDeleteConfirmOpen;
    els.deleteListBtn.hidden = listDeleteConfirmOpen;
    if (listDeleteConfirmOpen) {
      renderDeleteWarning();
      if (moveFocus) window.requestAnimationFrame(function () { els.cancelDeleteListBtn.focus(); });
    }
  }

  function openListDialog(listId) {
    var list = listId ? state.lists.find(function (item) { return item.id === listId; }) : null;
    editingListId = list ? list.id : null;

    els.listId.value = editingListId || '';
    els.listDialogEyebrow.textContent = list ? 'Edit list' : 'New list';
    els.listDialogTitle.textContent = list ? 'Edit your list' : 'Create a list';
    els.listSubmitBtn.textContent = list ? 'Save changes' : 'Create list';
    els.listName.value = list ? list.name : '';

    var selectedColor;
    if (list) {
      selectedColor = list.color;
    } else {
      var unused = LIST_COLORS.find(function (color) {
        return !state.lists.some(function (item) { return item.color === color.value; });
      });
      selectedColor = unused ? unused.value : LIST_COLORS[state.lists.length % LIST_COLORS.length].value;
    }
    renderColorOptions(selectedColor);

    var canDelete = Boolean(list) && state.lists.length > 1;
    els.listDeleteZone.hidden = !canDelete;
    setListDeleteConfirm(false, false);
    clearListError();

    if (typeof els.listDialog.showModal === 'function') els.listDialog.showModal();
    else els.listDialog.setAttribute('open', '');

    window.setTimeout(function () {
      if (!els.listDialog.open) return;
      els.listName.focus();
      if (list) els.listName.select();
    }, 40);
  }

  function saveListFromDialog(event) {
    event.preventDefault();

    var name = els.listName.value.trim().replace(/\s+/g, ' ');
    if (!name) {
      showListError('Give your list a name.');
      return;
    }

    var duplicate = state.lists.find(function (list) {
      return list.id !== editingListId && list.name.toLowerCase() === name.toLowerCase();
    });
    if (duplicate) {
      showListError('You already have a list called “' + duplicate.name + '”.');
      return;
    }

    var colorInput = els.listForm.querySelector('input[name="listColor"]:checked');
    var color = colorInput && COLOR_VALUES.indexOf(colorInput.value) !== -1
      ? colorInput.value
      : LIST_COLORS[0].value;

    if (editingListId) {
      var list = state.lists.find(function (item) { return item.id === editingListId; });
      if (!list) {
        els.listDialog.close();
        return;
      }
      list.name = name;
      list.color = color;
      var savedId = list.id;
      els.listDialog.close();
      persist();
      renderAll();
      focusListEditButton(savedId);
      showToast('List updated');
      return;
    }

    var newList = { id: uid('list'), name: name, color: color };
    state.lists.push(newList);
    state.view = { type: 'list', listId: newList.id };
    resetSearch();
    closeMobileNav();
    els.listDialog.close();
    persist();
    renderAll();
    applyViewDefaults();
    scrollToTop();
    window.requestAnimationFrame(function () { els.viewTitle.focus({ preventScroll: true }); });
    showToast('List “' + truncate(name, 24) + '” created');
  }

  function confirmDeleteList() {
    if (!editingListId) return;
    var list = state.lists.find(function (item) { return item.id === editingListId; });
    if (!list || state.lists.length <= 1) return;

    var remaining = state.lists.filter(function (item) { return item.id !== list.id; });
    var target = remaining[0];
    var moved = 0;

    state.tasks.forEach(function (task) {
      if (task.listId === list.id) {
        task.listId = target.id;
        moved += 1;
      }
    });

    state.lists = remaining;

    var wasViewing = state.view.type === 'list' && state.view.listId === list.id;
    if (wasViewing) {
      state.view = { type: 'all' };
      resetSearch();
    }

    els.listDialog.close();
    closeMobileNav();
    persist();
    renderAll();

    if (wasViewing) {
      applyViewDefaults();
      scrollToTop();
    }
    window.requestAnimationFrame(function () { els.viewTitle.focus({ preventScroll: true }); });

    var message = moved > 0
      ? 'List deleted · ' + moved + ' ' + plural(moved, 'task') + ' moved to “' + target.name + '”'
      : 'List “' + truncate(list.name, 24) + '” deleted';
    showToast(message);
  }

  /* ------------------------------------------------------------------------
     Keyboard shortcuts & global helpers
     ------------------------------------------------------------------------ */

  function focusSearch() {
    els.searchInput.focus();
    els.searchInput.select();
  }

  function focusQuickAdd() {
    els.quickAddInput.focus();
  }

  function wireDialogDismiss(dialog) {
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) {
        dialog.close();
        return;
      }
      var closer = event.target.closest('[data-close-dialog]');
      if (closer) dialog.close();
    });
  }

  /* ------------------------------------------------------------------------
     Event listeners
     ------------------------------------------------------------------------ */

  function bindEvents() {
    // Quick add
    els.quickAddForm.addEventListener('submit', addTaskFromQuick);
    els.quickAddInput.addEventListener('input', function () {
      els.quickAddInput.removeAttribute('aria-invalid');
      els.quickAddCard.classList.remove('is-shaking');
    });
    els.quickDue.addEventListener('input', syncQuickDateChip);
    els.quickDue.addEventListener('change', syncQuickDateChip);
    els.quickList.addEventListener('change', updateQuickListDot);
    els.quickPriority.addEventListener('change', updateQuickPriorityChip);

    // Task list (event delegation)
    els.taskGroups.addEventListener('change', function (event) {
      var checkbox = event.target.closest('input[data-action="toggle"]');
      if (!checkbox) return;
      var card = checkbox.closest('[data-task-id]');
      if (card) toggleTask(card.dataset.taskId, checkbox.checked);
    });

    els.taskGroups.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-action]');
      if (!button) return;
      var card = button.closest('[data-task-id]');
      if (!card) return;
      if (button.dataset.action === 'edit') openTaskDialog(card.dataset.taskId);
      else if (button.dataset.action === 'delete') deleteTask(card.dataset.taskId);
    });

    // Empty state actions
    els.emptyState.addEventListener('click', function (event) {
      var button = event.target.closest('[data-empty-action]');
      if (!button) return;
      var action = button.dataset.emptyAction;
      if (action === 'focus-add') {
        focusQuickAdd();
      } else if (action === 'clear-search') {
        resetSearch();
        renderTasksArea();
        focusSearch();
      } else if (action === 'go-all') {
        setView({ type: 'all' });
      }
    });

    // Sidebar
    els.sidebar.addEventListener('click', function (event) {
      var editButton = event.target.closest('[data-edit-list]');
      if (editButton) {
        openListDialog(editButton.dataset.editList);
        return;
      }
      var viewButton = event.target.closest('[data-view]');
      if (!viewButton) return;
      if (viewButton.dataset.view === 'list') {
        setView({ type: 'list', listId: viewButton.dataset.listId });
      } else {
        setView({ type: viewButton.dataset.view });
      }
    });

    els.addListBtn.addEventListener('click', function () { openListDialog(null); });
    els.closeSidebarBtn.addEventListener('click', function () { closeMobileNav(true); });
    els.scrim.addEventListener('click', function () { closeMobileNav(true); });
    els.menuBtn.addEventListener('click', openMobileNav);

    // Search
    els.searchInput.addEventListener('input', function () {
      searchQuery = els.searchInput.value;
      updateSearchUI();
      renderTasksArea();
    });
    els.searchInput.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (els.searchInput.value) {
        resetSearch();
        renderTasksArea();
      } else {
        els.searchInput.blur();
      }
    });
    els.searchClearBtn.addEventListener('click', function () {
      resetSearch();
      renderTasksArea();
      focusSearch();
    });

    // Theme, sort, bulk actions
    els.themeToggle.addEventListener('click', toggleTheme);
    els.sortSelect.addEventListener('change', function () {
      state.sort = SORTS.indexOf(els.sortSelect.value) !== -1 ? els.sortSelect.value : 'smart';
      persist();
      renderTasksArea();
    });
    els.clearCompletedBtn.addEventListener('click', clearCompleted);

    // Toast
    els.toastAction.addEventListener('click', function () {
      var callback = toastCallback;
      hideToast();
      if (callback) callback();
    });
    els.toastClose.addEventListener('click', hideToast);

    // Task dialog
    wireDialogDismiss(els.taskDialog);
    els.taskForm.addEventListener('submit', saveTaskFromDialog);
    els.taskDialog.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        els.taskForm.requestSubmit();
      }
    });
    els.taskTitle.addEventListener('input', clearTaskErrors);
    els.taskDue.addEventListener('input', syncDateChips);
    els.taskDue.addEventListener('change', syncDateChips);
    els.taskDateQuick.addEventListener('click', function (event) {
      var button = event.target.closest('[data-date-preset]');
      if (!button) return;
      var preset = button.dataset.datePreset;
      var today = todayKey();
      if (preset === 'today') els.taskDue.value = today;
      else if (preset === 'tomorrow') els.taskDue.value = shiftDateKey(today, 1);
      else if (preset === 'week') els.taskDue.value = shiftDateKey(today, 7);
      else if (preset === 'clear') els.taskDue.value = '';
      syncDateChips();
    });
    els.deleteTaskFromModal.addEventListener('click', function () {
      var id = els.taskId.value;
      deleteTask(id);
    });
    els.taskDialog.addEventListener('close', function () {
      activeTaskId = null;
      clearTaskErrors();
    });

    // List dialog
    wireDialogDismiss(els.listDialog);
    els.listForm.addEventListener('submit', saveListFromDialog);
    els.listName.addEventListener('input', clearListError);
    els.deleteListBtn.addEventListener('click', function () { setListDeleteConfirm(true, true); });
    els.cancelDeleteListBtn.addEventListener('click', function () {
      setListDeleteConfirm(false, false);
      window.requestAnimationFrame(function () { els.deleteListBtn.focus(); });
    });
    els.confirmDeleteListBtn.addEventListener('click', confirmDeleteList);
    els.listDialog.addEventListener('close', function () {
      editingListId = null;
      listDeleteConfirmOpen = false;
      clearListError();
      els.listDeleteConfirm.hidden = true;
      els.deleteListBtn.hidden = false;
    });

    // Responsive layout
    if (typeof mobileQuery.addEventListener === 'function') {
      mobileQuery.addEventListener('change', handleLayoutChange);
    } else if (typeof mobileQuery.addListener === 'function') {
      mobileQuery.addListener(handleLayoutChange);
    }

    // Shortcuts
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        // Let an open dialog handle Escape first; otherwise the mobile drawer would close beneath it.
        if (document.querySelector('dialog[open]')) return;
        if (navOpen) {
          event.preventDefault();
          closeMobileNav(true);
        }
        return;
      }

      if (navOpen) return;
      if (document.querySelector('dialog[open]')) return;
      if (event.defaultPrevented) return;

      var target = event.target;
      var isTyping = target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
      var modifier = event.metaKey || event.ctrlKey;

      if (modifier && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        focusSearch();
        return;
      }

      if (isTyping || modifier || event.altKey) return;

      if (event.key === '/') {
        event.preventDefault();
        focusSearch();
      } else if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        focusQuickAdd();
      }
    });

    // A new day while the tab was left open
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      var today = todayKey();
      if (today !== lastRenderedDay) {
        renderAll();
        applyViewDefaults();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */

  function init() {
    var stored = loadState();
    if (stored) {
      state = stored;
    } else {
      // Save the starter state right away so first-run edits (and the seed itself) survive reloads.
      persist();
    }
    applyTheme();
    updateSearchUI();
    syncSidebarInert();
    renderAll();
    applyViewDefaults();
    bindEvents();
  }

  init();
})();
