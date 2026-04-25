/**
 * Task Manager — script.js
 * Features: CRUD, localStorage persistence, priority, category,
 *           due dates, filters, sorting, WCAG 2.1 AA accessibility
 * Author: Aman Raj
 */

// ─── Constants ───────────────────────────────────────────────
const STORAGE_KEY = 'taskmanager_tasks_v1';
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
const PRIORITY_LABELS = { high: 'High', medium: 'Medium', low: 'Low' };

// ─── State ───────────────────────────────────────────────────
let tasks = [];
let currentFilter = 'all';
let currentSort = 'newest';

// ─── DOM References ──────────────────────────────────────────
const taskInput  = document.getElementById('task-input');
const addBtn     = document.getElementById('add-btn');
const prioSel    = document.getElementById('prio-sel');
const catSel     = document.getElementById('cat-sel');
const dueSel     = document.getElementById('due-sel');
const taskList   = document.getElementById('task-list');
const sortSel    = document.getElementById('sort-sel');
const statTotal  = document.getElementById('s-total');
const statDone   = document.getElementById('s-done');
const statPend   = document.getElementById('s-pending');
const progressEl = document.getElementById('progress');
const progressBar = document.getElementById('progress-bar');

// ─── LocalStorage ────────────────────────────────────────────
function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (e) {
    console.warn('localStorage unavailable:', e);
  }
}

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) tasks = JSON.parse(raw);
  } catch (e) {
    tasks = [];
  }
}

// ─── Task Operations ─────────────────────────────────────────
/**
 * Add a new task from the input fields.
 */
function addTask() {
  const title = taskInput.value.trim();
  if (!title) {
    taskInput.focus();
    taskInput.style.borderColor = '#E24B4A';
    setTimeout(() => { taskInput.style.borderColor = ''; }, 1200);
    return;
  }

  const task = {
    id:       Date.now(),
    title:    title,
    done:     false,
    priority: prioSel.value,
    category: catSel.value,
    due:      dueSel.value,
    created:  Date.now(),
  };

  tasks.unshift(task);
  saveTasks();
  render();

  // Reset inputs
  taskInput.value = '';
  dueSel.value = '';
  taskInput.focus();
}

/**
 * Toggle a task's done status by id.
 * @param {number} id
 */
function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.done = !task.done;
    saveTasks();
    render();
  }
}

/**
 * Delete a task by id.
 * @param {number} id
 */
function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  render();
}

// ─── Filters & Sorting ───────────────────────────────────────
/**
 * Apply the active filter and sort, return a new array.
 */
function getFilteredTasks() {
  let list = [...tasks];

  // Filter
  if (currentFilter === 'active') list = list.filter(t => !t.done);
  if (currentFilter === 'done')   list = list.filter(t => t.done);

  // Sort
  switch (currentSort) {
    case 'oldest':
      list.sort((a, b) => a.created - b.created);
      break;
    case 'priority':
      list.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
      break;
    case 'due':
      list.sort((a, b) => {
        if (!a.due && !b.due) return 0;
        if (!a.due) return 1;
        if (!b.due) return -1;
        return a.due.localeCompare(b.due);
      });
      break;
    default: // newest
      list.sort((a, b) => b.created - a.created);
  }

  return list;
}

// ─── Due Date Formatting ─────────────────────────────────────
/**
 * Returns a human-readable due label and whether it's overdue.
 * @param {string} dateStr  YYYY-MM-DD
 * @returns {{ label: string, overdue: boolean } | null}
 */
function formatDue(dateStr) {
  if (!dateStr) return null;
  const due   = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff  = Math.round((due - today) / (1000 * 60 * 60 * 24));

  if (diff < 0)  return { label: `${Math.abs(diff)}d overdue`, overdue: true };
  if (diff === 0) return { label: 'Due today', overdue: false };
  if (diff === 1) return { label: 'Due tomorrow', overdue: false };
  return {
    label: 'Due ' + due.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    overdue: false,
  };
}

// ─── Escape HTML ─────────────────────────────────────────────
/**
 * Prevent XSS by escaping user-entered strings before innerHTML.
 * @param {string} str
 * @returns {string}
 */
function esc(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Render ──────────────────────────────────────────────────
/**
 * Re-render the entire UI from state.
 */
function render() {
  const filtered = getFilteredTasks();
  const doneCount = tasks.filter(t => t.done).length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  // Update stats
  statTotal.textContent = tasks.length;
  statDone.textContent  = doneCount;
  statPend.textContent  = tasks.length - doneCount;

  // Update progress bar
  progressEl.style.width = pct + '%';
  progressBar.setAttribute('aria-valuenow', pct);

  // Empty state
  if (!filtered.length) {
    taskList.innerHTML = '<li class="empty">No tasks here — add one above!</li>';
    return;
  }

  // Build task items
  taskList.innerHTML = filtered.map(task => {
    const due = formatDue(task.due);
    const badgeClass = `badge badge-${task.priority}`;
    const dueHtml = due
      ? `<span class="due-label${due.overdue ? ' overdue' : ''}" aria-label="${due.label}">${due.label}</span>`
      : '';

    return `
      <li class="task-item${task.done ? ' done' : ''}" id="task-${task.id}">
        <div
          class="task-check${task.done ? ' checked' : ''}"
          role="checkbox"
          aria-checked="${task.done}"
          aria-label="${task.done ? 'Mark incomplete' : 'Mark complete'}: ${esc(task.title)}"
          tabindex="0"
          data-id="${task.id}"
        ></div>
        <div class="task-body">
          <p class="task-title">${esc(task.title)}</p>
          <div class="task-meta">
            <span class="${badgeClass}" aria-label="Priority: ${PRIORITY_LABELS[task.priority]}">
              ${PRIORITY_LABELS[task.priority]}
            </span>
            <span class="badge badge-cat" aria-label="Category: ${esc(task.category)}">
              ${esc(task.category)}
            </span>
            ${dueHtml}
          </div>
        </div>
        <div class="task-actions">
          <button
            class="delete-btn"
            aria-label="Delete task: ${esc(task.title)}"
            data-id="${task.id}"
          >&#x2715;</button>
        </div>
      </li>
    `;
  }).join('');

  // Attach events to newly rendered checkboxes & delete buttons
  taskList.querySelectorAll('.task-check').forEach(el => {
    const id = Number(el.dataset.id);
    el.addEventListener('click', () => toggleTask(id));
    el.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        toggleTask(id);
      }
    });
  });

  taskList.querySelectorAll('.delete-btn').forEach(el => {
    const id = Number(el.dataset.id);
    el.addEventListener('click', () => deleteTask(id));
  });
}

// ─── Event Listeners ─────────────────────────────────────────
addBtn.addEventListener('click', addTask);

taskInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') addTask();
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    render();
  });
});

sortSel.addEventListener('change', () => {
  currentSort = sortSel.value;
  render();
});

// ─── Init ────────────────────────────────────────────────────
function init() {
  loadTasks();

  // Seed sample tasks if first visit
  if (tasks.length === 0) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);

    tasks = [
      {
        id: 1,
        title: 'Build personal portfolio website',
        done: false,
        priority: 'high',
        category: 'Work',
        due: tomorrowStr,
        created: Date.now() - 3000,
      },
      {
        id: 2,
        title: 'Complete DSA assignment on trees',
        done: false,
        priority: 'medium',
        category: 'Study',
        due: '',
        created: Date.now() - 2000,
      },
      {
        id: 3,
        title: 'Morning run — 5 km',
        done: true,
        priority: 'low',
        category: 'Health',
        due: '',
        created: Date.now() - 1000,
      },
    ];
    saveTasks();
  }

  render();
}

init();
