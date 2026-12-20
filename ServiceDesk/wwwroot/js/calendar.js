/* ==========================================================================
   관리자 > 일정관리 : 월간 달력 (Google Calendar 형태) + 미니 달력
   일정 데이터(확인요청)는 추후 usp_Schedule_List 연동 예정
   ========================================================================== */
(function () {
  'use strict';
  const root = document.getElementById('calendar');
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let view = new Date(today.getFullYear(), today.getMonth(), 1);
  let mini = new Date(view);
  let selected = new Date(today);

  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const startOf = (m) => { const d = new Date(m.getFullYear(), m.getMonth(), 1); d.setDate(1 - d.getDay()); return d; };

  function renderMain() {
    root.querySelector('[data-title]').textContent = `${view.getFullYear()}년 ${view.getMonth() + 1}월`;
    const start = startOf(view);
    const last = new Date(view.getFullYear(), view.getMonth() + 1, 0);
    const weeks = Math.ceil((last.getDate() + new Date(view.getFullYear(), view.getMonth(), 1).getDay()) / 7);
    let h = DOW.map((d, i) => `<div class="cal-dow ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${d}</div>`).join('');
    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const cls = ['cal-cell',
        d.getMonth() !== view.getMonth() ? 'other' : '',
        d.getDay() === 0 ? 'sun' : d.getDay() === 6 ? 'sat' : '',
        same(d, today) ? 'today' : '',
        same(d, selected) && !same(d, today) ? 'selected' : ''].join(' ');
      const label = d.getDate() === 1 ? `<span class="first-of-month">${d.getMonth() + 1}월</span>` : '';
      h += `<div class="${cls}" data-date="${sd.fmtDate(d)}"><span class="d">${d.getDate()}</span>${label}</div>`;
    }
    root.querySelector('[data-grid]').innerHTML = h;
  }

  function renderMini() {
    const start = startOf(mini);
    let h = `<div class="head">
      <strong>${mini.getFullYear()}년 ${mini.getMonth() + 1}월</strong>
      <span><button type="button" class="btn btn-ghost btn-sm btn-icon" data-mprev aria-label="이전 달"><i class="bi bi-chevron-left"></i></button>
      <button type="button" class="btn btn-ghost btn-sm btn-icon" data-mnext aria-label="다음 달"><i class="bi bi-chevron-right"></i></button></span>
    </div><div class="grid">${DOW.map(d => `<span>${d}</span>`).join('')}`;
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const cls = [d.getMonth() !== mini.getMonth() ? 'other' : '', same(d, today) ? 'today' : '', same(d, selected) ? 'sel' : ''].join(' ');
      h += `<button type="button" class="${cls}" data-mdate="${sd.fmtDate(d)}">${d.getDate()}</button>`;
    }
    root.querySelector('[data-mini]').innerHTML = h + '</div>';
  }

  function render() { renderMain(); renderMini(); }

  root.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-today]')) { selected = new Date(today); view = new Date(today.getFullYear(), today.getMonth(), 1); mini = new Date(view); }
    else if (t.closest('[data-prev]')) { view.setMonth(view.getMonth() - 1); mini = new Date(view); }
    else if (t.closest('[data-next]')) { view.setMonth(view.getMonth() + 1); mini = new Date(view); }
    else if (t.closest('[data-mprev]')) { mini.setMonth(mini.getMonth() - 1); renderMini(); return; }
    else if (t.closest('[data-mnext]')) { mini.setMonth(mini.getMonth() + 1); renderMini(); return; }
    else if (t.closest('[data-mdate]')) {
      selected = new Date(t.closest('[data-mdate]').dataset.mdate + 'T00:00:00');
      view = new Date(selected.getFullYear(), selected.getMonth(), 1); mini = new Date(view);
    }
    else if (t.closest('[data-date]')) { selected = new Date(t.closest('[data-date]').dataset.date + 'T00:00:00'); }
    else return;
    render();
  });

  document.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select')) return;
    if (e.key === 'ArrowLeft') root.querySelector('[data-prev]').click();
    if (e.key === 'ArrowRight') root.querySelector('[data-next]').click();
    if (e.key === 't' || e.key === 'T') root.querySelector('[data-today]').click();
  });

  render();
})();
