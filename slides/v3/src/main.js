import "./style.css";
import { SLIDES } from "./slides.js";

const stage = document.getElementById("slide-stage");
const topKicker = document.getElementById("top-kicker");
const topSpeaker = document.getElementById("top-speaker");
const counter = document.getElementById("slide-counter");
const progressFill = document.getElementById("progress-fill");
const progressDots = document.getElementById("progress-dots");
const btnPrev = document.getElementById("btn-prev");
const btnNext = document.getElementById("btn-next");
const btnMotion = document.getElementById("btn-motion");
const btnFullscreen = document.getElementById("btn-fullscreen");
const btnOverview = document.getElementById("btn-overview");
const overviewDialog = document.getElementById("overview-dialog");
const overviewGrid = document.getElementById("overview-grid");
const notesDialog = document.getElementById("notes-dialog");
const notesMeta = document.getElementById("notes-slide-label");
const notesBody = document.getElementById("notes-body");
const printDeck = document.getElementById("print-deck");

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let userPausedMotion = reducedMotionQuery.matches;
let currentIdx = 0;
let cleanupSlide = null;

function isMotionPaused() {
  return userPausedMotion || reducedMotionQuery.matches;
}

function syncMotionButton() {
  const paused = isMotionPaused();
  document.body.classList.toggle("motion-paused", paused);
  // WCAG 2.2.2: label flips between Pause/Resume without aria-pressed
  btnMotion.textContent = paused ? "Resume motion" : "Pause motion";
}

btnMotion.addEventListener("click", () => {
  userPausedMotion = !userPausedMotion;
  syncMotionButton();
});
reducedMotionQuery.addEventListener("change", syncMotionButton);
syncMotionButton();

// Build progress dots & overview grid
progressDots.innerHTML = SLIDES.map(
  (s, i) => `<span class="progress-dot" data-idx="${i}"></span>`
).join("");

overviewGrid.innerHTML = SLIDES.map(
  (s, i) => `
    <button type="button" class="overview-card" data-idx="${i}">
      <span class="overview-num">${String(i + 1).padStart(2, "0")} · ${s.kicker}</span>
      <span class="overview-title">${s.title}</span>
    </button>
  `
).join("");

overviewGrid.addEventListener("click", (e) => {
  const card = e.target.closest(".overview-card");
  if (!card) return;
  const idx = Number(card.dataset.idx);
  overviewDialog.close();
  goTo(idx);
});

// Feature-detected fallbacks for <dialog closedby="any"> and invoker commands (modern-web-guidance)
if (!("commandForElement" in HTMLButtonElement.prototype)) {
  btnOverview.addEventListener("click", () => overviewDialog.showModal());
}
if (!("closedBy" in HTMLDialogElement.prototype)) {
  const outside = (e, d) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOut = false;
  overviewDialog.addEventListener("pointerdown", (e) => { pressedOut = outside(e, overviewDialog); });
  overviewDialog.addEventListener("pointerup", (e) => { if (pressedOut && outside(e, overviewDialog)) overviewDialog.close(); });
}

function mountSlideDOM(idx) {
  if (typeof cleanupSlide === "function") {
    try { cleanupSlide(); } catch {}
    cleanupSlide = null;
  }
  const slide = SLIDES[idx];
  const node = document.createElement("section");
  const maybeCleanup = slide.render(node, { isMotionPaused });
  if (typeof maybeCleanup === "function") cleanupSlide = maybeCleanup;

  stage.replaceChildren(node);
  topKicker.textContent = slide.kicker;
  topSpeaker.textContent = slide.speaker;
  counter.textContent = `${idx + 1} / ${SLIDES.length}`;
  progressFill.style.width = `${((idx + 1) / SLIDES.length) * 100}%`;
  btnPrev.disabled = idx === 0;
  btnNext.disabled = idx === SLIDES.length - 1;
  document.title = `${slide.title} | MedAgentBench UCLA v3`;

  progressDots.querySelectorAll(".progress-dot").forEach((d, i) => {
    d.classList.toggle("is-active", i === idx);
  });
  overviewGrid.querySelectorAll(".overview-card").forEach((c, i) => {
    c.classList.toggle("is-current", i === idx);
  });

  notesMeta.textContent = `Slide ${idx + 1} / ${SLIDES.length} · ${slide.speaker}`;
  notesBody.textContent = slide.notes;

  if (location.hash !== `#slide-${idx + 1}`) {
    history.replaceState(null, "", `#slide-${idx + 1}`);
  }
}

function goTo(targetIdx, { instant = false } = {}) {
  const next = Math.max(0, Math.min(SLIDES.length - 1, targetIdx));
  if (next === currentIdx && stage.childElementCount > 0) return;
  const direction = next >= currentIdx ? "forward" : "backward";
  currentIdx = next;

  if (instant || isMotionPaused() || !document.startViewTransition) {
    mountSlideDOM(currentIdx);
    return;
  }
  document.startViewTransition({
    update: () => mountSlideDOM(currentIdx),
    types: [direction],
  });
}

btnPrev.addEventListener("click", () => goTo(currentIdx - 1));
btnNext.addEventListener("click", () => goTo(currentIdx + 1));

btnFullscreen.addEventListener("click", () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

// Keyboard navigation (disabled inside modal or interactive inputs)
document.addEventListener("keydown", (e) => {
  if (overviewDialog.open) return;
  if (e.target.closest("input, textarea, select")) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !e.target.closest("button"))) {
    e.preventDefault();
    goTo(currentIdx + 1);
  } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
    e.preventDefault();
    goTo(currentIdx - 1);
  } else if (e.key === "Home") {
    e.preventDefault();
    goTo(0);
  } else if (e.key === "End") {
    e.preventDefault();
    goTo(SLIDES.length - 1);
  } else if (e.key.toLowerCase() === "g") {
    e.preventDefault();
    overviewDialog.showModal();
  } else if (e.key.toLowerCase() === "n") {
    e.preventDefault();
    notesDialog.togglePopover?.();
  } else if (e.key.toLowerCase() === "f") {
    e.preventDefault();
    btnFullscreen.click();
  }
});

// Populate print container cleanly before print
window.addEventListener("beforeprint", () => {
  printDeck.innerHTML = "";
  for (const s of SLIDES) {
    const wrap = document.createElement("div");
    wrap.className = "print-page";
    s.render(wrap, { isMotionPaused: () => true });
    printDeck.appendChild(wrap);
  }
});

// Initial route from URL hash (#slide-N)
const m = location.hash.match(/^#slide-(\d+)$/);
const startIdx = m ? Math.max(0, Math.min(SLIDES.length - 1, Number(m[1]) - 1)) : 0;
goTo(startIdx, { instant: true });
