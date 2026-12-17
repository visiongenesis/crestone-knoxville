(() => {
  const calc = document.getElementById("calc");
  const section = document.getElementById("estimate-copy");
  if (!calc || !section) return;
  const form = section.querySelector("[data-est]");
  const status = section.querySelector("#est-status");
  const error = form.querySelector(".est-err");
  const button = form.querySelector('button[type="submit"]');
  const messages = Object.fromEntries(
    [...section.querySelector("#est-tpl").content.querySelectorAll("[data-k]")]
      .map((node) => [node.dataset.k, node]),
  );
  const calculatorFields = ["pitch", "shape", "layers", "material"];

  function track(event, properties = {}) {
    try {
      (window.dataLayer = window.dataLayer || []).push({ event, ...properties });
    } catch {
      // Analytics must not interrupt the estimate.
    }
  }

  let used = false;
  let footprintError = false;
  function trackCalculation() {
    if (footprintError) {
      status.hidden = true;
      footprintError = false;
    }
    if (used) return;
    used = true;
    track("calc_use");
  }
  for (const name of ["input", "change", "submit", "reset"]) {
    calc.addEventListener(name, trackCalculation);
  }
  document.querySelector("#factor-chart").addEventListener("click", (event) => {
    if (event.target.closest("[data-option]")) trackCalculation();
  });
  document.querySelector("#use-example").addEventListener("click", trackCalculation);
  status.addEventListener("click", (event) => {
    if (event.target.closest('[data-ev="cta_click"]')) track("cta_click");
  });

  function setError(field, text) {
    status.hidden = true;
    footprintError = false;
    error.textContent = text;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", "est-error");
    field.focus();
  }

  function clearError(field) {
    if (field.getAttribute("aria-describedby") !== error.id) return;
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
    error.textContent = "";
  }

  function line(key, replacements = {}) {
    const paragraph = document.createElement("p");
    paragraph.textContent = messages[key].textContent.replace(
      /\{(\w+)\}/g, (token, field) => replacements[field] ?? token,
    );
    return paragraph;
  }

  function showStatus(...children) {
    footprintError = false;
    status.replaceChildren(...children);
    status.hidden = false;
  }

  const contact = form.elements;
  const roof = calc.elements;
  for (const name of ["first", "phone", "email"]) {
    contact[name].addEventListener("input", () => clearError(contact[name]));
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    for (const name of ["first", "phone", "email"]) clearError(contact[name]);

    const first = contact.first.value.trim();
    const phone = contact.phone.value.trim();
    const email = contact.email.value.trim();
    const digits = phone.replace(/\D/g, "");
    const invalidContact = !first ? "first"
      : !/^(?:1)?\d{10}$/.test(digits) ? "phone"
      : email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? "email"
      : null;
    if (invalidContact) {
      setError(contact[invalidContact], messages["bad_" + invalidContact].textContent);
      return;
    }
    if (!roof.footprint.validity.valid) {
      showStatus(line("bad_footprint"));
      footprintError = true;
      roof.footprint.reportValidity();
      return;
    }

    const inputs = { footprint: roof.footprint.valueAsNumber };
    for (const name of calculatorFields) inputs[name] = roof[name].value;
    const body = { first, phone, email, consent: contact.consent.checked, page: location.pathname, inputs };

    button.disabled = true;
    showStatus(line("sending"));
    let response;
    try {
      const request = await fetch("/api/estimate-lead", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      response = await request.json();
    } catch {
      response = null;
    } finally {
      button.disabled = false;
    }

    if (response?.error === "contact") {
      const field = ["phone", "email"].includes(response.field) ? response.field : "first";
      setError(contact[field], messages["bad_" + field].textContent);
      return;
    }

    const lead = response?.ok ? response.lead : null;
    const accepted = Boolean(lead?.stored || lead?.duplicate);
    const sent = [];
    if (!accepted) sent.push(line("fail"));
    else if (lead.duplicate) sent.push(line("dup"));
    else {
      if (lead.texted) sent.push(line("texted", { masked: lead.masked }));
      if (lead.emailed && lead.email) sent.push(line("emailed", { email: lead.email }));
      if (!sent.length) sent.push(line("kept"));
    }
    const booking = document.createElement("p");
    booking.append(messages.book.cloneNode(true));
    showStatus(...sent, booking);
    if (accepted) {
      form.hidden = true;
      if (section.open) status.focus();
    }
    track("estimate_lead", { ok: accepted, texted: !!lead?.texted, emailed: !!lead?.emailed });
  });

  section.hidden = false;
})();
