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
  let sentReason, unseen = '';
  let closedDuringSend = false;

  // Switch on only after a verified calendar write and read-back on the production service.
  const outlookEnabled = false;
  // The date and time are Eastern wall-clock values supplied by the booking service.
  const street = get('label[for="intake-f-addr"]');
  if (street) street.textContent = 'Street address, city and ZIP code';
  const booking = document.createElement('section');
  booking.id = 'inspection-booking';
  booking.innerHTML = `<h3>Your free roof inspection</h3>
    <p class="booking-note">One hour · Monday–Friday · Eastern time</p>
    <div class="booking-options" role="group" aria-label="How would you like to arrange your inspection?">
      <label><input type="radio" name="inspection_method" value="book" checked> Choose a time</label>
      <label><input type="radio" name="inspection_method" value="call"> Have us call instead</label>
    </div>
    <div class="booking-picker"><label for="booking-date">Preferred date</label><select id="booking-date"><option value="">Choose a date</option></select>
    <label for="booking-time">Preferred start time</label><select id="booking-time" disabled><option value="">Choose a time</option></select>
    <p class="booking-message" role="status" aria-live="polite"></p></div>
    <p class="booking-note">You don’t need to be home. We’ll contact you if severe weather or an access issue affects your inspection.</p>`;
  first.closest('label').before(booking);
  if (outlookEnabled) {
    booking.querySelector('[for="booking-date"]').textContent = 'Available date';
    booking.querySelector('[for="booking-time"]').textContent = 'Available start time';
  }
  const bookingStyle = document.createElement('style');
  bookingStyle.textContent = `#request #inspection-booking{margin:16px 0;padding:16px;border:1px solid var(--rule,#d9d1c5);border-radius:8px;background:#f8f5ef}#request #inspection-booking[hidden],#request .booking-picker[hidden]{display:none}#request #inspection-booking h3{font-size:1.1rem;margin:0 0 4px}#request .booking-note{font-size:.875rem;line-height:1.45;margin:5px 0 12px}#request .booking-options{display:flex;flex-wrap:wrap;gap:8px 18px;margin:12px 0}#request .booking-options label{display:flex;align-items:center;gap:7px;font-size:.9rem}#request .booking-options input{width:20px;height:20px;min-height:0;accent-color:var(--deep)}#request .booking-picker{display:grid;gap:6px}#request .booking-picker label{font-weight:600;font-size:.9rem}#request .booking-picker select{width:100%;min-height:44px;margin-bottom:6px;border:1px solid #91887d;border-radius:7px;padding:7px 9px;background:white;font:inherit;font-size:1rem;color:inherit}#request .booking-message{font-size:.875rem;margin:0 0 8px}#request .booking-message:empty{display:none}`;
  document.head.append(bookingStyle);
  const dateSelect = booking.querySelector('#booking-date');
  const timeSelect = booking.querySelector('#booking-time');
  const picker = booking.querySelector('.booking-picker');
  const bookingMessage = booking.querySelector('.booking-message');
  let available = [], loadVersion = 0, loaded = false, bookingKey, bookingFingerprint;
  const method = () => booking.querySelector('input[name="inspection_method"]:checked').value;
  const bookingActive = () => dialog.open && !compose.hidden && dialog.dataset.intake === 'web' && reason.value === 'Inspection';
  const bookingSelected = () => bookingActive() && method() === 'book';
  function formatDate(day) {
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'));
  }
  function formatTime(slot) {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date('2000-01-01T' + slot.slice(11) + ':00Z'));
  }
  function renderTimes() {
    timeSelect.replaceChildren(new Option('Choose a time', ''));
    for (const slot of available.filter(value => value.slice(0, 10) === dateSelect.value)) timeSelect.add(new Option(formatTime(slot), slot));
    timeSelect.disabled = !dateSelect.value;
  }
  function preferredTimes() {
    const now = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).format(new Date()).replace(' ', 'T');
    const start = Date.parse([now.slice(0,10),'2027-01-04'].sort()[1] + 'T12:00:00Z');
    const options = [];
    for (let i=0; i<28; i++) {
      const date = new Date(start + i*86400000);
      if ([0,6].includes(date.getUTCDay())) continue;
      for (let minutes=600; minutes<=900; minutes+=30) {
        const slot = date.toISOString().slice(0,10) + 'T' + Math.floor(minutes/60) + (minutes%60 ? ':30' : ':00');
        if (slot > now) options.push(slot);
      }
    }
    return options;
  }
  async function loadSlots() {
    const version = ++loadVersion;
    loaded = false; available = [];
    dateSelect.replaceChildren(new Option('Choose a date', ''));
    dateSelect.disabled = true; renderTimes();
    bookingMessage.textContent = 'Checking available appointments…';
    try {
      let result;
      if (outlookEnabled) {
        const response = await fetch('/api/inspection-booking', { headers: { Accept: 'application/json' }, cache: 'no-store' });
        if (!response.ok) throw new Error('unavailable');
        result = await response.json();
      } else result = {slots:preferredTimes()};
      if (!Array.isArray(result.slots)) throw new Error('invalid');
      if (version !== loadVersion || !bookingSelected()) return;
      available = [...new Set(result.slots.filter(v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T(?:10|11|12|13|14|15):(?:00|30)$/.test(v) && !v.endsWith('T15:30') && ![0, 6].includes(new Date(v.slice(0, 10) + 'T12:00:00Z').getUTCDay())))].sort();
      for (const day of [...new Set(available.map(v => v.slice(0, 10)))]) dateSelect.add(new Option(formatDate(day), day));
      dateSelect.disabled = !available.length;
      loaded = true;
      bookingMessage.textContent = available.length ? (outlookEnabled ? '' : 'We’ll contact you to confirm your time.') : 'No appointments are available online right now. Choose “Have us call instead” or call (865) 567-0233.';
    } catch {
      if (version !== loadVersion || !bookingSelected()) return;
      bookingMessage.textContent = 'Appointments are unavailable online right now. Choose “Have us call instead” or call (865) 567-0233.';
    }
  }
  function syncBooking(reset = false) {
    booking.hidden = !bookingActive();
    if (reason.value === 'Inspection') {
      get('#review-preferences').hidden = dialog.dataset.intake === 'web';
      if (dialog.open && !compose.hidden) {
        get('#routing').hidden = dialog.dataset.intake === 'web';
        if (!get('#routing').hidden) get('#routing').textContent = 'We’ll confirm a visit with you before scheduling.';
      }
    }
    if (reset) {
      ++loadVersion; loaded = false; available = [];
      booking.querySelector('input[value="book"]').checked = true;
      bookingKey = bookingFingerprint = null;
    }
    picker.hidden = !bookingSelected();
    if (!bookingSelected()) ++loadVersion;
    else if (!loaded) loadSlots();
    if (dialog.dataset.intake === 'web') {
      get('#intake-submit-label').textContent = bookingSelected() && outlookEnabled ? 'Book inspection' : 'Send request';
      get('#intake-help').textContent = (bookingSelected() ? (outlookEnabled ? 'Book an available time below.' : 'Request a time that works for you.') : 'We’ll follow up to confirm the next step.') + ' Closing clears your draft.';
      if (town.value.trim()) get('#intake-help').append(' Your town or ZIP from the text draft is included. Choose Text message to edit or clear it.');
    }
  }
  dateSelect.addEventListener('change', renderTimes);
  booking.addEventListener('change', event => {
    if (event.target.name === 'inspection_method') syncBooking();
  });
  reason.addEventListener('change', () => syncBooking(true));

  // Never reuse an abandoned web request or a prepared SMS in a new dialog.
  function clearDraft() {
    const selected = reason.value;
    compose.reset();
    syncBooking(true);
    reason.value = selected;
    get('#draft').hidden = true;
    get('#msg').textContent = '';
    get('#sendtext').removeAttribute('href');
    clearValidation();
    // A pending request keeps its opaque key until its one acknowledgment.
    attribution.reopen(!pending);
  }

  // main.js prepares the clicked opener first. Keep a pending request distinct.
  function focusStatus() {
    if (!dialog.open) return;
    status.focus({ preventScroll: true });
    const body = get('.dialog-body');
    dialog.scrollTop = 0;
    body.scrollTop = body.scrollHeight;
  }

  function deliveryView(title, message, outcome) {
    compose.hidden = get('#routing').hidden = true;
    get('.intake-channel').hidden = get('#intake-help').hidden = true;
    get('#requesttitle').textContent = title;
    showStatus(message, outcome);
    focusStatus();
  }

  function sendingView() {
    deliveryView('Sending your request', 'Please wait for confirmation. Closing this window will not cancel the request.', 'pending');
  }

  function restoreReason() {
    if (reason.value !== sentReason) {
      reason.value = sentReason;
      reason.dispatchEvent(new Event('change'));
    }
  }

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
    if (tag === 'knoxville30' && source === 'facebook' && query.get('utm_medium') === 'paid_social' &&
        ['hail', 'repair', 'snow'].includes(content))
      return { utm_source: source, utm_medium: 'paid_social', utm_campaign: tag, utm_content: content };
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
    if (reason.value === 'Leak or repair') {
      const call = document.createElement('a');
      call.href = 'tel:+18655670233';
      call.textContent = 'Call (865) 567-0233 first.';
      get('#routing').replaceChildren('Water coming in now? ', call);
      return;
    }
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
      ? 'We’ll follow up to confirm the next step. Closing clears your draft.'
      : 'You’ll see your text before you send it to Crestone.';
    if (web && town.value.trim()) {
      get('#intake-help').append(' Your town or ZIP from the text draft is included. Choose Text message to edit or clear it.');
    }
    get('#intake-submit-label').textContent = web ? 'Send request' : 'Review message';
    for (const control of controls) {
      control.setAttribute('aria-pressed', String(control.dataset.intakeMode === mode));
    }
    clearValidation();
    showStatus('', '');
    syncBooking(true);
  }

  for (const control of controls) {
    control.addEventListener('click', () => {
      choose(control.dataset.intakeMode);
      control.focus();
    });
  }

  function startRequest() {
    // The browser can dispatch close after a second opener has already run.
    clearDraft();
    if (pending) {
      closedDuringSend = true;
      restoreReason();
      sendingView();
      return;
    }
    if (unseen === 'success' || unseen?.kind === 'booking') {
      const previous = unseen;
      unseen = '';
      deliveryView(previous.kind === 'booking' ? 'Inspection booked' : 'Previous request received', previous.kind === 'booking' ? previous.message : 'We’ll follow up to confirm the next step. No need to resend. For a different request, close and reopen this form.', 'success');
      return;
    }
    const previousError = unseen;
    unseen = '';
    received = false;
    compose.hidden = false;
    get('.intake-channel').hidden = false;
    get('#intake-help').hidden = false;
    choose('web');
    if (previousError) {
      showStatus(previousError, 'error');
      focusStatus();
    }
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
    if (status.hidden) get('.dialog-body').scrollTop = 0;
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
    if (dialog.open) return;
    if (pending) closedDuringSend = true;
    clearDraft();
    returnTo?.focus({ preventScroll: true });
    returnTo = null;
  });

  window.addEventListener('pagehide', () => {
    if (dialog.open) dialog.close();
    if (pending) closedDuringSend = true;
    clearDraft();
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
    if (bookingSelected() && !timeSelect.value) {
      bookingMessage.textContent = 'Please choose a date and time, or choose “Have us call instead”.';
      (dateSelect.value ? timeSelect : dateSelect).focus();
      return;
    }

    const firstName = first.value.trim();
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
    data.delete('inspection_method');
    const isBooking = bookingSelected() && outlookEnabled;
    const preference = !outlookEnabled && bookingSelected() ? timeSelect.value : '';
    const requestedTime = preference && formatDate(preference.slice(0,10)) + ' at ' + formatTime(preference) + ' Eastern';
    if (preference) {
      if (!preferredTimes().includes(preference)) {
        loadSlots();
        bookingMessage.textContent = 'Please choose a future date and time.';
        dateSelect.focus();
        return;
      }
      data.set('preferred_inspection', requestedTime + ' (one hour, please confirm)');
      data.set('notes', 'Requested inspection: ' + requestedTime + ' (one hour, please confirm).' + (notes ? '\n' + notes : ''));
    }
    let payload;
    if (isBooking) {
      payload = {
        slot: timeSelect.value, first_name: firstName,
        last_name: compose.elements.last_name.value.trim(), phone: compose.elements.phone.value.trim(),
        email: compose.elements.email.value.trim(), address: address.value.trim(), notes,
        consent_contact: true, reason: 'Inspection', page: location.pathname
      };
      for (const key of ['campaign', 'campaign_opt_in', 'entry_route', 'request_key', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
        if (data.has(key)) payload[key] = data.get(key);
      }
      const fingerprint = JSON.stringify(payload);
      if (fingerprint !== bookingFingerprint) { bookingKey = crypto.randomUUID(); bookingFingerprint = fingerprint; }
      payload.requestId = bookingKey;
    }
    pending = submit.disabled = true;
    for (const control of controls) control.disabled = true;
    compose.setAttribute('aria-busy', 'true');
    get('#intake-submit-label').textContent = 'Sending…';

    sentReason = reason.value;
    closedDuringSend = false;
    sendingView();
    let timer;
    let rejected = false, conflict = false, unavailable = false, confirmedSlot;
    try {
      const controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 25000);
      const response = await fetch(isBooking ? '/api/inspection-booking' : compose.action, {
        method: 'POST',
        signal: controller.signal,
        headers: isBooking ? { Accept: 'application/json', 'Content-Type': 'application/json' } : { Accept: 'application/json' },
        body: isBooking ? JSON.stringify(payload) : data
      });
      if (!response.ok) {
        rejected = response.status === 422;
        conflict = isBooking && response.status === 409;
        unavailable = isBooking && response.status === 503;
        throw new Error('Request was not confirmed');
      }
      if (isBooking) {
        const result = await response.json();
        if (result.booked !== true || result.slot !== payload.slot) throw new Error('Unconfirmed booking');
        confirmedSlot = result.slot;
      }
    } catch {
      const message = conflict ? 'That time is no longer available. Please choose another time.' : unavailable ? 'Online booking is unavailable. Choose “Have us call instead” or call (865) 567-0233.' : rejected
        ? 'Your previous request was not accepted. Please check the details and try again or call (865) 567-0233.'
        : isBooking ? 'We couldn’t confirm your booking. Call (865) 567-0233 to check before trying again.' : 'We couldn’t confirm delivery. Call (865) 567-0233 to check before resending.';
      if (!dialog.open) unseen = message;
      if (closedDuringSend || !dialog.open) clearDraft();
      if (!rejected && !conflict && !unavailable) {
        compose.elements.consent_contact.checked = false;
        attribution.reopen(false);
      }
      restoreReason();
      compose.hidden = get('.intake-channel').hidden = get('#intake-help').hidden = false;
      if (conflict && dialog.open) loadSlots();
      showStatus(message, 'error');
      focusStatus();
      return;
    } finally {
      clearTimeout(timer);
      pending = submit.disabled = false;
      for (const control of controls) control.disabled = false;
      compose.removeAttribute('aria-busy');
      get('#intake-submit-label').textContent = bookingSelected() && outlookEnabled ? 'Book inspection' : 'Send request';
    }

    received = true;
    const confirmation = isBooking ? 'Your inspection is confirmed for ' + formatDate(confirmedSlot.slice(0, 10)) + ' at ' + formatTime(confirmedSlot) + ' Eastern. Questions? Call (865) 567-0233.' : preference ? 'You requested ' + requestedTime + '. We’ll contact you to confirm your inspection. Questions? Call (865) 567-0233.' : 'We’ll follow up to confirm the next step. No need to resend. For an active leak, please call us now.';
    if (!dialog.open) unseen = isBooking ? { kind: 'booking', message: confirmation } : 'success';
    deliveryView(isBooking ? 'Inspection booked' : 'Request received', confirmation, 'success');
    attribution.acknowledge(data);
    clearDraft();
    (window.dataLayer ||= []).push({ event: 'form_submit', form: 'main' });
  }, { capture: true });
})();
