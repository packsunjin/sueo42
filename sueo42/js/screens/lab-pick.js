// [S9 직접 해보기 탭] (12/02 개편 2) 홈(단어 길에서 단어 하나씩)과 다른 카메라 기능: 'AI 눈으로 보기'(목표 단어 없이 손을 비추면
// AI 가 손을 점 21개로 보고 비슷해 보이는 동작 ①②③을 계속 바꿔 보여 줌, 기록 안 함) + 단어 골라 해 보기(검색 목록 창)·문장 만들기·내 문장 만들기.
// ?stage=n 이면 목록 창을 그 단계에서 연다. 연습 화면(S10~S15)·AI 눈으로 보기는 lab.js.
import { h } from "../util.js";
import { t, btn, stageLabel } from "../copy.js";
import { header, trialTag, go, signThumb, icon, button, openModal } from "../ui.js";
import { SENTENCES, CHANCE_PER_WORD } from "../data/sentences.js";
import { isTrialModel } from "../../config.js";
import { wordsOfStage, stageNumbers, matchWord } from "../data/words.js";
import { getState } from "../store.js";
import { isTried } from "../game/progress.js";
import { HAND_CONNECTIONS } from "../ai/draw.js";

export { renderLabWord, renderLabSentence, renderLabLive } from "./lab.js";

// 'AI 눈으로 보기' 카드 그림: AI 가 손을 보는 점 21개와 잇는 선(손 좌표 그림, 수어 동작을 나타내는 것 아님)
const HAND_PTS = [[50, 96], [36, 88], [26, 78], [19, 68], [13, 60], [40, 60], [38, 44], [37, 33], [36, 24], [50, 58], [50, 40], [50, 28], [50, 18],
  [60, 60], [62, 44], [63, 34], [64, 26], [69, 65], [73, 54], [76, 46], [78, 39]];
function handGraph() {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 104");
  svg.setAttribute("aria-hidden", "true");
  for (const [a, b] of HAND_CONNECTIONS) {
    const l = document.createElementNS(NS, "line");
    l.setAttribute("x1", HAND_PTS[a][0]); l.setAttribute("y1", HAND_PTS[a][1]);
    l.setAttribute("x2", HAND_PTS[b][0]); l.setAttribute("y2", HAND_PTS[b][1]);
    l.setAttribute("class", "hg-line");
    svg.append(l);
  }
  HAND_PTS.forEach(([x, y], i) => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", i === 0 ? 3.6 : 2.8);
    c.setAttribute("class", "hg-dot");
    c.style.animationDelay = `${(i % 7) * 120}ms`;
    svg.append(c);
  });
  return svg;
}

export function renderLabPick(el, { query = {} } = {}) {
  const row = (ic, label, onclick) => h("li", {},
    h("button", { class: "hub-row", type: "button", onclick },
      h("span", { class: "hub-row-icon", "aria-hidden": "true" }, icon(ic, { stroke: 2.2 })),
      h("strong", {}, label),
      h("span", { class: "hub-row-go", "aria-hidden": "true" }, "›")));
  el.append(h("section", { class: "lab-pick lab-hub" },
    header(t("L-01")),
    isTrialModel() ? h("p", { class: "trial-line" }, trialTag(), " ", h("span", { class: "muted small" }, t("L-04"))) : null,
    h("button", { class: "live-card", type: "button", onclick: () => go("/lab/live") },
      h("span", { class: "live-art" }, handGraph()),
      h("span", { class: "live-text" },
        h("strong", { class: "live-title" }, t("L-70")),
        h("span", { class: "live-sub" }, t("L-71")))),
    h("ul", { class: "hub-list" },
      row("hand", t("L-74"), () => openWordPicker()),
      row("chat", btn("M-04"), () => go("/lab/sentence")),
      row("chat", t("M-24"), () => go("/lab/sentence/free")))));
  if (Number(query.stage)) openWordPicker(Number(query.stage));
}

// 42개 단어 목록 창(검색 되고, 단계별로 묶임). 누르면 그 단어 연습으로
export function openWordPicker(stage) {
  const s = getState();
  const list = h("div", { class: "picker-list" });
  const input = h("input", { type: "search", class: "search-input", placeholder: t("L-34"), "aria-label": t("L-34"),
    oninput: () => draw() });
  function draw() {
    const q = input.value;
    list.replaceChildren(...stageNumbers().map((n) => {
      const ws = wordsOfStage(n).filter((w) => matchWord(w, q));
      if (!ws.length) return null;
      return h("div", { class: "picker-stage", "data-stage": n },
        h("h4", {}, stageLabel(n)),
        h("ul", { class: "word-list" }, ws.map((w) => h("li", {},
          h("button", { class: "word-row", type: "button", onclick: () => { m.close(); go(`/lab/word/${w.no}`); } },
            signThumb(w, "row-thumb"),
            h("span", { class: "word-name" }, w.name),
            isTried(s, w.no) ? h("span", { class: "tag-done" }, t("C-16")) : null)))));
    }).filter(Boolean));
  }
  draw();
  const m = openModal(h("div", { class: "picker" },
    h("div", { class: "row-between" }, h("h2", {}, t("L-02")), button(btn("C-10"), () => m.close(), { kind: "chip" })),
    input,
    list,
    h("p", { class: "source" }, t("C-19"))), { sheet: true });
  if (stage) requestAnimationFrame(() => { const at = list.querySelector(`[data-stage="${stage}"]`); if (at) at.scrollIntoView({ block: "start" }); });
}

// (11/25) 문장 만들기: 예시 문장 고르기 #/lab/sentence
export function renderSentencePick(el) {
  el.append(h("section", { class: "lab-pick sentence-pick" },
    header(t("M-01"), { onBack: () => go("/lab") }),
    h("p", {}, t("M-02")),
    // (11/25) 내 문장 만들기(자유)
    h("button", { class: "card sentence-entry free-entry", type: "button", onclick: () => go("/lab/sentence/free") },
      h("span", { class: "sentence-entry-icon", "aria-hidden": "true" }, icon("chat", { stroke: 2.2 })),
      h("span", { class: "sentence-entry-text" }, h("strong", {}, t("M-24"))),
      h("span", { class: "sentence-entry-go", "aria-hidden": "true" }, "›")),
    h("ul", { class: "sentence-list" }, SENTENCES.map((s) => h("li", {},
      h("button", { class: "card sentence-card", type: "button", onclick: () => go(`/lab/sentence/${s.id}`) },
        s.stage ? h("span", { class: "stage-tag" }, t("M-37", { n: s.stage })) : null,
        h("strong", { class: "sentence-text" }, s.text),
        h("span", { class: "sentence-words" }, s.parts.map((p) => h("span", { class: p.word ? "w" : "glue" }, p.word || p.glue))),
        h("small", { class: "muted" }, t("M-03", { k: s.words.length, c: s.words.length * CHANCE_PER_WORD })))))),
    h("p", { class: "muted small" }, t("M-16")),
    h("p", { class: "source" }, t("C-19"))));
}
