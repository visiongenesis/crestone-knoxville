(() => {
  'use strict';

  const dialog = document.getElementById('request');
  const get = selector => dialog.querySelector(selector);
  const compose = get('#compose');
  const controls = [...dialog.querySelectorAll('[data-intake-mode]')];
  const submit = get('button[type="submit"]');
  const fields = get('#intake-web-fields');
  const status = get('#intake-status');
  const reason = get('#reason');
  const first = get('#first');
  const town = get('#town');
  const address = get('#intake-f-addr');
  const reviewAddress = get('#review-address');
  const formFields = ['first_name', 'last_name', 'email', 'phone', 'address', 'consent_contact'];
  let pending = false;
  let received = false;
  let returnTo = null;

  // One page only. Never copy URL text into the packet. Keep this registry in sync with intake.
  function campaign() {
    if (typeof URLSearchParams !== 'function' || location.search.length > 2048) return;
    const query = new URLSearchParams(location.search);
    const keys = [...query.keys()].filter(k => /^utm_/i.test(k));
    if (keys.some(k => !['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].includes(k) ||
        query.getAll(k).length !== 1)) return;
    const tag = query.get('utm_campaign');
    if (keys.length === 1 && ['fox_brook', 'quick_quote_farragut', 'quick_quote_west_knoxville',
        'quick_quote_tellico_village', 'quick_quote_sevier'].includes(tag)) return { utm_campaign: tag };
    const source = query.get('utm_source'), content = query.get('utm_content');
    if (tag === 'fox_brook' && source === 'postcard' && query.get('utm_medium') === 'print' && content === null)
      return { utm_source: 'postcard', utm_medium: 'print', utm_campaign: 'fox_brook' };
    if (tag !== 'tn_roof_inspection' || !['facebook', 'instagram'].includes(source) ||
        query.get('utm_medium') !== 'organic_social' || ![null, 'am', 'pm'].includes(content)) return;
    const tags = { utm_source: source, utm_medium: 'organic_social', utm_campaign: tag };
    if (content) tags.utm_content = content;
    return tags;
  }

  // Never derive campaign permission from contact consent or the text draft.
  function requestContext(host, route) {
    // Optional, separate from required contact consent. Never pass it into a text draft.
    const tags = campaign();
    let choice, requestKey;
    if (tags) {
      const line = document.createElement('div'), label = document.createElement('label');
      line.className = route === 'main' ? 'field field--wide field--check' : 'confirm';
      choice = document.createElement('input');
      choice.type = 'checkbox';
      choice.autocomplete = 'off';
      choice.id = label.htmlFor = 'campaign-' + route;
      label.textContent = 'Optional: include this link’s campaign code with my request so Crestone can measure which links work.';
      line.append(choice, label);
      host.append(line);
    }

    function addContext(data) {
      for (const k of [...data.keys()]) {
        if (/^(?:(?:first_)?utm_|gclid|fbclid|msclkid|campaign$|request_key|entry_route|campaign_opt_in)/i.test(k)) data.delete(k);
      }
      try { requestKey ||= 'q' + crypto.randomUUID().replace(/-/g, ''); } catch { return; }
      if (!choice?.checked || !host.contains(choice) || choice.disabled) return;
      if (tags.utm_source === 'postcard' && location.pathname === '/free-roof-inspection/')
        data.set('campaign', 'Fox Brook | postcard | print');
      data.set('campaign_opt_in', 'yes');
      data.set('entry_route', route);
      data.set('request_key', requestKey);
      for (const [k, value] of Object.entries(tags)) data.set(k, value);
    }

    function acknowledge(data) {
      // Transport success only. Keep the request key out of analytics.
      if (!requestKey || !['Inspection', 'Roof review', 'Leak or repair', 'Replacement', 'Storm damage',
          'Second opinion', 'Commercial property'].includes(data.get('reason'))) return;
      document.dispatchEvent(new CustomEvent('crestone:intake-ok', { detail: { route, key: requestKey } }));
    }

    return {
      addContext, acknowledge,
      reopen(completed) {
        if (choice) choice.checked = false;
        if (completed) requestKey = null;
      }
    };
  }
  window.crestoneRequestContext = requestContext;
  const attribution = requestContext(fields, 'main');

  function showStatus(message, outcome) {
    status.textContent = message;
    status.dataset.outcome = outcome;
    status.hidden = !message;
  }

  function clearValidation() {
    for (const name of formFields) {
      const field = compose.elements[name];
      field.removeAttribute('aria-invalid');
      document.getElementById(field.getAttribute('aria-describedby')).hidden = true;
    }
    first.setCustomValidity('');
  }

  function updateSecondOpinionHint() {
    if (reason.value !== 'Second opinion') return;
    const firstStep = dialog.dataset.intake === 'web' ? 'Send these details first.' : 'Text us first.';
    get('#routing').textContent = firstStep +
      ' We’ll arrange a private way to share your estimate and confirm the timing. Leave account and payment details out of this message.';
  }

  reason.addEventListener('change', updateSecondOpinionHint);

  function choose(mode) {
    const web = mode === 'web';
    if (!get('#draft').hidden) get('#revise').click();

    if (web && !address.value.trim() && reason.value === 'Roof review') {
      address.value = reviewAddress.value;
    }
    if (!web && !reviewAddress.value.trim() && reason.value === 'Roof review') {
      reviewAddress.value = address.value;
    }

    dialog.dataset.intake = mode;
    updateSecondOpinionHint();
    fields.hidden = fields.disabled = !web;
    town.disabled = web;
    compose.noValidate = web;
    get('#intake-help').textContent = web
      ? 'Send your request and we’ll follow up to confirm the next step.'
      : 'You’ll see your text before you send it to Crestone.';
    get('#intake-submit-label').textContent = web ? 'Send request' : 'Review message';
    for (const control of controls) {
      control.setAttribute('aria-pressed', String(control.dataset.intakeMode === mode));
    }
    clearValidation();
    showStatus('', '');
  }

  for (const control of controls) {
    control.addEventListener('click', () => {
      choose(control.dataset.intakeMode);
      control.focus();
    });
  }

  function startRequest() {
    if (pending) return;
    attribution.reopen(received);
    if (received) {
      // Reset the completed submission without discarding this opener's reason.
      const nextReason = reason.value;
      compose.reset();
      reason.value = nextReason;
      reason.dispatchEvent(new Event('change'));
      received = false;
    }
    get('.intake-channel').hidden = false;
    get('#intake-help').hidden = false;
    choose('web');
  }

  document.addEventListener('click', event => {
    const opener = event.target.closest('[data-request]');
    if (opener && dialog.open) startRequest();
  });

  function openBook(opener) {
    if (!document.getElementById('book') || dialog.open) return false;
    returnTo = opener;
    reason.value = 'Inspection';
    reason.dispatchEvent(new Event('change'));
    compose.hidden = false;
    dialog.showModal();
    startRequest();
    get('.dialog-body').scrollTop = 0;
    return true;
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href="#book"]');
    if (!link) return;
    const label = link.getAttribute('aria-label') || link.textContent;
    if (link.dataset.ev !== 'cta_click' && !/\b(?:book|schedule|request|inspection|form)\b/i.test(label)) return;
    if (openBook(link)) event.preventDefault();
  });

  dialog.addEventListener('close', () => {
    returnTo?.focus({ preventScroll: true });
    returnTo = null;
  });

  // The old direct booking URL still opens the request on navigation.
  if (location.hash === '#book') openBook(null);

  function validate() {
    let firstError;
    for (const name of formFields) {
      const field = compose.elements[name];
      let bad = field.type === 'checkbox' ? !field.checked : !field.value.trim();
      if (name === 'email' && !bad) bad = !field.validity.valid;
      if (name === 'phone' && !bad) {
        bad = !/^(?:1)?\d{10}$/.test(field.value.replace(/\D/g, ''));
      }
      document.getElementById(field.getAttribute('aria-describedby')).hidden = !bad;
      field.setAttribute('aria-invalid', String(bad));
      if (bad && !firstError) firstError = field;
    }
    firstError?.focus();
    return !firstError;
  }

  compose.addEventListener('submit', async event => {
    if (dialog.dataset.intake !== 'web') return;

    event.preventDefault();
    // The legacy handler on this form composes the SMS draft.
    event.stopImmediatePropagation();
    if (pending || received || compose.elements.company_url.value) return;
    showStatus('', '');
    if (!validate()) return;

    const firstName = first.value.trim();
    const phone = compose.elements.phone.value.trim();
    const data = new FormData(compose);
    data.set('name', firstName + ' ' + compose.elements.last_name.value.trim());
    data.set('consent_text', 'yes');
    data.set('consent_call', 'yes');
    data.set('reason', reason.value);
    data.set('page', location.pathname);
    const district = town.value.trim();
    if (district) data.set('town_or_zip', district);
    const notes = get('#notes').value.trim();
    if (notes) data.set('notes', notes);
    if (!get('#review-preferences').hidden) {
      data.set('review_format', get('#review-format').value);
      const time = get('#review-time').value.trim();
      if (time) data.set('review_time', time);
    }

    attribution.addContext(data);
    pending = submit.disabled = true;
    for (const control of controls) control.disabled = true;
    compose.setAttribute('aria-busy', 'true');
    get('#intake-submit-label').textContent = 'Sending…';

    try {
      const response = await fetch(compose.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: data
      });
      if (!response.ok) throw new Error('Request was rejected');
    } catch {
      showStatus('That didn’t go through. Try again or call or text (865) 567-0233.', 'error');
      if (dialog.open) status.focus();
      return;
    } finally {
      pending = submit.disabled = false;
      for (const control of controls) control.disabled = false;
      compose.removeAttribute('aria-busy');
      get('#intake-submit-label').textContent = 'Send request';
    }

    received = true;
    compose.hidden = true;
    get('#routing').hidden = true;
    get('.intake-channel').hidden = true;
    get('#intake-help').hidden = true;
    get('#requesttitle').textContent = 'Request received';
    showStatus(`Got it, ${firstName}. We’ll follow up at ${phone} to confirm the next step. For an active leak, please call us now.`, 'success');
    if (dialog.open) status.focus();
    attribution.acknowledge(data);
    (window.dataLayer ||= []).push({ event: 'form_submit', form: 'main' });
  }, { capture: true });
})();
