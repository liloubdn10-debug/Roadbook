let APP_DATA = null;
let CURRENT_ID = null;

const menuBtn = document.getElementById("menuBtn");
const closeBtn = document.getElementById("closeBtn");
const drawer = document.getElementById("drawer");
const backdrop = document.getElementById("backdrop");
const nav = document.getElementById("nav");
const content = document.getElementById("content");
const appTitle = document.getElementById("appTitle");
const appSubtitle = document.getElementById("appSubtitle");
const pageTitle = document.getElementById("pageTitle");

function openDrawer(){
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
  menuBtn.setAttribute("aria-expanded", "true");
  backdrop.hidden = false;
}

function closeDrawer(){
  drawer.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
  menuBtn.setAttribute("aria-expanded", "false");
  backdrop.hidden = true;
}

menuBtn.addEventListener("click", () => {
  if (drawer.classList.contains("open")) closeDrawer();
  else openDrawer();
});
closeBtn.addEventListener("click", closeDrawer);
backdrop.addEventListener("click", closeDrawer);

// Fermer au swipe gauche (simple)
let touchStartX = null;
drawer.addEventListener("touchstart", (e) => {
  touchStartX = e.touches[0].clientX;
});
drawer.addEventListener("touchend", (e) => {
  if (touchStartX === null) return;
  const endX = e.changedTouches[0].clientX;
  if (endX < touchStartX - 50) closeDrawer();
  touchStartX = null;
});

// Charger les données
fetch("data/content.json")
  .then(r => r.json())
  .then(data => {
    APP_DATA = data;
    appTitle.textContent = data.app?.title ?? "Roadbook";
    appSubtitle.textContent = data.app?.subtitle ?? "";

    // Construire le menu (tri alphabétique)
    const items = [...(data.sections ?? [])].sort((a, b) =>
      (a.title ?? "").localeCompare((b.title ?? ""), "fr", { sensitivity: "base" })
    );

    nav.innerHTML = "";
    for (const item of items) {
      const a = document.createElement("a");
      a.href = `#${encodeURIComponent(item.id)}`;
      a.dataset.id = item.id;
      a.textContent = item.title ?? item.id;
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        navigateTo(item.id);
        closeDrawer();
      });
      nav.appendChild(a);
    }

    // Navigation initiale
    const initial = getSectionIdFromHash() || data.app?.defaultSectionId || items[0]?.id;
    navigateTo(initial);
  })
  .catch(err => {
    content.innerHTML = `<div class="card"><h2>Erreur</h2><p class="muted">Impossible de charger data/content.json</p></div>`;
    console.error(err);
  });

// Changement via back/forward
window.addEventListener("hashchange", () => {
  const id = getSectionIdFromHash();
  if (id) navigateTo(id, { pushHash: false });
});

// Navigation
function getSectionIdFromHash(){
  const h = (location.hash || "").replace(/^#/, "");
  if (!h) return null;
  try { return decodeURIComponent(h); } catch { return h; }
}

function navigateTo(id, opts = { pushHash: true }){
  if (!APP_DATA) return;
  const section = (APP_DATA.sections || []).find(s => s.id === id);

  if (!section) {
    renderNotFound(id);
    return;
  }

  CURRENT_ID = id;

  if (opts.pushHash) {
    location.hash = encodeURIComponent(id);
  }

  // Active state menu
  for (const a of nav.querySelectorAll("a")) {
    a.classList.toggle("active", a.dataset.id === id);
  }

  pageTitle.textContent = section.title ?? id;
  renderSection(section);
}

function renderNotFound(id){
  pageTitle.textContent = "Introuvable";
  content.innerHTML = `
    <div class="card">
      <h2>Section introuvable</h2>
      <p class="muted">Aucune section avec l’id : ${escapeHtml(id)}</p>
    </div>
  `;
}

function renderSection(section){
  // section.content: array of blocks
  const blocks = section.blocks ?? [];
  const html = blocks.map(renderBlock).join("");

  content.innerHTML = `
    <div class="card">
      ${section.intro ? `<p class="muted">${escapeHtml(section.intro)}</p>` : ""}
      ${html || `<p class="muted">Contenu à remplir…</p>`}
    </div>
  `;
}

function renderBlock(block){
  const type = block.type ?? "text";

  if (type === "title") {
    return `<h2>${escapeHtml(block.text ?? "")}</h2>`;
  }

  if (type === "text") {
    return `<p class="muted">${escapeHtml(block.text ?? "")}</p>`;
  }

  if (type === "list") {
    const items = (block.items ?? []).map(x => `<li>${escapeHtml(x)}</li>`).join("");
    return items ? `<ul>${items}</ul>` : "";
  }

  if (type === "image") {
    // block.src ex: images/plan.png
    const alt = block.alt ?? "";
    return block.src ? `<img class="photo" src="${block.src}" alt="${escapeHtml(alt)}">` : "";
  }

  if (type === "link") {
    // block.href + block.label
    if (!block.href) return "";
    const label = block.label ?? block.href;
    return `<p><a class="btnlike" href="${block.href}" target="_blank" rel="noopener">${escapeHtml(label)}</a></p>`;
  }

  if (type === "cards") {
    // simple cards grid inside the main card
    const cards = (block.items ?? []).map(ci => `
      <div class="mini-card">
        <strong>${escapeHtml(ci.title ?? "")}</strong>
        ${ci.text ? `<div class="muted" style="margin-top:6px">${escapeHtml(ci.text)}</div>` : ""}
      </div>
    `).join("");

    return `
      <div class="mini-grid">
        ${cards}
      </div>
    `;
  }

  return "";
}

// Styles for optional internal components (quick inject, keeps files minimal)
const styleExtra = document.createElement("style");
styleExtra.textContent = `
  .btnlike{ display:inline-block; padding:10px 12px; border:1px solid #ddd; border-radius:12px; background:#fff; color:#111; text-decoration:none; }
  .mini-grid{ display:grid; gap:10px; margin-top:10px; }
  .mini-card{ background:#fff; border:1px solid #e9e9e9; border-radius:12px; padding:12px; }
`;
document.head.appendChild(styleExtra);

// Service Worker (offline)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js");
  });
}

function escapeHtml(str){
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}