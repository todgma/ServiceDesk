/* ==========================================================================
   CODEME Service Desk - 공통 스크립트
   sd.get / sd.post / sd.html : 같은 애플리케이션의 컨트롤러 호출 (CSRF 토큰 자동 포함)
   sd.alert / sd.confirm / sd.choice / sd.toast : 공통 다이얼로그
   ========================================================================== */
(function () {
  'use strict';

  const csrf = () => document.querySelector('meta[name="csrf-token"]')?.content || '';

  async function request(url, opts = {}) {
    const headers = Object.assign({ 'X-Requested-With': 'fetch' }, opts.headers || {});
    if ((opts.method || 'GET') !== 'GET') headers['X-CSRF-TOKEN'] = csrf();
    const res = await fetch(url, Object.assign({}, opts, { headers, credentials: 'same-origin' }));
    if (res.status === 401) {
      location.href = '/Account/Login?returnUrl=' + encodeURIComponent(location.pathname + location.search);
      throw new Error('로그인이 필요합니다.');
    }
    if (res.status === 403) throw new Error('권한이 없습니다.');
    const type = res.headers.get('content-type') || '';
    const body = type.includes('json') ? await res.json() : await res.text();
    if (!res.ok) {
      const msg = (body && body.message) || (body && body.title) || '요청 처리 중 오류가 발생했습니다.';
      throw new Error(msg);
    }
    return body;
  }

  const sd = {
    get: (url, params) => request(params ? url + '?' + new URLSearchParams(clean(params)) : url),
    html: (url, params) => request(params ? url + '?' + new URLSearchParams(clean(params)) : url),
    post: (url, data) => request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data || {})
    }),
    postForm: (url, data) => request(url, {
      method: 'POST',
      body: data instanceof FormData ? data : new URLSearchParams(clean(data))
    }),
    esc: (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    fmtDate: (d) => {
      const x = d instanceof Date ? d : new Date(d);
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    },
    num: (n) => Number(n || 0).toLocaleString('ko-KR')
  };

  function clean(o) {
    const r = {};
    Object.keys(o || {}).forEach(k => { if (o[k] !== undefined && o[k] !== null && o[k] !== '') r[k] = o[k]; });
    return r;
  }

  /* ------------------------------------------------------------ Modal */
  function modal({ icon = 'bi-info-circle', danger = false, title = '', message = '', body = '', buttons = [], wide = false }) {
    return new Promise(resolve => {
      const back = document.createElement('div');
      back.className = 'modal-backdrop';
      back.innerHTML = `
        <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
          <div class="modal-body">
            <div class="modal-icon ${danger ? 'danger' : ''}"><i class="bi ${icon}"></i></div>
            ${title ? `<h3>${sd.esc(title)}</h3>` : ''}
            ${message ? `<p>${sd.esc(message)}</p>` : ''}
            ${body}
          </div>
          <div class="modal-foot"></div>
        </div>`;
      const foot = back.querySelector('.modal-foot');
      const close = (v) => { back.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      buttons.forEach(b => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn ' + (b.cls || '');
        btn.textContent = b.text;
        btn.onclick = async () => {
          if (b.onClick) {
            const r = await b.onClick(back);
            if (r === false) return;
          }
          close(b.value);
        };
        foot.appendChild(btn);
      });
      const onKey = (e) => {
        if (e.key === 'Escape') close(buttons.find(b => b.cancel)?.value);
      };
      document.addEventListener('keydown', onKey);
      back.addEventListener('mousedown', e => { if (e.target === back) close(buttons.find(b => b.cancel)?.value); });
      // 본문 안의 [data-modal-value] 버튼은 해당 값으로 모달을 닫음 (선택형 팝업)
      back.addEventListener('click', e => {
        const v = e.target.closest('[data-modal-value]');
        if (v) close(v.dataset.modalValue);
      });
      document.body.appendChild(back);
      (back.querySelector('input,textarea') || foot.lastElementChild)?.focus();
    });
  }
  sd.modal = modal;

  sd.alert = (message, title = '알림') => modal({
    icon: 'bi-info-circle', title, message,
    buttons: [{ text: '확인', cls: 'btn-dark', value: true, cancel: true }]
  });

  sd.confirm = (message, { title = '확인', okText = '확인', danger = false } = {}) => modal({
    icon: danger ? 'bi-exclamation-triangle' : 'bi-question-circle', danger, title, message,
    buttons: [
      { text: '취소', value: false, cancel: true },
      { text: okText, cls: danger ? 'btn-danger solid' : 'btn-primary', value: true }
    ]
  });

  /** 변경사항 저장 여부 : 'save' | 'discard' | 'cancel' */
  sd.askSave = (message = '수정 중인 내용이 있습니다.\n변경사항을 저장하시겠습니까?') => modal({
    icon: 'bi-pencil-square', title: '저장하지 않은 변경사항', message,
    buttons: [
      { text: '취소', value: 'cancel', cancel: true },
      { text: '저장 안 함', cls: 'btn-danger', value: 'discard' },
      { text: '저장', cls: 'btn-primary', value: 'save' }
    ]
  });

  /* ------------------------------------------------------------ Toast */
  sd.toast = (message, type = 'success') => {
    const wrap = document.getElementById('toasts');
    if (!wrap) return;
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.innerHTML = `<i class="bi ${type === 'error' ? 'bi-exclamation-circle-fill' : 'bi-check-circle-fill'}"></i><span>${sd.esc(message)}</span>`;
    wrap.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 2600);
  };

  /** 오류 공통 처리 */
  sd.fail = (err) => sd.alert(err && err.message ? err.message : String(err), '처리할 수 없습니다');

  /* ------------------------------------------------------------ Ctrl+S 저장 단축키 */
  /** 상세 영역이 보이는 동안 Ctrl+S(⌘+S) 로 [저장]/[등록] 버튼 실행. 브라우저 '다른 이름으로 저장' 은 막음 */
  sd.bindSaveShortcut = (box) => {
    document.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.code !== 'KeyS') return;   // code 로 판정 → 한글 입력 상태(ㄴ)에서도 동작
      e.preventDefault();
      if (e.repeat || document.querySelector('.modal-backdrop')) return;
      if (!box.offsetParent) return;                                   // 상세 탭이 숨겨져 있음
      const btn = box.querySelector('[data-save]');
      if (!btn || btn.disabled) return;
      btn.click();
    });
  };

  /* ------------------------------------------------------------ Tabs */
  sd.showTab = (root, name) => {
    root.querySelectorAll('[data-tab]').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    root.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== name; });
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]');
    if (!t) return;
    const root = t.closest('[data-tabs]');
    if (root) {
      const ev = new CustomEvent('tabchange', { detail: t.dataset.tab, cancelable: true });
      if (root.dispatchEvent(ev)) sd.showTab(root, t.dataset.tab);
    }
  });

  /* ------------------------------------------------------------ Header nav / dropdown */
  document.addEventListener('click', e => {
    const toggle = e.target.closest('[data-dropdown-toggle]');
    document.querySelectorAll('[data-dropdown] .dropdown.open').forEach(d => {
      if (!toggle || d.parentElement !== toggle.closest('[data-dropdown]')) d.classList.remove('open');
    });
    if (toggle) toggle.closest('[data-dropdown]').querySelector('.dropdown').classList.toggle('open');
    if (e.target.closest('[data-nav-toggle]')) document.body.classList.toggle('nav-open');
  });

  /* ------------------------------------------------------------ 비밀번호 변경 */
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-change-password]')) return;
    modal({
      icon: 'bi-key', title: '비밀번호 변경',
      body: `
        <div style="margin-top:16px">
          <div class="field"><label>현재 비밀번호</label><input type="password" class="form-control" name="current" autocomplete="current-password"></div>
          <div class="field"><label>새 비밀번호 <small style="color:var(--ink-3);font-weight:500">(8자 이상)</small></label><input type="password" class="form-control" name="next" autocomplete="new-password"></div>
          <div class="field"><label>새 비밀번호 확인</label><input type="password" class="form-control" name="next2" autocomplete="new-password"></div>
        </div>`,
      buttons: [
        { text: '취소', value: false, cancel: true },
        {
          text: '변경', cls: 'btn-primary', value: true,
          onClick: async (root) => {
            const v = n => root.querySelector(`[name=${n}]`).value;
            if (v('next') !== v('next2')) { await sd.alert('새 비밀번호가 일치하지 않습니다.'); return false; }
            try {
              await sd.postForm('/Account/ChangePassword', { current: v('current'), next: v('next') });
              sd.toast('비밀번호가 변경되었습니다.');
            } catch (err) { await sd.fail(err); return false; }
          }
        }
      ]
    });
  });

  /* ------------------------------------------------------------ Pager 렌더 */
  sd.pager = (page, pageCount) => {
    if (pageCount <= 1) return '';
    const start = Math.max(1, Math.min(page - 2, pageCount - 4));
    const end = Math.min(pageCount, start + 4);
    let h = `<button type="button" data-page="1" ${page === 1 ? 'disabled' : ''} aria-label="처음"><i class="bi bi-chevron-double-left"></i></button>`;
    h += `<button type="button" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="이전"><i class="bi bi-chevron-left"></i></button>`;
    for (let i = start; i <= end; i++) h += `<button type="button" data-page="${i}" class="${i === page ? 'active' : ''}">${i}</button>`;
    h += `<button type="button" data-page="${page + 1}" ${page === pageCount ? 'disabled' : ''} aria-label="다음"><i class="bi bi-chevron-right"></i></button>`;
    h += `<button type="button" data-page="${pageCount}" ${page === pageCount ? 'disabled' : ''} aria-label="마지막"><i class="bi bi-chevron-double-right"></i></button>`;
    return h;
  };

  /* ------------------------------------------------------------ 댓글 (공통) */
  sd.initComments = (root) => {
    const box = root.querySelector('[data-comments]');
    if (!box) return;
    const reload = async () => {
      const html = await sd.html('/Comment/List', {
        boardType: box.dataset.board, refNo: box.dataset.ref, canWrite: box.dataset.canWrite
      });
      const tmp = document.createElement('div');
      tmp.innerHTML = html;
      box.replaceWith(tmp.firstElementChild);
      sd.initComments(root);
    };
    /* 이미지 첨부 : 붙여넣기 / 끌어다 놓기 / 버튼 → 즉시 업로드 후 미리보기, 등록 시 경로 전송 */
    const form = box.querySelector('.comment-form');
    const images = [];
    const MAX_IMAGES = 10;
    let uploading = 0;
    const strip = form?.querySelector('.c-attach');
    const renderStrip = () => {
      strip.hidden = !images.length && !uploading;
      strip.innerHTML = images.map((u, i) =>
        `<div class="thumb"><img src="${sd.esc(u)}" alt=""><button type="button" data-c-remove="${i}" title="첨부 취소"><i class="bi bi-x-lg"></i></button></div>`).join('')
        + (uploading ? '<div class="thumb loading"><span class="spinner"></span></div>' : '');
    };
    const upload = async (files) => {
      files = files.filter(f => f.type.startsWith('image/'));
      if (!files.length) return;
      if (images.length + uploading + files.length > MAX_IMAGES) { sd.alert(`이미지는 댓글당 ${MAX_IMAGES}개까지 첨부할 수 있습니다.`); return; }
      for (const f of files) {
        uploading++; renderStrip();
        try {
          const fd = new FormData();
          fd.append('file', f, f.name || 'paste.png');
          const r = await sd.postForm('/File/UploadImage', fd);
          images.push(r.url);
        } catch (err) { sd.fail(err); }
        finally { uploading--; renderStrip(); }
      }
    };
    if (form) {
      form.querySelector('textarea').addEventListener('paste', e => {
        const dt = e.clipboardData;
        const files = [...(dt?.files || [])].filter(f => f.type.startsWith('image/'));
        // 엑셀 셀 복사처럼 텍스트가 함께 있으면 텍스트 붙여넣기 우선
        if (!files.length || dt.types.includes('text/plain')) return;
        e.preventDefault();
        upload(files);
      });
      form.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); form.classList.add('dragover'); } });
      form.addEventListener('dragleave', () => form.classList.remove('dragover'));
      form.addEventListener('drop', e => {
        form.classList.remove('dragover');
        const files = [...(e.dataTransfer?.files || [])];
        if (!files.length) return;
        e.preventDefault();
        upload(files);
      });
      form.querySelector('[data-c-file]').addEventListener('change', e => { upload([...e.target.files]); e.target.value = ''; });
      strip.addEventListener('click', e => {
        const b = e.target.closest('[data-c-remove]');
        if (b) { images.splice(+b.dataset.cRemove, 1); renderStrip(); }
      });
    }

    box.addEventListener('submit', async e => {
      e.preventDefault();
      const ta = box.querySelector('textarea');
      if (uploading) { sd.toast('이미지 업로드가 끝난 뒤 등록하세요.'); return; }
      if (!ta.value.trim() && !images.length) { ta.focus(); return; }
      try {
        await sd.post('/Comment/Save', { boardType: box.dataset.board, refNo: +box.dataset.ref, content: ta.value, images });
        sd.toast('댓글이 등록되었습니다.');
        await reload();
      } catch (err) { sd.fail(err); }
    });
    box.addEventListener('click', async e => {
      const del = e.target.closest('[data-del-comment]');
      if (!del) return;
      if (!await sd.confirm('댓글을 삭제하시겠습니까?', { danger: true, okText: '삭제' })) return;
      try {
        await sd.postForm('/Comment/Delete', { commentNo: del.dataset.delComment });
        await reload();
      } catch (err) { sd.fail(err); }
    });
  };

  window.sd = sd;
})();
