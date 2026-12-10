// To-Do app: tasks are saved in localStorage, so they survive a refresh.
(() => {
  const KEY = 'todos-v2';
  const $ = (s) => document.querySelector(s);
  const list = $('#list'), input = $('#todo-input'), date = $('#todo-date'), hint = $('#hint');
  let filter = 'all';
  let todos = load();
  let undo = null;

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(saved)) return saved;
    } catch {}
    return [
      { id: uid(), item: 'Try ticking a task off', dueDate: today(), done: false },
      { id: uid(), item: 'Double-click a task to edit it', dueDate: '', done: false },
    ];
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(todos)); } catch {} }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function dueLabel(iso) {
    if (!iso) return null;
    const t = today();
    if (iso === t) return ['Today', 'today'];
    const [y, m, d] = iso.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const days = Math.round((date - new Date(...t.split('-').map((n, i) => (i === 1 ? n - 1 : +n)))) / 864e5);
    if (days < 0) return [`Overdue · ${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`, 'over'];
    if (days === 1) return ['Tomorrow', ''];
    return [date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }), ''];
  }
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function render() {
    const sorted = [...todos].sort((a, b) => a.done - b.done || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
    const shown = sorted.filter((t) => filter === 'all' || (filter === 'done' ? t.done : !t.done));
    list.innerHTML = shown.length
      ? shown.map((t) => {
          const due = dueLabel(t.dueDate);
          return `<li class="todo ${t.done ? 'done' : ''}" data-id="${t.id}">
            <button class="check" data-act="toggle" aria-label="${t.done ? 'Mark as not done' : 'Mark as done'}: ${esc(t.item)}" aria-pressed="${t.done}">
              <svg viewBox="0 0 16 16" fill="none" stroke="#04050c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3L13 4.5"/></svg>
            </button>
            <span class="text" data-act="edit" title="Double-click to edit">${esc(t.item)}</span>
            ${due ? `<span class="due ${due[1]}">${due[0]}</span>` : '<span></span>'}
            <button class="btn-delete" data-act="delete" aria-label="Delete ${esc(t.item)}">×</button>
          </li>`;
        }).join('')
      : `<li class="empty"><b>${filter === 'done' ? 'Nothing finished yet' : filter === 'active' ? 'All done!' : 'No tasks yet'}</b>${filter === 'active' ? 'Enjoy the free time.' : 'Add your first task above.'}</li>`;
    const left = todos.filter((t) => !t.done).length;
    const over = todos.filter((t) => !t.done && dueLabel(t.dueDate)?.[1] === 'over').length;
    $('#summary').textContent = todos.length ? `${left} to do${over ? `, ${over} overdue` : ''} · ${todos.length - left} done` : 'Plan the day, one task at a time.';
    $('#clear-done').hidden = !todos.some((t) => t.done);
  }

  function toast(msg, onUndo) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${onUndo ? '<button type="button">Undo</button>' : ''}`;
    el.classList.add('show');
    undo = onUndo;
    el.querySelector('button')?.addEventListener('click', () => { undo?.(); undo = null; el.classList.remove('show'); });
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('show'), 4000);
  }

  $('#add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const item = input.value.trim();
    if (!item) { hint.textContent = 'Type a task first.'; input.focus(); return; }
    hint.textContent = '';
    todos.push({ id: uid(), item, dueDate: date.value, done: false });
    input.value = ''; date.value = '';
    save(); render(); input.focus();
  });
  input.addEventListener('input', () => { hint.textContent = ''; });

  list.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    const id = e.target.closest('.todo')?.dataset.id;
    const t = todos.find((x) => x.id === id);
    if (!t) return;
    if (act === 'toggle') { t.done = !t.done; save(); render(); }
    if (act === 'delete') {
      const idx = todos.indexOf(t);
      todos.splice(idx, 1); save(); render();
      toast('Task deleted', () => { todos.splice(idx, 0, t); save(); render(); });
    }
  });
  list.addEventListener('dblclick', (e) => {
    const span = e.target.closest('.text');
    if (!span) return;
    const t = todos.find((x) => x.id === span.closest('.todo').dataset.id);
    span.innerHTML = `<input value="${esc(t.item)}" maxlength="120" aria-label="Edit task">`;
    const box = span.querySelector('input');
    box.focus(); box.select();
    const finish = (keep) => { if (keep && box.value.trim()) t.item = box.value.trim(); save(); render(); };
    box.addEventListener('keydown', (k) => { if (k.key === 'Enter') finish(true); if (k.key === 'Escape') finish(false); });
    box.addEventListener('blur', () => finish(true));
  });

  document.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-selected', x === b));
    render();
  }));
  $('#clear-done').addEventListener('click', () => {
    const before = todos;
    todos = todos.filter((t) => !t.done); save(); render();
    toast('Cleared finished tasks', () => { todos = before; save(); render(); });
  });

  render();
})();
