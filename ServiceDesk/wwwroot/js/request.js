/* ==========================================================================
   확인요청 : 요청목록 / 요청내용 탭
   ========================================================================== */
(function () {
  'use strict';
  const page = document.getElementById('requestPage');
  const listBox = page.querySelector('[data-list]');
  const detailBox = page.querySelector('[data-detail]');
  const form = page.querySelector('[data-search]');
  let editor = null;
  let currentPage = 1;

  /* ------------------------------------------------------------ 목록 */
  function initPager() {
    const p = listBox.querySelector('[data-pager]');
    currentPage = +p.dataset.page;
    p.innerHTML = sd.pager(currentPage, +p.dataset.count);
    page.querySelector('[data-total]').textContent = listBox.querySelector('[data-total]').dataset.total;
  }

  async function loadList(pageNo = 1) {
    listBox.classList.add('loading');
    try {
      const params = Object.fromEntries(new FormData(form));
      params.page = pageNo;
      listBox.innerHTML = await sd.html('/Request/List', params);
      initPager();
      highlightRow();
    } catch (err) { sd.fail(err); }
    finally { listBox.classList.remove('loading'); }
  }

  function highlightRow() {
    const no = detailBox.querySelector('[data-request]')?.dataset.no;
    listBox.querySelectorAll('tr[data-no]').forEach(tr => tr.classList.toggle('selected', tr.dataset.no === no));
  }

  form.addEventListener('submit', e => { e.preventDefault(); loadList(1); });
  page.querySelector('[data-reset]').addEventListener('click', () => {
    const to = new Date(); const from = new Date(); from.setMonth(from.getMonth() - 3);
    form.fromDt.value = sd.fmtDate(from); form.toDt.value = sd.fmtDate(to);
    form.statusCd.value = ''; form.keyword.value = '';
    loadList(1);
  });
  listBox.addEventListener('click', e => {
    const pg = e.target.closest('[data-page]:not(.table-wrap)');
    if (pg && pg.tagName === 'BUTTON') { loadList(+pg.dataset.page); return; }
    const tr = e.target.closest('tr[data-no]');
    if (tr) openDetail(+tr.dataset.no);
  });

  /* ------------------------------------------------------------ 상세 */
  async function confirmLeaveDetail() {
    if (!editor || !isDirty()) return true;
    return await sd.confirm('작성 중인 내용이 저장되지 않았습니다.\n이동하시겠습니까?', { title: '저장하지 않은 변경사항', okText: '이동' });
  }

  function isDirty() {
    const d = detailBox.querySelector('[data-request]');
    if (!d || !editor) return false;
    const t = d.querySelector('[name=title]');
    return editor.isDirty() || (t && t.value !== t.defaultValue);
  }

  async function openDetail(no, { push = true, force = false } = {}) {
    if (!force && !(await confirmLeaveDetail())) return;
    sd.showTab(page, 'detail');
    detailBox.classList.add('loading');
    try {
      editor?.destroy();
      editor = null;
      detailBox.innerHTML = await sd.html('/Request/Detail', { id: no || 0 });
      const ed = detailBox.querySelector('[data-editor]');
      if (ed) editor = RibbonEditor.init(ed);
      sd.initComments(detailBox);
      if (push) history.replaceState(null, '', no ? `?no=${no}` : location.pathname);
      highlightRow();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (!no) detailBox.querySelector('[name=title]')?.focus();
    } catch (err) { sd.fail(err); }
    finally { detailBox.classList.remove('loading'); }
  }

  document.querySelector('[data-new]').addEventListener('click', () => openDetail(0));

  detailBox.addEventListener('click', async e => {
    const d = detailBox.querySelector('[data-request]');
    if (!d) return;
    const no = +d.dataset.no;
    const t = e.target;

    const recent = t.closest('[data-open-no]');
    if (recent) { e.preventDefault(); openDetail(+recent.dataset.openNo); return; }

    if (t.closest('[data-back]')) { sd.showTab(page, 'list'); return; }   // 상세 내용은 탭에 그대로 유지

    if (t.closest('[data-save]')) {
      const title = d.querySelector('[name=title]').value.trim();
      if (!title) { await sd.alert('제목을 입력하세요.', '입력 확인'); d.querySelector('[name=title]').focus(); return; }
      try {
        const r = await sd.post('/Request/Save', {
          requestNo: no,
          requestDt: d.querySelector('[name=requestDt]')?.value || null,
          title,
          content: editor ? editor.getHtml() : ''
        });
        sd.toast(no ? '저장되었습니다.' : '확인요청이 접수되었습니다.');
        await openDetail(r.requestNo, { force: true });
        loadList(no ? currentPage : 1);
      } catch (err) { sd.fail(err); }
      return;
    }

    if (t.closest('[data-delete]')) {
      if (!(await sd.confirm('이 확인요청을 삭제하시겠습니까?\n삭제된 요청은 목록에서 조회되지 않습니다.', { title: '요청 삭제', okText: '삭제', danger: true }))) return;
      try {
        await sd.postForm('/Request/Delete', { requestNo: no });
        sd.toast('삭제되었습니다.');
        editor = null;
        detailBox.innerHTML = '<div class="card"><div class="empty"><i class="bi bi-trash3"></i><strong>삭제된 요청입니다</strong>목록에서 다른 요청을 선택하세요.</div></div>';
        history.replaceState(null, '', location.pathname);
        sd.showTab(page, 'list');
        loadList(currentPage);
      } catch (err) { sd.fail(err); }
      return;
    }

    const stBtn = t.closest('[data-set-status]');
    if (stBtn) {
      const nm = stBtn.textContent.trim();
      if (!(await sd.confirm(`진행상태를 '${nm}'(으)로 변경하시겠습니까?`, { title: '진행상태 변경', okText: '변경' }))) return;
      await changeStatus(no, stBtn.dataset.setStatus);
      return;
    }

    if (t.closest('[data-inspect]')) {
      const v = await sd.modal({
        icon: 'bi-patch-check', title: '검수 처리',
        message: '요청하신 내용의 처리 결과를 확인하고 검수 결과를 선택하세요.',
        body: `<div class="choice-list">
          <button type="button" class="choice" data-modal-value="60"><span class="status" data-st="60">검수완료</span><span>처리 결과를 확인했습니다.<small>요청이 최종 완료됩니다.</small></span></button>
          <button type="button" class="choice" data-modal-value="50"><span class="status" data-st="50">재확인요청</span><span>추가 확인이 필요합니다.<small>관리사에 다시 확인을 요청합니다.</small></span></button>
        </div>`,
        buttons: [{ text: '닫기', value: null, cancel: true }]
      });
      if (v) await changeStatus(no, v);
    }
  });

  async function changeStatus(no, statusCd) {
    try {
      const r = await sd.post('/Request/ChangeStatus', { requestNo: no, statusCd });
      sd.toast(`진행상태가 '${r.statusNm}'(으)로 변경되었습니다.`);
      await openDetail(no, { force: true });
      loadList(currentPage);
    } catch (err) { sd.fail(err); }
  }

  detailBox.addEventListener('change', async e => {
    const sel = e.target.closest('[data-assignee]');
    if (!sel) return;
    const no = +detailBox.querySelector('[data-request]').dataset.no;
    try {
      await sd.post('/Request/SetAssignee', { requestNo: no, assignee: sel.value });
      sd.toast('담당자가 지정되었습니다.');
      loadList(currentPage);
    } catch (err) { sd.fail(err); }
  });

  sd.bindSaveShortcut(detailBox);   // Ctrl+S 저장

  window.addEventListener('beforeunload', e => {
    if (isDirty()) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ------------------------------------------------------------ 초기화 */
  initPager();
  if (page.dataset.open) openDetail(+page.dataset.open, { push: false });
})();
