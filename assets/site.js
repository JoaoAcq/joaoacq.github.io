const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = id => document.getElementById(id);

/* ---------- nome que estica perto do cursor (eixo de largura da fonte Anybody) ---------- */
const nameEl = $("name");
const REST = 90, AMP = 58;
let letters = [], pointer = null, raf = 0;

function layoutName(text = nameEl.dataset.text || nameEl.textContent) {
  nameEl.dataset.text = text;
  nameEl.setAttribute("aria-label", text);
  const words = text.trim().split(/\s+/), narrow = innerWidth < 640;
  const lines = narrow || words.length < 3 ? words : [words.slice(0, -1).join(" "), words[words.length - 1]];
  nameEl.replaceChildren(...lines.map(l => {
    const ln = document.createElement("span");
    ln.className = "ln";
    ln.setAttribute("aria-hidden", "true");
    for (const ch of l) {
      const s = document.createElement("span");
      s.textContent = ch === " " ? "\u00a0" : ch;
      ln.append(s);
    }
    return ln;
  }));
  const pad = parseFloat(getComputedStyle(nameEl.parentElement).paddingLeft);
  const room = nameEl.parentElement.clientWidth - pad * 2;
  const cap = innerHeight * (narrow ? .24 : .31);
  letters = [];
  for (const ln of nameEl.children) {
    ln.style.fontSize = "100px";
    ln.style.fontSize = Math.min(room / ln.offsetWidth * 97, cap) + "px";
    letters.push([...ln.children].map(s => ({ s, x: s.offsetLeft + s.offsetWidth / 2, w: REST, line: ln })));
  }
}
function tick() {
  let moving = false;
  for (const row of letters) {
    if (!row.length) continue;
    const box = row[0].line, h = box.offsetHeight, reach = Math.max(h * .95, 90);
    const top = box.offsetTop + h / 2;
    const near = row.map(l => {
      if (!pointer) return 0;
      const dx = (l.x - pointer.x) / reach, dy = (top - pointer.y) / (h * 1.1);
      return Math.exp(-(dx * dx + dy * dy));
    });
    const mean = near.reduce((a, b) => a + b, 0) / near.length; // mantém a largura da linha estável
    row.forEach((l, i) => {
      const goal = Math.max(50, Math.min(150, REST + AMP * (near[i] - mean) * 1.25));
      l.w += (goal - l.w) * .16;
      if (Math.abs(goal - l.w) > .2) moving = true;
      l.s.style.fontStretch = l.w.toFixed(1) + "%";
    });
  }
  raf = moving || sweeping ? requestAnimationFrame(tick) : 0;
}
let sweeping = false;
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
function aim(e) {
  if (calm || document.body.classList.contains("design")) return;
  const r = nameEl.getBoundingClientRect();
  sweeping = false;
  pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  wake();
}
const heroEl = nameEl.parentElement;
heroEl.addEventListener("pointermove", aim);
heroEl.addEventListener("pointerdown", aim);
heroEl.addEventListener("pointerleave", () => { pointer = null; wake(); });
function sweep() { // uma passada só, para mostrar que as letras reagem
  if (calm) return;
  const t0 = performance.now(), W = nameEl.offsetWidth, H = nameEl.offsetHeight;
  sweeping = true;
  (function step(t) {
    if (!sweeping) return;
    const k = (t - t0) / 1500;
    if (k >= 1) { sweeping = false; pointer = null; wake(); return; }
    pointer = { x: W * k, y: H * k };
    wake();
    requestAnimationFrame(step);
  })(t0);
}
window.layoutName = layoutName;
document.fonts.load("900 100px Anybody").finally(() => { layoutName(); sweep(); });
let lastW = innerWidth;
addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; layoutName(); drawBoard(); } });
$("me").addEventListener("error", e => { e.target.remove(); document.querySelector(".intro").style.gridTemplateColumns = "1fr"; });

/* ---------- simulação de busca com e sem índice ---------- */
const TOTAL = 1200, PER_BLOCK = 10;
const cv = $("blocks"), ctx = cv.getContext("2d");
const board = { read: 0, hit: -1, only: -1, indexed: false, busy: false };
let wanted = 7342;
const fmt = n => n.toLocaleString("pt-BR");

function drawBoard() {
  const w = cv.clientWidth, cols = w < 480 ? 30 : 40, rows = TOTAL / cols, cell = w / cols, dpr = Math.min(devicePixelRatio || 1, 2);
  cv.style.height = rows * cell + "px";
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); }
  cv.height = Math.round(rows * cell * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = Math.max(1, cell * .14);
  for (let i = 0; i < TOTAL; i++) {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
    const lit = board.only >= 0 ? i === board.only : i < board.read;
    ctx.fillStyle = lit ? "#00706f" : "#ffffff";
    ctx.fillRect(x + g / 2, y + g / 2, cell - g, cell - g);
  }
  if (board.hit >= 0) {
    const x = (board.hit % cols) * cell, y = Math.floor(board.hit / cols) * cell, p = cell * .55;
    ctx.fillStyle = "#0b2a33"; ctx.fillRect(x - p, y - p, cell + p * 2, cell + p * 2);
    ctx.fillStyle = "#ff8fab"; ctx.fillRect(x - p + 3, y - p + 3, cell + p * 2 - 6, cell + p * 2 - 6);
  }
}
const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
function say(big, small) {
  const s = document.createElement("strong");
  s.textContent = big;
  $("result").replaceChildren(s, small);
}
function showSql() { $("sql").textContent = `select * from notas\n where numero = ${wanted}`; }

async function search() {
  if (board.busy) return;
  board.busy = true;
  $("run").disabled = $("idx").disabled = true;
  const target = Math.floor((wanted - 1) / PER_BLOCK), steps = [...$("tree").children];
  steps.forEach(s => s.classList.remove("on"));
  Object.assign(board, { read: 0, hit: -1, only: -1 });
  drawBoard();
  if (board.indexed) {
    for (const s of steps) { await wait(260); s.classList.add("on"); }
    await wait(260);
    board.only = board.hit = target;
    drawBoard();
    say("4 blocos lidos", "Três do índice e um da tabela. O índice também tem custo: cada gravação passa a atualizar os dois.");
  } else {
    await new Promise(done => {
      const t0 = performance.now(), dur = calm ? 1 : 2600;
      (function step(t) {
        board.read = Math.min(TOTAL, Math.max(0, Math.round((t - t0) / dur * TOTAL)));
        if (board.read > target) board.hit = target;
        drawBoard();
        board.read < TOTAL ? requestAnimationFrame(step) : done();
      })(t0);
    });
    say("1.200 blocos lidos", `Sem índice, o banco leu a tabela inteira para achar a nota ${fmt(wanted)}. Agora crie o índice e busque de novo.`);
  }
  $("run").disabled = $("idx").disabled = false;
  board.busy = false;
  $("run").textContent = "Buscar outra nota";
}
$("run").addEventListener("click", () => {
  if ($("run").textContent !== "Buscar a nota") { wanted = 1 + Math.floor(Math.random() * TOTAL * PER_BLOCK); showSql(); }
  search();
});
$("idx").addEventListener("click", () => {
  board.indexed = !board.indexed;
  Object.assign(board, { read: 0, hit: -1, only: -1 });
  $("idx").setAttribute("aria-pressed", board.indexed);
  $("idx").textContent = board.indexed ? "Apagar índice" : "Criar índice";
  $("tree").hidden = !board.indexed;
  [...$("tree").children].forEach(s => s.classList.remove("on"));
  $("run").textContent = "Buscar a nota";
  board.indexed ? say("Índice criado", `Busque a nota ${fmt(wanted)} e compare quantos blocos o banco lê.`) : say("Índice apagado", "A próxima busca lê a tabela inteira.");
  drawBoard();
});
drawBoard();

/* ---------- projetos publicados, direto do GitHub ---------- */
const HIDE = ["joaoacq", "joaoacq.github.io", "convite-padrinhos"]; // nunca aparecem no site
const TEXT = {
  "raio-x-nfe": { title: "Raio-X da NF-e", text: "Você solta o XML e ele mostra o que não bate na nota: chave, CNPJ, impostos e totais. Já lê IBS, CBS e CNPJ com letras.", tech: "JavaScript, com testes automáticos", demo: "https://joaoacq.github.io/raio-x-nfe/" },
  Agente_Culinario_IA: { title: "Chef IA & Cia", text: "Assistente de cozinha com três agentes que trocam contexto entre si. Fiz para um concurso da Alura.", tech: "Python e API do Gemini" }
};
function item(r) {
  const k = TEXT[r.name] || {}, li = document.createElement("li"), h = document.createElement("h3"), a = document.createElement("a");
  a.href = k.demo || r.html_url; a.textContent = k.title || r.name.replace(/[_-]+/g, " "); h.append(a);
  const p = document.createElement("p"); p.textContent = k.text || r.description || "";
  const t = document.createElement("p"); t.className = "tech"; t.textContent = k.tech || r.language || "";
  if (k.demo) { const c = document.createElement("a"); c.href = r.html_url; c.textContent = "Ver o código"; t.append(". ", c); }
  const b = document.createElement("b"); b.textContent = "No ar";
  li.append(h, p, t, b);
  return li;
}
fetch("https://api.github.com/users/JoaoAcq/repos?per_page=100&sort=pushed")
  .then(r => r.ok ? r.json() : Promise.reject(r.status))
  .then(list => {
    const pub = list.filter(r => !r.fork && !r.archived && !HIDE.includes(r.name.toLowerCase()));
    if (!pub.length) return;
    document.querySelectorAll("[data-static]").forEach(e => e.remove());
    $("items").prepend(...pub.map(item));
  })
  .catch(() => {}); // sem resposta da API, fica a lista que já está no HTML

$("copy").addEventListener("click", async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText("vitorjoaoacq@gmail.com"); b.textContent = "E-mail copiado"; }
  catch { b.textContent = "Não deu, copie pelo link"; }
  setTimeout(() => b.textContent = "Copiar e-mail", 2500);
});
