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

  const bookingEndpoint = '/api/inspection-booking';
  const unresolvedKey = 'crestone:inspection-needs-check';
  const checkBooking = 'We couldn’t confirm your booking. Call (865) 567-0233 to check its status.';
  let retryBooking = null;
  let sentBooking = false;
  let needsCheck = false;
  try { needsCheck = sessionStorage.getItem(unresolvedKey) === 'yes'; } catch {}

  function markBookingUnresolved(value) {
    needsCheck = value;
    try {
      if (value) sessionStorage.setItem(unresolvedKey, 'yes');
      else sessionStorage.removeItem(unresolvedKey);
    } catch {}
  }

  const street = get('label[for="intake-f-addr"]');
  const originalAddressLabel = street?.textContent;
  const originalAddressPlaceholder = address.placeholder;
  const bookingAddressFormat = /^(?=.*\p{L})(?=.*\d).{3,}[\s,]+\p{L}.*[\s,]+\d{5}(?:-\d{4})?$/u;
  const booking = document.createElement('section');
  booking.id = 'inspection-booking';
  booking.setAttribute('aria-labelledby', 'booking-title');
  booking.innerHTML = `<h3 id="booking-title">Your free roof inspection</h3>
    <p class="booking-note">One hour · Monday–Friday · Eastern time</p>
    <div class="booking-options" role="group" aria-label="How would you like to arrange your inspection?">
      <label><input type="radio" name="inspection_method" value="book" checked> Choose a time</label>
      <label><input type="radio" name="inspection_method" value="call"> Have us call instead</label>
    </div>
    <div class="booking-picker">
      <div class="booking-calendar" aria-label="Available inspection dates">
        <div class="booking-month-bar">
          <button type="button" class="booking-arrow" data-month-step="-1" aria-label="Previous month">‹</button>
          <h4 id="booking-month" aria-live="polite"></h4>
          <button type="button" class="booking-arrow" data-month-step="1" aria-label="Next month">›</button>
        </div>
        <div class="booking-week" aria-hidden="true"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>
        <div id="booking-date" class="booking-days" role="group" aria-labelledby="booking-month" tabindex="-1"></div>
      </div>
      <h4 id="booking-times-title" hidden></h4>
      <div id="booking-time" class="booking-times" role="group" aria-labelledby="booking-times-title" tabindex="-1" hidden></div>
      <p class="booking-message" role="status" aria-live="polite"></p>
      <button type="button" class="booking-retry" hidden>Check booking again</button>
    </div>
    <p class="booking-note">You don’t need to be home. We’ll contact you if severe weather or an access issue affects your inspection.</p>`;
  first.closest('label').before(booking);
  const bookingStyle = document.createElement('style');
  bookingStyle.textContent = `
    #request #inspection-booking{margin:16px 0;padding:clamp(12px,3vw,20px);border:1px solid var(--rule,#d9d1c5);border-radius:12px;background:#f8f5ef;color:#292a25;min-width:0}
    #request #inspection-booking [hidden],#request #inspection-booking[hidden]{display:none}
    #request #inspection-booking h3{font-size:1.14rem;line-height:1.3;margin:0 0 4px}
    #request .booking-note{font-size:.87rem;line-height:1.45;margin:4px 0 0;color:#57554b}
    #request .booking-note:last-child{margin-top:12px}
    #request .booking-options{display:flex;flex-wrap:wrap;gap:7px 16px;margin:12px 0}
    #request .booking-options label{display:flex;align-items:center;gap:6px;font-size:.88rem;min-height:30px;cursor:pointer}
    #request .booking-options input{width:18px;height:18px;min-height:0;margin:0;accent-color:var(--deep,#273c29)}
    #request .booking-picker{display:grid;gap:9px}
    #request .booking-calendar{padding:8px;border:1px solid #d9d1c5;border-radius:10px;background:#fff}
    #request .booking-month-bar{display:grid;grid-template-columns:38px 1fr 38px;align-items:center;text-align:center}
    #request .booking-month-bar h4,#request #booking-times-title{font-size:.9rem;font-weight:700;line-height:1.3;margin:0}
    #request .booking-week,#request .booking-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center}
    #request .booking-week{font-size:.7rem;font-weight:600;color:#57554b;padding:8px 0 5px}
    #request .booking-times{display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:5px}
    #request .booking-picker button{appearance:none;min-width:0;padding:0 2px;border:1px solid #d2d9ce;border-radius:6px;background:#edf1ea;color:#263c28;font:inherit;font-size:.82rem;font-weight:700;cursor:pointer}
    #request .booking-picker button:focus-visible{outline:2px solid #846633;outline-offset:2px}
    #request .booking-picker button[aria-pressed="true"]{background:var(--deep,#273c29);border-color:var(--deep,#273c29);color:#fff}
    #request .booking-picker button:disabled{cursor:default;color:#736e64;border-color:transparent;background:#f6f4ef;opacity:1}
    #request .booking-picker button:not(:disabled):not([aria-pressed="true"]):hover{background:#dce6d9}
    #request .booking-picker .booking-arrow{font-size:1.45rem;line-height:1;min-height:38px;background:#fff}
    #request .booking-days button{min-height:37px;font-variant-numeric:tabular-nums}
    #request .booking-times button,#request .booking-picker .booking-retry{min-height:44px}
    #request .booking-picker .booking-retry{justify-self:start;padding-inline:12px}
    #request .booking-message{font-size:.86rem;line-height:1.4;margin:0}
    #request .booking-message:empty{display:none}
    @media (max-width:370px){#request .booking-calendar{padding:5px}#request .booking-times{grid-template-columns:repeat(3,minmax(0,1fr))}}
  `;
  document.head.append(bookingStyle);

  const dayGrid = get('#booking-date');
  const timeGrid = get('#booking-time');
  const monthLabel = get('#booking-month');
  const timeTitle = get('#booking-times-title');
  const monthBack = get('[data-month-step="-1"]');
  const monthNext = get('[data-month-step="1"]');
  const picker = get('.booking-picker');
  const calendar = get('.booking-calendar');
  const bookingMessage = get('.booking-message');
  const retry = get('.booking-retry');
  const dayMs = 86400000;
  const openingDay = '2027-01-04';
  const easternClock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hourCycle: 'h23', hour: '2-digit', minute: '2-digit'
  });
  const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const fullDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const shortDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const clockFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  let available = new Set();
  let selectedDay = '', selectedSlot = '', displayedMonth = '', loadState = 'idle';
  let loadController, bookingKey, bookingFingerprint, pickerNotice = '';

  const method = () => booking.querySelector('input[name="inspection_method"]:checked').value;
  const bookingActive = () => dialog.open && !compose.hidden && dialog.dataset.intake === 'web' && reason.value === 'Inspection';
  const bookingSelected = () => bookingActive() && method() === 'book';
  const dateAt = day => new Date(day + 'T12:00:00Z');
  const isoDay = date => date.toISOString().slice(0, 10);
  const formatDate = day => fullDate.format(dateAt(day));
  const formatTime = slot => clockFormat.format(new Date('2000-01-01T' + slot.slice(11) + ':00Z'));

  function bookingWindow() {
    const now = easternClock.format(new Date()).replace(' ', 'T');
    const start = [openingDay, now.slice(0, 10)].sort()[1];
    const end = isoDay(new Date(dateAt(start).getTime() + 27 * dayMs));
    return { now, start, end };
  }

  function pickerButton(label, attribute, value, selected) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.dataset[attribute] = value;
    button.setAttribute('aria-pressed', String(selected));
    return button;
  }

  function renderPicker() {
    calendar.hidden = needsCheck;
    retry.hidden = !retryBooking || !needsCheck;
    if (needsCheck) {
      timeTitle.hidden = timeGrid.hidden = true;
      bookingMessage.textContent = checkBooking;
      return;
    }

    const active = document.activeElement?.dataset;
    const { start, end } = bookingWindow();
    const firstMonth = start.slice(0, 7);
    const lastMonth = end.slice(0, 7);
    if (!displayedMonth || displayedMonth < firstMonth || displayedMonth > lastMonth)
      displayedMonth = firstMonth;
    const firstDay = dateAt(displayedMonth + '-01');
    const cursor = new Date(firstDay);
    const openDays = new Set([...available].map(slot => slot.slice(0, 10)));
    if (monthLabel.textContent !== monthFormat.format(firstDay)) monthLabel.textContent = monthFormat.format(firstDay);
    monthBack.disabled = displayedMonth === firstMonth;
    monthNext.disabled = displayedMonth === lastMonth;

    const days = document.createDocumentFragment();
    for (let column = 0; column < firstDay.getUTCDay(); column++) days.append(document.createElement('span'));
    while (isoDay(cursor).startsWith(displayedMonth)) {
      const day = isoDay(cursor);
      const button = pickerButton(cursor.getUTCDate(), 'day', day, day === selectedDay);
      button.disabled = loadState !== 'ready' || !openDays.has(day);
      button.setAttribute('aria-label', formatDate(day) + (button.disabled ? ', unavailable' : ''));
      days.append(button);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    dayGrid.replaceChildren(days);

    timeTitle.hidden = timeGrid.hidden = !selectedDay || loadState !== 'ready';
    if (!timeTitle.hidden) timeTitle.textContent = 'Start times for ' + shortDate.format(dateAt(selectedDay));
    const times = timeTitle.hidden ? [] : [...available].filter(slot => slot.startsWith(selectedDay));
    timeGrid.replaceChildren(...times.map(slot => pickerButton(formatTime(slot), 'slot', slot, slot === selectedSlot)));
    if (active?.day || active?.slot) {
      const previous = active.day ? dayGrid.querySelector(`[data-day="${active.day}"]:enabled`) :
        timeGrid.querySelector(`[data-slot="${active.slot}"]`);
      (previous || (timeTitle.hidden ? dayGrid : timeGrid)).focus({ preventScroll: true });
    }

    let message = pickerNotice;
    if (loadState === 'loading') message = 'Checking available appointments…';
    if (loadState === 'error') message = 'Appointments are unavailable online right now. Choose “Have us call instead” or call (865) 567-0233.';
    if (loadState === 'ready' && !available.size) message = 'No online appointments are open right now. Choose “Have us call instead” or call (865) 567-0233.';
    if (!message && selectedSlot) message = formatDate(selectedDay) + ' at ' + formatTime(selectedSlot) + ' Eastern.';
    if (bookingMessage.textContent !== message) bookingMessage.textContent = message;
  }

  async function loadSlots() {
    if (!bookingSelected() || pending || needsCheck) return;
    loadController?.abort();
    const controller = new AbortController();
    loadController = controller;
    if (loadState === 'idle') {
      loadState = 'loading';
      renderPicker();
    }
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(bookingEndpoint, {
        headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal
      });
      if (!response.ok) throw new Error('Availability unavailable');
      const { slots } = await response.json();
      if (!Array.isArray(slots)) throw new Error('Invalid availability');
      if (loadController !== controller || !bookingSelected() || pending || needsCheck) return;
      const { now, start, end } = bookingWindow();
      available = new Set(slots.filter(slot => typeof slot === 'string' &&
        /^\d{4}-\d{2}-\d{2}T(?:(?:10|11|12|13|14):(?:00|30)|15:00)$/.test(slot) &&
        slot > now && slot.slice(0, 10) >= start && slot.slice(0, 10) <= end &&
        [1, 2, 3, 4, 5].includes(dateAt(slot.slice(0, 10)).getUTCDay())).sort());
      if (selectedSlot && !available.has(selectedSlot)) {
        selectedSlot = '';
        pickerNotice = 'That time is no longer available. Choose another time.';
      }
      if (selectedDay && ![...available].some(slot => slot.startsWith(selectedDay))) selectedDay = '';
      loadState = 'ready';
      renderPicker();
    } catch {
      if (loadController !== controller || !bookingSelected() || pending || needsCheck) return;
      loadState = 'error';
      renderPicker();
    } finally {
      clearTimeout(timeout);
      if (loadController === controller) loadController = null;
    }
  }

  function stopLoading() {
    loadController?.abort();
    loadController = null;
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
      stopLoading();
      loadState = 'idle';
      selectedDay = selectedSlot = displayedMonth = pickerNotice = '';
      available = new Set();
      booking.querySelector('input[value="book"]').checked = true;
      if (!pending) bookingKey = bookingFingerprint = null;
    }
    picker.hidden = !bookingSelected();
    if (street) street.textContent = bookingSelected() ? 'Street address, city and ZIP code' : originalAddressLabel;
    address.placeholder = bookingSelected() ? '123 Main St, Knoxville, TN 37902' : originalAddressPlaceholder;
    if (bookingSelected()) {
      renderPicker();
      loadSlots();
    } else {
      stopLoading();
      if (loadState === 'loading') loadState = 'idle';
    }
    if (dialog.dataset.intake === 'web') {
      get('#intake-submit-label').textContent = bookingSelected() ? 'Book inspection' : 'Send request';
      get('#intake-help').textContent = (bookingSelected() ? 'Choose an open time and add your contact details.' : 'We’ll follow up to confirm the next step.') + ' Closing clears your draft.';
      if (town.value.trim()) get('#intake-help').append(' Your town or ZIP from the text draft is included. Choose Text message to edit or clear it.');
    }
  }

  picker.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || pending) return;
    if (button === retry) {
      if (retryBooking) sendRequest(retryBooking, true);
      return;
    }
    if (button.dataset.monthStep) {
      const date = dateAt(displayedMonth + '-01');
      date.setUTCMonth(date.getUTCMonth() + Number(button.dataset.monthStep));
      displayedMonth = isoDay(date).slice(0, 7);
      renderPicker();
      if (button.disabled) (button === monthNext ? monthBack : monthNext).focus();
      return;
    }
    if (button.dataset.day) {
      if (selectedDay !== button.dataset.day) selectedSlot = '';
      selectedDay = button.dataset.day;
      pickerNotice = '';
      renderPicker();
      loadSlots();
      return;
    }
    if (button.dataset.slot) {
      selectedSlot = button.dataset.slot;
      if (pickerNotice && status.textContent === pickerNotice) showStatus('', '');
      pickerNotice = '';
      renderPicker();
    }
  });
  booking.addEventListener('change', event => {
    if (event.target.name === 'inspection_method') syncBooking();
  });
  reason.addEventListener('change', () => syncBooking(true));
  window.addEventListener('focus', () => { if (!document.hidden) loadSlots(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadSlots(); });
  setInterval(() => { if (!document.hidden) loadSlots(); }, 30000);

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
    const title = sentBooking ? 'Booking your inspection' : 'Sending your request';
    deliveryView(title, 'Please wait for confirmation. Closing this window will not cancel the request.', 'pending');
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

  function validate(isBooking) {
    let firstError;
    for (const name of formFields) {
      const field = compose.elements[name];
      let bad = field.type === 'checkbox' ? !field.checked : !field.value.trim();
      if (name === 'email' && !bad) bad = !field.validity.valid;
      if (name === 'phone' && !bad) {
        bad = !/^(?:1)?\d{10}$/.test(field.value.replace(/\D/g, ''));
      }
      const error = document.getElementById(field.getAttribute('aria-describedby'));
      if (name === 'address') {
        if (isBooking) bad ||= !bookingAddressFormat.test(field.value.trim());
        error.textContent = isBooking ? 'Enter the property’s full address, for example 123 Main St, Knoxville, TN 37902.' : 'Please add the address of the roof.';
      }
      error.hidden = !bad;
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
    const isBooking = bookingSelected();
    if (isBooking && (needsCheck || loadState !== 'ready' || !available.has(selectedSlot) || selectedSlot <= bookingWindow().now)) {
      if (!needsCheck && loadState === 'ready') {
        pickerNotice = 'Choose an available date and time, or choose “Have us call instead”.';
        renderPicker();
      }
      if (needsCheck && retryBooking) retry.focus();
      else if (selectedDay && !timeGrid.hidden) timeGrid.focus();
      else if (!calendar.hidden) dayGrid.focus();
      if (!needsCheck) loadSlots();
      return;
    }
    if (!validate(isBooking)) return;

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
    let payload;
    if (isBooking) {
      payload = {
        slot: selectedSlot, first_name: firstName,
        last_name: compose.elements.last_name.value.trim(), phone: compose.elements.phone.value.trim(),
        email: compose.elements.email.value.trim(), address: address.value.trim(), notes,
        consent_contact: true, reason: 'Inspection', page: location.pathname
      };
      for (const key of ['campaign', 'campaign_opt_in', 'entry_route', 'request_key', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
        if (data.has(key)) payload[key] = data.get(key);
      }
      const fingerprint = JSON.stringify(payload);
      if (fingerprint !== bookingFingerprint) {
        bookingKey = crypto.randomUUID();
        bookingFingerprint = fingerprint;
      }
      payload.requestId = bookingKey;
    }
    await sendRequest({ isBooking, payload, data, reason: reason.value });
  }, { capture: true });

  async function sendRequest(attempt, checking = false) {
    const { isBooking, payload, data } = attempt;
    pending = submit.disabled = true;
    stopLoading();
    if (isBooking) markBookingUnresolved(true);
    for (const control of controls) control.disabled = true;
    compose.setAttribute('aria-busy', 'true');
    get('#intake-submit-label').textContent = 'Sending…';

    sentReason = attempt.reason;
    sentBooking = isBooking;
    closedDuringSend = false;
    sendingView();
    let timer;
    let rejected = false, conflict = false, unavailable = false, existing = false, receipt;
    try {
      const controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 25000);
      const response = await fetch(isBooking ? bookingEndpoint : compose.action, {
        method: 'POST',
        signal: controller.signal,
        headers: isBooking ? { Accept: 'application/json', 'Content-Type': 'application/json' } : { Accept: 'application/json' },
        body: isBooking ? JSON.stringify(payload) : data
      });
      if (!response.ok) {
        rejected = response.status === 422;
        if (isBooking && rejected) {
          const error = await response.json().catch(() => null);
          existing = error?.code === 'existing';
        }
        conflict = isBooking && response.status === 409;
        unavailable = isBooking && response.status === 503;
        throw new Error('Request was not confirmed');
      }
      if (isBooking) {
        const result = await response.json();
        if (result.booked !== true || result.slot !== payload.slot ||
            typeof result.reference !== 'string' || !/^CR-[A-Z0-9-]{1,48}$/i.test(result.reference)) {
          throw new Error('Unconfirmed booking');
        }
        receipt = result;
      }
    } catch {
      const unknown = checking || (!rejected && !conflict && !unavailable);
      if (isBooking) {
        markBookingUnresolved(unknown);
        retryBooking = unknown ? attempt : null;
      }
      const message = isBooking && unknown ? checkBooking
        : conflict ? 'That time is no longer available. Please choose another time.'
        : unavailable ? 'Online booking is unavailable. Choose “Have us call instead” or call (865) 567-0233.'
        : existing ? 'Please call (865) 567-0233 so we can help with this appointment.'
        : rejected ? 'Please check your name, phone, email and property address, then try again or call (865) 567-0233.'
        : 'We couldn’t confirm delivery. Call (865) 567-0233 to check before resending.';
      if (!dialog.open) unseen = message;
      if (closedDuringSend || !dialog.open) clearDraft();
      if (!isBooking && unknown) {
        compose.elements.consent_contact.checked = false;
        attribution.reopen(false);
      }
      restoreReason();
      compose.hidden = get('.intake-channel').hidden = get('#intake-help').hidden = false;
      if (conflict && !unknown) {
        available.delete(payload.slot);
        selectedSlot = '';
        bookingKey = bookingFingerprint = null;
        pickerNotice = message;
      }
      if (unavailable && !unknown) {
        selectedSlot = '';
        loadState = 'error';
      }
      syncBooking();
      showStatus(message, 'error');
      if (dialog.open && bookingSelected() && conflict && !unknown) {
        (timeGrid.hidden ? dayGrid : timeGrid).focus();
      } else if (dialog.open && bookingSelected() && isBooking && unknown && !retry.hidden) {
        retry.focus();
      } else {
        focusStatus();
      }
      return;
    } finally {
      clearTimeout(timer);
      pending = submit.disabled = false;
      for (const control of controls) control.disabled = false;
      compose.removeAttribute('aria-busy');
      get('#intake-submit-label').textContent = bookingSelected() ? 'Book inspection' : 'Send request';
      if (conflict && !needsCheck) loadSlots();
    }

    if (isBooking) {
      markBookingUnresolved(false);
      retryBooking = null;
    }
    received = true;
    const confirmation = isBooking
      ? 'Your inspection is booked for ' + formatDate(receipt.slot.slice(0, 10)) + ' at ' + formatTime(receipt.slot) + ' Eastern. Reference ' + receipt.reference + '. Questions? Call (865) 567-0233.'
      : 'We’ll follow up to confirm the next step. No need to resend. For an active leak, please call us now.';
    if (!dialog.open) unseen = isBooking ? { kind: 'booking', message: confirmation } : 'success';
    deliveryView(isBooking ? 'Inspection booked' : 'Request received', confirmation, 'success');
    attribution.acknowledge(data);
    clearDraft();
    (window.dataLayer ||= []).push({ event: 'form_submit', form: 'main' });
  }
})();
