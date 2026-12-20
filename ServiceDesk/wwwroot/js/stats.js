/* ==========================================================================
   관리자 > 통계 : 도넛 차트 (SVG, 외부 라이브러리 없음) + 하단 Row Data
   색상 : 범주형 팔레트 고정 순서 (진행상태 = 상태 코드 순, 회사 = 건수 순위 + 기타 회색)
   ========================================================================== */
(function () {
  'use strict';
  const root = document.getElementById('stats');
  const tip = document.getElementById('chartTip');
  const form = root.querySelector('[data-filter]');
  const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
  const OTHER = '#b3b8c2';
  const STATUS = [
    { cd: '10', key: 's10' }, { cd: '20', key: 's20' }, { cd: '30', key: 's30' },
    { cd: '40', key: 's40' }, { cd: '50', key: 's50' }, { cd: '60', key: 's60' }
  ];
  let statusNames = {};

  /* ------------------------------------------------------------ filter */
  const setRange = (months) => {
    const to = new Date(); const from = new Date(); from.setMonth(from.getMonth() - months);
    form.from.value = sd.fmtDate(from); form.to.value = sd.fmtDate(to);
  };
  form.addEventListener('click', e => {
    const b = e.target.closest('[data-months]');
    if (!b) return;
    setRange(+b.dataset.months);
    load();
  });
  form.addEventListener('submit', e => { e.preventDefault(); load(); });

  async function load() {
    root.classList.add('loading');
    try {
      const d = await sd.get('/Admin/StatsData', { from: form.from.value, to: form.to.value });
      form.from.value = d.from; form.to.value = d.to;
      root.querySelector('[data-period]').textContent = `${d.from} ~ ${d.to}`;
      statusNames = Object.fromEntries(d.byStatus.map(s => [s.statusCd, s.statusNm]));

      donut(root.querySelector('[data-chart="status"]'),
        d.byStatus.map((s, i) => ({ name: s.statusNm, value: s.cnt, color: SERIES[i % SERIES.length] })), '전체 요청');

      const top = d.byCompany.slice(0, 7);
      const rest = d.byCompany.slice(7).reduce((n, c) => n + c.total, 0);
      const comp = top.map((c, i) => ({ name: c.companyNm, value: c.total, color: SERIES[i] }));
      if (rest > 0) comp.push({ name: `기타 (${d.byCompany.length - 7}개사)`, value: rest, color: OTHER });
      donut(root.querySelector('[data-chart="company"]'), comp, '요청 회사 ' + d.byCompany.length + '개');

      table(d.byCompany);
    } catch (err) {
      sd.fail(err);
    } finally {
      root.classList.remove('loading');
    }
  }

  /* ------------------------------------------------------------ donut */
  const P = (cx, cy, r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  function arc(cx, cy, r0, r1, a0, a1) {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = P(cx, cy, r1, a0), [x1, y1] = P(cx, cy, r1, a1);
    const [x2, y2] = P(cx, cy, r0, a1), [x3, y3] = P(cx, cy, r0, a0);
    return `M${x0},${y0} A${r1},${r1} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${large} 0 ${x3},${y3} Z`;
  }

  function donut(el, data, caption) {
    const total = data.reduce((n, d) => n + d.value, 0);
    const pct = v => total ? (v * 100 / total).toFixed(1) + '%' : '0%';
    let paths = '';
    if (!total) {
      paths = `<circle cx="110" cy="110" r="88" fill="none" stroke="#eef0f3" stroke-width="36"/>`;
    } else {
      let a = 0;
      data.forEach((d, i) => {
        if (!d.value) return;
        let a1 = a + (d.value / total) * Math.PI * 2;
        if (a1 - a >= Math.PI * 2) a1 = a + Math.PI * 2 - 0.0001;
        paths += `<path d="${arc(110, 110, 70, 106, a, a1)}" fill="${d.color}" stroke="#fff" stroke-width="2" stroke-linejoin="round" data-i="${i}"></path>`;
        a = a1;
      });
    }
    el.innerHTML = `
      <div class="donut">
        <svg viewBox="0 0 220 220" role="img" aria-label="${sd.esc(caption)} 도넛 차트">${paths}</svg>
        <div class="center"><strong>${sd.num(total)}</strong><span>${total ? sd.esc(caption) : '데이터 없음'}</span></div>
      </div>
      <ul class="legend">${data.map((d, i) => `
        <li data-i="${i}"><span class="sw" style="--sc:${d.color}"></span><span class="nm" title="${sd.esc(d.name)}">${sd.esc(d.name)}</span>
        <span class="v">${sd.num(d.value)}</span><span class="p">${pct(d.value)}</span></li>`).join('') ||
        '<li><span></span><span class="nm">해당 기간에 데이터가 없습니다.</span></li>'}</ul>`;

    const box = el.querySelector('.donut');
    const highlight = (i) => {
      box.classList.toggle('hovering', i != null);
      el.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('hover', x.dataset.i === String(i)));
    };
    el.onmousemove = e => {
      const t = e.target.closest('[data-i]');
      if (!t || !data[t.dataset.i]) { highlight(null); tip.style.display = 'none'; return; }
      const d = data[t.dataset.i];
      highlight(t.dataset.i);
      tip.innerHTML = `<strong>${sd.esc(d.name)}</strong>${sd.num(d.value)}건 · ${pct(d.value)}`;
      tip.style.display = 'block';
      tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px';
      tip.style.top = (e.clientY + 14) + 'px';
    };
    el.onmouseleave = () => { highlight(null); tip.style.display = 'none'; };
  }

  /* ------------------------------------------------------------ row data */
  function table(rows) {
    const el = root.querySelector('[data-table]');
    if (!rows.length) {
      el.innerHTML = '<div class="empty"><i class="bi bi-bar-chart"></i><strong>데이터가 없습니다</strong>조회 기간을 변경해 보세요.</div>';
      return;
    }
    const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    const grand = sum('total');
    el.innerHTML = `
      <table class="table">
        <thead><tr><th>회사</th>${STATUS.map(s => `<th class="num"><span class="status" data-st="${s.cd}">${sd.esc(statusNames[s.cd] || s.cd)}</span></th>`).join('')}
          <th class="num">합계</th><th class="num">비율</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td class="title-cell">${sd.esc(r.companyNm)}</td>
          ${STATUS.map(s => `<td class="num ${r[s.key] ? '' : 'muted'}">${sd.num(r[s.key])}</td>`).join('')}
          <td class="num"><strong>${sd.num(r.total)}</strong></td><td class="num muted">${(r.total * 100 / grand).toFixed(1)}%</td></tr>`).join('')}
        </tbody>
        <tfoot><tr><td>합계</td>${STATUS.map(s => `<td class="num">${sd.num(sum(s.key))}</td>`).join('')}
          <td class="num">${sd.num(grand)}</td><td class="num">100%</td></tr></tfoot>
      </table>`;
  }

  setRange(3);
  load();
})();
