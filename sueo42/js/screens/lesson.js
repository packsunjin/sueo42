// [수업 #/lesson/:id] (12/23) 상대가 수어로 한 말을 먼저 보고(무슨 말인지 골라 봄) → 그 말에 대답할 단어 2~4개를 보고·알아보고 → 그 말에 수어로 대답한다.
// 자료는 data/lessons.js, 한 차례(대답·카메라)는 screens/turn.js. 뜻을 묻는 곳에도 점수·연속 정답은 없고, 다른 답을 고르면 뜻을 알려 준 뒤 한 번 더 묻는다.
// 카메라로 대답하는 곳은 사람이 고르거나 눌러서 고를 때만 넘어간다(AI 순위로 막지 않음). 상대 말의 뜻은 사전에 적힌 문장 그대로.
import { h, shuffle, sample, localDate } from "../util.js";
import { t, btn } from "../copy.js";
import { button, spinner, dictVideo, preloadVideo, go, icon, duo, confirmModal, holdCelebrations, sourceLine } from "../ui.js";
import { allWords } from "../data/words.js";
import { lessonById, lessonTurns, taughtBy } from "../data/lessons.js";
import { SCENES } from "../data/scenes.js";
import { realById, isDialogue } from "../data/talk.js";
import { getState, recordQuizAnswer } from "../store.js";
import { dueWords, isTried, triedCount } from "../game/progress.js";
import { nextStep } from "../game/path.js";
import { stopCamera, CAMERA_OFF } from "../ai/camera.js";
import { enterCam, leaveCam, screen, selfView, mirrorOn, cameraError } from "./lab.js";
import { partnerLine, partnerVideo, wordOf, showPartner, showAnswer, onFrames, preloadLine } from "./turn.js";
import { talkLog, dropFrozenSelf } from "./scene.js";
import { stepPath } from "./home.js";
import { dots42 } from "../dots.js";

const REVIEW_MAX = 2;          // 수업 앞에 지난번에 배운 단어를 다시 보는 수
const OPTIONS = 4;

// 단어를 두 개씩 보고 바로 묻는다. 한 단어에 한 번씩, 영상 → 뜻 과 뜻 → 영상 을 번갈아
export function wordPlan(words) {
  const out = [], asked = [];
  for (let i = 0; i < words.length; i += 2) {
    const pair = words.slice(i, i + 2);
    pair.forEach((w) => out.push({ kind: "word", word: w }));
    out.push({ kind: i ? "sign" : "meaning", word: pair[0] });
    asked.push(pair[0]);
  }
  words.filter((w) => !asked.includes(w)).forEach((w, i) => out.push({ kind: i % 2 ? "meaning" : "sign", word: w }));
  return out;
}

// 상대 말 고르기의 다른 보기: 다른 단계 대화에 나오는 사전 문장 가운데 길이가 비슷한 것
export function lineOptions(line, stage, rnd = Math.random) {
  const pool = SCENES.filter((s) => s.stage && s.stage !== stage).flatMap((s) => s.turns).filter((x) => x.real).map((x) => realById(x.real))
    .filter((r) => !isDialogue(r) && r.text !== line.text);
  const near = [...new Map(pool.map((r) => [r.text, r])).values()].sort((a, b) => Math.abs(a.text.length - line.text.length) - Math.abs(b.text.length - line.text.length)).slice(0, 8);
  return shuffle([line.text, ...sample(near, 2, rnd).map((r) => r.text)], rnd);
}

export function renderLesson(el, { id }) {
  const lesson = lessonById(id);
  if (!lesson) { go("/home"); return; }
  holdCelebrations(true);              // 축하는 수업이 끝난 뒤에 한 번
  const words = lesson.words.map(wordOf), turns = lessonTurns(lesson), taught = allWords().filter((w) => taughtBy(lesson).has(w.name));
  const c = enterCam(el, { cls: "lesson", show: showAnswer, onFrames, onIntroBack: () => showPartner(c, { known: true }),
    guard: (proceed) => { confirmModal(t("K-01"), btn("Q-28"), btn("Q-29"), proceed); return false; },
    head: ({ onBack } = {}) => head(c, onBack), answered: (r) => { c.log.push({ turn: c.turn, reply: r }); next(c); },
    lesson, taught, turns, log: [], at: -1, shown: 0, mirror: false, tried: new Set(allWords().filter((w) => isTried(getState(), w.no)).map((w) => w.no)) });
  const due = dueWords(getState(), allWords(), localDate()).filter((w) => !lesson.words.includes(w.name)).slice(0, REVIEW_MAX);
  c.steps = [
    ...due.map((w) => ({ kind: "meaning", word: w, note: t("K-10") })),
    { kind: "line", turn: turns[0], label: btn("K-05"), first: true },
    ...wordPlan(words),
    ...turns.flatMap((turn, i) => [i ? { kind: "line", turn, label: btn("K-06") } : null, { kind: "answer", turn }].filter(Boolean)),
    { kind: "end" }];
  const visible = () => {               // 화면을 가렸다 돌아오면 카메라는 꺼져 있음(lab.js) → 거울도 끈 모습으로
    if (document.hidden) return;
    dropFrozenSelf();
    if (c.mirror && !selfView()) { c.mirror = false; if (c.mode === "word") draw(c); }
  };
  document.addEventListener("visibilitychange", visible);
  next(c);
  const leave = leaveCam(c);
  return () => { document.removeEventListener("visibilitychange", visible); leave(); holdCelebrations(false); };
}

function next(c) { c.at += 1; draw(c); }
function draw(c) {
  const s = c.steps[c.at], after = c.steps[c.at + 1];
  ({ line: showLine, word: showWord, meaning: askMeaning, sign: askSign, answer: showTurn, end: showEnd })[s.kind](c, s);
  // 다음 영상을 미리 받음
  if (after) { if (after.word) preloadVideo(after.word); else if (after.turn) preloadLine(after.turn); }
}

// 머리: [그만하기 X] + 진행 막대(되돌아가지 않게)
function head(c, onBack) {
  c.shown = Math.max(c.shown, (c.at + 0.5) / (c.steps.length - 1));
  const pct = Math.min(100, Math.round(c.shown * 100));
  return h("header", { class: "screen-head step-head" },
    h("button", { class: "btn-back", type: "button", "aria-label": onBack ? btn("C-09") : btn("Q-28"), onclick: onBack || (() => go("/home")) }, icon(onBack ? "back" : "close", { stroke: 2.4 })),
    h("h1", { class: "sr-only" }, `${t("H-37", { k: c.lesson.part })}: ${c.lesson.words.join(" ")}`),
    h("div", { class: "bar step-bar", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": pct }, h("span", { style: { width: `${pct}%` } })));
}

// ── 상대 말: 무슨 말인지 골라 봄 → 뜻 ──
function showLine(c, { turn, label, first }) {
  const line = partnerLine(turn);
  const bubble = h("div", { class: "say them tail", "aria-live": "polite" }, h("span", { class: "lead" }, turn.lead), h("span", { class: "big" }, t("H-30")));
  const area = h("div", { class: "pick-area" });
  const reveal = (text) => {
    const right = text === line.text;
    bubble.replaceChildren(h("span", { class: "big" }, line.text));      // 자리 설명(lead)은 맞혀 보는 동안에만(상황 대화와 같음)
    area.replaceChildren(note(right, t(right ? "K-02" : "K-03")),
      ...(first ? [h("p", { class: "soon-title" }, t("K-07")), h("ul", { class: "replies soon" }, turn.replies.map((r) => h("li", { class: "reply" }, h("strong", {}, r.text))))] : []));
    act.open();
  };
  const act = nextSlot(c, label);
  area.append(h("div", { class: "picks" }, lineOptions(line, c.lesson.stage).map((text) => h("button", { class: "pick", type: "button", onclick: () => reveal(text) }, text))));
  screen("line", [head(c), duo(partnerVideo(line, { loop: true }), [bubble, area, act])]);
}
// 다음 버튼: 자리는 처음부터 있고(고른 뒤 보기가 밀리지 않게), 고르면 보임. 카메라가 켜져 있으면 왼쪽에 내 모습을 작게(대화 화면과 같은 자리)
function nextSlot(c, label) {
  const me = selfView();
  const el = h("div", { class: "bottom-actions sticky-actions next-slot" }, me ? h("span", { class: "self-view" }, me) : null, button(label, () => next(c), { kind: "primary", cls: "btn-big" }));
  if (me) setTimeout(() => { if (me.isConnected) me.play().catch(() => {}); }, 0);      // 옮겨 붙이면 멈추므로 다시 재생
  el.open = () => el.classList.add("open");
  return el;
}
const note = (right, text) => h("p", { class: `note ${right ? "yes" : ""}`, role: "status" }, right ? icon("check", { stroke: 3 }) : icon("info", { stroke: 2.2 }), text);

// ── 단어 하나 보기: 위는 사전 영상, 아래는 이 말로 하는 대답·수형 설명·내 거울 자리. 거울을 켜면 다음 단어에서도 켜져 있음 ──
function showWord(c, { word }) {
  const reply = c.turns.flatMap((x) => x.replies).find((r) => r.word === word.name);
  const slot = h("div", { class: "cam-stage mirror-slot" });
  const off = () => { c.mirror = false; slot.classList.remove("on"); mirrorNote.hidden = true; c.el.querySelector(".lab").classList.remove("mirroring"); slot.replaceChildren(h("button", { class: "mirror-open", type: "button", onclick: on }, icon("camera", { stroke: 2 }), h("span", {}, btn("K-09")))); };
  const on = async () => {
    c.mirror = true; slot.classList.add("on"); mirrorNote.hidden = false; c.el.querySelector(".lab").classList.add("mirroring");
    slot.replaceChildren(spinner());
    const { video, err } = await mirrorOn();
    if (!slot.isConnected || !c.mirror) return;
    if (err === CAMERA_OFF) { off(); return; }
    if (err) { slot.replaceChildren(cameraError(err, on)); return; }
    const fit = () => slot.style.setProperty("--cam-r", (video.videoWidth / video.videoHeight || 0.75).toFixed(4));
    fit(); video.addEventListener("loadedmetadata", fit, { once: true });
    slot.replaceChildren(h("div", { class: "cam-box" }, video, h("button", { class: "mirror-off", type: "button", "aria-label": btn("V-08"), onclick: () => { stopCamera(); off(); } }, icon("close", { stroke: 2.6 }))));
  };
  const mirrorNote = h("p", { class: "muted small mirror-note", hidden: true }, t("V-12"));
  screen("word", [head(c), duo(dictVideo(word), [
    h("div", { class: "word-say" }, h("h2", {}, word.name), reply ? h("p", { class: "say me" }, reply.text) : null),
    h("p", { class: "handshape" }, word.handshape),
    slot, mirrorNote,
    h("div", { class: "bottom-actions sticky-actions" }, button(btn("G-02"), () => next(c), { kind: "primary", cls: "btn-big" }))])]);
  if (c.mirror) on(); else off();
}

// 뜻을 묻고 난 뒤: 기록(맞고 틀림은 다시 볼 날에만 씀) → 다른 답이면 물어보기가 끝날 때 한 번 더
function answeredWord(c, s, right) {
  recordQuizAnswer(s.word.no, right);
  if (right || s.again) return;
  const at = c.steps.findIndex((x, i) => i > c.at && x.kind === "answer");
  c.steps.splice(at, 0, { kind: "meaning", word: s.word, note: t("K-11"), again: true });
}

// ── 영상 → 뜻 ──
function askMeaning(c, s) {
  const pool = c.taught.filter((w) => w.no !== s.word.no), same = pool.filter((w) => c.lesson.words.includes(w.name));
  const others = [...shuffle(same), ...shuffle(pool.filter((w) => !same.includes(w)))].slice(0, OPTIONS - 1);
  const items = shuffle([s.word, ...others]);
  const foot = h("div", { class: "note-slot" });
  const act = nextSlot(c, btn("G-02"));
  const btns = items.map((w) => h("button", { class: "pick", type: "button", onclick: () => {
    const right = w.no === s.word.no;
    btns.forEach((b, i) => { b.disabled = true; if (items[i].no === s.word.no) b.classList.add("is-answer"); else if (items[i] === w) b.classList.add("is-chosen"); });
    foot.replaceChildren(note(right, right ? t("K-02") : t("K-04", { "단어": s.word.name })));
    act.open();
    answeredWord(c, s, right);
  } }, w.name));
  screen("ask", [head(c), duo(dictVideo(s.word, { source: sourceLine(s.word, { hideHeadword: true }), skip: () => next(c) }), [
    h("h2", { class: "ask" }, s.note ? h("small", {}, s.note) : null, t("Q-05")),
    h("div", { class: `picks n${items.length}` }, btns), foot, act])]);
}

// ── 뜻 → 영상 두 개 ──
function askSign(c, s) {
  const other = shuffle(c.lesson.words.filter((n) => n !== s.word.name).map(wordOf))[0];
  const items = shuffle([s.word, other]);
  const reply = c.turns.flatMap((x) => x.replies).find((r) => r.word === s.word.name);
  const foot = h("div", { class: "note-slot" });
  const act = nextSlot(c, btn("G-02"));
  let done = false;
  const names = items.map((_, i) => h("span", { class: "rev-name" }, t("Q-66", { n: i + 1 })));
  const cards = items.map((w, i) => {
    const card = h("div", { class: "rev-option", role: "button", tabindex: "0", "aria-label": t("Q-66", { n: i + 1 }) },
      dictVideo(w, { source: h("span"), tools: false, small: true, onError: () => act.open() }), names[i]);
    const pick = (ev) => {
      if (done || (ev && ev.target.closest && ev.target.closest("button"))) return;
      done = true;
      const right = w === s.word;
      cards.forEach((x, k) => { x.setAttribute("aria-disabled", "true"); names[k].replaceChildren(items[k].name); if (items[k] === s.word) x.classList.add("is-answer"); else if (items[k] === w) x.classList.add("is-chosen"); });
      foot.replaceChildren(note(right, right ? t("K-02") : t("K-08", { "단어": other.name })));
      act.open();
      answeredWord(c, s, right);
    };
    card.addEventListener("click", pick);
    card.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); } });
    return card;
  });
  screen("ask", [head(c),
    h("div", { class: "ask-row" }, h("h2", { class: "ask" }, t("Q-65", { "단어": s.word.name })), reply ? h("p", { class: "say me" }, reply.text) : null),
    h("div", { class: "rev-grid" }, cards), h("p", { class: "source" }, t("C-19")), foot, act]);
}

// ── 그 말에 대답 ──
function showTurn(c, { turn }) {
  Object.assign(c, { turn, last: null, ranked: null });
  showPartner(c, { known: true });
}

// ── 끝: 주고받은 말 + 점 42개(이번에 켜진 점) + 다음에 할 것 ──
function showEnd(c) {
  c.guard = null;
  const s = getState(), words = allWords(), step = nextStep(s, words, localDate());
  const fresh = new Set(words.filter((w) => isTried(s, w.no) && !c.tried.has(w.no)).map((w) => w.no));
  const name = step.kind === "lesson" ? step.lesson.words.join(" ") : step.kind === "talk" ? step.scene.title : t("V-01");
  screen("end", [
    h("h2", { class: "end-title" }, t("K-13")),
    talkLog(c.log),
    h("div", { class: "end-dots" }, dots42(s, words, fresh), h("p", {}, t("R-08", { k: triedCount(s, words) }))),
    h("p", { class: "source" }, t("D-48"), h("br"), t("C-24")),
    h("div", { class: "bottom-actions sticky-actions two" },
      button(btn("K-14"), () => go("/home"), { kind: "secondary" }),
      button([h("small", {}, t("K-15")), h("span", {}, name)], () => go(stepPath(step)), { kind: "primary", cls: "btn-big next-btn" })),
  ]);
  setTimeout(() => { if (c.mode === "end" && c.el.isConnected) holdCelebrations(false); }, 1700);      // 점이 켜지는 것을 먼저 보고 나서
}
