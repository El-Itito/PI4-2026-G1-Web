// Formulário de trabalhos: vários trabalhos por encomenda, odontograma e materiais físicos.
(() => {
  const catalog = JSON.parse(document.getElementById("form-catalog").textContent);
  const initial = JSON.parse(document.getElementById("form-works").textContent);
  const locked = window.WORK_FORM.structureLocked;
  const form = document.getElementById("work-form");
  const $ = (id) => document.getElementById(id);
  const letter = (i) => String.fromCharCode(65 + i);

  const state = {
    works: initial.map((w) => ({
      id: w.id ?? null,
      type: Number(w.type) || null,
      material: Number(w.material) || null,
      color: w.color === "" || w.color == null ? "" : Number(w.color),
      teeth: (w.teeth || []).map(Number),
      physical: (w.physical || []).map((p) => ({ ...p })),
    })),
    active: 0,
  };
  const current = () => state.works[state.active];
  const nature = () => form.querySelector('input[name="nature"]:checked').value;
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat()) node.append(c instanceof Node ? c : document.createTextNode(c ?? ""));
    return node;
  };

  // ------------------------------------------------------------ cliente e dentista
  const clientSelect = $("client");
  const dentistSelect = $("dentist");
  function fillDentists() {
    const client = catalog.clients.find((c) => String(c.id) === String(clientSelect.value));
    const wanted = dentistSelect.dataset.selected || dentistSelect.value;
    dentistSelect.replaceChildren(
      el("option", { value: "" }, client && client.dentists.length ? "Selecionar…" : "Sem médicos registados"),
      ...(client ? client.dentists : []).map((d) => el("option", { value: d.id, selected: String(d.id) === String(wanted) }, d.name)),
    );
    dentistSelect.dataset.selected = "";
    renderSummary();
  }
  clientSelect.addEventListener("change", () => {
    dentistSelect.dataset.selected = "";
    fillDentists();
  });

  // ------------------------------------------------------------------- trabalhos
  function renderTabs() {
    const tabs = $("work-tabs");
    tabs.replaceChildren(
      ...state.works.map((w, i) => {
        const type = catalog.types.find((t) => t.id === w.type);
        return el(
          "button",
          { type: "button", role: "tab", class: i === state.active ? "is-active" : "", "aria-selected": i === state.active, onclick: () => select(i) },
          el("span", {}, letter(i)),
          el("strong", {}, type ? type.name : "Tipo"),
          el("small", {}, w.teeth.length ? `${w.teeth.length} dente${w.teeth.length === 1 ? "" : "s"}` : "Sem dentes"),
        );
      }),
    );
    $("work-type-label").textContent = `Tipo do trabalho ${letter(state.active)}`;
    $("tooth-eyebrow").textContent = `ODONTOGRAMA · TRABALHO ${letter(state.active)}`;
    $("tech-eyebrow").textContent = `DETALHES TÉCNICOS · TRABALHO ${letter(state.active)}`;
    $("remove-work").hidden = locked || state.works.length < 2;
  }

  function renderTypes() {
    $("work-types").replaceChildren(
      ...catalog.types.map((t) =>
        el(
          "button",
          {
            type: "button",
            disabled: locked,
            class: current().type === t.id ? "is-selected" : "",
            onclick: () => {
              current().type = t.id;
              renderAll();
            },
          },
          (current().type === t.id ? "✓ " : "") + t.name,
        ),
      ),
    );
  }

  function renderTech() {
    const fill = (select, items, value, empty) => {
      select.replaceChildren(
        ...(empty ? [el("option", { value: "" }, empty)] : []),
        ...items.map((i) => el("option", { value: i.id, selected: String(i.id) === String(value) }, i.name)),
      );
    };
    fill($("material"), catalog.materials, current().material);
    fill($("color"), catalog.colors, current().color, "Sem cor");
  }
  $("material").addEventListener("change", (e) => (current().material = Number(e.target.value)));
  $("color").addEventListener("change", (e) => (current().color = e.target.value === "" ? "" : Number(e.target.value)));

  function renderTeeth() {
    const selected = new Set(current().teeth);
    document.querySelectorAll(".td-teeth button").forEach((b) => {
      const on = selected.has(Number(b.dataset.tooth));
      b.classList.toggle("is-selected", on);
      b.setAttribute("aria-pressed", on);
    });
    const sorted = [...selected].sort((a, b) => a - b);
    document.querySelector(".js-tooth-count").textContent = sorted.length;
    document.querySelector(".js-tooth-list").textContent = sorted.join(" · ") || "Nenhum";
  }
  document.querySelectorAll(".td-teeth button").forEach((b) =>
    b.addEventListener("click", () => {
      const n = Number(b.dataset.tooth);
      const teeth = current().teeth;
      current().teeth = teeth.includes(n) ? teeth.filter((x) => x !== n) : [...teeth, n];
      renderTeeth();
      renderTabs();
      renderSummary();
    }),
  );

  function renderPhysical() {
    const box = $("physical-box");
    box.hidden = nature() !== "physical";
    const list = $("physical-list");
    const items = current().physical;
    list.replaceChildren(
      ...(items.length ? [] : [el("div", { class: "td-empty-box" }, "Nenhum material físico adicionado a este trabalho.")]),
      ...items.map((p, i) => {
        const field = (label, key, type, placeholder) =>
          el("label", { class: "td-field" }, el("span", { class: "td-label" }, label),
            el("input", { class: "td-input", type, value: p[key] || "", placeholder, oninput: (e) => (p[key] = e.target.value) }));
        return el("div", { class: "td-material-row" },
          el("span", {}, i + 1),
          el("div", {},
            el("div", { class: "td-grid" }, field("Descrição *", "description", "text", "Ex.: Molde superior em silicone"), field("Data de envio *", "shipping_date", "date", "")),
            field("Informação adicional", "additional_information", "text", "Acondicionamento, transportadora…")),
          el("button", { type: "button", "aria-label": `Remover material ${i + 1}`, onclick: () => { items.splice(i, 1); renderPhysical(); } }, "×"));
      }),
    );
  }
  $("add-physical").addEventListener("click", () => {
    current().physical.push({ description: "", shipping_date: "", additional_information: "" });
    renderPhysical();
  });

  function renderSummary() {
    const client = catalog.clients.find((c) => String(c.id) === String(clientSelect.value));
    const dentist = client && client.dentists.find((d) => String(d.id) === String(dentistSelect.value));
    const row = (dt, dd) => el("div", {}, el("dt", {}, dt), el("dd", {}, dd));
    $("summary").replaceChildren(
      row("Cliente", client ? client.name : "—"),
      row("Dentista", dentist ? dentist.name : "Por indicar"),
      row("Paciente", form.elements.patient.value || "Por preencher"),
      ...state.works.map((w, i) => {
        const type = catalog.types.find((t) => t.id === w.type);
        return row(`Trabalho ${letter(i)}`, `${type ? type.name : "—"} · ${[...w.teeth].sort((a, b) => a - b).join(", ") || "Sem dentes"}`);
      }),
      row("Natureza", nature() === "physical" ? "Físico" : "Digital"),
    );
  }
  form.elements.patient.addEventListener("input", renderSummary);

  function select(i) {
    state.active = i;
    renderAll();
  }

  function renderAll() {
    renderTabs();
    renderTypes();
    renderTech();
    renderTeeth();
    renderPhysical();
    renderSummary();
  }

  $("add-work").addEventListener("click", () => {
    const base = state.works[0] || {};
    state.works.push({ id: null, type: catalog.types[0]?.id ?? null, material: base.material ?? catalog.materials[0]?.id ?? null, color: base.color ?? "", teeth: [], physical: [] });
    select(state.works.length - 1);
  });
  $("remove-work").addEventListener("click", () => {
    if (state.works.length < 2) return;
    state.works.splice(state.active, 1);
    select(Math.max(0, state.active - 1));
  });

  form.querySelectorAll("[data-nature]").forEach((button) =>
    button.addEventListener("click", () => {
      form.querySelector(`input[name="nature"][value="${button.dataset.nature}"]`).checked = true;
      form.querySelectorAll("[data-nature]").forEach((b) => b.classList.toggle("is-selected", b === button));
      renderPhysical();
      renderSummary();
    }),
  );

  form.addEventListener("submit", () => {
    $("works_json").value = JSON.stringify(state.works);
  });

  fillDentists();
  renderAll();
})();
