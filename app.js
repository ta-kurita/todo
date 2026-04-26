'use strict';

const STORAGE_KEY = 'todo-app-items';
const THEME_KEY   = 'todo-app-theme';

// --- State ---
let todos     = load();
let filter    = 'all';
let dragSrcId = null;

// --- DOM refs ---
const input     = document.getElementById('todoInput');
const addBtn    = document.getElementById('addBtn');
const todoList  = document.getElementById('todoList');
const filterBtns = document.querySelectorAll('.filter-btn');
const itemCount = document.getElementById('itemCount');
const clearBtn  = document.getElementById('clearBtn');
const footer    = document.getElementById('footer');
const themeToggle = document.getElementById('themeToggle');

// --- Theme ---
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(theme);
}

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
});

// --- Storage ---
function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

// --- Helpers ---
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function filteredTodos() {
  if (filter === 'active')    return todos.filter(t => !t.done);
  if (filter === 'completed') return todos.filter(t => t.done);
  return todos;
}

// --- Add ---
function addTodo() {
  const text = input.value.trim();
  if (!text) {
    input.focus();
    return;
  }
  todos.unshift({ id: genId(), text, done: false });
  save();
  render();
  input.value = '';
  input.focus();
}

addBtn.addEventListener('click', addTodo);
input.addEventListener('keydown', e => {
  if (e.key === 'Enter') addTodo();
});

// --- Toggle ---
function toggleTodo(id) {
  const todo = todos.find(t => t.id === id);
  if (todo) {
    todo.done = !todo.done;
    save();
    render();
  }
}

// --- Delete ---
function deleteTodo(id) {
  todos = todos.filter(t => t.id !== id);
  save();
  render();
}

// --- Edit ---
function editTodo(id, newText) {
  const text = newText.trim();
  const todo = todos.find(t => t.id === id);
  if (!todo) return;
  if (!text) {
    deleteTodo(id);
    return;
  }
  todo.text = text;
  save();
  // No full re-render needed — just sync the element
}

// --- Clear completed ---
clearBtn.addEventListener('click', () => {
  todos = todos.filter(t => !t.done);
  save();
  render();
});

// --- Filters ---
filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filter = btn.dataset.filter;
    filterBtns.forEach(b => b.classList.toggle('active', b === btn));
    render();
  });
});

// --- Drag & Drop ---
function moveTodo(srcId, tgtId, insertBefore) {
  const srcIdx = todos.findIndex(t => t.id === srcId);
  const [removed] = todos.splice(srcIdx, 1);
  const newTgtIdx = todos.findIndex(t => t.id === tgtId);
  todos.splice(insertBefore ? newTgtIdx : newTgtIdx + 1, 0, removed);
  save();
  render();
}

function addDragEvents(li, todo) {
  li.draggable = true;

  li.addEventListener('dragstart', e => {
    dragSrcId = todo.id;
    e.dataTransfer.effectAllowed = 'move';
    // Defer class add so the drag image captures normal state
    requestAnimationFrame(() => li.classList.add('dragging'));
  });

  li.addEventListener('dragend', () => {
    dragSrcId = null;
    li.classList.remove('dragging');
    todoList.querySelectorAll('.todo-item').forEach(el =>
      el.classList.remove('drag-over-top', 'drag-over-bottom')
    );
  });

  li.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragSrcId === todo.id) return;
    const rect = li.getBoundingClientRect();
    const isTop = e.clientY < rect.top + rect.height / 2;
    li.classList.toggle('drag-over-top', isTop);
    li.classList.toggle('drag-over-bottom', !isTop);
  });

  li.addEventListener('dragleave', e => {
    if (!li.contains(e.relatedTarget)) {
      li.classList.remove('drag-over-top', 'drag-over-bottom');
    }
  });

  li.addEventListener('drop', e => {
    e.preventDefault();
    const isTop = e.clientY < li.getBoundingClientRect().top + li.getBoundingClientRect().height / 2;
    li.classList.remove('drag-over-top', 'drag-over-bottom');
    if (!dragSrcId || dragSrcId === todo.id) return;
    moveTodo(dragSrcId, todo.id, isTop);
  });
}

// --- Render ---
function render() {
  const visible = filteredTodos();

  todoList.innerHTML = '';

  visible.forEach(todo => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (todo.done ? ' completed' : '');
    li.dataset.id = todo.id;

    // Drag handle
    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.innerHTML = '&#8942;&#8942;';
    handle.setAttribute('aria-hidden', 'true');

    // Checkbox
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'todo-check';
    check.checked = todo.done;
    check.setAttribute('aria-label', '完了にする');
    check.addEventListener('change', () => toggleTodo(todo.id));

    // Text (contenteditable span acts as inline editor)
    const span = document.createElement('span');
    span.className = 'todo-text';
    span.textContent = todo.text;
    span.contentEditable = 'true';
    span.draggable = false;
    span.setAttribute('role', 'textbox');
    span.setAttribute('aria-label', 'タスク名');
    span.spellcheck = false;

    span.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        span.blur();
      }
      if (e.key === 'Escape') {
        span.textContent = todo.text; // revert
        span.blur();
      }
    });

    span.addEventListener('blur', () => {
      const newText = span.textContent;
      if (newText !== todo.text) {
        editTodo(todo.id, newText);
      }
    });

    // Delete button
    const del = document.createElement('button');
    del.className = 'delete-btn';
    del.innerHTML = '&#10005;';
    del.setAttribute('aria-label', '削除');
    del.addEventListener('click', () => deleteTodo(todo.id));

    li.appendChild(handle);
    li.appendChild(check);
    li.appendChild(span);
    li.appendChild(del);
    todoList.appendChild(li);

    addDragEvents(li, todo);
  });

  updateFooter();
}

function updateFooter() {
  const activeCount = todos.filter(t => !t.done).length;
  const completedCount = todos.filter(t => t.done).length;

  if (todos.length === 0) {
    footer.classList.add('hidden');
    return;
  }

  footer.classList.remove('hidden');
  itemCount.textContent = `${activeCount} 件未完了`;
  clearBtn.style.visibility = completedCount > 0 ? 'visible' : 'hidden';
}

// --- Init ---
initTheme();
render();
