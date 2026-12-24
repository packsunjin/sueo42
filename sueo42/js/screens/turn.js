// [한 차례] (12/23, 전에는 scene.js 안에 있었음) 상대가 수어로 말하고(사전 영상 하나 그대로) → 내가 수어 한 단어로 대답한다. 상황 대화와 수업이 같이 쓴다.
// 답하는 길 둘: ① [수어로 답하기] 카메라로 동작 → AI 가 '이 차례의 대답들'끼리만 비슷해 보이는 순서로 놓음(AI 추정) → 사람이 하려던 말을 고름 ② 대답을 눌러 고르기.
// 점수·맞고 틀림 없음. AI 순위와 상관없이 사람이 고른 말로만 이어진다. '다시'·'천천히'를 하면 상대가 다시·천천히 보여 준다.
// 쓰는 쪽(scene.js·lesson.js)이 enterCam 으로 만든 c 에 넣어 줄 것: turn(지금 차례), head(opts)(화면 머리), answered(reply)(대답을 정했을 때), last(바로 앞에 내가 한 말, 없으면 null)
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { button, dictVideo, preloadVideo, errorBox, spinner, openModal, signThumb, sourceLine, icon, duo } from "../ui.js";
import { allWords } from "../data/words.js";
import { extraByName, realById } from "../data/talk.js";
import { REPAIR, turnWords } from "../data/scenes.js";
import { recordLabChoice, recordLabRetry, recordTalkPick } from "../store.js";
import { rankBest } from "../ai/model.js";
import { openCam, camParts, selfMini, screen, trialBlock, initCamera, begin, makePreps, choosing, FREE_RECORD_SEC } from "./lab.js";

export const CIRCLED = ["①", "②", "③", "④", "⑤", "⑥"];
export const wordOf = (name) => allWords().find((w) => w.name === name) || extraByName(name);
const HANDS_NEXT_MS = 2200;      // 손만으로 할 때: 뜻과 대답을 읽을 시간
const REPAIR_TEXT = { [REPAIR.again]: "D-35", [REPAIR.slow]: "D-36" };

// 상대 말: { video, page, … , text } — 문장이면 사전 문장 원문, 단어면 붙여 둔 말(같은 수어를 쓰는 다른 인사말이 있어서)
export function partnerLine(turn) {
  if (turn.real) { const r = realById(turn.real); return { ...r, item: r }; }
  if (turn.sign) { const w = wordOf(turn.sign); return { ...w, item: w, text: turn.text }; }
  return null;
}

// 단어 수어 보기 창(아래에서 올라옴). say: 이 수어로 하는 말, act: 창 안 버튼들, about: false 면 손 모양 설명을 뺌
export function openSign(w, { say, act, about = true } = {}) {
  const v = dictVideo(w);
  const m = openModal(h("div", { class: "sign-sheet" },
    h("div", { class: "row-between" }, h("h2", {}, say || w.name), h("button", { class: "icon-btn", type: "button", "aria-label": btn("C-10"), onclick: () => m.close() }, icon("close", { stroke: 2.4 }))),
    v,
    about && w.handshape ? h("p", { class: "handshape" }, say ? h("strong", {}, w.name, " ") : null, w.handshape) : null,
    act ? h("div", { class: "sheet-acts" }, act(() => m.close())) : null), { sheet: true, onClose: () => v.pause() });
  return m;
}
export function openLine(line) {
  const v = dictVideo(line.item);
  const m = openModal(h("div", { class: "sign-sheet" },
    h("div", { class: "row-between" }, h("h2", {}, line.text), h("button", { class: "icon-btn", type: "button", "aria-label": btn("C-10"), onclick: () => m.close() }, icon("close", { stroke: 2.4 }))), v), { sheet: true, onClose: () => v.pause() });
}

// 말하는 중(메신저의 '입력 중'처럼): 상대가 수어를 하는 동안 말풍선에 점 세 개
const typing = () => h("span", { class: "typing", role: "img", "aria-label": t("D-46") }, h("i"), h("i"), h("i"));

// 상대 영상 칸: 한 번 보여 주고 멈춤(대답을 기다리는 모습). 띠에 [다시]·[천천히]
export function partnerVideo(line, { onEnded, onReady, rate = 1, loop = false } = {}) {
  const tool = (ic, id, r) => h("button", { class: "btn btn-chip", type: "button", onclick: () => video.replay(r) }, icon(ic, { stroke: 2.2 }), h("span", {}, btn(id)));
  let seen = false;
  const done = () => { if (!seen) { seen = true; onEnded && onEnded(); } };
  const video = dictVideo(line.item, { loop, label: t("L-10"), onEnded: done, onError: done, source: sourceLine(line.item, { hideHeadword: true }),
    onReady: () => { if (rate !== 1) video.replay(rate); onReady && onReady(); }, tools: [tool("replay", "D-25", 1), tool("slow", "D-26", 0.5)],
    extraError: h("p", { class: "muted small" }, t("D-42")) });
  video.querySelector(".video-tools").lastElementChild.remove();      // [느리게 보기]는 [천천히]와 같은 일이라 뺌
  return video;
}

// ── 상대 차례: 영상을 한 번 보고 → 뜻 → 내 대답 고르기. known: 뜻을 이미 아는 말(수업 끝의 대답)이면 바로 ──
export function showPartner(c, { rate = 1, said = null, known = false } = {}) {
  const turn = c.turn, line = partnerLine(turn), mine = said || (rate === 1 ? c.last : null);
  const bubble = h("div", { class: "say them tail", "aria-live": "polite" });
  const sent = mine ? h("p", { class: "say me sent" }, mine) : null;
  const replies = h("div", { class: "reply-zone", hidden: true });
  const answerBtn = button([icon("camera", { stroke: 2.2 }), btn(line ? "D-28" : "D-45")], () => openCam(), { kind: "primary", cls: "btn-big" });
  answerBtn.hidden = true;
  let open = false;
  const reveal = () => {      // 뜻과 대답은 영상을 한 번 다 본 뒤에(급하면 [바로 보기])
    if (open) return;
    open = true;
    if (line) bubble.replaceChildren(h("span", { class: `big ${line.text.length > 30 ? "long" : ""}` }, line.text));      // 자리 설명(lead)은 영상을 보는 동안에만
    if (sent) sent.remove();
    replies.hidden = answerBtn.hidden = false;
    if (c.handsFree && !known) c.timers.push(setTimeout(() => { if (c.mode === "talk" && !document.querySelector(".modal-layer")) openCam(); }, HANDS_NEXT_MS));
  };
  const lead = turn.lead ? h("span", { class: "lead" }, turn.lead) : null;
  if (line) bubble.append(...[lead, h("span", { class: "typing-row" }, typing(), h("button", { class: "link-btn", type: "button", onclick: reveal }, btn("D-24")))].filter(Boolean));
  c.video = line ? partnerVideo(line, { rate, onEnded: reveal, onReady: () => c.preloadNext && c.preloadNext() }) : null;
  screen("talk", [
    c.head(),
    duo(c.video || h("div", { class: "me-first" }, icon("hand", { stroke: 2 }), h("strong", {}, t("D-31")), turn.lead ? h("p", {}, turn.lead) : null), [
      line ? h("div", { class: "hero-talk" }, bubble, sent) : null, replies,
      h("div", { class: "bottom-actions sticky-actions talk-actions" }, selfMini(), answerBtn)]),
  ]);
  replies.append(h("h2", { class: "reply-title" }, t(line ? "D-27" : "D-44")),
    h("ul", { class: "replies" }, turn.replies.map((r) => h("li", {},
      h("button", { class: "reply", type: "button", onclick: () => openReply(c, r) }, h("strong", {}, r.text), h("small", {}, r.word))))));
  if (!line || known) reveal();
  if (!line && c.preloadNext) c.preloadNext();
}

// 대답을 누르면: 그 수어를 보고 [수어로 답하기] 또는 [이 말로 답하기]
function openReply(c, r) {
  const w = wordOf(r.word);
  openSign(w, { say: r.text, act: (close) => [
    r.extra ? null : button(btn(c.turn.me ? "D-45" : "D-28"), () => { close(); openCam(); }, { kind: "primary" }),
    button(btn("D-29"), () => { close(); if (!r.extra) recordTalkPick(w.no); c.ranked = null; c.answered(r); }, { kind: r.extra ? "primary" : "secondary" })] });
}

// ── 내 차례(카메라): 동작 → AI 가 이 차례 대답들을 비슷해 보이는 순서로 → 사람이 고름. 위에는 상대가 작게 기다린다 ──
export function showAnswer(c) {
  const line = partnerLine(c.turn);
  const startBtn = button(btn("M-21"), () => {
    if (c.ranked) { recordLabRetry(); c.ranked = null; trayHint(c); }      // 고르지 않고 다시 동작 = 다시 하기
    begin();
  }, { kind: "primary", cls: "btn-big", disabled: true });
  c.frames = [];
  c.ranked = null;
  Object.assign(c, camParts(), { startBtn, dict: { duration: () => FREE_RECORD_SEC, pause() { if (c.video) c.video.pause(); } } });
  c.tray = h("div", { class: "tray", "aria-live": "polite" });
  const waiting = c.video && !c.video.classList.contains("no-video") ? h("button", { class: "waiting", type: "button", "aria-label": btn("D-25"), onclick: () => c.video.replay(1) }, c.video.querySelector(".video-box")) : null;
  screen("practice", [
    c.head({ onBack: () => showPartner(c, { known: true }) }),
    trialBlock(false),
    h("div", { class: "answer-split" },
      line ? h("div", { class: "them-mini" }, waiting, h("div", { class: "them-mini-text" }, h("p", { class: "say them" }, line.text), waiting ? sourceLine(line.item, { hideHeadword: true }) : null))
        : h("p", { class: "say them" }, c.turn.lead),
      h("div", { class: "me-side" }, c.stage, c.tray, c.notice, h("div", { class: "bottom-actions" }, startBtn))),
  ]);
  trayHint(c);
  initCamera();
}
// 후보를 고르는 동안 카메라 칸에 방금 한 내 동작을 되풀이해 보여 준다(이 기기 메모리에만, 다시 하면 바로 지움 — lab.js 녹화를 그대로 씀)
function showClip(c) {
  hideClip(c);
  if (!c.clipUrl) return;
  c.clipEl = h("div", { class: "clip-layer" }, h("video", { class: "clip", src: c.clipUrl, muted: true, autoplay: true, loop: true, playsInline: true }), h("span", { class: "cam-label" }, t("L-26")));
  c.box.append(c.clipEl);
}
function hideClip(c) { if (c.clipEl) { c.clipEl.remove(); c.clipEl = null; } }

function trayHint(c) {
  hideClip(c);
  choosing(c, false);
  c.tray.replaceChildren(h("p", { class: "tray-hint" }, t("D-47")),
    h("ul", { class: "say-row" }, turnWords(c.turn).map((name) => { const r = c.turn.replies.find((x) => x.word === name); return h("li", {}, h("button", { class: "chip", type: "button", onclick: () => openSign(wordOf(name), { say: r ? r.text : undefined }) }, icon("play"), r ? r.text : name)); })));
}

export async function onFrames(c, frames) {
  c.frames = frames;
  c.cue.hidden = true;
  choosing(c, false);
  c.tray.replaceChildren(spinner(t("L-21")));
  const back = () => { c.mode = "practice"; c.startBtn.disabled = !c.ready; };
  const preps = makePreps(frames).filter((p) => !p.error);
  if (!preps.length) { back(); c.tray.replaceChildren(errorBox("E-09", { [btn("L-31")]: () => trayHint(c) })); return; }
  const words = turnWords(c.turn).map(wordOf);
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
    return h("li", {}, h("button", { class: "cand", type: "button", onclick: () => pick(c, name, r) },
      no ? h("span", { class: "cand-no", "aria-hidden": "true" }, no) : null,
      h("span", { class: "cand-text" }, h("strong", {}, r ? r.text : t(REPAIR_TEXT[name])), h("small", {}, name))));
  };
  const extras = c.turn.replies.filter((x) => x.extra);
  c.tray.replaceChildren(...[h("p", { class: "tray-title" }, t("D-33")),
    h("ul", { class: "cands" }, names.map((n, i) => block(n, CIRCLED[i] || String(i + 1)))),
    extras.length ? h("p", { class: "muted small" }, t("D-34")) : null,
    extras.length ? h("ul", { class: "cands" }, extras.map((x) => block(x.word))) : null].filter(Boolean));
}

function pick(c, name, r) {
  c.handsFree = !!c.viaHand;      // 숫자 수어로 골랐으면 폰에서 떨어져 있다 → 다음 상대 말이 끝나면 카메라가 저절로 이어짐
  // 짧은 목록 안의 ①이라 'AI 확인 기록'(42개 전체에서 본 순위)에는 넣지 않는다 → aiNo 를 넘기지 않음
  const w = wordOf(name);
  if (w.no) recordLabChoice(w.no);
  c.ranked = null;
  if (r) { c.answered(r); return; }
  showPartner(c, { rate: name === REPAIR.slow ? 0.5 : 1, said: name });   // 다시·천천히: 상대가 한 번 더
}
export const preloadLine = (turn) => { const line = turn && partnerLine(turn); if (line) preloadVideo(line.item); };
export const lineThumb = (line, cls) => signThumb(line.item, cls);
