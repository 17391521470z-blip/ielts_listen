const state = {
  view: "home",
  modalOpen: false,
  selection: { book: null, test: null, section: null },
  speedIndex: 1,
};

const speeds = [0.75, 1, 1.25, 1.5, 1.75, 2];

const els = {
  home: document.getElementById("view-home"),
  practice: document.getElementById("view-practice"),
  practiceTitle: document.getElementById("practice-title"),
  practiceSubtitle: document.getElementById("practice-subtitle"),
  dialogList: document.querySelector(".dialogList"),
  modal: document.getElementById("modal"),
  modalTitle: document.getElementById("modal-title"),
  modalClose: document.getElementById("modal-close"),
  openPicker: document.getElementById("open-picker"),
  backHome: document.getElementById("back-home"),
  bookGrid: document.getElementById("book-grid"),
  modalBody: document.getElementById("modal-body"),
  submitCheck: document.getElementById("submit-check"),
  scoreLine: document.querySelector(".scoreLine"),
  scoreValue: document.getElementById("score-value"),
  resetAll: document.getElementById("reset-all"),
  speedBtn: document.querySelector(".playerSpeed"),
  speedMenu: document.querySelector(".playerSpeedMenu"),
  playerBtn: document.getElementById("player-btn"),
  playerTimeCur: document.querySelector(".playerTime--cur"),
  playerTimeEnd: document.querySelector(".playerTime--end"),
  playerTrackFill: document.querySelector(".playerTrack__fill"),
  playerTrackThumb: document.querySelector(".playerTrack__thumb"),
  playerTrack: document.querySelector(".playerTrack"),
  uploadBtn: document.getElementById("upload-btn"),
  uploadInput: document.getElementById("upload-input"),
  errorBook: document.getElementById("error-book"),
  errorList: document.getElementById("error-list"),
  errorEmpty: document.getElementById("error-empty"),
  clearErrors: document.getElementById("clear-errors"),
  exportErrors: document.getElementById("export-errors"),
  showAllTranslations: document.getElementById("show-all-translations"),
};

const sample = {
  practiceSubtitle: els.practiceSubtitle ? els.practiceSubtitle.textContent : "",
  dialogListHtml: els.dialogList ? els.dialogList.innerHTML : "",
};

let activeBlankInput = null;

let audio = null;
let seeking = false;

let currentItems = [];
let lastErrors = [];

function commitActiveBlank() {
  const span = activeBlankInput;
  if (!span) return;

  span.contentEditable = "false";
  span.classList.remove("is-editing");
  span.blur();

  activeBlankInput = null;
}

function beginBlankEdit(span) {
  if (!span || !(span instanceof HTMLElement)) return;
  if (!span.classList.contains("blank")) return;

  if (activeBlankInput) commitActiveBlank();

  span.contentEditable = "true";
  span.classList.add("is-editing");
  activeBlankInput = span;

  span.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(span);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function jumpToNextBlank() {
  if (!els.dialogList) return;

  const all = Array.from(
    els.dialogList.querySelectorAll("span.blank")
  );
  if (!all.length) return;

  let idx = -1;
  if (activeBlankInput && els.dialogList.contains(activeBlankInput)) {
    idx = all.indexOf(activeBlankInput);
  } else if (document.activeElement) {
    const el = document.activeElement.closest("span.blank");
    if (el && els.dialogList.contains(el)) idx = all.indexOf(el);
  }

  idx = idx >= 0 ? (idx + 1) % all.length : 0;

  if (activeBlankInput) commitActiveBlank();

  const target = all[idx];
  if (!target) return;
  beginBlankEdit(target);
  target.scrollIntoView({ block: "center", behavior: "smooth" });
}

const books = Array.from({ length: 11 }, (_, i) => {
  const num = 10 + i;
  return { key: `剑${num}`, num, title: `IELTS ${num}` };
});

function getCoverUrl(num) {
  const imageSize = "portrait_4_3";
  const base =
    "modern minimalist IELTS academic book cover, bold typography, geometric shapes, clean layout, studio lighting, high contrast, ultra detailed, 4k";
  const palette =
    num === 20
      ? "vibrant red palette, white typography, dynamic diagonal shapes"
      : "deep indigo and purple palette, subtle abstract pattern";
  const prompt = `${base}, ${palette}, text: IELTS ${num}`;

  return `https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    prompt
  )}&image_size=${imageSize}`;
}

function renderBooks() {
  if (!els.bookGrid) return;

  const nodes = books.map((b) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bookCard";
    btn.setAttribute("data-book", b.key);

    const img = document.createElement("img");
    img.className = "bookCard__cover";
    img.alt = `${b.title} 封面`;
    img.loading = "lazy";
    img.src = getCoverUrl(b.num);

    const meta = document.createElement("div");
    meta.className = "bookCard__meta";

    const name = document.createElement("div");
    name.className = "bookCard__name";
    name.textContent = b.title;

    meta.append(name);
    btn.append(img, meta);

    return btn;
  });

  els.bookGrid.replaceChildren(...nodes);
}

function setHidden(el, hidden) {
  if (!el) return;
  el.classList.toggle("is-hidden", hidden);
}

function setView(nextView) {
  state.view = nextView;
  setHidden(els.home, nextView !== "home");
  setHidden(els.practice, nextView !== "practice");
}

function openModal() {
  state.modalOpen = true;
  setHidden(els.modal, false);
  document.body.style.overflow = "hidden";
}

function closeModal() {
  state.modalOpen = false;
  setHidden(els.modal, true);
  document.body.style.overflow = "";
}

function getBookTitle(book) {
  const match = String(book || "").match(/(\d+)/);
  if (match) return `剑桥雅思 ${match[1]}`;
  return String(book || "未选择书本");
}

function setBook(book) {
  state.selection.book = book;
  state.selection.test = null;
  state.selection.section = null;
  if (els.modalTitle) els.modalTitle.textContent = getBookTitle(book);
}

function getBookSlug(book) {
  const match = String(book || "").match(/(\d+)/);
  if (!match) return null;
  return `ielts${match[1]}`;
}

function getSectionDataPath() {
  const { book, test, section } = state.selection;
  const slug = getBookSlug(book);
  if (!slug || !test || !section) return null;
  return `./data/${slug}/test${test}/section${section}.json`;
}

function getBlankSize(answer) {
  const len = String(answer || "").trim().length;
  if (len <= 2) return "blank--xs";
  if (len <= 5) return "blank--s";
  if (len <= 12) return "blank--m";
  return "blank--l";
}

function buildDialogTextNodes(text, blanks) {
  const frag = document.createDocumentFragment();
  const raw = String(text || "");
  const parts = raw.split("____");
  const list = Array.isArray(blanks) ? blanks : [];
  const gapCount = Math.max(0, parts.length - 1);

  for (let i = 0; i < parts.length; i += 1) {
    frag.append(document.createTextNode(parts[i]));

    if (i < gapCount) {
      const b = list[i] || {};
      const span = document.createElement("span");
      span.className = `blank ${getBlankSize(b.answer)}`;
      if (b.key) span.setAttribute("data-key", b.key);
      if (b.answer) span.setAttribute("data-answer", b.answer);
      if (Array.isArray(b.accept) && b.accept.length) {
        span.setAttribute("data-accept", b.accept.join("|"));
      }
      frag.append(span);
    }
  }

  return frag;
}

function restoreSamplePractice() {
  if (activeBlankInput) commitActiveBlank();
  if (els.practiceSubtitle) els.practiceSubtitle.textContent = sample.practiceSubtitle;
  if (els.dialogList) els.dialogList.innerHTML = sample.dialogListHtml;
  releaseAudio();
  setPlayerEnabled(false);
  if (els.playerTimeCur) els.playerTimeCur.textContent = "0:00";
  if (els.playerTimeEnd) els.playerTimeEnd.textContent = "3:38";
  if (els.playerTrackFill) els.playerTrackFill.style.width = "26%";
  if (els.playerTrackThumb) els.playerTrackThumb.style.left = "calc(26% - 8px)";
  if (els.playerBtn) els.playerBtn.textContent = "▶";
  currentItems = [];
  clearErrorBook();
  refreshShowAllTranslationsLabel();
}

function renderPracticeFromData(data) {
  if (!data || !Array.isArray(data.items) || !els.dialogList) return false;

  currentItems = data.items;

  const nodes = data.items.map((item, idx) => {
    const li = document.createElement("li");
    li.className = "dialogItem";

    const row = document.createElement("div");
    row.className = "dialogRow";

    const tag = document.createElement("div");
    tag.className = "dialogTag";
    tag.textContent = item.speaker ? `${idx + 1}. ${item.speaker}:` : `${idx + 1}.`;

    const text = document.createElement("div");
    text.className = "dialogText";
    text.append(buildDialogTextNodes(item.text, item.blanks));

    const col = document.createElement("div");
    col.className = "dialogCol";
    col.append(text);

    if (item.translation) {
      const hint = document.createElement("div");
      hint.className = "dialogHint is-hidden";
      hint.textContent = item.translation;
      col.append(hint);
    }

    const eye = document.createElement("button");
    eye.className = "dialogEye";
    eye.type = "button";
    eye.setAttribute("aria-pressed", "false");
    eye.setAttribute("aria-label", item.translation ? "显示译文" : "无译文");
    if (!item.translation) eye.disabled = true;
    eye.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 5c5.5 0 9.6 4.6 10.8 6.2c.3.4.3 1 0 1.4C21.6 14.4 17.5 19 12 19S2.4 14.4 1.2 12.6c-.3-.4-.3-1 0-1.4C2.4 9.6 6.5 5 12 5Zm0 2C7.9 7 4.6 10.3 3.4 12c1.2 1.7 4.5 5 8.6 5s7.4-3.3 8.6-5C19.4 10.3 16.1 7 12 7Zm0 2.5A2.5 2.5 0 1 1 9.5 12A2.5 2.5 0 0 1 12 9.5Z"/></svg>';

    row.append(tag, col, eye);
    li.append(row);

    return li;
  });

  els.dialogList.replaceChildren(...nodes);

  const topic = data.meta && data.meta.topic ? String(data.meta.topic) : "";
  if (els.practiceSubtitle && topic) els.practiceSubtitle.textContent = topic;

  if (activeBlankInput) commitActiveBlank();
  refreshShowAllTranslationsLabel();
  return true;
}

function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function setPlayerEnabled(on) {
  if (els.playerBtn) els.playerBtn.disabled = !on;
}

function releaseAudio() {
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
}

function setupAudio(src) {
  releaseAudio();
  if (!audio) {
    audio = new Audio();
    audio.addEventListener("timeupdate", onAudioTimeUpdate);
    audio.addEventListener("loadedmetadata", onAudioLoadedMetadata);
    audio.addEventListener("ended", onAudioEnded);
  }
  audio.src = src;
  audio.playbackRate = speeds[state.speedIndex];
  audio.load();
  setPlayerEnabled(true);
  if (els.playerTimeEnd) els.playerTimeEnd.textContent = formatTime(0);
  if (els.playerTrackFill) els.playerTrackFill.style.width = "0%";
  if (els.playerTrackThumb) els.playerTrackThumb.style.left = "0%";
}

function onAudioLoadedMetadata() {
  if (!audio || !isFinite(audio.duration)) return;
  if (els.playerTimeEnd) els.playerTimeEnd.textContent = formatTime(audio.duration);
}

function onAudioTimeUpdate() {
  if (!audio || !isFinite(audio.duration)) return;
  if (seeking) return;
  updatePlayerUI(audio.currentTime, audio.duration);
}

function updatePlayerUI(t, d) {
  if (!d || !isFinite(d)) return;
  const pct = d ? (t / d) * 100 : 0;
  if (els.playerTimeCur) els.playerTimeCur.textContent = formatTime(t);
  if (els.playerTrackFill) els.playerTrackFill.style.width = `${pct}%`;
  if (els.playerTrackThumb) els.playerTrackThumb.style.left = `calc(${pct}% - 8px)`;
}

function onAudioEnded() {
  if (els.playerBtn) els.playerBtn.textContent = "▶";
}

function onPlayToggle() {
  if (!audio) return;
  if (audio.paused) {
    audio.playbackRate = speeds[state.speedIndex];
    audio.play().catch(function() {});
    if (els.playerBtn) els.playerBtn.textContent = "⏸";
  } else {
    audio.pause();
    if (els.playerBtn) els.playerBtn.textContent = "▶";
  }
}

function onUploadTrigger() {
  if (els.uploadInput) els.uploadInput.click();
}

function onUploadFileChange() {
  const file = els.uploadInput && els.uploadInput.files && els.uploadInput.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  setupAudio(url);
}

async function hydratePractice() {
  const path = getSectionDataPath();
  if (!path) {
    restoreSamplePractice();
    return;
  }

  try {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) {
      restoreSamplePractice();
      return;
    }
    const data = await res.json();
    const ok = renderPracticeFromData(data);
    if (!ok) restoreSamplePractice();

    if (data && data.audio && data.audio.src) {
      setupAudio(data.audio.src);
    }
  } catch {
    restoreSamplePractice();
  }
}

function enterPractice() {
  const { book, test, section } = state.selection;
  const title = book && test && section ? `${book} Test ${test} Section ${section}` : "精听练习";
  if (els.practiceTitle) els.practiceTitle.textContent = title;
  if (els.practiceSubtitle) els.practiceSubtitle.textContent = sample.practiceSubtitle;
  closeModal();
  setView("practice");
  window.scrollTo({ top: 0, behavior: "auto" });
  void hydratePractice();
}

function selectSection(test, section) {
  state.selection.test = test;
  state.selection.section = section;
  enterPractice();
}

function onBookClick(e) {
  const btn = e.target.closest("[data-book]");
  if (!btn) return;
  const book = btn.getAttribute("data-book");
  setBook(book);
  openModal();
}

function onModalClick(e) {
  const closeHit = e.target.closest("[data-close='true']");
  if (closeHit) {
    closeModal();
    return;
  }

  const sectionBtn = e.target.closest("[data-section]");
  if (!sectionBtn) return;
  const row = sectionBtn.closest("[data-test]");
  const test = row ? row.getAttribute("data-test") : null;
  const section = sectionBtn.getAttribute("data-section");
  if (!state.selection.book || !test || !section) return;
  selectSection(test, section);
}

function onKeydown(e) {
  if (e.key === "Escape" && state.modalOpen) closeModal();
  if (e.key === "Shift" && state.view === "practice") {
    jumpToNextBlank();
  }
  if (e.code === "Space" && state.view === "practice") {
    const tag = e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    e.preventDefault();
    onPlayToggle();
  }
  if (e.altKey && state.view === "practice") {
    if (e.code === "ArrowLeft") {
      e.preventDefault();
      seekAudio(-5);
    } else if (e.code === "ArrowRight") {
      e.preventDefault();
      seekAudio(5);
    }
  }
}

function seekAudio(offsetSec) {
  if (!audio || !isFinite(audio.duration)) return;
  audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + offsetSec));
}

function getSeekPercent(evt) {
  if (!els.playerTrack) return 0;
  const rect = els.playerTrack.getBoundingClientRect();
  const x = evt.touches ? evt.touches[0].clientX : evt.clientX;
  return Math.max(0, Math.min(1, (x - rect.left) / rect.width));
}

function onTrackStart(evt) {
  if (!audio || !isFinite(audio.duration)) return;
  evt.preventDefault();
  seeking = true;
  const p = getSeekPercent(evt);
  updatePlayerUI(p * audio.duration, audio.duration);
  document.addEventListener("mousemove", onTrackMove);
  document.addEventListener("mouseup", onTrackEnd);
  document.addEventListener("touchmove", onTrackMove, { passive: false });
  document.addEventListener("touchend", onTrackEnd);
}

function onTrackMove(evt) {
  if (!seeking || !audio || !isFinite(audio.duration)) return;
  evt.preventDefault();
  const p = getSeekPercent(evt);
  updatePlayerUI(p * audio.duration, audio.duration);
}

function onTrackEnd(evt) {
  if (!seeking) return;
  const p = getSeekPercent(evt);
  if (audio && isFinite(audio.duration)) {
    audio.currentTime = p * audio.duration;
  }
  seeking = false;
  document.removeEventListener("mousemove", onTrackMove);
  document.removeEventListener("mouseup", onTrackEnd);
  document.removeEventListener("touchmove", onTrackMove);
  document.removeEventListener("touchend", onTrackEnd);
}

function bindEvents() {
  if (els.bookGrid) els.bookGrid.addEventListener("click", onBookClick);

  if (els.dialogList) {
    els.dialogList.addEventListener("click", (e) => {
      const eye = e.target.closest("button.dialogEye");
      if (eye && els.dialogList.contains(eye)) {
        const item = eye.closest(".dialogItem");
        const hint = item ? item.querySelector(".dialogHint") : null;
        if (!hint) return;
        const nextHidden = !hint.classList.contains("is-hidden");
        hint.classList.toggle("is-hidden", nextHidden);
        eye.setAttribute("aria-pressed", String(!nextHidden));
        eye.setAttribute("aria-label", nextHidden ? "显示译文" : "隐藏译文");
        refreshShowAllTranslationsLabel();
        return;
      }

      const span = e.target.closest("span.blank");
      if (!span) return;
      beginBlankEdit(span);
    });

    els.dialogList.addEventListener("keydown", (e) => {
      if (!activeBlankInput) return;
      if (e.key !== "Enter") return;
      if (e.target !== activeBlankInput) return;
      e.preventDefault();
      commitActiveBlank();
    });

    els.dialogList.addEventListener("focusout", (e) => {
      if (!activeBlankInput) return;
      if (e.target !== activeBlankInput) return;
      commitActiveBlank();
    });
  }

  if (els.openPicker) {
    els.openPicker.addEventListener("click", () => {
      if (!state.selection.book) setBook("剑10");
      openModal();
    });
  }

  if (els.modalClose) els.modalClose.addEventListener("click", closeModal);
  if (els.modalBody) els.modalBody.addEventListener("click", onModalClick);
  if (els.modal) els.modal.addEventListener("click", onModalClick);

  if (els.backHome) {
    els.backHome.addEventListener("click", () => {
      setView("home");
      window.scrollTo({ top: 0, behavior: "auto" });
    });
  }

  if (els.submitCheck) els.submitCheck.addEventListener("click", onSubmitCheck);

  if (els.resetAll) els.resetAll.addEventListener("click", onResetAll);

  if (els.clearErrors) els.clearErrors.addEventListener("click", onClearErrors);

  if (els.exportErrors) els.exportErrors.addEventListener("click", onExportErrors);

  if (els.showAllTranslations)
    els.showAllTranslations.addEventListener("click", onShowAllTranslations);

  if (els.speedBtn) els.speedBtn.addEventListener("click", onSpeedToggle);

  if (els.speedMenu) {
    els.speedMenu.addEventListener("click", onSpeedPick);
  }

  if (els.playerBtn) els.playerBtn.addEventListener("click", onPlayToggle);

  if (els.uploadBtn) els.uploadBtn.addEventListener("click", onUploadTrigger);

  if (els.uploadInput) els.uploadInput.addEventListener("change", onUploadFileChange);

  if (els.playerTrack) {
    els.playerTrack.addEventListener("mousedown", onTrackStart);
    els.playerTrack.addEventListener("touchstart", onTrackStart, { passive: false });
  }

  window.addEventListener("keydown", onKeydown);
}

function normalizeAnswer(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function findItemForBlank(dataKey) {
  if (!dataKey) return null;
  const parts = dataKey.split("-");
  const itemId = parseInt(parts[0], 10);
  if (!currentItems.length) return null;
  if (!Number.isNaN(itemId)) {
    const found = currentItems.find((it) => it.id === itemId);
    if (found) return found;
  }
  return currentItems[0] || null;
}

function buildErrorFromBlank(span) {
  const dataKey = span.getAttribute("data-key") || "";
  const userVal = normalizeAnswer(span.textContent);
  const answer = normalizeAnswer(span.getAttribute("data-answer"));
  const accept = (span.getAttribute("data-accept") || "")
    .split("|")
    .map(normalizeAnswer)
    .filter(Boolean);
  const pool = [answer, ...accept].filter(Boolean);
  const matched = pool.length ? pool.includes(userVal) : Boolean(userVal);

  if (matched) return null;

  const item = findItemForBlank(dataKey);
  if (!item) {
    return {
      text: "",
      speaker: "",
      userAnswer: userVal,
      correctAnswer: span.getAttribute("data-answer") || "",
      dataKey,
    };
  }
  return {
    text: item.text || "",
    speaker: item.speaker || "",
    userAnswer: userVal,
    correctAnswer: span.getAttribute("data-answer") || "",
    dataKey,
  };
}

function buildOriginalLine(error) {
  const speaker = error.speaker ? `${error.speaker}:` : "";
  const text = error.text || "";
  return speaker ? `${speaker} ${text}` : text;
}

function makeErrorCard(error) {
  const card = document.createElement("article");
  card.className = "errorCard";
  card.setAttribute("data-key", error.dataKey || "");

  const original = document.createElement("div");
  original.className = "errorCard__original";

  const pin = document.createElement("span");
  pin.className = "errorCard__pin";
  pin.setAttribute("aria-hidden", "true");
  pin.textContent = "📌";

  const originalLabel = document.createElement("span");
  originalLabel.className = "errorCard__originalLabel";
  originalLabel.textContent = "完整原文";

  const originalText = document.createElement("span");
  originalText.className = "errorCard__originalText";
  originalText.textContent = buildOriginalLine(error);

  original.append(pin, originalLabel, originalText);

  const result = document.createElement("div");
  result.className = "errorCard__result";

  const wrong = document.createElement("div");
  wrong.className = "errorCard__side errorCard__side--wrong";

  const wrongIcon = document.createElement("span");
  wrongIcon.className = "errorCard__icon errorCard__icon--wrong";
  wrongIcon.setAttribute("aria-hidden", "true");
  wrongIcon.textContent = "✕";

  const wrongLabel = document.createElement("span");
  wrongLabel.className = "errorCard__sideLabel";
  wrongLabel.textContent = "你的答案";

  const wrongValue = document.createElement("span");
  wrongValue.className = "errorCard__sideValue";
  if (!error.userAnswer) {
    wrongValue.classList.add("errorCard__sideValue--empty");
    wrongValue.textContent = "(未填写)";
  } else {
    wrongValue.textContent = error.userAnswer;
  }

  wrong.append(wrongIcon, wrongLabel, wrongValue);

  const correct = document.createElement("div");
  correct.className = "errorCard__side errorCard__side--correct";

  const correctLabel = document.createElement("span");
  correctLabel.className = "errorCard__sideLabel";
  correctLabel.textContent = "正确答案";

  const correctValue = document.createElement("span");
  correctValue.className = "errorCard__sideValue";
  correctValue.textContent = error.correctAnswer || "(无)";

  const correctIcon = document.createElement("span");
  correctIcon.className = "errorCard__icon errorCard__icon--correct";
  correctIcon.setAttribute("aria-hidden", "true");
  correctIcon.textContent = "✓";

  correct.append(correctLabel, correctValue, correctIcon);

  result.append(wrong, correct);
  card.append(original, result);
  return card;
}

function renderErrorBook(errors) {
  if (!els.errorBook || !els.errorList) return;
  lastErrors = Array.isArray(errors) ? errors.slice() : [];

  if (!lastErrors.length) {
    els.errorList.replaceChildren();
    if (els.errorEmpty) els.errorEmpty.classList.remove("is-hidden");
    return;
  }
  if (els.errorEmpty) els.errorEmpty.classList.add("is-hidden");

  const frag = document.createDocumentFragment();
  lastErrors.forEach((err) => {
    frag.append(makeErrorCard(err));
  });
  els.errorList.replaceChildren(frag);
}

function clearErrorBook() {
  lastErrors = [];
  if (els.errorList) els.errorList.replaceChildren();
  if (els.errorEmpty) els.errorEmpty.classList.add("is-hidden");
  if (els.errorBook) els.errorBook.classList.add("is-hidden");
}

function onSubmitCheck() {
  if (activeBlankInput) commitActiveBlank();
  if (!els.dialogList) return;

  const blanks = Array.from(els.dialogList.querySelectorAll("span.blank"));
  if (!blanks.length) {
    setHidden(els.scoreLine, true);
    clearErrorBook();
    return;
  }

  let correct = 0;
  const errors = [];
  blanks.forEach((span) => {
    const error = buildErrorFromBlank(span);
    if (error) {
      errors.push(error);
    } else {
      correct += 1;
    }
  });

  blanks.forEach((span) => {
    span.classList.remove("is-correct", "is-wrong");
    span.classList.add("is-correct");
    const answer = span.getAttribute("data-answer");
    if (answer) span.textContent = answer;
  });

  if (els.scoreValue) els.scoreValue.textContent = `${correct} / ${blanks.length}`;
  setHidden(els.scoreLine, false);

  renderErrorBook(errors);
  if (els.errorBook) els.errorBook.classList.remove("is-hidden");
}

function onResetAll() {
  if (activeBlankInput) commitActiveBlank();
  if (!els.dialogList) return;

  const blanks = els.dialogList.querySelectorAll("span.blank");
  blanks.forEach((span) => {
    span.textContent = "";
    span.classList.remove("is-correct", "is-wrong");
  });

  setHidden(els.scoreLine, true);
  clearErrorBook();
}

function onClearErrors() {
  if (activeBlankInput) commitActiveBlank();
  if (!els.dialogList) return;

  const blanks = els.dialogList.querySelectorAll("span.blank.is-correct, span.blank.is-wrong");
  blanks.forEach((span) => {
    span.textContent = "";
    span.classList.remove("is-correct", "is-wrong");
  });

  setHidden(els.scoreLine, true);
  clearErrorBook();
}

function buildErrorNotes(errors) {
  if (!errors.length) return "";
  const lines = [];
  lines.push("# 雅思精听 - 错题笔记");
  lines.push("");
  lines.push(`生成时间: ${new Date().toLocaleString()}`);
  lines.push(`错题数量: ${errors.length}`);
  lines.push("");
  errors.forEach((err, idx) => {
    const original = buildOriginalLine(err);
    lines.push(`## ${idx + 1}. ${original}`);
    lines.push(`- 你的答案: ${err.userAnswer || "(未填写)"}`);
    lines.push(`- 正确答案: ${err.correctAnswer || "(无)"}`);
    lines.push("");
  });
  return lines.join("\n");
}

function onExportErrors() {
  if (!lastErrors.length) {
    if (els.errorEmpty) els.errorEmpty.classList.remove("is-hidden");
    return;
  }
  const content = buildErrorNotes(lastErrors);
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ielts-errors-${Date.now()}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setAllTranslations(show) {
  if (!els.dialogList) return;
  const hints = Array.from(els.dialogList.querySelectorAll(".dialogHint"));
  hints.forEach((hint) => {
    hint.classList.toggle("is-hidden", !show);
    const item = hint.closest(".dialogItem");
    if (!item) return;
    const eye = item.querySelector("button.dialogEye");
    if (!eye || eye.disabled) return;
    eye.setAttribute("aria-pressed", String(show));
    eye.setAttribute("aria-label", show ? "隐藏译文" : "显示译文");
  });
}

function refreshShowAllTranslationsLabel() {
}

function onShowAllTranslations() {
  if (!els.dialogList) return;
  const hints = Array.from(els.dialogList.querySelectorAll(".dialogHint"));
  if (!hints.length) return;
  const allShown = hints.every((h) => !h.classList.contains("is-hidden"));
  setAllTranslations(!allShown);
}

function onSpeedToggle(e) {
  e.stopPropagation();
  if (!els.speedMenu) return;
  const isOpen = !els.speedMenu.classList.contains("is-hidden");
  if (isOpen) {
    closeSpeedMenu();
  } else {
    els.speedMenu.classList.remove("is-hidden");
    document.addEventListener("click", onDocClickCloseSpeed, { once: true });
  }
}

function onSpeedPick(e) {
  const btn = e.target.closest("button[data-speed]");
  if (!btn) return;
  const speed = parseFloat(btn.getAttribute("data-speed"));
  state.speedIndex = speeds.indexOf(speed);
  if (state.speedIndex < 0) state.speedIndex = 1;
  const label = speed === 1 ? "1×" : `${speed}×`;
  if (els.speedBtn) els.speedBtn.textContent = label;
  if (audio) audio.playbackRate = speed;
  updateSpeedMenuActive();
  closeSpeedMenu();
}

function updateSpeedMenuActive() {
  if (!els.speedMenu) return;
  const buttons = els.speedMenu.querySelectorAll("button[data-speed]");
  buttons.forEach((b) => {
    const v = parseFloat(b.getAttribute("data-speed"));
    b.classList.toggle("is-active", v === speeds[state.speedIndex]);
  });
}

function closeSpeedMenu() {
  if (els.speedMenu) els.speedMenu.classList.add("is-hidden");
}

function onDocClickCloseSpeed() {
  closeSpeedMenu();
}

function init() {
  setView("home");
  closeModal();
  renderBooks();
  bindEvents();
}

init();
