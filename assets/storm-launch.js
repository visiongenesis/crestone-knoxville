/* Keep the mascot launcher, canned FAQ search and original chat together. */
(() => {
  const guide = document.querySelector('#guide');
  const launcher = document.querySelector('.guidebtn[data-chat-open]');
  const mascot = launcher?.querySelector('img');

  const viewer = document.querySelector('#sr');
  if (viewer && new URLSearchParams(location.search).get('t')) {
    for (const section of document.querySelectorAll('[data-storm-overview]')) section.hidden = true;
    viewer.hidden = false;
    document.body.classList.add('storm-token-report');
  }

  if (!guide || !launcher) return;

  function decorateChat() {
    const panel = document.querySelector('#chat-panel');
    if (!panel) return;
    observer.disconnect();

    const head = panel.querySelector('.chat-head');
    if (mascot) {
      const picture = mascot.cloneNode();
      picture.className = 'storm-chat-mascot';
      picture.alt = '';
      head.prepend(picture);
    }

    const jump = document.createElement('div');
    jump.className = 'storm-chat-shortcuts';

    const faq = document.createElement('button');
    faq.type = 'button';
    faq.textContent = 'Search common questions';
    faq.addEventListener('click', () => {
      head.querySelector('.chat-x').click();
      guide.showModal();
      guide.querySelector('.dialog-body').scrollTop = 0;
      guide.querySelector('#lookup').focus();
    });

    const call = document.createElement('a');
    call.href = document.querySelector('#chat').dataset.tel;
    call.textContent = 'Call (865) 567-0233';
    jump.append(faq, call);
    head.after(jump);
  }

  const observer = new MutationObserver(decorateChat);
  observer.observe(document.body, {childList: true});
  decorateChat();

  guide.addEventListener('close', () => {
    if (!guide.open && document.activeElement === document.body) launcher.focus({preventScroll: true});
  });
})();
