/* ==========================================================================
   일반문의 : 문의목록 / 상세 탭
   ========================================================================== */
(function () {
  'use strict';
  const page = document.getElementById('inquiryPage');
  const listBox = page.querySelector('[data-list]');
  const detailBox = page.querySelector('[data-detail]');
  const form = page.querySelector('[data-search]');
  let editor = null;
  let currentPage = 1;

  function initPager() {
    const p = listBox.querySelector('[data-pager]');
    currentPage = +p.dataset.page;
    p.innerHTML = sd.pager(currentPage, +p.dataset.count);
    page.querySelector('[data-total]').textContent = listBox.querySelector('[data-total]').dataset.total;
  }

  async function loadList(pageNo = 1) {
    listBox.classList.add('loading');
    try {
      listBox.innerHTML = await sd.html('/Inquiry/List', { keyword: form.keyword.value, page: pageNo });
      initPager();
      highlightRow();
    } catch (err) { sd.fail(err); }
    finally { listBox.classList.remove('loading'); }
  }

  function highlightRow() {
    const no = detailBox.querySelector('[data-inquiry]')?.dataset.no;
    listBox.querySelectorAll('tr[data-no]').forEach(tr => tr.classList.toggle('selected', tr.dataset.no === no));
  }

  form.addEventListener('submit', e => { e.preventDefault(); loadList(1); });
  listBox.addEventListener('click', e => {
    const pg = e.target.closest('button[data-page]');
    if (pg) { loadList(+pg.dataset.page); return; }
    const tr = e.target.closest('tr[data-no]');
    if (!tr) return;
    if (tr.dataset.canView === '0') { sd.alert('비밀글은 작성자와 관리사만 조회할 수 있습니다.', '비밀글'); return; }
    openDetail(+tr.dataset.no);
  });

  function isDirty() {
    const d = detailBox.querySelector('[data-inquiry]');
    if (!d || !editor) return false;
    const t = d.querySelector('[name=title]');
    const s = d.querySelector('[name=secret]');
    return editor.isDirty() || (t && t.value !== t.defaultValue) || (s && !s.disabled && s.checked !== s.defaultChecked);
  }

  async function openDetail(no, { force = false } = {}) {
    if (!force && isDirty() && !(await sd.confirm('작성 중인 내용이 저장되지 않았습니다.\n이동하시겠습니까?', { title: '저장하지 않은 변경사항', okText: '이동' }))) return;
    sd.showTab(page, 'detail');
    detailBox.classList.add('loading');
    try {
      editor?.destroy();
      editor = null;
      detailBox.innerHTML = await sd.html('/Inquiry/Detail', { id: no || 0 });
      const ed = detailBox.querySelector('[data-editor]');
      if (ed) editor = RibbonEditor.init(ed);
      sd.initComments(detailBox);
      history.replaceState(null, '', no ? `?no=${no}` : location.pathname);
      highlightRow();
      if (!no) detailBox.querySelector('[name=title]')?.focus();
    } catch (err) { sd.fail(err); }
    finally { detailBox.classList.remove('loading'); }
  }

  document.querySelector('[data-new]').addEventListener('click', () => openDetail(0));

  detailBox.addEventListener('click', async e => {
    const d = detailBox.querySelector('[data-inquiry]');
    if (!d) return;
    const no = +d.dataset.no;

    if (e.target.closest('[data-back]')) { sd.showTab(page, 'list'); return; }

    if (e.target.closest('[data-save]')) {
      const title = d.querySelector('[name=title]').value.trim();
      if (!title) { await sd.alert('제목을 입력하세요.', '입력 확인'); d.querySelector('[name=title]').focus(); return; }
      try {
        const r = await sd.post('/Inquiry/Save', {
          inquiryNo: no, title,
          content: editor ? editor.getHtml() : '',
          secret: d.querySelector('[name=secret]').checked
        });
        sd.toast(no ? '저장되었습니다.' : '문의가 등록되었습니다.');
        await openDetail(r.inquiryNo, { force: true });
        loadList(no ? currentPage : 1);
      } catch (err) { sd.fail(err); }
      return;
    }

    if (e.target.closest('[data-delete]')) {
      if (!(await sd.confirm('이 문의를 삭제하시겠습니까?', { title: '문의 삭제', okText: '삭제', danger: true }))) return;
      try {
        await sd.postForm('/Inquiry/Delete', { inquiryNo: no });
        sd.toast('삭제되었습니다.');
        editor = null;
        detailBox.innerHTML = '<div class="card"><div class="empty"><i class="bi bi-trash3"></i><strong>삭제된 문의입니다</strong>목록에서 다른 문의를 선택하세요.</div></div>';
        history.replaceState(null, '', location.pathname);
        sd.showTab(page, 'list');
        loadList(currentPage);
      } catch (err) { sd.fail(err); }
    }
  });

  sd.bindSaveShortcut(detailBox);   // Ctrl+S 저장

  window.addEventListener('beforeunload', e => {
    if (isDirty()) { e.preventDefault(); e.returnValue = ''; }
  });

  initPager();
  if (page.dataset.open) openDetail(+page.dataset.open);
})();
