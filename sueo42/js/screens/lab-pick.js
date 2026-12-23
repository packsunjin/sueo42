// [S9 직접 해보기 탭] (12/02 개편 2) 홈(단어 길에서 단어 하나씩)과 다른 카메라 기능: '자유 연습'(목표 단어 없이 손을 비추면
// AI 가 손을 점 21개로 보고 비슷해 보이는 동작 ①②③을 계속 바꿔 보여 줌, 기록 안 함) + 단어 골라 해 보기(검색 목록 창)·문장 만들기·내 문장 만들기.
// ?stage=n 이면 목록 창을 그 단계에서 연다. 연습 화면(S10~S15)·자유 연습는 lab.js.
import { h } from "../util.js";
import { t, btn, stageLabel } from "../copy.js";
import { header, trialTag, go, icon, openModal, wordGroup } from "../ui.js";
import { SENTENCES } from "../data/sentences.js";
import { isTrialModel } from "../../config.js";
import { wordsOfStage, stageNumbers, matchWord } from "../data/words.js";
import { getState } from "../store.js";
import { isTried } from "../game/progress.js";

// '자유 연습' 카드 그림: 카메라 틀 모서리 + 점 21개가 이어진 별자리(AI 가 점으로 본다는 뜻).
// 손 모양은 그리지 않음(수어 동작으로 오해되지 않게, 카메라 안내 그림과 같은 원칙)
function eyeGraph() {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const svg = el("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" });
  for (const d of ["M8 26V14a6 6 0 0 1 6-6h12", "M74 8h12a6 6 0 0 1 6 6v12", "M92 74v12a6 6 0 0 1-6 6H74", "M26 92H14a6 6 0 0 1-6-6V74"]) svg.append(el("path", { d, class: "hg-frame" }));
  const pts = Array.from({ length: 21 }, (_, i) => {   // 바깥에서 안으로 도는 나선 위 점 21개
    const a = i * 0.72, r = 34 - i * 1.25;
    return [50 + Math.cos(a) * r, 52 + Math.sin(a) * r * 0.92];
  });
  pts.slice(1).forEach((p, i) => svg.append(el("line", { x1: pts[i][0].toFixed(1), y1: pts[i][1].toFixed(1), x2: p[0].toFixed(1), y2: p[1].toFixed(1), class: "hg-line" })));
  pts.forEach(([x, y], i) => { const c = el("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: i === 20 ? 4 : 2.6, class: "hg-dot" }); c.style.animationDelay = `${i * 90}ms`; svg.append(c); });
  svg.append(el("rect", { x: 12, y: 18, width: 76, height: 3, rx: 1.5, class: "hg-scan" }));
  return svg;
}

export function renderLabPick(el, { query = {} } = {}) {
  const row = (ic, label, onclick) => h("li", {}, h("button", { class: "row", type: "button", onclick },
    h("span", { class: "hub-icon", "aria-hidden": "true" }, icon(ic, { stroke: 2.2 })), h("span", { class: "row-text" }, h("strong", {}, label)), icon("next", { stroke: 2.4 })));
  el.append(h("section", { class: "fit lab-hub" },
    header(t("L-01")),
    isTrialModel() ? h("p", { class: "trial-line" }, trialTag(), " ", h("span", { class: "muted small" }, t("L-04"))) : null,
    h("button", { class: "live-card", type: "button", onclick: () => go("/lab/live") },
      h("span", { class: "live-art" }, eyeGraph()),
      h("strong", {}, t("L-70")), h("span", {}, t("L-71"))),
    h("ul", { class: "rows" },
      row("hand", t("L-74"), () => openWordPicker()),
      row("chat", btn("M-04"), () => go("/lab/sentence")),
      row("pen", t("M-24"), () => go("/lab/sentence/free")))));
  if (Number(query.stage)) openWordPicker(Number(query.stage));
}

// 42개 단어 고르는 창: 단계마다 알약(해 본 단어는 단계 색). 연습할 단어 고르기와 '어떤 동작이었나요?'(lab.js)가 같이 씀.
// 순서는 늘 그대로 — AI 순위나 따라 할 단어를 위로 올리지 않음
export function wordPicker({ title, text, onPick, tried, stage }) {
  const list = h("div", { class: "picker-list" });
  const input = h("input", { type: "search", class: "search-input", placeholder: t("L-34"), "aria-label": t("L-34"), oninput: () => draw() });
  const draw = () => list.replaceChildren(...stageNumbers().map((n) => {
    const ws = wordsOfStage(n).filter((w) => matchWord(w, input.value));
    return ws.length ? wordGroup(stageLabel(n), n, ws, (w) => { m.close(); onPick(w); }, tried) : null;
  }).filter(Boolean));
  draw();
  const m = openModal(h("div", { class: "picker" },
    h("div", { class: "row-between" }, h("h2", {}, title), h("button", { class: "icon-btn", type: "button", "aria-label": btn("C-10"), onclick: () => m.close() }, icon("close", { stroke: 2.4 }))),
    text ? h("p", { class: "muted small" }, text) : null, input, list), { sheet: true });
  if (stage) requestAnimationFrame(() => { const at = list.querySelector(`[data-stage="${stage}"]`); if (at) at.scrollIntoView({ block: "start" }); });
}
export function openWordPicker(stage) {
  const s = getState();
  wordPicker({ title: t("L-02"), stage, tried: (w) => isTried(s, w.no), onPick: (w) => go(`/lab/word/${w.no}`) });
}

// (11/25) 문장 만들기: 예시 문장 고르기 #/lab/sentence. 문장 = 내가 할 말이라 연두 말풍선. 끝까지 해 본 문장에는 표시
export function renderSentencePick(el) {
  const done = getState().sentences || {};
  el.append(h("section", { class: "fit sentence-pick" },
    header(t("M-01"), { onBack: () => go("/lab") }),
    h("p", { class: "muted small" }, t("M-02")),
    h("ul", { class: "sentence-list" }, SENTENCES.map((s) => h("li", {},
      h("button", { type: "button", "aria-label": `${s.text}${done[s.id] ? ` (${t("C-16")})` : ""}`, onclick: () => go(`/lab/sentence/${s.id}`) }, s.text, done[s.id] ? icon("check", { stroke: 3.2 }) : null))),
      h("li", {}, h("button", { class: "free", type: "button", onclick: () => go("/lab/sentence/free") }, icon("pen", { stroke: 2.2 }), t("M-24")))),
    h("p", { class: "muted sentence-note" }, t("M-16"))));
}
