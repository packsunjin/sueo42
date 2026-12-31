// [시작] 기록 저장소 준비 → 단어 불러오기(S0) → 화면 이동 시작, 맨 위 상태 줄(C-07, 불꽃 주황)·아래 탭 바(선 아이콘 + 글자)·토스트(T-01~T-04)를 관리한다.
import { h, localDate, raiseHeights } from "./util.js";
import { t } from "./copy.js";
import { route, startRouter, setHooks, go } from "./router.js";
import { initStore, getState, onChange, setEventSink, setStorageWarn, markStorageWarned } from "./store.js";
import { levelInfo, streak, learnedToday, dailyPoints } from "./game/progress.js";
import { CONFIG } from "../config.js";
import { inApp, onBackButton, leaveApp, hideSplash, restoreRecords } from "./native.js";
import { toast, eventToastText, eventToastKind, showStorageWarning, icon, celebrate, holdCelebrations } from "./ui.js";
import { renderStart } from "./screens/start.js";
import { renderHome } from "./screens/home.js";
import { renderSearch } from "./screens/search.js";
import { renderDetail } from "./screens/detail.js";
import { renderQuizHome, renderQuizPlay, renderRanking, renderChallengeHome } from "./screens/quiz.js";
import { renderLabPick, renderSentencePick } from "./screens/lab-pick.js";
import { renderLabWord, renderLabSentence, renderLabLive } from "./screens/lab.js";
import { handTracker } from "./ai/hands.js";
import { preload as preloadModel } from "./ai/model.js";
import { renderRecords } from "./screens/records.js";
import { renderInfo } from "./screens/info.js";
import { renderReview } from "./screens/review.js";
import { renderTalk, renderScenes, renderManners, renderNear } from "./screens/talk.js";
import { renderScene } from "./screens/scene.js";
import { renderLesson } from "./screens/lesson.js";
import { renderMeet } from "./screens/meet.js";
import { renderReal, renderRealOne } from "./screens/real.js";
import { renderLetters } from "./screens/letters.js";
import { renderPair } from "./screens/pair.js";
import { renderSend, renderSendPick, renderSay } from "./screens/send.js";
import { renderSendMe } from "./screens/send-me.js";

// (12/02 탭 개편) 홈(단계 길) · 뜻 맞히기(복습) · 직접 해보기(카메라 연습장) · 챌린지(60초 + 랭킹) · 내 기록.
// 검색은 맨 위 상태 줄 돋보기 버튼으로 옮김(탭이 6개면 글자가 안 들어가서)
// (12/22) '대화' 탭을 홈 다음에 넣고, 내 기록은 맨 위 연속·레벨 칩을 누르면 열리게 옮김(탭은 5개 그대로)
const TABS = [
  { label: "C-02", icon: "home", path: "/home", match: ["/home", "/lesson/:id"] },
  { label: "C-25", icon: "talk", path: "/talk", match: ["/talk", "/talk/scenes", "/talk/scene/:id", "/talk/meet", "/talk/real", "/talk/real/:id", "/talk/name", "/talk/pair", "/talk/manners", "/talk/send", "/talk/send/pick", "/talk/send/me", "/talk/near", "/say/:ids"] },
  { label: "C-05", icon: "camera", path: "/lab", match: ["/lab", "/lab/word/:no", "/lab/sentence", "/lab/sentence/:id", "/lab/live"] },
  { label: "C-04", icon: "quiz", path: "/quiz", match: ["/quiz", "/quiz/play/:stage"] },
  { label: "C-22", icon: "trophy", path: "/challenge", match: ["/challenge", "/ranking"] },
];
const SEARCH_MATCH = ["/search", "/word/:no"];
const RECORD_MATCH = ["/records", "/info"];
let lastPattern = "";
// 탭 바를 숨기는 화면 — 뜻 맞히기 한 판(S5·S6). 직접 해보기 S11~S13 은 screens/lab.js 가 화면마다 직접 숨긴다
const HIDE_TABBAR = ["/quiz/play/:stage", "/say/:ids", "/talk/meet", "/talk/real/:id", "/talk/pair", "/talk/name", "/word/:no"];

const statusEl = document.getElementById("status");
const tabbarEl = document.getElementById("tabbar");

function drawStatus() {
  const s = getState(), today = localDate();
  const lit = learnedToday(s, today);
  const lv = levelInfo(s).level, d = streak(s, today);
  // C-07 "레벨 n · d일 연속"을 칩 두 개로 나눠 보여 준다(읽기 프로그램에는 C-07 전체를 읽어 줌)
  statusEl.replaceChildren(
    // (12/08 사장) 발표자료 PDF 로고(하트·새끼손가락 + "수어42" 글자)를 그대로 씀 → 글자가 로고 안에 있어 brand-name 글자는 뺌
    h("span", { class: "brand" }, h("img", { class: "brand-logo", src: "img/logo-full.png", alt: t("C-01") })),
    h("span", { class: "status-right" },
      h("button", { class: `status-chips ${RECORD_MATCH.includes(lastPattern) ? "on" : ""}`, type: "button", "aria-label": `${t("C-06")}, ${t("C-07", { n: lv, d })}, ${t("H-16")} ${t("H-17", { k: dailyPoints(s, today), n: CONFIG.DAILY_GOAL })}`,
        "aria-current": RECORD_MATCH.includes(lastPattern) ? "page" : false, onclick: () => go("/records") },
        // (12/23) 불꽃을 두른 고리 = 오늘의 목표(홈의 목표 카드를 여기로 옮김)
        h("span", { class: `chip-stat streak ${lit ? "lit" : ""}`, "aria-hidden": "true" }, goalRing(dailyPoints(s, today) / CONFIG.DAILY_GOAL, flame(lit)), String(d)),
        h("span", { class: "chip-stat level", "aria-hidden": "true" }, h("small", {}, "Lv."), String(lv))),
      h("button", { class: `status-search ${SEARCH_MATCH.includes(lastPattern) ? "on" : ""}`, type: "button", "aria-label": t("C-03"),
        "aria-current": SEARCH_MATCH.includes(lastPattern) ? "page" : false, onclick: () => go("/search") }, icon("search", { stroke: 2.4 }))));
}

function goalRing(part, inner) {
  const el = h("span", { class: "goal-ring" }), C = 2 * Math.PI * 13;
  el.innerHTML = `<svg class="ring" viewBox="0 0 30 30" aria-hidden="true"><circle class="bg" cx="15" cy="15" r="13"/>${part > 0 ? `<circle class="fg" cx="15" cy="15" r="13" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - Math.min(1, part))).toFixed(1)}"/>` : ""}</svg>`;
  el.append(inner);
  return el;
}
function flame(filled) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "flame");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", "M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1 3 2 3 0-4-1-6 1-9z");
  p.setAttribute("fill", filled ? "currentColor" : "none");
  p.setAttribute("stroke", "currentColor");
  p.setAttribute("stroke-width", "1.6");
  svg.append(p);
  return svg;
}

// 화면이 바뀌면 열려 있던 창(아래에서 올라온 창·확인 창)을 닫는다 — 뒤로 가기로 나가도 창이 남지 않게(11/19 고침)
// (11/24) 직접 해보기 미리 준비: 손 찾기 AI(일꾼)와 단어 순위 모델을 뒤에서 불러 둔다. 실패해도 조용히(들어갈 때 다시 시도)
let warmed = false;
function warmLab() {
  if (warmed) return;
  warmed = true;
  handTracker.loadWorker()
    .then(() => {   // 처음 온 기기면 빈 그림으로 GPU·CPU 속도를 미리 재 둠(카메라 화면에서 기다리지 않게). 손 없는 그림도 손 찾기 시간은 비슷함
      const cv = document.createElement("canvas"); cv.width = 640; cv.height = 480;
      const g = cv.getContext("2d"); g.fillStyle = "#808080"; g.fillRect(0, 0, 640, 480);
      return handTracker.tuneWorker(cv);
    })
    .catch(() => { warmed = false; });
  preloadModel();
}

// (12/24) 링크로 온 사람(#/say/…)은 수어 하나를 보러 온 것 → 이 화면들에서는 AI(약 24MB)를 미리 받지 않는다.
// 미리 준비(warmLab)도, 오프라인 저장(sw.js 가 AI 까지 받아 둠)도 앱의 다른 화면으로 넘어간 뒤에 시작한다
const LIGHT = /^\/(say|talk\/send(\/pick)?$)/;
let heavy = [];
function startHeavy() { const list = heavy; heavy = []; list.forEach((fn) => fn()); }

function closeOpenSheets() {
  document.querySelectorAll(".modal-layer").forEach((m) => m.remove());
}

function drawTabs(pattern) {
  tabbarEl.hidden = HIDE_TABBAR.includes(pattern);
  tabbarEl.replaceChildren(...TABS.map((tab) => {
    const on = tab.match.includes(pattern);
    return h("button", { class: `tab ${on ? "on" : ""}`, "aria-current": on ? "page" : false,
      onclick: () => { const here = location.hash === `#${tab.path}`; go(tab.path); if (here) window.scrollTo(0, 0); } },      // 지금 탭을 다시 누르면 맨 위로(홈은 아래로 이어짐)
      h("span", { class: "tab-icon" }, icon(tab.icon)), h("span", {}, t(tab.label)));
  }));
}

function registerRoutes() {
  route("/home", renderHome);
  route("/lesson/:id", renderLesson);
  route("/search", renderSearch);
  route("/word/:no", renderDetail);
  route("/quiz", renderQuizHome);
  route("/quiz/play/:stage", renderQuizPlay);
  route("/ranking", renderRanking);
  route("/challenge", renderChallengeHome);
  route("/lab", renderLabPick);
  route("/lab/word/:no", renderLabWord);
  route("/lab/live", renderLabLive);
  route("/lab/sentence", renderSentencePick);
  route("/lab/sentence/:id", renderLabSentence);
  route("/talk", renderTalk);
  route("/talk/scenes", renderScenes);
  route("/talk/scene/:id", renderScene);
  route("/talk/meet", renderMeet);
  route("/talk/real", renderReal);
  route("/talk/real/:id", renderRealOne);
  route("/talk/name", renderLetters);
  route("/talk/pair", renderPair);
  route("/talk/manners", renderManners);
  route("/talk/send", renderSend);
  route("/talk/send/pick", renderSendPick);
  route("/talk/send/me", renderSendMe);
  route("/talk/near", renderNear);
  route("/say/:ids", renderSay);
  route("/records", renderRecords);
  route("/info", renderInfo);
  route("/review", renderReview);
}

// (12/31) 설치한 앱의 뒤로 버튼(안드로이드): 열린 창 닫기 → 화면의 [뒤로] → 홈 → 홈에서는 앱을 뒤로 보냄(끄지 않아 다시 열면 그대로)
function onPhoneBack() {
  const layer = [...document.querySelectorAll(".modal-layer")].pop();
  if (layer) { layer.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); return; }
  const backBtn = [...document.querySelectorAll("#app .btn-back")].find((b) => b.getClientRects().length);
  if (backBtn) backBtn.click();
  else if (lastPattern && lastPattern !== "/home") go("/home");
  else leaveApp();
}

// (12/31) 설치한 앱과 아이폰 홈 화면에 추가한 웹은 시계·카메라 구멍·아래 막대 자리까지 화면으로 쓴다. 그 자리도 화면 높이로 세어져
// '짧은 폰용' 모양이 늦게 켜지고 화면이 넘친다 → CSS 의 높이 조건을 그 자리만큼 올려, 쓸 수 있는 높이가 같으면 어디서나 같은 모양이 되게 한다.
// 그 자리가 없으면(보통의 브라우저) 아무 일도 하지 않는다. 폰을 돌리거나 막대 모양을 바꾸면 다시 맞춘다
function watchEdges() {
  const probe = h("div", { class: "edge-probe", "aria-hidden": "true" }), original = new Map();
  let now = 0;
  const visit = (rules, n) => {
    for (const r of rules) {
      if (r.media && r.media.mediaText.includes("height")) {
        if (!original.has(r)) original.set(r, r.media.mediaText);
        r.media.mediaText = raiseHeights(original.get(r), n);
      }
      if (r.cssRules) visit(r.cssRules, n);
    }
  };
  const fit = () => {
    const n = probe.offsetHeight;
    if (n === now) return;
    now = n;
    for (const sheet of document.styleSheets) { try { visit(sheet.cssRules, n); } catch { /* 다른 곳의 CSS 는 못 읽음 */ } }
  };
  document.body.append(probe);
  fit();
  new ResizeObserver(fit).observe(probe);
}

async function boot() {
  watchEdges();
  if (inApp) await restoreRecords(CONFIG.STORAGE_KEY);
  const storageOk = initStore();
  // (11/19) 큰 일(레벨·단계·배지·오늘의 목표)은 축하 화면, 연속 학습은 토스트. 직접 해보기에서 생긴 일은 모두 토스트만
  // (AI 결과 뒤에 축하가 뜨면 '맞혔다'로 보일 수 있어서 — 강연 규칙)
  setEventSink((events, { from } = {}) => {
    const small = from === "lab" ? events : events.filter((ev) => ev.type === "day");
    small.forEach((ev) => toast(eventToastText(ev), () => go("/records"), eventToastKind(ev)));
    if (from !== "lab") celebrate(events);
  });
  setStorageWarn(showStorageWarning);
  onChange(drawStatus);

  const app = document.getElementById("app");
  statusEl.hidden = true;
  tabbarEl.hidden = true;
  renderStart(app, () => {
    statusEl.hidden = false;
    registerRoutes();
    setHooks({ before: (pattern) => { lastPattern = pattern; closeOpenSheets(); holdCelebrations(false); drawStatus(); drawTabs(pattern); if (/^\/(lab|lesson|talk\/scene|talk\/send\/me)/.test(pattern)) warmLab(); if (!LIGHT.test(pattern)) startHeavy(); } });
    // 데이터 절약·느린 망이 아니면 첫 화면 3초 뒤 미리 불러 둠(직접 해보기를 누르면 바로 시작)
    const net = navigator.connection;
    if (!(net && (net.saveData || /(^|-)2g|3g/.test(net.effectiveType || "")))) heavy.push(() => setTimeout(warmLab, 3000));
    startRouter();
    requestAnimationFrame(() => requestAnimationFrame(hideSplash));      // (앱) 첫 화면을 그린 다음에 시작 그림을 치움. 못 그려도 3초 뒤에는 저절로 치워짐
    if (!storageOk) { markStorageWarned(); showStorageWarning(); } // S0 다음 한 번
  });
  onBackButton(onPhoneBack);
}

// (11/24) 오프라인 저장(sw.js): 한 번 열어 두면 인터넷이 끊겨도 앱·AI 가 돌아감. 안 되는 브라우저는 그냥 지나감
// (12/31) 설치한 앱에는 파일이 이미 들어 있으므로 등록하지 않음
if (!inApp && "serviceWorker" in navigator && location.protocol !== "file:") {
  const register = () => navigator.serviceWorker.register("sw.js").catch((e) => console.warn("오프라인 저장 등록 실패:", e && e.message));
  heavy.push(() => { if (document.readyState === "complete") register(); else addEventListener("load", register, { once: true }); });
}

boot();
