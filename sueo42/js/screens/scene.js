// [상황 대화 #/talk/scene/:id] (12/22) 상대가 수어로 말하고(사전의 실제 문장 영상) → 내가 한 단어 수어로 답하고 → 고른 말에 따라 대화가 이어진다.
// 답하는 길 둘: ① [수어로 답하기] 카메라로 동작 → AI 가 '이 차례의 대답들'끼리만 비슷해 보이는 순서로 놓음(AI 추정) → 사람이 하려던 말을 고름 ② 대답을 눌러 고르기(카메라 없이).
// 점수·맞고 틀림 없음. AI 순위와 상관없이 사람이 고른 말로만 이어진다. '다시'·'천천히'를 하면 상대가 다시·천천히 보여 준다.
// 카메라·기록·손 좌표는 lab.js 의 흐름을 그대로 쓴다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, dictVideo, preloadVideo, errorBox, spinner, openModal, signThumb, sourceLine, icon, go } from "../ui.js";
import { allWords } from "../data/words.js";
import { extraByName, realById } from "../data/talk.js";
import { SCENES, REPAIR, sceneById, sceneWords, sceneLength, turnOf, turnWords } from "../data/scenes.js";
import { getState, recordLabChoice, recordLabRetry, recordTalkPick, recordSceneDone } from "../store.js";
import { rankBest } from "../ai/model.js";
import { enterCam, leaveCam, openCam, camParts, selfView, screen, trialBlock, showPractice, initCamera, begin, makePreps, choosing, FREE_RECORD_SEC } from "./lab.js";

const CIRCLED = ["①", "②", "③", "④", "⑤", "⑥"];
const wordOf = (name) => allWords().find((w) => w.name === name) || extraByName(name);
const REPAIR_TEXT = { [REPAIR.again]: "D-35", [REPAIR.slow]: "D-36" };

// 상대 말: { video, page, … , text } — 문장이면 사전 문장 원문, 단어면 팀이 적은 말(같은 수어를 쓰는 다른 인사말이 있어서)
export function partnerLine(turn) {
  if (turn.real) { const r = realById(turn.real); return { ...r, item: r }; }
  if (turn.sign) { const w = wordOf(turn.sign); return { ...w, item: w, text: turn.text }; }
  return null;
}

// 추천 순서: 아직 안 한 대화 중 앞에 있는 것. 다 했으면 날마다 하나씩
const ORDER = ["counter", "movie", "hello", "hobby", "street", "film", "stuck", "desk", "class", "booked", "trip", "meal", "friend"];
export function nextScene(state, exceptId) {
  const list = ORDER.map(sceneById).filter((s) => s && s.id !== exceptId);
  return list.find((s) => !(state.scenes || {})[s.id]) || list[Math.floor(Date.now() / 86400000) % list.length];
}

export function renderScene(el, { id }) {
  const scene = sceneById(id);
  if (!scene) { go("/talk/scenes"); return; }
  const c = enterCam(el, { cls: "scene", scene, turn: scene.turns[0], log: [], step: 1,
    show: showAnswer, onFrames, onIntroBack: () => showPartner(c) });
  showOpening(c);
  const leave = leaveCam(c);
  document.addEventListener("visibilitychange", dropFrozenSelf);
  return () => { document.removeEventListener("visibilitychange", dropFrozenSelf); leave(); };
}
// 화면을 가렸다 돌아오면 카메라는 꺼져 있음(lab.js) → 멈춘 내 모습은 치움
function dropFrozenSelf() { if (!document.hidden && !selfView()) document.querySelectorAll(".self-view").forEach((x) => x.remove()); }

const leaveBtn = () => ({ onBack: () => go("/talk/scenes") });
function headRow(c, opts = leaveBtn()) {
  const n = sceneLength(c.scene, c.turn.id) + c.step - 1;    // 지금까지 + 남은 가장 긴 길
  const head = header(c.scene.title, opts);
  head.append(h("span", { class: "scene-dots", role: "img", "aria-label": `${c.step}/${n}` },
    Array.from({ length: n }, (_, i) => h("i", { class: i < c.step - 1 ? "past" : i === c.step - 1 ? "now" : "" }))));
  return head;
}

// 다음 차례(들)의 상대 영상을 미리 받음: 대답하면 바로 이어지게. 길이 갈리면 둘까지
function preloadNext(c) {
  [...new Set(c.turn.replies.map((r) => r.next))].filter((id) => id !== "end").slice(0, 2).forEach((id) => { const line = partnerLine(turnOf(c.scene, id)); if (line) preloadVideo(line.item); });
}

// ── 시작: 누구와 어떤 자리인지 + 이 대화에서 쓰는 말 미리 보기 ──
function showOpening(c) {
  const s = c.scene;
  screen("opening", [
    header(s.title, leaveBtn()),
    h("div", { class: "scene-role" }, h("span", { class: "scene-role-icon", "aria-hidden": "true" }, icon(s.icon, { stroke: 2.2 })), h("p", {}, s.role)),
    h("div", { class: "scene-prep" },
      h("h2", {}, t("D-21")),
      h("ul", { class: "say-grid" }, sceneWords(s).map((name) => { const w = wordOf(name); return h("li", {},
        h("button", { class: "say-chip", type: "button", onclick: () => openSign(w) }, signThumb(w, "say-thumb"), h("span", {}, name))); })),
      h("p", { class: "source" }, t("C-19"))),
    h("p", { class: "muted small" }, t("D-20")),
    h("div", { class: "bottom-actions sticky-actions" }, button(btn("D-22"), () => showPartner(c), { kind: "primary", cls: "btn-big" })),
  ], { tabbar: false });
  const line = partnerLine(c.turn);
  if (line) preloadVideo(line.item);
}

// 단어 수어 보기 창(아래에서 올라옴). act: 창 안 버튼들
export function openSign(w, { say, act } = {}) {
  const v = dictVideo(w);
  const m = openModal(h("div", { class: "sign-sheet" },
    h("div", { class: "row-between" }, h("h2", {}, w.name), button(btn("C-10"), () => m.close(), { kind: "chip" })),
    say ? h("p", { class: "sign-say" }, `“${say}”`) : null,
    v,
    h("p", { class: "handshape" }, w.handshape),
    act ? h("div", { class: "sheet-acts" }, act(() => m.close())) : null), { sheet: true, onClose: () => v.pause() });
  return m;
}

// ── 상대 차례: 영상을 한 번 보고 → 뜻 → 내 대답 고르기 ──
function showPartner(c, { rate = 1, said = null } = {}) {
  const turn = c.turn, line = partnerLine(turn);
  const last = c.log[c.log.length - 1];
  const bubble = h("p", { class: "talk-bubble them", "aria-live": "polite" });
  const replies = h("div", { class: "reply-zone" });
  const root = () => c.el.querySelector(".lab-talk");
  let known = false;
  const reveal = () => {      // 뜻과 대답은 영상을 한 번 다 본 뒤에(급하면 [바로 보기]). 그때 영상은 조금 작아짐
    if (root()) root().classList.add("open");
    if (known) return;
    known = true;
    bubble.classList.remove("wait");
    if (line) bubble.replaceChildren(line.text);
    answerBtn.hidden = false;
  };
  const answerBtn = button([icon("camera", { stroke: 2.2 }), btn(line ? "D-28" : "D-45")], () => openCam(), { kind: "primary", cls: "btn-big btn-icon" });
  answerBtn.hidden = !!line;
  let video = null;
  if (line) {
    bubble.classList.add("wait");
    bubble.append(h("span", {}, t("D-23")), h("button", { class: "link-btn", type: "button", onclick: reveal }, btn("D-24")));
    video = dictVideo(line.item, { loop: false, label: line.text, onEnded: reveal, onError: reveal, source: sourceLine(line.item, { link: false }),
      onReady: () => { if (rate !== 1) video.replay(rate); preloadNext(c); }, extraError: h("p", { class: "muted small" }, t("D-42")) });
    video.querySelector(".video-tools").remove();
  }
  c.video = video;
  const again = (r) => { if (root()) root().classList.remove("open"); video.replay(r); };   // 상대가 한 번 더: 영상만 다시 크게
  const me = selfView();
  screen("talk", [
    headRow(c),
    said ? h("p", { class: "talk-bubble me" }, said) : last && !rateOnly(rate) ? h("p", { class: "talk-bubble me" }, last.reply.text) : null,
    turn.lead ? h("p", { class: "scene-lead" }, turn.lead) : null,
    video || h("div", { class: "me-first" }, h("span", { "aria-hidden": "true" }, icon("hand", { stroke: 2 })), h("strong", {}, t("D-31"))),
    line ? h("div", { class: "talk-row" }, bubble,
      h("div", { class: "talk-tools" },
        h("button", { class: "tool-btn", type: "button", onclick: () => again(1) }, icon("replay", { stroke: 2.2 }), h("span", {}, btn("D-25"))),
        h("button", { class: "tool-btn", type: "button", onclick: () => again(0.5) }, icon("slow", { stroke: 2.2 }), h("span", {}, btn("D-26"))))) : null,
    replies,
    h("div", { class: "bottom-actions sticky-actions scene-actions" }, me ? h("span", { class: "self-view" }, me) : null, answerBtn),
  ]);
  if (me) me.play().catch(() => {});
  replies.append(h("p", { class: "reply-title" }, t(line ? "D-27" : "D-44")),
    h("ul", { class: "reply-grid" }, turn.replies.map((r) => { const w = wordOf(r.word); return h("li", {},
      h("button", { class: "reply-card", type: "button", onclick: () => openReply(c, r, w) },
        signThumb(w, "reply-thumb"), h("span", { class: "reply-text" }, h("strong", {}, r.text), h("small", {}, r.word)))); })));
  if (!line) { reveal(); preloadNext(c); }
}
const rateOnly = (rate) => rate !== 1;

// 대답을 누르면: 그 수어를 보고 [수어로 답하기] 또는 [이 말로 답하기]
function openReply(c, r, w) {
  openSign(w, { say: r.text, act: (close) => [
    r.extra ? null : button(btn(c.turn.me ? "D-45" : "D-28"), () => { close(); openCam(); }, { kind: "primary" }),
    button(btn("D-29"), () => { close(); if (!r.extra) recordTalkPick(w.no); choose(c, r); }, { kind: r.extra ? "primary" : "secondary" })] });
}

// 대답이 정해짐(사람이 고른 말) → 다음 차례
function choose(c, r) {
  c.log.push({ turn: c.turn, reply: r });
  c.ranked = null;
  if (r.next === "end") { recordSceneDone(c.scene.id); showEnd(c); return; }
  c.turn = turnOf(c.scene, r.next);
  c.step += 1;
  showPartner(c);
}

// ── 내 차례(카메라): 동작 → AI 가 이 차례 대답들을 비슷해 보이는 순서로 → 사람이 고름 ──
function showAnswer(c) {
  const line = partnerLine(c.turn);
  const startBtn = button(btn("M-21"), () => {
    if (c.ranked) { recordLabRetry(); c.ranked = null; trayHint(c); }      // 고르지 않고 다시 동작 = 다시 하기
    begin();
  }, { kind: "primary", cls: "btn-big", disabled: true });
  c.frames = [];
  c.ranked = null;
  Object.assign(c, camParts(), { startBtn, dict: { duration: () => FREE_RECORD_SEC, pause() {} } });
  c.stage = h("div", { class: "practice-stage sentence-stage" }, c.box);
  c.tray = h("div", { class: "block-tray", "aria-live": "polite" });
  screen("practice", [
    headRow(c, { onBack: () => showPartner(c) }),
    trialBlock(false),
    line ? h("p", { class: "talk-bubble them mini" }, signThumb(line.item, "bubble-thumb"), h("span", {}, line.text)) : h("p", { class: "scene-lead" }, c.turn.lead),
    c.stage,
    h("div", { class: "track-state" }, c.handState, c.bodyState),
    c.tray,
    c.notice,
    h("div", { class: "bottom-actions sticky-actions" }, startBtn),
  ]);
  trayHint(c);
  initCamera();
}
// 후보를 고르는 동안 카메라 칸에 방금 한 내 동작을 되풀이해 보여 준다(이 기기 메모리에만, 다시 하면 바로 지움 — lab.js 녹화를 그대로 씀)
function showClip(c) {
  hideClip(c);
  if (!c.clipUrl) return;
  c.clipEl = h("div", { class: "clip-layer" }, h("video", { class: "clip", src: c.clipUrl, muted: true, autoplay: true, loop: true, playsInline: true }), h("span", { class: "pip-label" }, t("L-26")));
  c.box.append(c.clipEl);
}
function hideClip(c) { if (c.clipEl) { c.clipEl.remove(); c.clipEl = null; } }

function trayHint(c) {
  hideClip(c);
  choosing(c, false);
  c.tray.replaceChildren(h("p", { class: "tray-hint" }, t("D-32")),
    h("ul", { class: "say-row" }, turnWords(c.turn).map((name) => h("li", {}, h("button", { class: "say-pill", type: "button", onclick: () => openSign(wordOf(name)) }, name)))));
}

async function onFrames(c, frames) {
  c.frames = frames;
  c.cue.hidden = true;
  choosing(c, false);
  c.tray.replaceChildren(spinner(t("L-21")));
  const back = () => { c.mode = "practice"; c.startBtn.disabled = !c.ready; };
  const preps = makePreps(frames).filter((p) => !p.error);
  if (!preps.length) { back(); c.tray.replaceChildren(errorBox("E-09", { [btn("L-31")]: () => trayHint(c) })); return; }
  const names = turnWords(c.turn);
  const words = names.map(wordOf);
  const r = await rankBest(preps.map((p) => (p.windows.length ? p.windows : p.features)), words, words.length);
  if (c.mode !== "analyzing") return;       // 그 사이 화면을 떠남
  back();
  if (r.error) { c.tray.replaceChildren(errorBox(r.error === "E-08" ? "E-08" : "E-10", { [btn("C-11")]: () => trayHint(c), [btn("L-31")]: () => trayHint(c) })); return; }
  c.ranked = r;
  showCandidates(c, r.names);
  await Promise.race([c.clipDone || null, new Promise((res) => setTimeout(res, 1500))]);   // 녹화 마무리(보통 수십 ms)
  if (c.ranked === r && c.mode === "practice") showClip(c);
}

// 후보 = 이 차례 대답 전부(AI 가 비슷해 보인다고 본 순서). 버튼 모양은 모두 같음 — 순서 말고 확신 정도는 보여 주지 않는다
function showCandidates(c, names) {
  choosing(c, true);
  const block = (name, no) => {
    const r = c.turn.replies.find((x) => x.word === name);
    return h("li", {}, h("button", { class: "word-block say-block", type: "button", onclick: () => pick(c, name, r) },
      signThumb(wordOf(name), "say-block-img"),
      h("span", { class: "say-block-text" }, h("strong", {}, no ? h("span", { class: "cand-no", "aria-hidden": "true" }, no) : null, name), h("small", {}, r ? r.text : t(REPAIR_TEXT[name])))));
  };
  const extras = c.turn.replies.filter((x) => x.extra);
  c.tray.replaceChildren(...[h("p", { class: "tray-title" }, t("D-33")),
    h("ul", { class: "block-list say-list" }, names.map((n, i) => block(n, CIRCLED[i] || String(i + 1)))),
    extras.length ? h("p", { class: "muted small" }, t("D-34")) : null,
    extras.length ? h("ul", { class: "block-list say-list" }, extras.map((x) => block(x.word))) : null,
    h("p", { class: "source" }, t("C-19"))].filter(Boolean));
}

function pick(c, name, r) {
  // 짧은 목록 안의 ①이라 'AI 확인 기록'(42개 전체에서 본 순위)에는 넣지 않는다 → aiNo 를 넘기지 않음
  const w = wordOf(name);
  if (w.no) recordLabChoice(w.no);
  c.ranked = null;
  if (r) { choose(c, r); return; }
  showPartner(c, { rate: name === REPAIR.slow ? 0.5 : 1, said: name });   // 다시·천천히: 상대가 한 번 더
}

// ── 끝: 주고받은 말 ──
function showEnd(c) {
  const next = nextScene(getState(), c.scene.id);
  screen("talk-end", [
    header(c.scene.title, leaveBtn()),
    h("h2", { class: "scene-done" }, t("D-37")),
    h("ol", { class: "talk-log" }, c.log.flatMap(({ turn, reply }) => {
      const line = partnerLine(turn);
      const w = wordOf(reply.word);
      return [
        line ? h("li", { class: "them" }, h("button", { class: "talk-bubble them mini", type: "button", onclick: () => openLine(line) }, signThumb(line.item, "bubble-thumb"), h("span", {}, line.text))) : null,
        h("li", { class: "me" }, h("button", { class: "talk-bubble me", type: "button", onclick: () => openSign(w, { say: reply.text }) }, h("span", {}, reply.text), h("small", {}, reply.word)))];
    })),
    h("p", { class: "muted small" }, t("D-38")),
    h("p", { class: "source" }, t("C-24")),
    h("div", { class: "bottom-actions sticky-actions end-acts" },
      button(btn("D-40"), () => { Object.assign(c, { turn: c.scene.turns[0], log: [], step: 1 }); showPartner(c); }, { kind: "secondary" }),
      button(btn("D-39", { "제목": next.title }), () => go(`/talk/scene/${next.id}`), { kind: "primary" })),
  ]);
}
export function openLine(line) {
  const v = dictVideo(line.item);
  const m = openModal(h("div", { class: "sign-sheet" },
    h("div", { class: "row-between" }, h("h2", { class: "line-title" }, line.text), button(btn("C-10"), () => m.close(), { kind: "chip" })), v), { sheet: true, onClose: () => v.pause() });
}

export const _sceneOrder = ORDER;     // 시험용
export { SCENES };
