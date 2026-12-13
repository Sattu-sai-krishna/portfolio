(() => {
  const form = document.querySelector('#college-chat');
  const question = form.elements.question;
  const submit = form.querySelector('[type=submit]');
  const cancel = document.querySelector('#cancel-query');
  const panel = document.querySelector('#demo');
  const launch = document.querySelector('#launch');
  const thread = document.querySelector('#thread');
  const profileBtn = form.querySelector('#profile-mode');
  const campusBtn = form.querySelector('#campus-mode');
  const privacy = form.querySelector('#privacy');
  const campusNotice = privacy.textContent;
  let profile, view, messages, pending, previous = '';
  function selectMode(isProfile) {
    if (pending || profile === isProfile) return;
    profile = isProfile;
    profileBtn.setAttribute('aria-pressed', String(profile));
    campusBtn.setAttribute('aria-pressed', String(!profile));
    form.querySelector('#campus-view').hidden = profile;
    form.querySelector('#profile-view').hidden = !profile;
    view = form.querySelector(profile ? '#profile-view' : '#campus-view');
    messages = view.querySelector('.chat-log');
    form.querySelector('#demo-title').textContent = profile ? 'Ask about Sai' : 'Campus Search';
    form.querySelector('.chat-top small').textContent = profile ? 'AI assistant · Résumé & GitHub' : 'Thangavelu Engineering College';
    privacy.textContent = profile ? 'AI answers can be wrong. Your question and previous question may go to Groq or Gemini. Leave out private details.' : campusNotice;
    question.placeholder = profile ? 'Ask about Sai’s experience…' : 'Ask about the college…';
    question.value = '';
    question.oninput?.();
    thread.scrollTop = messages.children.length ? thread.scrollHeight : 0;
  }
  profileBtn.onclick = () => selectMode(true);
  campusBtn.onclick = () => selectMode(false);
  function openChat(isProfile) {
    if (profile !== isProfile && !pending) selectMode(isProfile);
    if (!panel.open) panel.showModal();
    if (matchMedia('(pointer:fine)').matches) question.focus();
    thread.scrollTop = messages.children.length ? thread.scrollHeight : 0;
  }
  launch.onclick = () => openChat(true);
  document.querySelector('#dismiss').onclick = () => panel.close();
  panel.onclick = event => { if (event.target === panel) panel.close(); };
  panel.onclose = () => {
    if (['#demo','#ask'].includes(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (!document.querySelector('dialog[open]')) launch.focus({preventScroll:true});
  };
  function syncChat() {
    if (['#demo','#ask'].includes(location.hash)) openChat(location.hash === '#ask');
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
  function addLinks(reply, text) {
    const links = document.createElement('div');
    links.className = 'references';
    const add = (name, href) => {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = name + ' ↗';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      links.append(link);
    };
    add('Résumé', document.querySelector('a.resume').href);
    const github = 'https://github.com/Sattu-sai-krishna';
    if (/copilot|college ai|faiss|\brag\b/i.test(text)) add('Copilot', github + '/college-ai-assistant');
    if (/fifa|random forest/i.test(text)) add('FIFA', github + '/fifa_static_model');
    if (/jarvis/i.test(text)) add('JARVIS', github + '/jarvis');
    if (links.children.length === 1) add('GitHub', github);
    add('Contact', '#contact');
    reply.append(links);
  }
  async function streamProfile(options, reply, query, slow) {
    options.body = JSON.stringify({question: query, previous_question: previous});
    const res = await fetch(api + '/portfolio/ask', options);
    if (!res.ok) throw Error('Unavailable');
    clearTimeout(slow);
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '', answer = '', complete = false;
    const output = document.createElement('p');
    reply.replaceChildren(output);
    reply.classList.add('streaming');
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.error) throw Error('Unavailable');
        if (event.done) complete = true;
        if (event.text) answer += event.text;
      }
      const follow = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 50;
      output.textContent = formatAnswer(answer);
      if (follow) thread.scrollTop = thread.scrollHeight;
    }
    if (!complete || !answer.trim()) throw Error('Incomplete');
    previous = query;
    const lines = formatAnswer(answer).split('\n').filter(line => line.trim());
    reply.replaceChildren();
    let list;
    for (const line of lines) {
      const bullet = /^\s*(?:•|\d+\.)\s+/;
      const item = document.createElement(bullet.test(line) ? 'li' : 'p');
      item.textContent = line.replace(bullet, '');
      const label = item.textContent.match(/^([^:]{2,42}):\s+(.+)$/);
      if (label) {
        const title = document.createElement('strong');
        title.textContent = label[1];
        item.replaceChildren(title, ' — ' + label[2]);
      }
      if (item.tagName === 'LI') {
        if (!list) { list = document.createElement('ul'); reply.append(list); }
        list.append(item);
      } else { list = null; reply.append(item); }
    }
    addLinks(reply, answer);
  }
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
    view.querySelector('.examples').hidden = true;
    view.querySelector('.welcome').hidden = true;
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
    profileBtn.disabled = campusBtn.disabled = submit.disabled = question.readOnly = true;
    cancel.hidden = false;
    reply.textContent = profile ? 'Checking Sai’s résumé and projects…' : 'Looking for relevant college information…';
    thread.scrollTop = thread.scrollHeight;
    submit.hidden = true;
    try {
      const options = {
        method: 'POST', signal: pending.signal,
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({question: query})
      };
      if (profile) return await streamProfile(options, reply, query, slow);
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
      if (profile) addLinks(reply, query);
    } finally {
      reply.classList.remove('streaming');
      profileBtn.disabled = campusBtn.disabled = false;
      clearTimeout(timer);
      clearTimeout(slow);
      pending = null;
      cancel.hidden = true;
      submit.hidden = false;
      if (!profile || reply.offsetHeight < thread.clientHeight) thread.scrollTop = thread.scrollHeight;
      submit.disabled = question.readOnly = false;
    }
  };
})();
