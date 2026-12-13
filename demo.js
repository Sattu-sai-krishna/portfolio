(() => {
  const form = document.querySelector('#college-chat');
  const question = form.elements.question;
  const submit = form.querySelector('[type=submit]');
  const cancel = document.querySelector('#cancel-query');
  const reply = document.querySelector('#reply');
  const api = 'https://college-ai-assistant-gh1z.onrender.com';
  let pending;
  for (const button of form.querySelectorAll('.examples button')) {
    button.onclick = () => {
      if (pending) return;
      question.value = button.textContent;
      question.focus();
    };
  }
  cancel.onclick = () => pending?.abort();
  form.onsubmit = async event => {
    event.preventDefault();
    if (pending) return;
    const query = question.value.trim();
    if (query.length < 2) {
      reply.textContent = 'Enter a question first.';
      return;
    }
    pending = new AbortController();
    let expired = false;
    const timer = setTimeout(() => { expired = true; pending.abort(); }, 120000);
    const slow = setTimeout(() => {
      reply.textContent = 'Still waiting for the server. The first request can take a minute.';
    }, 6000);
    submit.disabled = question.readOnly = true;
    cancel.hidden = false;
    reply.textContent = 'Looking for relevant college information…';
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
      reply.textContent = data.answer.trim();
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
      submit.disabled = question.readOnly = false;
    }
  };
})();
