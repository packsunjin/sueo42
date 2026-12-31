// [직접 해보기 S10~S15] 카메라 안내(처음 한 번) → 연습(사전 영상 + 내 카메라, 3·2·1 뒤 손 좌표 기록) → 분석 중 → 결과(AI 추정 순위 ①② + 사전 영상 ⇄ 내 손 좌표 나란히, 사용자가 고름) → 42개 목록 고르기 → 기록됨.
// 점수·확률·%·맞음/틀림은 쓰지 않는다. 카메라는 [다음 단어]로 이어 가는 동안 끄지 않고, 직접 해보기 밖으로 나가면 끈다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { CONFIG, isTrialModel } from "../../config.js";
import { header, button, dictVideo, errorBox, spinner, trialTag, levelBar, confirmModal, openModal, go, icon, holdCelebrations } from "../ui.js";
import { inApp, stayAwake } from "../native.js";
import { setLeaveGuard } from "../router.js";
import { allWords, wordByNo, isLowData } from "../data/words.js";
import { getState, recordLabChoice, recordLabRetry, recordSentenceDone, setCameraIntroSeen } from "../store.js";
import { levelInfo } from "../game/progress.js";
import { makeFloating } from "../pip.js";
import { dots42 } from "../dots.js";
import { wordPicker } from "./lab-pick.js";
import { startCamera as rawStartCamera, stopCamera, CAMERA_OFF, getStream, isOn as cameraOn, isInAppBrowser } from "../ai/camera.js";
import { handTracker } from "../ai/hands.js";
import { drawHands, drawBody, replay } from "../ai/draw.js";
import { prepareFeatures, mirrorFrame, mirrorPlan, evenFrames } from "../ai/normalize.js";
import { createStarter, createPicker } from "../ai/touchless.js";
import { touchOn, touchPill } from "./touchless.js";
import { rankBest, preload } from "../ai/model.js";
import { sentenceById, CHANCE_PER_WORD, SENTENCE_RANK_SIZE } from "../data/sentences.js";

// ── 화면이 바뀌어도 남는 것: 카메라 <video> 하나, 카메라 끄기 예약 ──
const camVideo = h("video", { class: "cam-video", muted: true, autoplay: true, playsInline: true });
camVideo.setAttribute("playsinline", "");
let stopTimer = null;
let ctx = null;            // 지금 연습 중인 화면의 상태
const MIN_FRAME_MS = 33;   // structure.md 4-5: 약 33 ms 간격 이상일 때만 기록(30 fps 가깝게)

// (11/25) 가로 막기는 휴대폰만(높이 500 이하). 태블릿은 가로로 세워 두고 써도 됨
const landscape = () => matchMedia("(orientation: landscape) and (pointer: coarse) and (max-height: 500px)").matches;
const setTabbar = (hidden) => { const tb = document.getElementById("tabbar"); if (tb) tb.hidden = hidden; };
// (12/08) 앱 안 브라우저면 카메라를 켜기 전에 한 번 E-16 안내. [그래도 해 보기]를 누르면 이번 방문 동안은 다시 묻지 않음
let inAppOk = false;
const IN_APP_GO = "그래도 해 보기";
async function startCamera(video, { told = false } = {}) {
  if (!inAppOk && !cameraOn() && isInAppBrowser()) return "E-16";
  if (inApp && !told && !cameraOn() && !(await tellFirst())) return CAMERA_OFF;
  return rawStartCamera(video);
}
// (12/31) 설치한 앱: 폰이 카메라 권한을 묻기 전에, 무엇에 쓰고 허용하지 않아도 되는지 먼저 알림(정보통신망법 제22조의2 접근권한 안내).
// 카메라 안내 화면(S10)을 본 사람에게는 다시 묻지 않는다. 거울([내 모습 보며 따라 하기])로 먼저 켜는 사람에게만 한 번
const TOLD = "sueo42-camera-told";
let toldNow = false;
async function tellFirst() {
  try { toldNow = toldNow || getState().cameraIntroSeen || localStorage.getItem(TOLD) === "1"; } catch { /* 저장이 막혀도 아래에서 물어봄 */ }
  if (toldNow) return true;
  const yes = await new Promise((ok) => {
    const m = openModal(h("div", {}, h("p", { class: "modal-text" }, t("V-12")), h("p", { class: "modal-more" }, t("A-05")),
      h("div", { class: "btn-row" }, button(btn("L-08"), () => { ok(true); m.close(); }, { kind: "primary" }), button(btn("C-10"), () => m.close(), { kind: "secondary" }))), { onClose: () => ok(false) });
  });
  if (yes) { toldNow = true; try { localStorage.setItem(TOLD, "1"); } catch { /* 이번 한 번만 기억 */ } }
  return yes;
}

// (12/22) 거울(실제 수어 문장 따라 하기)도 같은 안내를 거쳐 카메라를 켜고, 오류 상자도 같은 것을 씀
export { startCamera as openCamera };
export const cameraError = (err, retry) => errorBox(err, { [btn("C-11")]: retry, [IN_APP_GO]: () => { inAppOk = true; retry(); } });

const wordByName = (name) => allWords().find((w) => w.name === name);

// 같은 단계에서 번호가 다음인 단어(마지막 다음은 첫 단어)
export function nextWordOf(word, words = allWords()) {
  const ws = words.filter((w) => w.stage === word.stage).sort((a, b) => a.no - b.no);
  const i = ws.findIndex((w) => w.no === word.no);
  return ws[(i + 1) % ws.length];
}

document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (document.hidden) {
    if (ctx.mode === "countdown" || ctx.mode === "recording") { dropClip(ctx); showPractice(); } // 기록을 버리고 처음으로
    stopCamera();
  } else if (ctx.mode === "practice") {
    initCamera();
  }
});

// ── 내 동작 다시 보기(11/16): 기록하는 동안 카메라 영상을 이 기기 메모리(Blob)에만 녹화한다.
// 서버로 보내거나 기록(localStorage)에 넣지 않는다. 다시 해보기·화면 나가기·탭 숨김 때 바로 버린다(revokeObjectURL).
const CLIP_TYPES = ["video/webm;codecs=vp8", "video/webm", "video/mp4"];   // vp9 는 인코딩이 무거워 녹화 중 렉 → vp8 먼저
function startClip(c) {
  dropClip(c);
  if (c.grab) return;                    // 점과 선 그림으로 보내기(send-me.js)는 영상을 녹화하지 않음
  if (c.file) { c.clipUrl = URL.createObjectURL(c.file); c.clipDone = Promise.resolve(); return; }   // 파일로 할 때 '내 동작' = 그 파일
  const stream = getStream();
  if (!stream || typeof MediaRecorder === "undefined") return;
  const type = CLIP_TYPES.find((t) => MediaRecorder.isTypeSupported?.(t));
  try {
    const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 800_000 });
    const parts = [];
    const token = {};          // 녹화마다 표시 — 버린 앞 녹화가 늦게 끝나도 새 시도에 섞이지 않게
    c.clipToken = token;
    rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    c.clipDone = new Promise((res) => {
      rec.onstop = () => {
        if (parts.length && c.clipToken === token) c.clipUrl = URL.createObjectURL(new Blob(parts, { type: rec.mimeType || type || "video/webm" }));
        res();
      };
    });
    rec.start();
    c.clipRec = rec;
  } catch (e) { console.warn("내 동작 녹화 안 됨(손 좌표만 보여 줌):", e && e.name); c.clipRec = null; }
}
function stopClip(c) {
  const rec = c.clipRec;
  c.clipRec = null;
  if (rec && rec.state !== "inactive") { try { rec.stop(); } catch { /* 이미 멈춤 */ } }
  return c.clipDone || Promise.resolve();
}
function dropClip(c) {
  if (!c) return;
  c.clipToken = null;
  if (c.clipRec && c.clipRec.state !== "inactive") { try { c.clipRec.stop(); } catch { /* 이미 멈춤 */ } }
  c.clipRec = null;
  if (c.clipUrl) URL.revokeObjectURL(c.clipUrl);
  c.clipUrl = null;
  c.clipDone = null;
}

// ── (11/25) 내 영상 파일로 해보기: 카메라 대신 이 기기에 있는 동영상 파일(미리 찍어 둔 동작)을 같은 방식으로 분석한다.
// 결선장에서 카메라가 말썽일 때·카메라가 없는 기기에서도 한 바퀴를 돌 수 있게. 파일은 이 기기 안에서만 읽고 어디로도 보내지 않는다
function clearFile(c) {
  if (c && c.fileUrl) { URL.revokeObjectURL(c.fileUrl); c.fileUrl = null; }
  if (camVideo.getAttribute("src")) { camVideo.pause(); camVideo.removeAttribute("src"); camVideo.load(); }
  camVideo.loop = false;
}
async function startFile(c) {
  stopCamera();
  camVideo.srcObject = null;
  if (c.fileUrl) URL.revokeObjectURL(c.fileUrl);
  c.fileUrl = URL.createObjectURL(c.file);
  camVideo.muted = true; camVideo.loop = true;
  camVideo.src = c.fileUrl;
  const ok = await new Promise((res) => {
    camVideo.addEventListener("loadeddata", () => res(true), { once: true });
    camVideo.addEventListener("error", () => res(false), { once: true });
    setTimeout(() => res(camVideo.readyState >= 2), 8000);
  });
  if (!ok) return "E-15";
  try { await camVideo.play(); } catch { /* 눌러서 재생 */ }
  return null;
}
// ── 카메라를 쓰는 화면의 시작과 정리(단어·자유 연습·문장·상황 대화가 같이 씀) ──
// extra.show(c): 카메라 화면 그리기, extra.onFrames(c, frames): 기록이 끝났을 때, extra.home: 카메라 안내의 [뒤로] 주소, extra.cls: 화면에 붙일 이름,
// extra.grab(c, 카메라, 시각): 새 카메라 장면이 올 때마다(점과 선 그림을 만들 장면을 모으는 데 씀)
export function enterCam(el, extra = {}) {
  clearTimeout(stopTimer);
  preload();
  ctx = { el, word: null, mode: null, frames: [], timers: [], raf: 0, stopReplay: null, retried: false, ranked: null, letSleep: stayAwake(), ...extra };      // 폰을 세워 두고 손만으로 하는 동안 화면이 꺼지지 않게
  return ctx;
}
export function leaveCam(mine) {        // 이 주소를 떠날 때 부를 함수를 돌려줌
  return () => {
    mine.letSleep();
    teardown(mine);
    dropClip(mine);
    if (ctx === mine) ctx = null;
    if (!cameraOn()) stopCamera();      // 켜지는 중이었으면 취소. 다음 화면이 카메라를 쓰면 스스로 다시 부탁함
    clearTimeout(stopTimer);
    stopTimer = setTimeout(() => { if (!ctx) { stopCamera(); camVideo.srcObject = null; clearFile(mine); } }, 0); // 다음 화면도 카메라를 쓰면 안 끔
  };
}
// 카메라 안내(처음 한 번)를 본 적이 있으면 바로 카메라 화면, 아니면 안내부터
export function openCam() {
  if (getState().cameraIntroSeen) showPractice();
  else showIntro();
}
// 카메라 화면마다 같은 부품: 카메라 칸(stage 는 남는 자리, box 는 카메라 비율 그대로)·점 그림·숫자 안내·손과 어깨 상태(카메라 아래쪽에 얹음)·알림
export const camParts = () => {
  const box = h("div", { class: "cam-box" });
  const handState = h("span", { class: "track-pill" }, t("L-20")), bodyState = h("span", { class: "track-pill" }, t("L-44"));
  const pill = touchPill(() => { if (ctx && ctx.pill === pill) resetTouch(ctx); });
  return { pill, starter: createStarter({ maxMs: CONFIG.LAB_RECORD_MAX * 1000 }), picker: null, byHand: 0, box, stage: h("div", { class: "cam-stage" }, box), overlay: h("canvas", { class: "cam-overlay" }), cue: h("div", { class: "cam-cue", hidden: true }),
    handState, bodyState, track: h("div", { class: "track-state" }, pill, handState, bodyState), notice: h("div", { class: "cam-notice" }), ready: false, bodyHist: [], fixedBody: null };
};
// 카메라가 켜져 있으면 내 모습(작게 보여 줄 때 씀), 꺼져 있으면 null
export const selfView = () => (cameraOn() ? camVideo : null);
// 내 모습 작은 칸(카메라가 켜져 있을 때만). 다른 자리로 옮겨 붙이면 영상이 멈추므로 다시 재생
export function selfMini() {
  const me = selfView();
  if (!me) return null;
  setTimeout(() => { if (me.isConnected) me.play().catch(() => {}); }, 0);
  return h("span", { class: "self-view" }, me);
}

// (12/23) 거울: 카메라만 켜고 내 모습을 돌려준다(AI 가 보지 않음). 못 켜면 { err }
export async function mirrorOn() {
  const err = await startCamera(camVideo);
  if (!err) camVideo.play().catch(() => {});
  return err ? { err } : { video: camVideo };
}

// #/lab/live (12/02) 자유 연습 — 목표 단어 없음, 기록 없음
export function renderLabLive(el) {
  const c = enterCam(el, { live: true });
  openCam();
  return leaveCam(c);
}

// ── (12/02) 자유 연습: 손을 비추면 AI 가 손을 점 21개로 보고(카메라 위에 그림), 1.2초마다 지금 비슷해 보이는 동작 ①②③(AI 추정)을 바꿔 보여 준다.
// 따라 할 단어가 없다(목표가 있으면 'AI 가 맞다고 해 주기' 놀이가 되어 AI 가 사람을 채점하는 꼴이 되므로). 순위 이름만, 크기·막대·숫자로 확신 정도를 나타내지 않는다.
// 아무것도 기록하지 않는다(단어 기록·연속 학습·배지·AI 확인 기록 모두 안 바뀜). 손이 안 보이면 마지막 순위를 그대로 둔다
const LIVE_EVERY_MS = 1200, LIVE_MS = 2500, LIVE_RANK = 3;
const CIRCLED3 = ["①", "②", "③"];
function showLive() {
  const parts = camParts();
  const startBtn = h("button", { type: "button", hidden: true });   // 연습 화면과 같은 카메라 준비 과정을 쓰려고 둔 자리(보이지 않음)
  const ranks = h("ol", { class: "live-ranks", "aria-live": "polite" },
    CIRCLED3.map((no) => h("li", { class: "live-rank empty" }, h("span", { class: "live-no", "aria-hidden": "true" }, no), "…")));
  const liveHint = h("p", { class: "live-hint" }, t("L-73"));
  ctx.frames = [];
  Object.assign(ctx, parts, { startBtn, ranks, liveHint, liveBusy: false });      // ctx.hint 는 다른 화면에서 안내 글을 바꾸는 함수라 이름을 다르게
  screen("practice", [
    header(t("L-70"), { onBack: () => go("/lab") }),
    trialBlock(false),
    parts.stage,
    h("div", { class: "live-panel" }, h("p", { class: "live-label" }, t("L-72")), ranks, liveHint),
    parts.notice,
  ]);
  initCamera();
  const c = ctx;
  const tick = async () => {
    if (ctx !== c || c.mode !== "practice" || !c.ready || c.liveBusy || document.hidden || landscape()) return;
    const preps = makePreps(c.frames.slice()).filter((p) => !p.error);
    c.liveHint.hidden = preps.length > 0;
    if (!preps.length) return;
    c.liveBusy = true;
    const r = await rankBest(preps.map((p) => (p.windows.length ? p.windows : p.features)), allWords(), LIVE_RANK);
    c.liveBusy = false;
    if (ctx !== c) return;
    if (r.error) { c.notice.replaceChildren(errorBox(r.error === "E-08" ? "E-08" : "E-10")); return; }
    c.notice.replaceChildren();
    c.ranks.replaceChildren(...r.names.map((n, i) => h("li", { class: "live-rank" }, h("span", { class: "live-no", "aria-hidden": "true" }, CIRCLED3[i]), n)));
  };
  c.timers.push(setInterval(tick, LIVE_EVERY_MS));
}

// #/lab/word/:no
export function renderLabWord(el, { no }) {
  const word = wordByNo(no);
  if (!word) { go("/lab"); return; }
  const c = enterCam(el, { word });
  openCam();
  return leaveCam(c);
}

function teardown(c) {
  c.timers.forEach(clearTimeout); c.timers = [];
  stopLoop(c);
  if (c.stopReplay) { c.stopReplay(); c.stopReplay = null; }
}

export function screen(mode, children, { tabbar = false } = {}) {
  teardown(ctx);
  ctx.mode = mode;
  setLeaveGuard(ctx.guard || null);      // (12/23) 수업은 어느 화면에서 나가도 한 번 물어봄
  setTabbar(!tabbar);
  if (mode === "end" || mode === "talk-end") stopCamera();      // 수업·대화가 끝나면 바로 끔
  ctx.el.replaceChildren(h("section", { class: `lab lab-${mode}${ctx.sentence || ctx.show ? " has-sentence" : ""}${ctx.cls ? ` ${ctx.cls}` : ""}` }, children));
  window.scrollTo(0, 0);
}

export const trialBlock = (withLine) => isTrialModel()
  ? h("p", { class: "trial-line" }, trialTag(), withLine ? [" ", h("span", { class: "muted small" }, t("L-04"))] : null)
  : null;

// ── S10 카메라 안내(처음 한 번) ──
function showIntro() {
  const errSlot = h("div");
  const fig = poseFigure();
  const c = ctx;
  const onBtn = button(btn("L-08"), async () => {
    onBtn.disabled = true;
    errSlot.replaceChildren(spinner());
    const err = await startCamera(camVideo, { told: true });
    if (ctx !== c || c.mode !== "intro") return;      // 켜지는 동안 다른 화면으로 감
    onBtn.disabled = false;
    if (err === CAMERA_OFF) { errSlot.replaceChildren(); return; }      // 탭을 가렸다 돌아옴 → 다시 누르면 됨
    if (err) {
      fig.setAttribute("hidden", "");   // (12/02) 오류 안내와 [다시 시도]·[내 영상 파일로 해보기]가 탭 바에 가리지 않게 그림을 접음
      errSlot.replaceChildren(errorBox(err, { [btn("C-11")]: () => onBtn.click(), [IN_APP_GO]: () => { inAppOk = true; onBtn.click(); } }));
      return;
    }
    setCameraIntroSeen();
    showPractice();
  }, { kind: "primary", cls: "btn-big" });
  screen("intro", [
    header(t("L-05"), { onBack: ctx.onIntroBack || (() => go("/lab")) }),
    fig,
    h("p", {}, t("L-07")),
    h("p", {}, t(c.grab ? "Y-41" : "L-06")),
    inApp ? h("p", {}, t("A-05")) : null,
    errSlot,
    h("div", { class: "bottom-actions" }, onBtn),
  ], { tabbar: true });
}

// 손이 화면 안에 들어온 자세 예시(사람 사진 대신 단순한 그림, 수어 동작 아님)
function poseFigure() {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 200 150");
  svg.setAttribute("class", "pose-figure");
  svg.setAttribute("aria-hidden", "true");
  // 화면 안에 얼굴·양어깨·손이 들어오게 서는 법(틀 모서리 + 사람 윤곽 + 손이 들어올 자리). 손 모양은 그리지 않음(수어로 오해되지 않게)
  svg.innerHTML = `
    <rect x="14" y="6" width="172" height="138" rx="22" fill="#e6f6cf"/>
    <g fill="none" stroke="#0f4a2f" stroke-width="4" stroke-linecap="round">
      <path d="M28 30V22a8 8 0 0 1 8-8h8"/><path d="M156 14h8a8 8 0 0 1 8 8v8"/>
      <path d="M172 120v8a8 8 0 0 1-8 8h-8"/><path d="M44 136h-8a8 8 0 0 1-8-8v-8"/></g>
    <circle cx="100" cy="54" r="19" fill="#0f4a2f"/>
    <path d="M56 136 Q58 88 100 84 Q142 88 144 136 Z" fill="#0f4a2f"/>
    <g fill="#bdf06e" stroke="#0f4a2f" stroke-width="2.5" stroke-dasharray="5 4">
      <circle cx="58" cy="76" r="15"/><circle cx="142" cy="76" r="15"/></g>`;
  return svg;
}

// ── 문장 만들기 (11/25 사장 지시) #/lab/sentence/:id ──
// 예시 문장의 단어를 하나씩 동작 → AI 후보 5개(AI 추정) → 사람이 방금 한 단어를 고름. 동작 1번마다 기회 1번(AI 순위와 상관없음 — AI 순위가 점수가 되지 않게, 사장 결정).
// 후보에 없으면 다시 동작(또 1번). 기회 = 단어 수 × 2. '틀렸어요'·점수·% 는 쓰지 않는다
export function renderLabSentence(el, { id }) {
  let c;
  if (id === "free") {   // (11/25) 내 문장 만들기: 정해진 문장 없이 동작한 단어를 사람이 골라 쌓음. 기회 없음
    c = enterCam(el, { sentence: { free: true, picked: [], sen: { text: "" } } });
  } else {
    const sen = sentenceById(id);
    if (!sen) { go("/lab/sentence"); return; }
    const words = sen.words.map(wordByName);
    if (words.some((w) => !w)) { go("/lab/sentence"); return; }
    const total = words.length * CHANCE_PER_WORD;
    c = enterCam(el, { word: words[0], sentence: { sen, words, idx: 0, left: total, total } });
  }
  holdCelebrations(true);        // 문장을 만드는 동안 연속 학습·배지 알림이 제목을 가리지 않게(끝나거나 나가면 나옴)
  openCam();
  return leaveCam(c);
}

// 문장 = 블록(11/25 사장: "문장에 블록 합치고 화면 안 가리게 블록 형태로만"). 띠 없이 작은 블록만 카메라 위에 뜸
//   단어 블록(찾은 것은 채워짐, 지금 찾을 것 강조) + 이어 주는 말 + 오른쪽에 남은 기회
function sentenceBar(c, { pop = -1 } = {}) {
  const S = c.sentence;
  if (S.free) {   // 내 문장: 고른 단어 블록 + 다음 자리(물음표)
    return h("div", { class: "sentence-over" },
      h("ol", { class: "slot-row", "aria-label": S.picked.map((w) => w.name).join(" ") || t("M-25") }, S.picked.map((w, i) =>
        h("li", { class: `slot filled ${i === pop ? "pop" : ""}` }, w.name)),
        S.picked.length < FREE_MAX ? h("li", { class: "slot now", "aria-current": "step" }, "?") : null));
  }
  let wi = 0;
  return h("div", { class: "sentence-over" },
    h("ol", { class: "slot-row", "aria-label": S.sen.text }, S.sen.parts.map((p) => {
      if (p.glue) return h("li", { class: "glue" }, p.glue);
      const i = wi++;
      return h("li", { class: `slot ${i < S.idx ? "filled" : i === S.idx ? "now" : ""} ${i === pop ? "pop" : ""}`,
        "aria-current": i === S.idx ? "step" : false },
        i < S.idx ? icon("check", { stroke: 3 }) : null, p.word);
    })),
    h("span", { class: `chance-pill ${S.left <= 1 ? "low" : ""}` }, icon("hand", { stroke: 2.2 }), t("M-10", { k: S.left })));
}
const sentenceBack = () => go("/lab/sentence");
const FREE_MAX = 8;          // 내 문장은 단어 8개까지
export const FREE_RECORD_SEC = 4;   // 내 문장·상황 대화: 무슨 단어를 할지 모르므로 기록 길이를 정해 둠
const CIRCLED = ["①", "②", "③", "④", "⑤"];

// ── 문장 만들기 놀이 화면: 내 카메라만(사전 영상 없음, 11/25 사장 수정) + 카메라 위 문장 + 아래 단어 블록 ──
function showSentencePlay() {
  const c = ctx, S = c.sentence;
  c.frames = [];
  const parts = camParts();
  const tray = h("div", { class: "tray", "aria-live": "polite" });
  const startBtn = button(btn("M-21"), () => {
    if (c.ranked) { recordLabRetry(); c.ranked = null; }   // 후보를 고르지 않고 다시 동작 = 다시 하기
    begin();
  }, { kind: "primary", cls: "btn-big", disabled: true });
  const bar = h("div", { class: "sentence-slot" });
  // 녹화 길이 = 그 단어 사전 영상 길이(영상은 보여 주지 않고 길이 정보만 읽음)
  const meta = document.createElement("video");
  meta.preload = "metadata"; meta.muted = true; meta.src = (c.word && c.word.video) || "";
  Object.assign(c, parts, { dict: { duration: () => (S.free ? FREE_RECORD_SEC : meta.duration), pause() {} }, startBtn, tray, bar, ranked: null });
  screen("practice", [
    header(S.free ? t("M-24") : t("M-01"), { onBack: sentenceBack }),
    trialBlock(false),
    bar,
    parts.stage,
    tray,
    parts.notice,
    h("div", { class: "bottom-actions" }, startBtn),
  ]);
  bar.replaceChildren(sentenceBar(c));
  trayHint(c);
  initCamera();
}

function trayHint(c) {
  choosing(c, false);
  const S = c.sentence;
  if (S.free) {
    const full = S.picked.length >= FREE_MAX;
    c.startBtn.disabled = !c.ready || full;
    const line = h("p", { class: "tray-hint" });
    c.hint = () => { line.textContent = full ? t("M-30", { k: FREE_MAX }) : t(touchOn() ? "F-11" : "M-26"); };
    c.hint();
    c.tray.replaceChildren(...[line,
      c.file ? h("p", { class: "muted small" }, t("L-50", { "이름": c.file.name })) : null,
      S.picked.length ? h("div", { class: "tray-actions" },
        button(btn("M-27"), () => { S.picked.pop(); c.bar.replaceChildren(sentenceBar(c)); trayHint(c); }, { kind: "chip" }),
        button(btn("M-28"), () => showFreeBig(c), { kind: "chip", cls: "chip-strong" })) : null].filter(Boolean));
    return;
  }
  c.tray.replaceChildren(...[h("p", { class: "tray-hint" }, t("M-22", { "단어": c.sentence.words[c.sentence.idx].name })),
    c.file ? h("p", { class: "muted small" }, t("L-50", { "이름": c.file.name })) : null].filter(Boolean));
}

// 기록이 끝나면(화면은 그대로) AI 후보 5개를 단어 블록으로
async function sentenceRank(c, frames) {
  const S = c.sentence;
  c.frames = frames;
  c.cue.hidden = true;
  choosing(c, false);
  c.tray.replaceChildren(spinner(t("L-21")));
  const back = () => { c.mode = "practice"; c.startBtn.disabled = !c.ready || (!S.free && S.left <= 0); };
  const preps = makePreps(frames);
  if (!preps.some((p) => !p.error)) {   // 손이 안 잡힘: 기회를 쓰지 않음
    back();
    c.tray.replaceChildren(errorBox("E-09", { [btn("L-31")]: () => trayHint(c) }));
    return;
  }
  const r = await rankBest(preps.filter((p) => !p.error).map((p) => (p.windows.length ? p.windows : p.features)), allWords(), SENTENCE_RANK_SIZE);
  if (ctx !== c) return;
  back();
  if (r.error) { c.tray.replaceChildren(errorBox(r.error === "E-08" ? "E-08" : "E-10", { [btn("C-11")]: () => trayHint(c) })); return; }
  if (!S.free) S.left = Math.max(0, S.left - 1);   // 동작 1번 = 기회 1번(AI 순위와 상관없음). 내 문장은 기회 없음
  c.ranked = r;
  c.startBtn.disabled = !c.ready || (!S.free && S.left <= 0);
  c.bar.replaceChildren(sentenceBar(c));
  showBlocks(c);
}

// 후보를 고르는 동안: 손·어깨 칩을 숨기고, [동작 시작]이 후보보다 눈에 띄지 않게 한다
export const choosing = (c, on) => {
  c.choosing = on; c.picker = null;
  if (!on && c.ready) resetTouch(c);
  const sec = c.el.querySelector(".lab");
  if (sec) sec.classList.toggle("choosing", on);
  if (c.startBtn) { c.startBtn.classList.toggle("btn-secondary", on); c.startBtn.classList.toggle("btn-primary", !on); c.startBtn.textContent = btn(on ? "L-31" : "M-21"); }
};
function showBlocks(c) {
  if (c.sentence.free) { showFreeBlocks(c); return; }
  const S = c.sentence, target = S.words[S.idx], names = c.ranked.names;
  choosing(c, true);
  const note = h("p", { class: "info-line", role: "status", hidden: true });
  const pick = (name, el) => {
    if (name !== target.name) { note.hidden = false; note.textContent = t("M-08", { "단어": target.name }); el.classList.add("nope"); return; }
    recordLabChoice(target.no, wordByName(names[0])?.no);
    c.ranked = null;
    S.idx += 1;
    c.bar.replaceChildren(sentenceBar(c, { pop: S.idx - 1 }));
    if (S.idx >= S.words.length) { recordSentenceDone(S.sen.id); c.startBtn.disabled = true; c.timers.push(setTimeout(() => showSentenceEnd(true), 700)); return; }
    if (S.left <= 0) { c.startBtn.disabled = true; c.timers.push(setTimeout(() => showSentenceEnd(false), 700)); return; }
    c.word = S.words[S.idx];
    const meta = document.createElement("video"); meta.preload = "metadata"; meta.muted = true; meta.src = c.word.video || "";
    c.dict = { duration: () => meta.duration, pause() {} };
    trayHint(c);
  };
  c.tray.replaceChildren(...[
    h("p", { class: "tray-title" }, t("M-06")),
    h("ul", { class: "cands" }, names.map((n, i) => h("li", {},
      h("button", { class: "cand word-block", type: "button", onclick: (ev) => pick(n, ev.currentTarget) },
        h("span", { class: "cand-no", "aria-hidden": "true" }, CIRCLED[i] || String(i + 1)), h("strong", {}, n))))),
    note,
    S.left > 0 ? null
      : h("div", { class: "btn-col" }, button(btn("M-20"), () => showSentenceEnd(false), { kind: "secondary" }))].filter(Boolean));
}

// 내 문장: 후보 5개 중 하려던 단어를 고르면 문장 끝에 붙음. 없으면 42개 목록에서 직접 고름(사람이 최종 결정)
function showFreeBlocks(c) {
  const S = c.sentence, names = c.ranked.names;
  choosing(c, true);
  const add = (w) => {
    recordLabChoice(w.no, wordByName(names[0])?.no);
    c.ranked = null;
    S.picked.push(w);
    c.bar.replaceChildren(sentenceBar(c, { pop: S.picked.length - 1 }));
    trayHint(c);
  };
  c.tray.replaceChildren(
    h("p", { class: "tray-title" }, t("M-06")),
    h("ul", { class: "cands" }, names.map((n, i) => h("li", {},
      h("button", { class: "cand word-block", type: "button", onclick: () => add(wordByName(n)) },
        h("span", { class: "cand-no", "aria-hidden": "true" }, CIRCLED[i] || String(i + 1)), h("strong", {}, n)))),
      h("li", {}, h("button", { class: "cand cand-list", type: "button", onclick: () => openPicker((w) => add(w)) }, icon("search", { stroke: 2.2 }), h("strong", {}, btn("M-31"))))),
    h("p", { class: "muted small" }, t("M-29")));
}

// 내 문장 크게 보여 주기(상대에게 화면을 보여 줄 때). 번역이 아니라 단어를 이어 놓은 것이라고 함께 알림
function showFreeBig(c) {
  const S = c.sentence;
  screen("big", [
    header(t("M-24"), { onBack: () => showPractice() }),
    h("p", { class: "muted small" }, t("M-32")),
    h("div", { class: "big-blocks", role: "group", "aria-label": S.picked.map((w) => w.name).join(" "), style: { "--n": S.picked.length } },
      S.picked.map((w) => h("span", {}, w.name))),
    h("p", { class: "muted small" }, t("M-33")),
    h("div", { class: "btn-col bottom-actions" },
      button(btn("M-34"), () => showPractice(), { kind: "primary" }),
      button(btn("M-35"), () => { S.picked = []; showPractice(); }, { kind: "secondary" })),
  ]);
}

// 끝: 문장을 다 했거나(done) 기회를 다 씀. 점수·축하 없이 한 일만 알려 줌
function showSentenceEnd(done) {
  const c = ctx, S = c.sentence;
  const id = S.sen.id;
  const nextSen = sentenceById(id + 1) || sentenceById(1);
  setTimeout(() => { if (c.mode === "send" && c.el.isConnected) holdCelebrations(false); }, 900);
  screen("send", [
    header(t("M-01"), { onBack: sentenceBack }),
    h("h2", { class: "end-title" }, done ? t("M-11") : t("M-13")),
    done ? h("p", { class: "say me sentence-said" }, S.sen.text) : sentenceBar(c),
    h("p", { class: "muted" }, t("M-12", { c: S.total, u: S.total - S.left })),
    h("p", { class: "muted small" }, t("M-16")),
    h("div", { class: "btn-col bottom-actions" },
      done ? button(btn("M-18", { "문장": nextSen.text }), () => go(`/lab/sentence/${nextSen.id}`), { kind: "primary" }) : null,
      button(btn("M-14"), () => { Object.assign(S, { idx: 0, left: S.total }); c.word = S.words[0]; holdCelebrations(true); showPractice(); }, { kind: done ? "secondary" : "primary" }),
      button(btn("M-15"), sentenceBack, { kind: "secondary" })),
  ], { tabbar: true });
}

// 손 좌표 → 모델 입력 준비(거울처럼 따라 했는지 보고 그대로·뒤집은 것 중 필요한 것만)
export function makePreps(shots) {
  const frames = evenFrames(shots);      // 느린 기기의 성긴 좌표를 초당 30장으로 메움
  const opts = { flip: CONFIG.HANDEDNESS_FLIP, minFrames: CONFIG.LAB_MIN_HAND_FRAMES };
  const plan = mirrorPlan(frames, CONFIG.HANDEDNESS_FLIP);
  const preps = [];
  if (plan !== "mirror") preps.push(prepareFeatures(frames, opts));
  if (plan !== "as-is") preps.push(prepareFeatures(frames.map(mirrorFrame), opts));
  return preps;
}

// (11/24) 한 화면 연습: 휴대폰에서 사전 영상·내 카메라·[동작 시작]이 스크롤 없이 함께 보이게.
// (11/25 사장) 내 카메라를 크게, 사전 영상은 그 위에 떠 있고 끌어서 옮기고·모서리 손잡이/두 손가락으로 크기를 바꾼다(js/pip.js). 두 번 누르면 크게↔작게.
// 사전 영상은 편집하지 않고 크기만 바꿔 보여 준다. place(카메라 칸) 은 화면에 놓인 뒤에 부름(처음 자리를 카메라 칸 기준으로 잡으려고)
export function floatingDict(w) {
  const dict = dictVideo(w, { small: true }), box = dict.querySelector(".video-box");      // small: 칸이 작아 영상이 안 나오면 [다시 시도]만(사전 링크는 아래 출처 줄에)
  const dictBar = dict.querySelector(".video-bar");      // 출처 줄과 [느리게 보기] — 영상이 떠 있어서 카메라 아래에 둠
  const moveBtn = h("button", { class: "pip-btn pip-move", type: "button", "aria-label": t("L-48") }, icon("move", { stroke: 2.4 }));
  const sizeBtn = h("button", { class: "pip-btn pip-size", type: "button", "aria-label": t("L-47") }, icon("expand", { stroke: 2.4 }));
  box.classList.add("pip-target", "pip-float");
  box.append(h("span", { class: "pip-label" }, t("L-10")), moveBtn, sizeBtn);
  return { dict, dictBar, place: (stage) => makeFloating(stage, box, moveBtn, sizeBtn) };
}

// ── S11 연습 ──
export function showPractice() {
  if (ctx.show) { ctx.show(ctx); return; }      // (12/22) 상황 대화는 자기 화면(screens/scene.js)을 그림
  if (ctx.sentence) { showSentencePlay(); return; }
  if (ctx.live) { showLive(); return; }
  const w = ctx.word;
  ctx.frames = [];
  const { dict, dictBar, place } = floatingDict(w);
  const shapeText = h("p", { class: "handshape", hidden: true }, w.handshape);
  const shapeBtn = button(btn("L-12"), () => { shapeText.hidden = !shapeText.hidden; }, { kind: "chip" });
  dictBar.querySelector(".video-tools").append(shapeBtn);

  const parts = camParts();
  const startBtn = button(btn("L-15"), () => begin(), { kind: "primary", cls: "btn-big", disabled: true });

  const retried = ctx.retried, line = h("p", { class: "muted practice-hint" });
  Object.assign(ctx, parts, { dict, startBtn, hint: () => { line.textContent = ctx.file ? t("L-50", { "이름": ctx.file.name }) : touchOn() ? t("F-10") : t(retried ? "L-39" : "L-14"); } });
  ctx.hint();

  screen("practice", [
    header(t("L-09", { "단어": w.name }), { onBack: () => go("/lab") }),
    trialBlock(false),
    parts.stage,
    dictBar,
    shapeText,
    isLowData(w) ? h("p", { class: "info-line" }, t("L-13")) : null,
    parts.notice,
    line,
    h("div", { class: "bottom-actions" }, startBtn),
  ]);
  ctx.retried = false;
  place(parts.stage);
  initCamera();
}

// 카메라·MediaPipe 켜기(이미 켜져 있으면 바로). 끝나면 [동작 시작]을 누를 수 있다
export async function initCamera() {
  const c = ctx;
  if (!c || c.mode !== "practice") return;
  c.ready = false;
  c.startBtn.disabled = true;
  c.box.replaceChildren(spinner());
  // (11/24) 손 찾기 AI 불러오기를 카메라 켜기와 동시에 시작(차례로 기다리지 않음)
  const workerReady = handTracker.loadWorker().then(() => true, (e) => { console.warn("손 찾기 일꾼 실패(화면 스레드로):", e && e.message); return false; });
  stopLoop(c);
  if (!c.file) clearFile(c);
  const err = c.file ? await startFile(c) : await startCamera(camVideo);
  if (ctx !== c || c.mode !== "practice" || err === CAMERA_OFF) return;      // 돌아오면 위 visibilitychange 가 다시 켬
  if (err) {   // 카메라가 안 되면 파일로 해 보는 길도 같이 보여 줌
    c.box.replaceChildren(errorBox(err, { [btn("C-11")]: () => initCamera(), [IN_APP_GO]: () => { inAppOk = true; initCamera(); } }));
    return;
  }
  fitCameraBox(c);
  // (11/19) 먼저 일꾼(다른 스레드)으로. 안 되는 브라우저면 화면 스레드로
  const viaWorker = await workerReady;
  try { if (!viaWorker) await handTracker.load(); }
  catch (e) {
    console.warn("MediaPipe 불러오기 실패:", e && e.message);
    if (ctx === c) c.box.replaceChildren(errorBox("E-07", { [btn("C-11")]: () => initCamera() }));
    return;
  }
  if (ctx !== c || c.mode !== "practice") return;
  c.box.replaceChildren(camVideo, c.overlay, c.track, c.cue);   // (12/04 사장) [내 영상 파일로 해보기] 버튼 없앰
  camVideo.play().catch(() => {});
  // 이 기기에서 손 찾기가 빠른 방식(GPU/CPU)을 한 번 고른다(처음 한 번만 1~2초, 그동안 [동작 시작]은 잠김)
  if (viaWorker) await handTracker.tuneWorker(camVideo); else await handTracker.tune(camVideo);
  if (ctx !== c || c.mode !== "practice") return;
  c.ready = true;
  syncOrientation();
  resetTouch(c);
  startLoop();
}

// (11/24) 카메라 상자 비율 = 실제 카메라 비율(휴대폰은 세로 3:4 등). 전에는 4:3 고정에 영상을 잘라 보여 줘서
// 뼈대(캔버스, 늘어남)와 영상(잘림)이 어긋날 수 있었음. (12/23) 크기는 CSS 가 정함: 남는 자리(.cam-stage)에 꽉 차게 → 후보가 나오면 저절로 줄어듦
function fitCameraBox(c) {
  const vw = camVideo.videoWidth, vh = camVideo.videoHeight;
  if (vw > 0 && vh > 0) c.box.closest(".cam-stage").style.setProperty("--cam-r", (vw / vh).toFixed(4));
}

function syncOrientation() {
  if (!ctx || ctx.mode !== "practice") return;
  const bad = landscape();
  ctx.notice.replaceChildren(bad ? errorBox("E-12") : "");
  ctx.startBtn.disabled = !ctx.ready || bad;
}
matchMedia("(orientation: landscape)").addEventListener?.("change", () => syncOrientation());

// 프레임마다 손 좌표 구하기 → 카메라 위에 그리기, 기록 중이면 모으기
// (11/19 속도) 새 카메라 프레임이 올 때만 돈다(requestVideoFrameCallback, 없으면 rAF).
// 몸 모델(코·양어깨)은 기록 전에만 0.2초마다 돌려 화면에 얼굴·어깨 기준을 그리고, 기록하는 동안은 손 모델만 돌린다.
// 기록 프레임의 몸 값 = 기록 직전 1초쯤의 가운데 값 하나(사전 영상 42개 실험: 매 프레임 값과 순위가 같음, design.md 16절).
const BODY_EVERY_MS = 200, BODY_HIST = 6;
function medianBody(list) {
  const ok = list.filter((b) => b && b.rs && b.ls);
  if (!ok.length) return null;
  const md = (k) => {
    const pts = ok.map((b) => b[k]).filter(Boolean);
    if (!pts.length) return null;
    return [0, 1].map((j) => pts.map((p) => p[j]).sort((x, y) => x - y)[pts.length >> 1]);
  };
  return { nose: md("nose"), rs: md("rs"), ls: md("ls") };
}
function stopLoop(c) {
  if (c.raf) cancelAnimationFrame(c.raf);
  if (c.vfc && camVideo.cancelVideoFrameCallback) camVideo.cancelVideoFrameCallback(c.vfc);
  if (c.vfcTimer) cancelAnimationFrame(c.vfcTimer);
  c.raf = 0; c.vfc = 0; c.vfcTimer = 0;
}

function startLoop() {
  const c = ctx;
  const g = c.overlay.getContext("2d");
  const rvfc = typeof camVideo.requestVideoFrameCallback === "function";
  let lastVT = -1, lastStored = -Infinity, lastBodyAt = -Infinity, sending = false, dirty = true, lastApplied = -Infinity;
  c.lastHands = [];
  let shownBody = null;

  // 결과 하나가 왔을 때: 화면 상태 갱신 + 기록 중이면 모으기
  const onHands = (hands, now) => {
    if (ctx !== c) return;
    if (now <= lastApplied) return;   // 일꾼 둘이 번갈아 하므로 늦게 온 옛 프레임 결과는 버림
    lastApplied = now;
    c.lastHands = hands; dirty = true;
    c.handState.textContent = hands.length ? t("L-19") : t("L-20");
    c.handState.classList.toggle("on", hands.length > 0);
    if (c.mode === "recording" && now - lastStored >= MIN_FRAME_MS) {
      c.frames.push(shot(hands, now, c.fixedBody || c.lastBody || null));
      lastStored = now;
    } else if (c.live && c.mode === "practice" && now - lastStored >= MIN_FRAME_MS) {   // (12/02) 자유 연습: 최근 손 좌표만 메모리에 잠깐(기록 안 함)
      c.frames.push(shot(hands, now, medianBody(c.bodyHist)));
      while (now - c.frames[0].t > LIVE_MS) c.frames.shift();
      lastStored = now;
    }
    touchless(c, hands, now);
  };
  const onBody = (b) => {
    if (ctx !== c) return;
    if (c.mode === "recording") { if (b) c.lastBody = b; return; }   // 어깨를 기록 전에 못 잡았을 때만 옴
    c.bodyHist.push(b);
    if (c.bodyHist.length > BODY_HIST) c.bodyHist.shift();
    shownBody = b; dirty = true;
    c.bodyState.hidden = !handTracker.hasBody || c.handState.hidden;
    c.bodyState.textContent = b ? t("L-43") : t("L-44");
    c.bodyState.classList.toggle("on", !!b);
  };

  // 새 카메라 프레임마다: 손 찾기가 쉬고 있으면 이 (가장 새) 프레임을 보낸다. 바쁘면 이 프레임은 건너뜀 → 밀린 프레임이 쌓이지 않아 늦어지지 않음
  function pump() {
    if (ctx !== c) return;
    c.vfc = rvfc ? camVideo.requestVideoFrameCallback(pump) : 0;
    if (!rvfc) c.vfcTimer = requestAnimationFrame(pump);
    if (c.grab && camVideo.readyState >= 2) c.grab(c, camVideo, performance.now());
    const free = handTracker.usingWorker ? handTracker.idleWorkers > 0 && !sending : true;
    if (!free || camVideo.readyState < 2 || (!rvfc && camVideo.currentTime === lastVT)) return;
    lastVT = camVideo.currentTime;
    const now = performance.now();
    const recording = c.mode === "recording";
    const wantBody = recording ? (!c.fixedBody && c.frames.length % 6 === 0) : now - lastBodyAt >= BODY_EVERY_MS;
    if (handTracker.usingWorker) {
      sending = true;   // ImageBitmap 을 만드는 동안 같은 프레임을 두 번 보내지 않게
      handTracker.send(camVideo, now, { body: wantBody, onHands: (hands) => onHands(hands, now), onBody })
        .then((r) => { sending = false; if (r.body && !recording) lastBodyAt = now; })
        .catch(() => { sending = false; });
    } else {
      if (wantBody && !recording) lastBodyAt = now;
      let hands = [];
      try { hands = handTracker.detect(camVideo, now); } catch (e) { hands = []; }
      onHands(hands, now);
      if (wantBody) { let b = null; try { b = handTracker.detectBody(camVideo, now); } catch (e) { b = null; } onBody(b); }
    }
  }

  // 그리기: 새 AI 결과가 왔을 때만, AI 가 실제로 찾은 점만 그린다(11/24 사장 지시로 결과 사이 짐작해 그리기 없앰)
  function draw() {
    if (ctx !== c) return;
    c.raf = requestAnimationFrame(draw);
    if (!dirty) return;
    dirty = false;
    if (c.overlay.width !== camVideo.videoWidth && camVideo.videoWidth) { c.overlay.width = camVideo.videoWidth; c.overlay.height = camVideo.videoHeight; }
    drawHands(g, c.lastHands, { mirror: true });
    drawBody(g, c.mode === "recording" ? c.fixedBody : shownBody, { mirror: true });
  }
  stopLoop(c);
  c.raf = requestAnimationFrame(draw);
  pump();
}

// 녹화 길이 = 사전 영상 길이(사장 지시 11/16). 영상 정보를 아직 모르면 CONFIG.LAB_RECORD_SECONDS
function recordSeconds(c) {
  const d = c.dict && c.dict.duration ? c.dict.duration() : NaN;
  if (!(d > 0) || !isFinite(d)) return CONFIG.LAB_RECORD_SECONDS;
  return Math.min(CONFIG.LAB_RECORD_MAX, Math.max(CONFIG.LAB_RECORD_MIN, Math.round(d * 10) / 10));
}

const shot = (hands, t, body) => ({ width: camVideo.videoWidth, height: camVideo.videoHeight, hands, body, t });   // 기록하는 한 장
const cue = (c, ...kids) => { c.cue.hidden = !kids.length; c.cue.replaceChildren(...kids); };
function endRecord(c) {        // 기록 끝 → AI 순위
  c.mode = "analyzing";
  stopClip(c);
  if (c.onFrames) c.onFrames(c, c.frames.slice());
  else if (c.sentence) sentenceRank(c, c.frames.slice());
  else analyze(c.frames.slice());
}

// ── (12/23) 손만으로 하기: 손을 올리면 시작·내리면 끝, 후보가 나와 있으면 숫자 수어로 고르기(계산은 ai/touchless.js) ──
// 버튼은 그대로 있다. 자유 연습(늘 보고 있음)·기회가 있는 문장 만들기(저절로 시작되면 기회가 줄어듦)에서는 저절로 시작하지 않는다.
const autoStart = (c) => !c.live && (!c.sentence || c.sentence.free);
function resetTouch(c) {
  c.starter.reset();
  c.picker = null;
  const able = !c.live && !c.file && handTracker.hasBody, auto = able && autoStart(c);
  c.handState.hidden = c.bodyState.hidden = auto && touchOn();        // 저절로 시작할 때는 무엇을 하면 되는지 한 줄만
  c.pill.show(!auto ? "" : touchOn() ? "nobody" : "off");
  if (c.hint) c.hint();                 // 아래 안내 글도 켬·끔에 맞게
}
// 저절로 시작한 기록을 없던 일로(다시 하기로 세지 않음)
function abandon(c) {
  dropClip(c);
  Object.assign(c, { frames: [], mode: "practice", byHand: 0 });
  c.starter.reset();
  cue(c);
  c.startBtn.disabled = !c.ready;
}
// 버튼을 누르러 뻗은 손으로 시작된 기록은 버린다. 누른 뒤에는 손을 한 번 내려야 다시 저절로 시작한다
document.addEventListener("click", () => {
  const c = ctx;
  if (!c || !c.starter) return;
  if (c.mode === "recording" && c.byHand) abandon(c); else c.starter.reset();
}, true);
function touchless(c, hands, now) {
  if (c.live || c.file || !handTracker.hasBody) return;
  if (c.mode === "recording") {
    const ev = c.byHand && c.starter.push(shot(hands, now, c.fixedBody), now);
    if (ev === "stop") { c.recSec = (now - c.byHand) / 1000; c.startBtn.disabled = true; endRecord(c); }
    else if (ev === "cancel") abandon(c);      // 스치듯 지나간 손
    return;
  }
  if (!touchOn() || c.mode !== "practice" || !c.ready || document.querySelector(".modal-layer") || landscape()) { c.starter.reset(); return; }
  const frame = shot(hands, now, medianBody(c.bodyHist));
  if (c.choosing) {
    const cands = [...c.tray.querySelectorAll(".cand-no")].map((x) => x.closest(".cand"));
    c.picker ||= createPicker(cands.length);
    c.pill.show("choose");
    const r = c.picker.push(frame, now);
    cands.forEach((el, i) => { el.classList.toggle("reading", i + 1 === r.no); el.style.setProperty("--k", i + 1 === r.no ? r.k.toFixed(3) : 0); });
    if (r.no) cue(c, h("span", { class: "hold", style: { "--k": r.k.toFixed(3) } }, h("b", {}, String(r.no)))); else if (!c.cue.hidden) cue(c);
    if (r.done) { cue(c); c.viaHand = true; cands[r.no - 1].click(); c.viaHand = false; }
    return;
  }
  if (!autoStart(c) || c.startBtn.disabled) { c.starter.reset(); c.pill.show(""); return; }
  const before = c.starter.push(frame, now) === "start" ? c.starter.before : null;
  c.pill.show(c.starter.phase === "rec" ? "ready" : c.starter.phase);
  if (!before) return;                  // 사전 영상은 멈추지 않는다(보면서 따라 하기)
  c.fixedBody = medianBody(c.bodyHist);
  c.lastBody = null;
  c.byHand = now;                       // 시작한 시각
  c.recSec = CONFIG.LAB_RECORD_MAX;
  c.frames = before.map((x) => ({ ...x, body: c.fixedBody }));   // 손을 올리는 동안의 조금 앞부터
  c.mode = "recording";
  startClip(c);
  cue(c, h("strong", { class: "rec-dot" }, t("F-05")), h("small", {}, t("F-06")));
}

// [동작 시작] → 사전 영상 멈춤 → 3·2·1 → 기록(사전 영상 길이) → 분석
export function begin() {
  const c = ctx;
  if (!c.ready || c.mode !== "practice" || landscape()) return;
  c.startBtn.disabled = true;
  c.byHand = 0;
  if (c.dict) c.dict.pause();
  c.mode = "countdown";
  c.frames = [];
  c.lastBody = null;
  c.recSec = recordSeconds(c);   // 카운트다운 동안 영상 정보가 오면 녹화 시작 때 다시 정한다
  dropClip(c);
  const later = (ms, fn) => c.timers.push(setTimeout(fn, ms));
  const show = (...kids) => cue(c, ...kids);
  [3, 2, 1].forEach((n, i) => later(i * 1000, () => show(h("span", { class: "count" }, t("L-16", { "3/2/1": n })))));
  later(3000, () => {
    c.recSec = recordSeconds(c);
    if (c.file) {   // 파일: 처음부터 파일 길이만큼(최대 LAB_RECORD_MAX)
      const d = camVideo.duration;
      if (d > 0 && isFinite(d)) c.recSec = Math.min(CONFIG.LAB_RECORD_MAX, Math.round(d * 10) / 10);
      try { camVideo.currentTime = 0; } catch { /* 무시 */ }
    }
    c.fixedBody = medianBody(c.bodyHist);   // 기록 직전 얼굴·어깨 위치 하나로 고정
    c.mode = "recording";
    startClip(c);
    later(c.recSec * 1000, () => endRecord(c));
    const bar = h("span", { class: "rec-bar-fill" });
    show(h("strong", {}, t("L-17")), h("small", {}, t("L-18")), h("span", { class: "rec-bar" }, bar));
    requestAnimationFrame(() => { bar.style.transitionDuration = `${c.recSec}s`; bar.style.width = "0%"; });
  });
}

// 내 동작 영상과 겹쳐 그릴 점: 손을 올려 시작했으면 영상보다 조금 앞의 장면은 뺌
const clipFrames = (c) => (c.byHand ? c.frames.filter((x) => x.t >= c.byHand) : c.frames);
// 카메라의 가로세로 비율(기록한 프레임 기준, 없으면 휴대폰 세로)
const ratioOf = (frames) => (frames[0] && frames[0].width ? (frames[0].width / frames[0].height).toFixed(4) : "0.75");

// ── S12 분석 중 ──
async function analyze(frames) {
  const c = ctx;
  c.frames = frames;
  const mini = h("canvas", { class: "cam-overlay" });
  const body = h("div", { class: "analyze-body" }, spinner(t("L-21")));
  screen("analyzing", [header(t("L-09", { "단어": c.word.name })), h("div", { class: "cam-stage", style: { "--cam-r": ratioOf(frames) } }, h("div", { class: "cam-box" }, mini)), body]);
  c.stopReplay = replay(mini, frames, { durationMs: c.recSec * 1000 });

  const preps = makePreps(frames);
  const prep = preps.find((p) => !p.error) || preps[0];
  if (prep.error) {        // E-09: 순위를 찾지 않음. [다시 해보기]는 시도 횟수에 넣지 않음
    body.replaceChildren(errorBox("E-09", { [btn("L-31")]: () => showPractice() }));
    return;
  }
  const runRank = async () => {
    body.replaceChildren(spinner(t("L-21")));
    const r = await rankBest(preps.filter((p) => !p.error).map((p) => (p.windows.length ? p.windows : p.features)), allWords());
    if (ctx !== c) return;
    if (r.error === "E-08") {
      body.replaceChildren(errorBox("E-08", { [btn("C-11")]: runRank, [btn("L-38")]: () => go("/lab") }));
    } else if (r.error) {
      body.replaceChildren(errorBox("E-10", { [btn("L-31")]: () => showPractice() }));
    } else {
      c.ranked = r;
      await Promise.race([c.clipDone || null, new Promise((res) => setTimeout(res, 1500))]);  // 녹화 마무리(보통 수십 ms)
      if (ctx !== c) return;
      showResult(0);
    }
  };
  runRank();
}

// 줄이 바뀌어도 '① 단어'와 '(AI 추정)'이 둘로 갈라지지 않게 그 사이만 붙는 빈칸으로
const tight = (s) => s.replace(/([①②]) /g, "$1\u00a0").replace("(AI ", "(AI\u00a0");

// ── S13 결과 ──
function showResult(selected) {
  const c = ctx;
  const [n1, n2] = c.ranked.names;
  const sel = wordByName(c.ranked.names[selected]);
  const full = t("L-22", { "단어1": n1, "단어2": n2 });
  const seg = `① ${n1}`;
  const at = full.indexOf(seg);
  const replayCanvas = h("canvas", { class: "cam-overlay" });
  const clip = c.clipUrl ? h("video", { class: "clip", src: c.clipUrl, muted: true, autoplay: true, loop: true, playsInline: true }) : null;
  const mine = h("div", { class: "clip-wrap" }, clip, replayCanvas);

  // (12/23) 두 영상을 같은 높이로 나란히(자르지 않고 비율 그대로). 출처·[느리게 보기] 띠는 두 영상 아래 한 줄로
  const selVideo = dictVideo(sel, { small: true });
  const bar = selVideo.querySelector(".video-bar");
  bar.remove();
  screen("result", [
    header(t("L-01"), { onBack: () => go("/lab") }),
    h("div", { class: "compare" },
      h("div", { class: "pane", style: { "--r": (700 / 466).toFixed(4) } }, selVideo, h("h3", {}, t("L-25", { "선택한 순위 단어": sel.name }))),
      h("div", { class: "pane mine", style: { "--r": ratioOf(c.frames) } }, mine, h("h3", {}, t("L-26"))),
      bar),
    trialBlock(true),
    h("p", { class: "rank-line" }, at >= 0 ? [full.slice(0, at), h("strong", {}, tight(seg)), tight(full.slice(at + seg.length))] : full),
    h("div", { class: "seg", role: "group" },
      [btn("L-23", { "단어1": n1 }), btn("L-24", { "단어2": n2 })].map((label, i) =>
        h("button", { type: "button", "aria-pressed": i === selected ? "true" : "false", onclick: () => { if (i !== selected) showResult(i); } }, label))),
    h("div", { class: "ask-zone" },
      h("p", { class: "ask-line" }, t("L-28", { "단어1": n1 })),
      h("div", { class: "choice-row" },
        button(btn("L-29"), () => { recordLabChoice(wordByName(n1).no, wordByName(n1).no); showSaved(wordByName(n1)); }, { kind: "secondary" }),
        button(btn("L-30"), () => openPicker(), { kind: "secondary" }),
        button(btn("L-31"), () => { recordLabRetry(); c.retried = true; showPractice(); }, { kind: "secondary" }))),
  ]);
  c.stopReplay = clip
    ? replay(replayCanvas, clipFrames(c), { durationMs: c.recSec * 1000, bg: false,
        clock: () => (clip.currentTime / (clip.duration > 0 && isFinite(clip.duration) ? clip.duration : c.recSec)) * c.recSec * 1000 })
    : replay(replayCanvas, c.frames, { durationMs: c.recSec * 1000 });
  // [뒤로]·탭으로 나가려 하면 L-40 확인
  setLeaveGuard((proceed) => {
    confirmModal(t("L-40"), btn("L-41"), btn("L-42"), proceed);
    return false;
  });
}

// ── S14 42개 목록에서 고르기(순서 그대로, AI 순위·따라 할 단어를 위로 올리지 않음) ──
function openPicker(onPick) {
  wordPicker({ title: t("L-32"), text: t("L-33"), onPick: onPick || ((w) => { recordLabChoice(w.no, ctx.ranked && wordByName(ctx.ranked.names[0])?.no); showSaved(w); }) });
}

// ── S15 기록됨 ──
function showSaved(w) {
  const c = ctx;
  const next = nextWordOf(c.word);
  screen("saved", [
    header(t("L-01")),
    h("h2", { class: "end-title" }, t("L-35", { "단어": w.name })),
    h("p", { class: "muted" }, t("L-36")),
    h("div", { class: "end-dots" }, dots42(getState(), allWords(), new Set([w.no]))),   // 이 단어 자리의 점에 테두리
    levelBar(levelInfo(getState())),
    h("div", { class: "btn-col bottom-actions" },
      button(btn("L-37", { "단어": next.name }), () => go(`/lab/word/${next.no}`), { kind: "primary" }),
      button(btn("L-38"), () => go("/lab"), { kind: "secondary" })),
  ], { tabbar: true });
}

export const _labDebug = { camVideo, get ctx() { return ctx; }, cameraOn };
