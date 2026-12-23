// Modo de edição: a página vira um formulário de componentes. Nada é salvo.
(() => {
  const COLORS = { "Verde-petróleo": "#00706f", Amarelo: "#ffd23f", Rosa: "#ff8fab", Menta: "#d5f3ea", Branco: "#ffffff", Tinta: "#0b2a33" };
  const DARK = ["#00706f", "#0b2a33"], GRID = 8;
  const body = document.body, insp = $("insp"), sel = $("sel"), form = $("props"), toggle = $("toggle");
  const all = [...document.querySelectorAll("[data-c]")];
  const state = new Map();
  let cur = null, frame = 0;

  const get = el => {
    if (!state.has(el)) state.set(el, { x: 0, y: 0, r: 0, s: 1, color: null, text: el.dataset.text || el.textContent, original: el.dataset.text || el.textContent, gone: false });
    return state.get(el);
  };
  const kind = el => el.dataset.kind;

  function apply(el) {
    const p = get(el), k = kind(el);
    if (k !== "band") el.style.transform = p.x || p.y || p.r || p.s !== 1 ? `translate(${p.x}px,${p.y}px) rotate(${p.r}deg) scale(${p.s})` : "";
    el.classList.toggle("gone", p.gone);
    if (p.color) {
      const on = DARK.includes(p.color) ? "#ffffff" : "#0b2a33";
      if (k === "band") { el.style.setProperty("--bg", p.color); el.style.setProperty("--fg", on); }
      else if (k === "btn") { el.style.setProperty("--b", p.color); el.style.setProperty("--t", on); }
      else if (k === "img") el.style.background = p.color;
      else el.style.color = p.color;
    }
  }
  function setText(el, t) {
    get(el).text = t;
    if (el.id === "name") layoutName(t || " "); else el.textContent = t;
  }
  function pick(el) {
    if (cur) { cur.classList.remove("picked"); }
    cur = el;
    form.hidden = !el;
    $("insp-name").textContent = el ? el.dataset.c : "Propriedades";
    $("insp-help").hidden = !!el;
    sel.hidden = !el;
    if (!el) return;
    el.classList.add("picked");
    const p = get(el), k = kind(el);
    form.querySelector(".p-text").hidden = !(k === "text" || k === "btn");
    form.querySelectorAll(".p-move").forEach(e => e.hidden = k === "band");
    sel.classList.toggle("band", k === "band");
    form.text.value = p.text.trim();
    sync();
    if (innerWidth < 640) { // no celular o painel fica embaixo: sobe o item para ele não ficar coberto
      const r = el.getBoundingClientRect(), floor = insp.getBoundingClientRect().top - 24;
      if (k !== "band" && r.bottom > floor) scrollBy({ top: Math.min(r.bottom - floor, r.top - 80), behavior: "smooth" });
    }
  }
  function sync() {
    const p = get(cur);
    form.rot.value = p.r; form.scale.value = p.s;
    $("hide").textContent = p.gone ? "Mostrar" : "Esconder";
    for (const b of $("swatches").children) b.setAttribute("aria-pressed", b.dataset.v === p.color);
  }
  function follow() {
    if (!body.classList.contains("design")) return;
    if (cur) {
      const r = cur.getBoundingClientRect(), pad = kind(cur) === "band" ? -4 : 4;
      Object.assign(sel.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
    }
    frame = requestAnimationFrame(follow);
  }

  function design(on) {
    body.classList.toggle("design", on);
    toggle.setAttribute("aria-pressed", on);
    toggle.textContent = on ? (matchMedia("(pointer: coarse)").matches ? "Executar" : "Executar (F9)") : "Mexer neste site";
    insp.hidden = !on;
    for (const el of all) on ? el.setAttribute("tabindex", "0") : el.removeAttribute("tabindex");
    cancelAnimationFrame(frame);
    if (on) follow(); else pick(null);
  }
  toggle.addEventListener("click", () => design(!body.classList.contains("design")));
  addEventListener("keydown", e => {
    if (e.key === "F9") { e.preventDefault(); return design(!body.classList.contains("design")); }
    if (!body.classList.contains("design")) return;
    if (e.key === "Escape") return cur ? pick(null) : design(false);
    if (insp.contains(document.activeElement) || !cur || kind(cur) === "band") return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { e.preventDefault(); const p = get(cur); p.x += d[0] * GRID; p.y += d[1] * GRID; apply(cur); }
    if (e.key === "Delete") { get(cur).gone = true; apply(cur); sync(); }
  });
  document.addEventListener("focusin", e => {
    if (body.classList.contains("design") && e.target.matches("[data-c]") && e.target !== cur) pick(e.target);
  });

  // em edição, clique seleciona em vez de abrir link
  const main = document.querySelector("main");
  main.addEventListener("click", e => {
    if (body.classList.contains("design") && e.target.closest("a,[data-c]:not([data-kind=band])")) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  main.addEventListener("dragstart", e => { if (body.classList.contains("design")) e.preventDefault(); });

  let drag = null;
  main.addEventListener("pointerdown", e => {
    if (!body.classList.contains("design") || e.button) return;
    if (e.target.closest("#run,#idx,#copy")) return; // os botões da simulação continuam funcionando
    const el = e.target.closest("[data-c]");
    if (!el) return;
    const again = el === cur;
    if (!again) pick(el);
    if (kind(el) === "band" || (e.pointerType === "touch" && !again)) return; // no toque: primeiro seleciona, depois arrasta
    e.preventDefault();
    el.focus({ preventScroll: true });
    const p = get(el);
    drag = { mode: "move", id: e.pointerId, x: e.clientX, y: e.clientY, ox: p.x, oy: p.y };
  });
  sel.addEventListener("pointerdown", e => {
    if (e.target.tagName !== "I" || !cur) return;
    e.preventDefault();
    const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    drag = { mode: "size", id: e.pointerId, cx, cy, d: Math.hypot(e.clientX - cx, e.clientY - cy), s: get(cur).s };
  });
  addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = get(cur);
    if (drag.mode === "move") {
      p.x = Math.round((drag.ox + e.clientX - drag.x) / GRID) * GRID;
      p.y = Math.round((drag.oy + e.clientY - drag.y) / GRID) * GRID;
    } else {
      p.s = Math.max(.5, Math.min(2, +(drag.s * Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) / drag.d).toFixed(2)));
      sync();
    }
    apply(cur);
  });
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => drag = null);

  for (const [name, v] of Object.entries(COLORS)) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.v = v; b.style.background = v; b.setAttribute("aria-label", name); b.title = name;
    b.addEventListener("click", () => { get(cur).color = v; apply(cur); sync(); });
    $("swatches").append(b);
  }
  form.addEventListener("submit", e => e.preventDefault());
  form.text.addEventListener("input", () => setText(cur, form.text.value));
  form.rot.addEventListener("input", () => { get(cur).r = +form.rot.value; apply(cur); });
  form.scale.addEventListener("input", () => { get(cur).s = +form.scale.value; apply(cur); });
  $("hide").addEventListener("click", () => { const p = get(cur); p.gone = !p.gone; apply(cur); sync(); });
  const start = new Map(all.map(el => [el, el.getAttribute("style") || ""]));
  $("reset").addEventListener("click", () => {
    for (const [el, p] of state) {
      if (p.text !== p.original) setText(el, p.original);
      el.setAttribute("style", start.get(el));
      el.classList.remove("gone");
    }
    state.clear();
    pick(null);
  });
})();
