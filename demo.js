(() => {
  const form = document.querySelector('#college-chat');
  const question = form.elements.question;
  const submit = form.querySelector('[type=submit]');
  const cancel = document.querySelector('#cancel-query');
  const panel = document.querySelector('#demo');
  const launch = document.querySelector('#launch');
  const thread = document.querySelector('#thread');
  const messages = document.querySelector('#messages');
  function openChat() {
    if (panel.open) return;
    panel.showModal();
    if (matchMedia('(pointer:fine)').matches) question.focus();
  }
  launch.onclick = openChat;
  document.querySelector('#dismiss').onclick = () => panel.close();
  panel.onclick = event => { if (event.target === panel) panel.close(); };
  panel.onclose = () => {
    if (location.hash === '#demo') history.replaceState(null, '', location.pathname + location.search);
    if (!document.querySelector('dialog[open]')) launch.focus({preventScroll:true});
  };
  function syncChat() {
    if (location.hash === '#demo') openChat();
    else if (panel.open) panel.close();
  }
  addEventListener('hashchange', syncChat);
  syncChat();
  question.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  };
  question.oninput = () => {
    question.style.height = 'auto';
    question.style.height = question.scrollHeight + 'px';
  };
  function bubble(kind, text) {
    const item = document.createElement('div');
    item.className = kind;
    item.textContent = text;
    messages.append(item);
    return item;
  }
  function formatAnswer(text) {
    return text.replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)]+\)/g, '$1')
      .replace(/^\s*#{1,6}\s+/gm, '').replace(/\*\*|__/g, '')
      .split('\n').map(line => {
        if (/^[\s|:-]*---[\s|:-]*$/.test(line)) return '';
        if (line.trim().startsWith('|')) return line.split('|').map(x => x.trim()).filter(Boolean).join('  ·  ');
        return line.replace(/^\s*[-*] /, '• ');
      }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const api = 'https://college-ai-assistant-gh1z.onrender.com';
  let pending;
  for (const button of form.querySelectorAll('.examples button')) {
    button.onclick = () => {
      if (pending) return;
      question.value = button.textContent;
      form.requestSubmit();
    };
  }
  cancel.onclick = () => pending?.abort();
  form.onsubmit = async event => {
    event.preventDefault();
    if (pending) return;
    const query = question.value.trim();
    if (query.length < 2) {
      question.focus();
      return;
    }
    form.querySelector('.examples').hidden = true;
    form.querySelector('.welcome').hidden = true;
    form.querySelector('details').open = false;
    bubble('mine', query);
    const reply = bubble('answer', '');
    question.value = '';
    question.oninput();
    pending = new AbortController();
    let expired = false;
    const timer = setTimeout(() => { expired = true; pending.abort(); }, 120000);
    const slow = setTimeout(() => {
      reply.textContent = 'Still waiting for the server. The first request can take a minute.';
    }, 6000);
    submit.disabled = question.readOnly = true;
    cancel.hidden = false;
    reply.textContent = 'Looking for relevant college information…';
    thread.scrollTop = thread.scrollHeight;
    submit.hidden = true;
    try {
      const options = {
        method: 'POST', signal: pending.signal,
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({question: query})
      };
      let response = await fetch(api + '/agent/ask', options);
      if (response.status === 404) response = await fetch(api + '/ask', options);
      if (response.status === 429) {
        reply.textContent = 'Too many requests. Please try again in a minute.';
        return;
      }
      if (!response.ok) throw Error('Unavailable');
      const data = await response.json();
      if (typeof data.answer !== 'string' || !data.answer.trim()) throw Error('Empty response');
      reply.textContent = formatAnswer(data.answer);
      if (Number.isInteger(data.sources_count) && data.sources_count > 0) {
        const note = document.createElement('small');
        note.textContent = 'Retrieved passages: ' + data.sources_count +
          (data.searched_web ? ' · Web search used' : '');
        reply.append(note);
      }
    } catch {
      reply.textContent = pending.signal.aborted && !expired
        ? 'Request cancelled.' : 'The assistant is unavailable right now. Please try again later.';
    } finally {
      clearTimeout(timer);
      clearTimeout(slow);
      pending = null;
      cancel.hidden = true;
      submit.hidden = false;
      thread.scrollTop = reply.offsetTop - 65;
      submit.disabled = question.readOnly = false;
    }
  };
})();
