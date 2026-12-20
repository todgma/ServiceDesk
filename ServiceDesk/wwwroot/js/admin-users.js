/* ==========================================================================
   관리자 > 사용자관리 : 회사 / 사용자 편집 그리드
   - 추가 : 리스트 상단에 신규 행 + 저장 버튼 (신규/수정 행이 있으면 추가 불가)
   - 저장 완료 시 버튼은 [수정] 으로, [수정] 클릭 시 해당 행 편집 모드 + [저장]
   - 편집 중 다른 행으로 이동하면 저장 여부 확인 (저장 / 저장 안 함 / 취소)
   ========================================================================== */
(function () {
  'use strict';

  const NEW = '__new__';

  class EditGrid {
    /**
     * @param {object} o
     *  card, columns[{key,title,type:'text'|'select'|'password',options,width,required,lockOnEdit,placeholder}],
     *  keyOf(row), blank(), load(), save(draft,isNew), remove(row), confirmRemove(row),
     *  onSelect(row|null), canAdd() -> string|null(오류메시지), beforeLeave() -> Promise<bool>
     */
    constructor(o) {
      Object.assign(this, o);
      this.table = o.card.querySelector('table');
      this.rows = [];
      this.selected = null;   // key
      this.edit = null;       // { key, draft, original, isNew }
      o.card.querySelector('[data-add]').addEventListener('click', () => this.add());
      o.card.querySelector('[data-remove]').addEventListener('click', () => this.removeSelected());
      this.table.addEventListener('click', e => this.onClick(e));
      this.table.addEventListener('input', e => this.onInput(e));
      this.table.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); this.save(); }
        if (e.key === 'Escape') this.cancelEdit();
      });
    }

    async reload(keepKey) {
      this.card.classList.add('loading');
      try {
        this.rows = await this.load();
      } catch (err) {
        this.rows = [];
        sd.fail(err);
      } finally {
        this.card.classList.remove('loading');
      }
      this.edit = null;
      const key = keepKey !== undefined ? keepKey : this.selected;
      this.selected = this.rows.some(r => this.keyOf(r) === key) ? key : null;
      this.render();
      this.onSelect?.(this.current());
    }

    clear() {
      this.rows = []; this.selected = null; this.edit = null;
      this.render();
    }

    current() { return this.rows.find(r => this.keyOf(r) === this.selected) || null; }
    isDirty() {
      if (!this.edit) return false;
      if (this.edit.isNew) return this.columns.some(c => String(this.edit.draft[c.key] ?? '') !== String(this.edit.original[c.key] ?? ''));
      return this.columns.some(c => String(this.edit.draft[c.key] ?? '') !== String(this.edit.original[c.key] ?? ''));
    }

    /** 편집 중인 행을 떠나도 되는지 확인 (필요 시 저장/폐기) */
    async confirmLeave() {
      if (!this.edit) return true;
      if (!this.isDirty()) { this.cancelEdit(false); return true; }
      const ans = await sd.askSave();
      if (ans === 'save') return await this.save();
      if (ans === 'discard') { this.cancelEdit(false); return true; }
      return false;
    }

    /* ------------------------------------------------------------ render */
    render() {
      const cols = this.columns;
      let h = '<thead><tr>' + cols.map(c => `<th style="${c.width ? 'width:' + c.width : ''}">${c.title}${c.required ? ' <span style="color:var(--brand-600)">*</span>' : ''}</th>`).join('') + '<th class="act"></th></tr></thead><tbody>';
      const list = this.edit?.isNew ? [this.edit.draft, ...this.rows] : this.rows;
      if (!list.length) {
        h += `<tr><td colspan="${cols.length + 1}"><div class="empty" style="padding:40px 0"><i class="bi bi-inbox"></i>${(typeof this.emptyText === 'function' ? this.emptyText() : this.emptyText) || '등록된 데이터가 없습니다.'}</div></td></tr>`;
      }
      list.forEach(row => {
        const key = row === this.edit?.draft && this.edit.isNew ? NEW : this.keyOf(row);
        const editing = this.edit && this.edit.key === key;
        const data = editing ? this.edit.draft : row;
        h += `<tr data-key="${sd.esc(key)}" class="${editing ? 'editing ' : ''}${this.selected === key ? 'selected' : ''}">`;
        cols.forEach((c, i) => {
          h += '<td>' + (editing ? this.editor(c, data) : this.display(c, data, i === 0 && key === NEW)) + '</td>';
        });
        h += `<td class="act">${editing
          ? `<button type="button" class="btn btn-xs btn-ghost" data-cancel title="취소 (Esc)"><i class="bi bi-x-lg"></i></button>
             <button type="button" class="btn btn-xs btn-primary" data-save><i class="bi bi-check-lg"></i> 저장</button>`
          : `<button type="button" class="btn btn-xs" data-edit><i class="bi bi-pencil"></i> 수정</button>`}</td></tr>`;
      });
      this.table.innerHTML = h + '</tbody>';
      this.afterRender?.();
    }

    display(c, row) {
      const v = row[c.key];
      if (c.type === 'password') return '<span class="pw-mask">••••••••</span>';
      if (c.type === 'select') {
        const o = c.options.find(x => x.value === v);
        return c.badge ? c.badge(v, o?.text) : sd.esc(o?.text ?? v);
      }
      return c.render ? c.render(row) : sd.esc(v);
    }

    editor(c, row) {
      const v = row[c.key] ?? '';
      const lock = c.lockOnEdit && !this.edit.isNew;
      if (c.type === 'select') {
        return `<select class="form-select sm" data-field="${c.key}">${c.options.map(o =>
          `<option value="${o.value}" ${o.value === v ? 'selected' : ''}>${o.text}</option>`).join('')}</select>`;
      }
      const type = c.type === 'password' ? 'password' : 'text';
      const ph = c.type === 'password' && !this.edit.isNew ? '변경 시에만 입력' : (c.placeholder || '');
      return `<input class="form-control sm" type="${type}" data-field="${c.key}" value="${sd.esc(v)}" placeholder="${ph}"
               ${lock ? 'readonly' : ''} maxlength="${c.max || 100}" autocomplete="${type === 'password' ? 'new-password' : 'off'}">`;
    }

    /* ------------------------------------------------------------ actions */
    async onClick(e) {
      const tr = e.target.closest('tbody tr[data-key]');
      if (!tr) return;
      const key = tr.dataset.key;

      if (e.target.closest('[data-save]')) { await this.save(); return; }
      if (e.target.closest('[data-cancel]')) { this.cancelEdit(); return; }

      const wantEdit = !!e.target.closest('[data-edit]');
      if (this.edit && this.edit.key === key) return;            // 편집 중인 행 내부 클릭

      if (key !== this.selected || this.edit) {
        if (!(await this.confirmLeave())) return;
        if (this.beforeLeave && key !== this.selected && !(await this.beforeLeave())) return;
        if (!this.rows.some(r => this.keyOf(r) === key)) return;   // 저장 안 함으로 사라진 신규 행
        this.selected = key;
        this.render();
        this.onSelect?.(this.current());
      }
      if (wantEdit) this.startEdit(key);
    }

    onInput(e) {
      const f = e.target.dataset.field;
      if (f && this.edit) this.edit.draft[f] = e.target.value;
    }

    startEdit(key) {
      const row = this.rows.find(r => this.keyOf(r) === key);
      if (!row) return;
      this.edit = { key, isNew: false, original: { ...row }, draft: { ...row } };
      this.render();
      this.focusFirst();
    }

    async add() {
      if (this.edit) {
        await sd.alert('저장하지 않은 신규 또는 수정 중인 행이 있습니다.\n저장 후 추가하세요.', '행을 추가할 수 없습니다');
        this.focusFirst();
        return;
      }
      const msg = this.canAdd?.();
      if (msg) { await sd.alert(msg, '행을 추가할 수 없습니다'); return; }
      if (this.beforeLeave && !(await this.beforeLeave())) return;
      const draft = this.blank();
      this.edit = { key: NEW, isNew: true, original: { ...draft }, draft };
      this.selected = NEW;
      this.render();
      this.onSelect?.(null, true);
      this.focusFirst();
    }

    cancelEdit() {
      if (!this.edit) return;
      const wasNew = this.edit.isNew;
      this.edit = null;
      if (wasNew) { this.selected = null; this.onSelect?.(null); }
      this.render();
    }

    async save() {
      if (!this.edit) return true;
      const d = this.edit.draft;
      for (const c of this.columns) {
        const need = c.required && !(c.type === 'password' && !this.edit.isNew);
        if (need && !String(d[c.key] ?? '').trim()) {
          await sd.alert(`${c.title}을(를) 입력하세요.`, '입력 확인');
          this.table.querySelector(`[data-field="${c.key}"]`)?.focus();
          return false;
        }
      }
      try {
        this.card.classList.add('loading');
        const savedKey = await this.saveRow(d, this.edit.isNew);
        sd.toast('저장되었습니다.');
        this.edit = null;
        await this.reload(savedKey);
        return true;
      } catch (err) {
        await sd.fail(err);
        return false;
      } finally {
        this.card.classList.remove('loading');
      }
    }

    async removeSelected() {
      if (this.edit?.isNew && this.selected === NEW) { this.cancelEdit(); return; }
      const row = this.current();
      if (!row) { await sd.alert('삭제할 행을 선택하세요.'); return; }
      if (!(await this.confirmRemove(row))) return;
      try {
        await this.removeRow(row);
        sd.toast('삭제되었습니다.');
        this.selected = null;
        await this.reload(null);
      } catch (err) { sd.fail(err); }
    }

    focusFirst() {
      const inp = this.table.querySelector('tr.editing input:not([readonly]), tr.editing select');
      inp?.focus();
    }
  }

  /* ================================================================ 회사 */
  const typeOpts = [{ value: 'C', text: '고객사' }, { value: 'M', text: '관리사' }];
  const roleOpts = [{ value: 'U', text: '사용자' }, { value: 'A', text: '관리자' }];
  const userCard = document.getElementById('userCard');
  const scope = document.getElementById('usersPage').dataset;
  const scoped = scope.scoped === '1';     // 고객사 관리자 : 본인 회사만 (서버 SP 에서도 범위 검증)

  const company = scoped ? null : new EditGrid({
    card: document.getElementById('companyCard'),
    emptyText: '등록된 회사가 없습니다. [추가] 버튼으로 회사를 등록하세요.',
    columns: [
      { key: 'companyNm', title: '회사명', type: 'text', required: true, max: 100, placeholder: '회사명 입력',
        render: r => `${sd.esc(r.companyNm)} <span class="tag" style="margin-left:6px">${r.userCnt}명</span>` },
      { key: 'companyType', title: '회사구분', type: 'select', options: typeOpts, width: '140px',
        badge: (v, t) => `<span class="tag ${v === 'M' ? 'dark' : 'brand'}">${t}</span>` }
    ],
    keyOf: r => String(r.companyId),
    blank: () => ({ companyId: 0, companyNm: '', companyType: 'C', userCnt: 0 }),
    load: () => sd.get('/Admin/CompanyList'),
    saveRow: async (d) => {
      const r = await sd.post('/Admin/CompanySave', { companyId: d.companyId, companyNm: d.companyNm, companyType: d.companyType });
      return String(r.companyId);
    },
    confirmRemove: (row) => row.userCnt > 0
      ? sd.confirm(`'${row.companyNm}' 회사에 등록된 사용자 ${row.userCnt}명도 함께 모두 삭제됩니다.\n삭제 후에는 복구할 수 없습니다. 삭제하시겠습니까?`,
          { title: '회사 및 사용자 삭제', okText: '모두 삭제', danger: true })
      : sd.confirm(`'${row.companyNm}' 회사를 삭제하시겠습니까?`, { title: '회사 삭제', okText: '삭제', danger: true }),
    removeRow: (row) => sd.postForm('/Admin/CompanyDelete', { companyId: row.companyId }),
    beforeLeave: () => user.confirmLeave(),
    onSelect: (row, adding) => {
      user.companyId = row ? row.companyId : 0;
      userCard.querySelector('[data-title]').textContent = row ? `· ${row.companyNm}` : (adding ? '· 회사 저장 후 등록 가능' : '');
      if (row) user.reload(null); else user.clear();
    },
    afterRender() {
      this.card.querySelector('[data-count]').textContent = this.rows.length ? `${this.rows.length}개` : '';
    }
  });

  /* ================================================================ 사용자 */
  const user = new EditGrid({
    card: userCard,
    companyId: 0,
    emptyText() {
      return this.companyId ? '등록된 사용자가 없습니다. [추가] 버튼으로 사용자를 등록하세요.' : '왼쪽에서 저장된 회사를 선택하세요.';
    },
    columns: [
      { key: 'userId', title: 'ID', type: 'text', required: true, lockOnEdit: true, max: 50, width: '22%', placeholder: '로그인 ID' },
      { key: 'userNm', title: '이름', type: 'text', required: true, max: 50, width: '24%' },
      { key: 'password', title: '비밀번호', type: 'password', required: true, max: 100 },
      { key: 'userRole', title: '구분', type: 'select', options: roleOpts, width: '120px',
        badge: (v, t) => `<span class="tag ${v === 'A' ? 'brand' : ''}">${t}</span>` }
    ],
    keyOf: r => r.userId,
    blank() { return { companyId: this.companyId, userId: '', userNm: '', password: '', userRole: 'U' }; },
    load() { return sd.get('/Admin/UserList', { companyId: this.companyId }); },
    canAdd() { return this.companyId ? null : '회사를 먼저 등록·저장한 후 선택하세요.'; },
    async saveRow(d, isNew) {
      await sd.post('/Admin/UserSave', {
        isNew, companyId: this.companyId, userId: d.userId.trim(), userNm: d.userNm,
        password: d.password || null, userRole: d.userRole
      });
      if (company && isNew) {
        company.rows.forEach(r => { if (r.companyId === this.companyId) r.userCnt++; });
        company.render();
      }
      return d.userId.trim();
    },
    confirmRemove: (row) => sd.confirm(`'${row.userNm}(${row.userId})' 사용자를 삭제하시겠습니까?`, { title: '사용자 삭제', okText: '삭제', danger: true }),
    async removeRow(row) {
      await sd.postForm('/Admin/UserDelete', { companyId: this.companyId, userId: row.userId });
      if (company) {
        company.rows.forEach(r => { if (r.companyId === this.companyId) r.userCnt = Math.max(0, r.userCnt - 1); });
        company.render();
      }
    }
  });
  // 페이지 이탈 시 미저장 경고
  window.addEventListener('beforeunload', e => {
    if (company?.isDirty() || user.isDirty()) { e.preventDefault(); e.returnValue = ''; }
  });

  if (scoped) {
    user.companyId = +scope.companyId;
    userCard.querySelector('[data-title]').textContent = `· ${scope.companyNm}`;
    user.reload(null);
  } else {
    user.clear();
    company.reload();
  }
})();
