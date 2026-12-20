/* ==========================================================================
   RibbonEditor - 리본 메뉴형 HTML 에디터 (외부 라이브러리 없음)
   - 홈 : 실행취소, 글자 크기/굵게/기울임/밑줄/취소선/글자색/형광펜, 문단 정렬, 목록, 서식 지우기
   - 삽입 : 이미지(업로드/붙여넣기/드래그), 표, 링크, 구분선
   - 표 : 행/열 삽입·삭제, 셀 가로/세로 정렬, 셀 배경색  (드래그로 여러 셀 선택)
   사용 : <div class="rte" data-editor data-readonly="false"><template class="rte-src">HTML</template></div>
          const ed = RibbonEditor.init(el); ed.getHtml(); ed.isDirty();
   ========================================================================== */
(function () {
  'use strict';

  const CELL_STYLE = 'border:1px solid #cfd3da;padding:6px 8px;min-width:40px;';

  const RIBBON = `
  <div class="ribbon">
    <div class="ribbon-tabs" role="tablist">
      <button type="button" class="ribbon-tab active" data-rtab="home">홈</button>
      <button type="button" class="ribbon-tab" data-rtab="insert">삽입</button>
      <button type="button" class="ribbon-tab ctx" data-rtab="table" disabled>표 레이아웃</button>
    </div>
    <div class="ribbon-panel active" data-rpanel="home">
      <div class="rgroup"><div class="rbtns">
        <button type="button" class="rbtn" data-cmd="undo" title="실행 취소 (Ctrl+Z)"><i class="bi bi-arrow-counterclockwise"></i></button>
        <button type="button" class="rbtn" data-cmd="redo" title="다시 실행 (Ctrl+Y)"><i class="bi bi-arrow-clockwise"></i></button>
      </div><div class="rlabel">편집</div></div>
      <div class="rgroup"><div class="rbtns">
        <select data-fontsize title="글자 크기">
          <option value="">크기</option><option>12</option><option>13</option><option>14</option><option>16</option>
          <option>18</option><option>20</option><option>24</option><option>28</option><option>32</option>
        </select>
        <button type="button" class="rbtn" data-cmd="bold" data-state title="굵게 (Ctrl+B)"><i class="bi bi-type-bold"></i></button>
        <button type="button" class="rbtn" data-cmd="italic" data-state title="기울임 (Ctrl+I)"><i class="bi bi-type-italic"></i></button>
        <button type="button" class="rbtn" data-cmd="underline" data-state title="밑줄 (Ctrl+U)"><i class="bi bi-type-underline"></i></button>
        <button type="button" class="rbtn" data-cmd="strikeThrough" data-state title="취소선"><i class="bi bi-type-strikethrough"></i></button>
        <label class="rbtn color" title="글자 색" style="--cc:#d93a3a"><i class="bi bi-fonts"></i><input type="color" value="#d93a3a" data-color="foreColor"></label>
        <label class="rbtn color" title="형광펜" style="--cc:#ffe066"><i class="bi bi-highlighter"></i><input type="color" value="#ffe066" data-color="hiliteColor"></label>
        <button type="button" class="rbtn" data-cmd="removeFormat" title="서식 지우기"><i class="bi bi-eraser"></i></button>
      </div><div class="rlabel">글꼴</div></div>
      <div class="rgroup"><div class="rbtns">
        <button type="button" class="rbtn" data-cmd="justifyLeft" data-state title="왼쪽 맞춤"><i class="bi bi-text-left"></i></button>
        <button type="button" class="rbtn" data-cmd="justifyCenter" data-state title="가운데 맞춤"><i class="bi bi-text-center"></i></button>
        <button type="button" class="rbtn" data-cmd="justifyRight" data-state title="오른쪽 맞춤"><i class="bi bi-text-right"></i></button>
        <button type="button" class="rbtn" data-cmd="justifyFull" data-state title="양쪽 맞춤"><i class="bi bi-justify"></i></button>
        <button type="button" class="rbtn" data-cmd="insertUnorderedList" data-state title="글머리 기호"><i class="bi bi-list-ul"></i></button>
        <button type="button" class="rbtn" data-cmd="insertOrderedList" data-state title="번호 매기기"><i class="bi bi-list-ol"></i></button>
        <button type="button" class="rbtn" data-cmd="outdent" title="내어쓰기"><i class="bi bi-text-indent-right"></i></button>
        <button type="button" class="rbtn" data-cmd="indent" title="들여쓰기"><i class="bi bi-text-indent-left"></i></button>
      </div><div class="rlabel">단락</div></div>
    </div>
    <div class="ribbon-panel" data-rpanel="insert">
      <div class="rgroup"><div class="rbtns">
        <button type="button" class="rbtn" data-act="image" title="이미지 삽입"><i class="bi bi-image"></i><span>이미지</span></button>
        <button type="button" class="rbtn" data-act="table" title="표 삽입"><i class="bi bi-table"></i><span>표</span></button>
      </div><div class="rlabel">개체</div></div>
      <div class="rgroup"><div class="rbtns">
        <button type="button" class="rbtn" data-act="link" title="링크"><i class="bi bi-link-45deg"></i><span>링크</span></button>
        <button type="button" class="rbtn" data-cmd="unlink" title="링크 제거"><i class="bi bi-link"></i></button>
        <button type="button" class="rbtn" data-cmd="insertHorizontalRule" title="구분선"><i class="bi bi-hr"></i><span>구분선</span></button>
      </div><div class="rlabel">기타</div></div>
    </div>
    <div class="ribbon-panel" data-rpanel="table">
      <div class="rgroup"><div class="rbtns">
        <button type="button" class="rbtn" data-tbl="rowAbove" title="위에 행 삽입"><i class="bi bi-box-arrow-in-up"></i><span>위 행</span></button>
        <button type="button" class="rbtn" data-tbl="rowBelow" title="아래에 행 삽입"><i class="bi bi-box-arrow-in-down"></i><span>아래 행</span></button>
        <button type="button" class="rbtn" data-tbl="colLeft" title="왼쪽에 열 삽입"><i class="bi bi-box-arrow-in-left"></i><span>왼쪽 열</span></button>
        <button type="button" class="rbtn" data-tbl="colRight" title="오른쪽에 열 삽입"><i class="bi bi-box-arrow-in-right"></i><span>오른쪽 열</span></button>
      </div><div class="rlabel">행 및 열</div></div>
      <div class="rgroup"><div class="rbtns">
        <button type="button" class="rbtn" data-tbl="delRow" title="행 삭제"><i class="bi bi-dash-square"></i><span>행</span></button>
        <button type="button" class="rbtn" data-tbl="delCol" title="열 삭제"><i class="bi bi-dash-square-dotted"></i><span>열</span></button>
        <button type="button" class="rbtn" data-tbl="delTable" title="표 삭제"><i class="bi bi-trash3"></i><span>표</span></button>
      </div><div class="rlabel">삭제</div></div>
      <div class="rgroup"><div class="rbtns">
        <button type="button" class="rbtn" data-tbl="hLeft" title="셀 왼쪽 정렬"><i class="bi bi-align-start"></i></button>
        <button type="button" class="rbtn" data-tbl="hCenter" title="셀 가운데 정렬"><i class="bi bi-align-center"></i></button>
        <button type="button" class="rbtn" data-tbl="hRight" title="셀 오른쪽 정렬"><i class="bi bi-align-end"></i></button>
        <button type="button" class="rbtn" data-tbl="vTop" title="셀 위쪽 맞춤"><i class="bi bi-align-top"></i></button>
        <button type="button" class="rbtn" data-tbl="vMiddle" title="셀 세로 가운데"><i class="bi bi-align-middle"></i></button>
        <button type="button" class="rbtn" data-tbl="vBottom" title="셀 아래쪽 맞춤"><i class="bi bi-align-bottom"></i></button>
      </div><div class="rlabel">셀 맞춤</div></div>
      <div class="rgroup"><div class="rbtns">
        <label class="rbtn color" title="셀 배경색" style="--cc:#fff5eb"><i class="bi bi-paint-bucket"></i><input type="color" value="#fff5eb" data-cellbg></label>
        <button type="button" class="rbtn" data-tbl="clearBg" title="배경색 지우기"><i class="bi bi-x-square"></i></button>
      </div><div class="rlabel">셀 서식</div></div>
    </div>
  </div>`;

  class RibbonEditor {
    static init(root) {
      if (!root || root._editor) return root?._editor;
      return (root._editor = new RibbonEditor(root));
    }

    constructor(root) {
      this.root = root;
      this.readonly = root.dataset.readonly === 'true';
      const src = root.querySelector('template.rte-src');
      const html = src ? src.innerHTML.trim() : '';
      src?.remove();

      root.classList.toggle('readonly', this.readonly);
      root.insertAdjacentHTML('beforeend',
        (this.readonly ? '' : RIBBON) +
        `<div class="rte-content" ${this.readonly ? '' : 'contenteditable="true"'} data-placeholder="${root.dataset.placeholder || ''}"></div>
         <div class="rte-uploading" hidden><span class="spinner"></span> 이미지 업로드 중...</div>`);
      this.content = root.querySelector('.rte-content');
      this.content.innerHTML = html;
      this.initial = this.content.innerHTML;
      if (this.readonly) return;

      document.execCommand('styleWithCSS', false, true);
      document.execCommand('defaultParagraphSeparator', false, 'p');
      this.fileInput = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true, hidden: true });
      root.appendChild(this.fileInput);
      this.bind();
    }

    /* ---------------------------------------------------------------- public */
    getHtml() {
      this.clearCellSel();
      const html = this.content.innerHTML.trim();
      return /^(<p><br><\/p>|<br>)?$/.test(html) ? '' : html;
    }
    isDirty() { return !this.readonly && this.content.innerHTML !== this.initial; }
    markClean() { this.initial = this.content.innerHTML; }
    focus() { this.content.focus(); }

    /* ---------------------------------------------------------------- events */
    bind() {
      const r = this.root;
      // 리본 버튼 클릭 시 본문 선택영역이 사라지지 않도록
      r.querySelector('.ribbon').addEventListener('mousedown', e => {
        if (e.target.closest('button')) e.preventDefault();
      });
      r.querySelectorAll('[data-rtab]').forEach(t => t.addEventListener('click', () => this.showPanel(t.dataset.rtab)));
      r.querySelectorAll('[data-cmd]').forEach(b => b.addEventListener('click', () => this.exec(b.dataset.cmd)));
      r.querySelectorAll('[data-tbl]').forEach(b => b.addEventListener('click', () => this.tableOp(b.dataset.tbl)));
      r.querySelectorAll('[data-color]').forEach(inp => inp.addEventListener('input', () => {
        inp.parentElement.style.setProperty('--cc', inp.value);
        this.exec(inp.dataset.color, inp.value);
      }));
      r.querySelector('[data-cellbg]').addEventListener('input', e => {
        e.target.parentElement.style.setProperty('--cc', e.target.value);
        this.cells().forEach(c => { c.style.backgroundColor = e.target.value; });
      });
      r.querySelector('[data-fontsize]').addEventListener('change', e => {
        if (e.target.value) this.fontSize(e.target.value);
        e.target.value = '';
      });
      r.querySelector('[data-act="image"]').addEventListener('click', () => this.fileInput.click());
      r.querySelector('[data-act="table"]').addEventListener('click', e => this.tablePicker(e.currentTarget));
      r.querySelector('[data-act="link"]').addEventListener('click', () => this.link());
      this.fileInput.addEventListener('change', () => { this.uploadFiles([...this.fileInput.files]); this.fileInput.value = ''; });

      // 선택영역 저장 / 리본 상태 갱신
      this._onSel = () => {
        const s = getSelection();
        if (s.rangeCount && this.content.contains(s.anchorNode)) {
          this.range = s.getRangeAt(0).cloneRange();
          this.updateState();
        }
      };
      document.addEventListener('selectionchange', this._onSel);

      // 붙여넣기 : 이미지 파일만 있을 때 업로드 (엑셀 등 HTML 이 있으면 HTML 우선)
      this.content.addEventListener('paste', e => {
        const dt = e.clipboardData;
        if (!dt) return;
        const imgs = [...dt.files].filter(f => f.type.startsWith('image/'));
        if (imgs.length && !dt.types.includes('text/html')) {
          e.preventDefault();
          this.uploadFiles(imgs);
        }
      });
      this.content.addEventListener('drop', e => {
        const imgs = [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith('image/'));
        if (!imgs.length) return;
        e.preventDefault();
        const pos = document.caretRangeFromPoint?.(e.clientX, e.clientY);
        if (pos) { getSelection().removeAllRanges(); getSelection().addRange(pos); this.range = pos; }
        this.uploadFiles(imgs);
      });

      this.bindCellSelection();
    }

    showPanel(name) {
      this.root.querySelectorAll('[data-rtab]').forEach(t => t.classList.toggle('active', t.dataset.rtab === name));
      this.root.querySelectorAll('[data-rpanel]').forEach(p => p.classList.toggle('active', p.dataset.rpanel === name));
    }

    restore() {
      this.content.focus();
      if (this.range) {
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(this.range);
      }
    }

    exec(cmd, val = null) {
      this.restore();
      document.execCommand(cmd, false, val);
      this.updateState();
    }

    updateState() {
      this.root.querySelectorAll('[data-state]').forEach(b => {
        let on = false;
        try { on = document.queryCommandState(b.dataset.cmd); } catch { /* ignore */ }
        b.classList.toggle('on', on);
      });
      const inTable = !!this.currentCell() || this.content.querySelector('td.sel,th.sel');
      const tab = this.root.querySelector('[data-rtab="table"]');
      tab.disabled = !inTable;
      if (!inTable && tab.classList.contains('active')) this.showPanel('home');
    }

    fontSize(px) {
      this.restore();
      document.execCommand('styleWithCSS', false, false);
      document.execCommand('fontSize', false, '7');
      document.execCommand('styleWithCSS', false, true);
      this.content.querySelectorAll('font[size="7"]').forEach(f => {
        const span = document.createElement('span');
        span.style.fontSize = px + 'px';
        span.innerHTML = f.innerHTML;
        f.replaceWith(span);
      });
      this.content.querySelectorAll('span[style*="xxx-large"]').forEach(s => { s.style.fontSize = px + 'px'; });
    }

    async link() {
      const saved = this.range;
      const url = await sd.modal({
        icon: 'bi-link-45deg', title: '링크 삽입',
        body: '<div class="field" style="margin-top:14px"><label>URL</label><input class="form-control" name="url" placeholder="https://"></div>',
        buttons: [
          { text: '취소', value: null, cancel: true },
          { text: '삽입', cls: 'btn-primary', onClick: (root) => { this._url = root.querySelector('[name=url]').value.trim(); } , value: 'ok' }
        ]
      });
      if (url !== 'ok' || !this._url) return;
      const href = /^(https?:|mailto:)/i.test(this._url) ? this._url : 'https://' + this._url;
      this.range = saved;
      this.restore();
      if (getSelection().isCollapsed) document.execCommand('insertHTML', false, `<a href="${sd.esc(href)}">${sd.esc(href)}</a>`);
      else document.execCommand('createLink', false, href);
    }

    /* ---------------------------------------------------------------- image */
    async uploadFiles(files) {
      if (!files.length) return;
      const bar = this.root.querySelector('.rte-uploading');
      bar.hidden = false;
      try {
        for (const f of files) {
          const fd = new FormData();
          fd.append('file', f, f.name || 'paste.png');
          const res = await sd.postForm('/File/UploadImage', fd);
          this.restore();
          document.execCommand('insertHTML', false, `<img src="${sd.esc(res.url)}" alt="">`);
        }
      } catch (err) {
        sd.fail(err);
      } finally {
        bar.hidden = true;
      }
    }

    /* ---------------------------------------------------------------- table */
    tablePicker(anchor) {
      document.querySelector('.table-picker')?.remove();
      const ROWS = 8, COLS = 10;
      const p = document.createElement('div');
      p.className = 'table-picker';
      p.innerHTML = `<div class="grid">${'<div></div>'.repeat(ROWS * COLS)}</div><div class="lbl">표 크기를 선택하세요</div>`;
      document.body.appendChild(p);
      const rect = anchor.getBoundingClientRect();
      p.style.left = rect.left + window.scrollX + 'px';
      p.style.top = rect.bottom + window.scrollY + 4 + 'px';
      const cells = [...p.querySelectorAll('.grid div')];
      let rr = 0, cc = 0;
      cells.forEach((c, i) => {
        c.addEventListener('mouseenter', () => {
          rr = Math.floor(i / COLS) + 1; cc = (i % COLS) + 1;
          cells.forEach((x, j) => x.classList.toggle('on', Math.floor(j / COLS) < rr && (j % COLS) < cc));
          p.querySelector('.lbl').textContent = `${rr} × ${cc} 표`;
        });
        c.addEventListener('mousedown', e => {
          e.preventDefault();
          p.remove();
          this.insertTable(rr, cc);
        });
      });
      setTimeout(() => document.addEventListener('mousedown', function off(e) {
        if (!p.contains(e.target)) { p.remove(); document.removeEventListener('mousedown', off); }
      }));
    }

    insertTable(rows, cols) {
      const w = Math.floor(100 / cols);
      let h = '<table data-new="1" style="border-collapse:collapse;width:100%;"><tbody>';
      for (let r = 0; r < rows; r++) {
        h += '<tr>';
        for (let c = 0; c < cols; c++) h += `<td style="${CELL_STYLE}width:${w}%;"><br></td>`;
        h += '</tr>';
      }
      h += '</tbody></table><p><br></p>';
      this.restore();
      document.execCommand('insertHTML', false, h);
      const t = this.content.querySelector('table[data-new]');
      if (t) {
        t.removeAttribute('data-new');
        this.caretTo(t.rows[0].cells[0]);
      }
      this.updateState();
    }

    caretTo(cell) {
      const r = document.createRange();
      r.selectNodeContents(cell);
      r.collapse(true);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      this.range = r.cloneRange();
    }

    /** 표 안에서 Tab / Shift+Tab : 다음/이전 셀 이동, 마지막 셀에서 Tab → 행 추가 */
    tabInTable(e) {
      const cell = this.currentCell();
      if (!cell) return;
      e.preventDefault();
      const all = [...cell.closest('table').querySelectorAll('td,th')];
      const i = all.indexOf(cell);
      if (e.shiftKey) { if (i > 0) this.caretTo(all[i - 1]); return; }
      if (i < all.length - 1) { this.caretTo(all[i + 1]); return; }
      this.tableOp('rowBelow');
      const next = cell.parentElement.nextElementSibling?.cells[0];
      if (next) this.caretTo(next);
    }

    currentCell() {
      const s = getSelection();
      if (!s.rangeCount) return null;
      const n = s.anchorNode;
      if (!n || !this.content.contains(n)) return null;
      const el = n.nodeType === 1 ? n : n.parentElement;
      return el.closest('td,th');
    }

    /** 작업 대상 셀 : 드래그 선택 셀 또는 커서가 있는 셀 */
    cells() {
      const sel = [...this.content.querySelectorAll('td.sel,th.sel')];
      if (sel.length) return sel;
      const c = this.currentCell() || (this.range && (this.range.startContainer.nodeType === 1
        ? this.range.startContainer : this.range.startContainer.parentElement)?.closest('td,th'));
      return c && this.content.contains(c) ? [c] : [];
    }

    tableOp(op) {
      const cells = this.cells();
      if (!cells.length) return;
      const cell = cells[0];
      const tr = cell.parentElement;
      const table = cell.closest('table');
      const colIdx = cell.cellIndex;
      const newCell = () => {
        const td = document.createElement('td');
        td.setAttribute('style', CELL_STYLE);
        td.innerHTML = '<br>';
        return td;
      };
      const rowCols = (row) => [...row.cells].reduce((n, c) => n + (c.colSpan || 1), 0);

      switch (op) {
        case 'rowAbove':
        case 'rowBelow': {
          const row = document.createElement('tr');
          for (let i = 0; i < rowCols(tr); i++) row.appendChild(newCell());
          op === 'rowAbove' ? tr.before(row) : (cells.at(-1).parentElement).after(row);
          break;
        }
        case 'colLeft':
        case 'colRight': {
          const idx = op === 'colLeft' ? colIdx : Math.max(...cells.map(c => c.cellIndex)) + 1;
          [...table.rows].forEach(row => {
            const ref = row.cells[Math.min(idx, row.cells.length)];
            ref ? ref.before(newCell()) : row.appendChild(newCell());
          });
          break;
        }
        case 'delRow': {
          new Set(cells.map(c => c.parentElement)).forEach(r => r.remove());
          if (!table.rows.length) table.remove();
          break;
        }
        case 'delCol': {
          const idxs = [...new Set(cells.map(c => c.cellIndex))].sort((a, b) => b - a);
          [...table.rows].forEach(row => idxs.forEach(i => row.cells[i]?.remove()));
          if (![...table.rows].some(r => r.cells.length)) table.remove();
          break;
        }
        case 'delTable': table.remove(); break;
        case 'hLeft': cells.forEach(c => { c.style.textAlign = 'left'; }); break;
        case 'hCenter': cells.forEach(c => { c.style.textAlign = 'center'; }); break;
        case 'hRight': cells.forEach(c => { c.style.textAlign = 'right'; }); break;
        case 'vTop': cells.forEach(c => { c.style.verticalAlign = 'top'; }); break;
        case 'vMiddle': cells.forEach(c => { c.style.verticalAlign = 'middle'; }); break;
        case 'vBottom': cells.forEach(c => { c.style.verticalAlign = 'bottom'; }); break;
        case 'clearBg': cells.forEach(c => { c.style.backgroundColor = ''; }); break;
      }
      this.updateState();
    }

    /* 드래그로 여러 셀 선택 */
    bindCellSelection() {
      let anchor = null, dragging = false;
      const clear = () => this.clearCellSel();
      this.content.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        clear();
        anchor = e.target.closest('td,th');
        dragging = !!anchor;
      });
      this.content.addEventListener('mouseover', e => {
        if (!dragging || !anchor) return;
        const cell = e.target.closest('td,th');
        if (!cell || cell === anchor || cell.closest('table') !== anchor.closest('table')) return;
        const table = anchor.closest('table');
        const r1 = Math.min(anchor.parentElement.rowIndex, cell.parentElement.rowIndex);
        const r2 = Math.max(anchor.parentElement.rowIndex, cell.parentElement.rowIndex);
        const c1 = Math.min(anchor.cellIndex, cell.cellIndex);
        const c2 = Math.max(anchor.cellIndex, cell.cellIndex);
        clear();
        for (let r = r1; r <= r2; r++)
          for (let c = c1; c <= c2; c++) table.rows[r]?.cells[c]?.classList.add('sel');
        this.content.classList.add('cell-selecting');
        getSelection().removeAllRanges();
        this.updateState();
      });
      document.addEventListener('mouseup', () => {
        dragging = false;
        this.content.classList.remove('cell-selecting');
      });
      this.content.addEventListener('keydown', e => {
        if (e.key === 'Tab') { this.tabInTable(e); return; }
        const sel = this.content.querySelectorAll('td.sel,th.sel');
        if (!sel.length) return;
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          sel.forEach(c => { c.innerHTML = '<br>'; });
        }
        clear();
      });
    }

    clearCellSel() {
      this.content.querySelectorAll('.sel').forEach(c => {
        c.classList.remove('sel');
        if (!c.className) c.removeAttribute('class');
      });
    }

    destroy() {
      document.removeEventListener('selectionchange', this._onSel);
    }
  }

  window.RibbonEditor = RibbonEditor;
})();
