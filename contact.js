(() => {
  const endpoint = 'https://script.google.com/macros/s/AKfycbwQ3JPcDP5QKdahIivpVNaDK7S_zWQ1lCY89k6Kng8LpbyYZL2iE3_VIxDuUeXNZZ_E/exec';
  const form = document.querySelector('.form');
  const status = form.querySelector('[role=status]');
  const button = form.querySelector('button');
  const fileInput = form.querySelector('[name=attachment]');
  let pending = '';
  let timer;
  let finished = false;

  form.addEventListener('input', () => {
    if (!finished) return;
    finished = false;
    button.disabled = false;
    button.textContent = '보내기';
    status.textContent = '';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    const file = fileInput.files[0];
    if (file && file.size > 2 * 1024 * 1024) {
      status.textContent = '첨부파일은 2MB 이하로 선택해 주세요.';
      return;
    }
    button.disabled = true;
    status.textContent = '문의를 보내고 있습니다. 잠시만 기다려 주세요.';
    try {
      const data = new FormData(form);
      data.delete('attachment');
      data.set('consent', 'yes');
      if (file) {
        const encoded = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = () => reject(new Error('첨부파일을 읽을 수 없습니다.'));
          reader.readAsDataURL(file);
        });
        data.set('fileName', file.name);
        data.set('fileData', encoded);
      }
      pending = crypto.randomUUID();
      data.set('requestId', pending);
      const post = document.createElement('form');
      post.method = 'POST'; post.action = endpoint; post.target = 'contact-response'; post.hidden = true;
      for (const [key, value] of data.entries()) {
        const input = document.createElement('input'); input.name = key; input.value = value; post.appendChild(input);
      }
      document.body.appendChild(post); post.submit(); post.remove();
      timer = setTimeout(() => {
        pending = ''; button.disabled = false;
        status.textContent = '접수 확인이 지연되고 있습니다. 중복 문의를 피하려면 잠시 후 다시 확인해 주세요.';
      }, 45000);
    } catch (error) {
      pending = ''; button.disabled = false; status.textContent = error.message || '전송을 시작하지 못했습니다.';
    }
  });

  window.addEventListener('message', event => {
    let host;
    try { host = new URL(event.origin).hostname; } catch { return; }
    if (!(host === 'script.googleusercontent.com' || host.endsWith('.googleusercontent.com'))) return;
    if (!pending || !event.data || event.data.requestId !== pending || typeof event.data.ok !== 'boolean') return;
    clearTimeout(timer); pending = ''; button.disabled = false;
    if (event.data.ok) {
      form.reset(); finished = true; button.disabled = true;
      if (event.data.mailSent === true) {
        button.textContent = '전송 완료';
        status.textContent = '문의가 접수되고 알림 메일이 발송되었습니다. 감사합니다.';
      } else {
        button.textContent = '접수 완료';
        status.textContent = '문의는 접수되었으나 알림 메일 발송을 확인하지 못했습니다.';
      }
    } else status.textContent = event.data.message || '문의를 접수하지 못했습니다. 다시 시도해 주세요.';
  });
})();
