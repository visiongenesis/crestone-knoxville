(() => {
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
  const cents = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });

  function revealResult(value) {
    const readout = value.closest(".pr-result-readout");
    const bounds = readout.getBoundingClientRect();
    readout.focus({ preventScroll: true });
    const bar = document.querySelector(".pocket");
    const bottom = bar && getComputedStyle(bar).position === "fixed"
      ? bar.getBoundingClientRect().top : window.innerHeight;
    if (bounds.bottom > bottom - 8 || bounds.top < 8) {
      readout.scrollIntoView({ block: bounds.height + 28 < bottom ? "center" : "start" });
    }
  }

  const calc = document.querySelector("[data-pr-calc]");
  if (calc) {
    const data = JSON.parse(document.getElementById("pr-calc-data").textContent);
    const range = document.querySelector("[data-pr-range]");
    const area = document.querySelector("[data-pr-squares]");
    const fields = calc.elements;
    const inputs = ["footprint", "pitch", "shape", "layers", "material"];
    let submitted = false;

    function calculateRoof() {
      const footprint = fields.footprint.valueAsNumber;
      if (!fields.footprint.validity.valid || !Number.isFinite(footprint)) {
        range.textContent = "—";
        area.textContent = "Enter a footprint between 500 and 8,000 square feet.";
        return;
      }

      const pitch = data.pitch[fields.pitch.value];
      const shape = data.shape[fields.shape.value];
      const layers = data.layers[fields.layers.value];
      const material = data.material[fields.material.value];
      const squares = footprint * pitch.factor * shape.factor * data.waste / 100;
      const step = data.round_to;
      const low = Math.round(squares * (material.low + layers.add_low) / step) * step;
      const high = Math.round(squares * (material.high + layers.add_high) / step) * step;
      range.textContent = `${money.format(low)}–${money.format(high)}`;
      area.textContent = `About ${Math.round(squares)} roofing squares, including the allowance for cuts. One square is 100 sq. ft.`;
    }

    calc.addEventListener("submit", (event) => {
      event.preventDefault();
      submitted = true;
      calculateRoof();
      revealResult(range);
    });
    calc.addEventListener("input", (event) => {
      if (submitted && inputs.includes(event.target.name)) calculateRoof();
    });
    calc.hidden = false;
  }

  const financing = document.querySelector("[data-pr-financing]");
  if (financing) {
    const balance = document.querySelector("[data-pr-balance]");
    const note = document.querySelector("[data-pr-fin-note]");
    const { project, upfront } = financing.elements;
    let submitted = false;

    function calculateBalance() {
      const monthly=document.querySelector("#pr-monthly"), total=document.querySelector("#pr-total");
      monthly.textContent="—";total.textContent="Enter both rate and term for a payment example.";
      if (!project.validity.valid || !upfront.validity.valid || !Number.isFinite(project.valueAsNumber)) {
        balance.textContent = "—";
        note.textContent = "Check the amounts to calculate your balance.";
        return;
      }

      const projectCents = Math.round(project.valueAsNumber * 100);
      const upfrontCents = Math.round((upfront.valueAsNumber || 0) * 100);
      const remaining = Math.max(0, projectCents - upfrontCents);
      balance.textContent = cents.format(remaining / 100);
      const rate=financing.elements.interest, term=financing.elements.term;
      if(rate.value!=="" && term.value!=="" && rate.validity.valid && term.validity.valid){
        const r=rate.valueAsNumber/1200,n=term.valueAsNumber,principal=remaining/100;
        const payment=r===0 ? principal/n : principal*r/(-Math.expm1(-n*Math.log1p(r)));
        monthly.textContent=cents.format(payment);
        total.textContent=cents.format(payment*n)+" in payments over "+n+" months, including "+cents.format(payment*n-principal)+" in interest.";
      }
      note.textContent = remaining
        ? "Estimated project cost after your upfront payment."
        : "Your upfront amount covers the project total you entered.";
    }

    financing.addEventListener("submit", (event) => {
      event.preventDefault();
      submitted = true;
      calculateBalance();
      revealResult(balance);
    });
    financing.addEventListener("input", () => {
      if (submitted) calculateBalance();
    });
    financing.hidden = false;
  }

  document.querySelectorAll("[data-pr-switch]").forEach((group) => {
    const buttons = [...group.querySelectorAll("[data-pr-select]")];
    const panels = [...group.querySelectorAll("[data-pr-panel]")];
    group.addEventListener("click", (event) => {
      const selected = event.target.closest("[data-pr-select]");
      if (!selected) return;
      const key = selected.dataset.prSelect;
      buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.prSelect === key)));
      panels.forEach((panel) => { panel.hidden = panel.dataset.prPanel !== key; });
    });
  });
})();

// Private estimate checklist. Only fixed labels are used. No input enters the message form.
(() => {
  const tool = document.querySelector("[data-scope]");
  if (!tool) return;
  const rows = [...tool.querySelectorAll(".sc-row")];
  const list = tool.querySelector("#sc-list");
  const status = tool.querySelector("#sc-count");
  const sample = tool.querySelector("#sc-try");
  const clear = tool.querySelector("#sc-reset");
  const jump = tool.querySelector("#sc-jump");
  const save = tool.querySelector("#sc-save");
  const result = tool.querySelector("#sc-result");
  let savedText = "";
  const editor = tool.querySelector(".sc-edit");
  const saved = tool.querySelector("#sc-download");
  const inputs = [...tool.querySelectorAll("select")];
  let lastChoices = null;
  // A question about an uncertain entry takes precedence over comparing different terms.
  // The only inputs are the fixed choices. No roof condition or bid quality is inferred.
  const followups = {
    "Chimney flashing": [
      ["Extra cost","How much should I add for chimney flashing when I compare the totals?"],
      ["Reuse if sound","Can you show me the condition of the metal? If it needs replacing, what would the new total be?"],
      ["Reuse","What did you see that makes you comfortable reusing the flashing? Can I see the photos?"],
      ["Replace","Does the price cover the flashing along the roof and the metal that ties into the chimney?"]
    ],
    "Old roofing": [
      ["Roof over","How did you check the wood beneath the existing roof? What would it cost to remove the old roof first?"],
      ["One layer","If you find another layer, how much will it cost to remove and haul it away?"],
      ["All layers","Does removing every layer include loading, hauling and disposal fees?"]
    ],
    "Damaged wood": [
      ["Billed later","Can we agree on the price per sheet and how I’ll approve the work before you replace any wood?"],
      ["Allowance","How many sheets does the allowance cover? Can I see photos and approve any work above that amount?"],
      ["Per sheet","Does the price per sheet cover labor and disposal? Will I get photos and a chance to approve the quantity?"],
      ["Included","Is there a limit to how much wood is included, and what happens if more needs replacing?"]
    ],
    "Shingles": [
      ["Type only","Can you put the manufacturer and exact shingle line in writing so I can compare materials?"],
      ["Brand only","Which product line from that brand are you quoting? Can you add it to the estimate?"],
      ["Product named","Are the starter strips and ridge caps included with this shingle line?"]
    ],
    "Cleanup": [
      ["Extra cost","How much would it add to include haul-away, gutter cleanup and a magnetic sweep for nails?"],
      ["Haul only","Does hauling debris include checking the gutters, driveway and lawn for nails?"],
      ["Haul & sweep","Who does the final check, and who should I call if I find roofing nails afterward?"]
    ],
    "Workmanship": [
      ["Product only","If a leak comes from the installation, who comes back to fix it? Can you include the workmanship terms?"],
      ["Labor only","What protection comes from the manufacturer, and who handles the registration?"],
      ["Labor & product","Can I see the separate written terms for the installation and the materials, including who to call?"]
    ]
  };
  function promptFor(topic, pair, generic) {
    const target = pair.includes("Unclear") ? ["Unclear",generic] :
      (followups[topic] || []).find(([choice]) => pair.includes(choice));
    if (!target) return generic;
    const [choice, question] = target;
    if (pair[0] === pair[1] || pair.includes("Skipped")) return question;
    return "Ask roofer " + (pair[0] === choice ? "A" : "B") + " — " + question;
  }
  function refresh(demo=false) {
    saved.textContent = "";
    const notes = [];
    list.replaceChildren();
    for (const field of rows) {
      const [a,b] = field.querySelectorAll("select");
      const example = demo && field === rows[0];
      if (!example && !a.value && !b.value) continue;
      const selected = example ? ["Replace", "Reuse if sound"] :
        [a,b].map(s => s.value ? s.selectedOptions[0].textContent : "Skipped");
      const title = field.querySelector("legend").textContent;
      const tag = example ? "Different terms" : a.value === "unsure" || b.value === "unsure" ? "Needs clarification" :
        !a.value || !b.value ? "One estimate" :
        a.value === b.value ? "Same selection" : "Different terms";
      const scope = "A · " + selected[0] + "   /   B · " + selected[1];
      const q = promptFor(title,selected,field.dataset.question);
      const li = document.createElement("li");
      for (const [element, text] of [["strong",title],["span",tag],["small",scope],["p",q]]) {
        const node = document.createElement(element);
        node.textContent = text;
        li.append(node);
      }
      list.append(li);
      notes.push([title + " — " + tag, scope, q].join("\n"));
    }
    const count = notes.length;
    savedText = [
      "My roofing estimate questions",
      "This checklist reflects my selections only. A professional review is a separate step.",
      ...notes
    ].join("\n\n") + "\n";
    status.textContent = demo ? "Example only · Your choices haven’t changed." :
      count ? count + (count === 1 ? " topic" : " topics") + " selected" : "Choose a detail to start your list.";
    clear.disabled = !lastChoices && (demo || count === 0);
    clear.textContent = lastChoices ? "Undo clear" : "Clear choices";
    save.hidden = jump.hidden = demo || count === 0;
    jump.textContent = "See questions ("+count+") ↓";
    sample.hidden = !demo && count !== 0;
    editor.textContent = demo || !count ? "Start with my estimates ↑" : "Back to my choices ↑";
  }
  sample.addEventListener("click", () => {
    refresh(true);
    result.focus({preventScroll:true});
    result.scrollIntoView({block:"start"});
  });
  editor.addEventListener("click", () => refresh());
  clear.addEventListener("click", () => {
    if (lastChoices) {
      inputs.forEach((field,i) => {field.value=lastChoices[i]});
      lastChoices=null;
    } else {
      lastChoices=inputs.map(field=>field.value);
      inputs.forEach(field=>field.value="");
    }
    refresh();
  });
  save.addEventListener("click", () => {
    if (!list.children.length) return;
    const url = URL.createObjectURL(new Blob([savedText],{type:"text/plain;charset=utf-8"}));
    const a = document.createElement("a");
    a.href = url;
    a.download = "Roof-estimate-questions.txt";
    tool.append(a);
    a.click();
    a.remove();
    saved.textContent = "Look for Roof-estimate-questions.txt in your browser’s downloads.";
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  });
  tool.addEventListener("change",()=>{lastChoices=null;refresh()});
  window.addEventListener("pageshow",()=>refresh());
  refresh();
  tool.hidden = false;
})();

