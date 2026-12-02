// [S9 직접 해보기 탭] (12/02 탭 개편) 홈의 단계 길과 겹치지 않게 '카메라 연습장'으로: 다음에 해 볼 단어 하나(크게) +
// [다른 단어 고르기](검색 되는 목록 창) + 문장 만들기·내 문장 만들기. ?stage=n 이면 목록 창을 그 단계에서 연다. 연습 화면(S10~S15)은 lab.js.
import { h } from "../util.js";
import { t, btn, stageLabel } from "../copy.js";
import { header, trialTag, go, signThumb, icon, button, openModal } from "../ui.js";
import { SENTENCES, CHANCE_PER_WORD } from "../data/sentences.js";
import { isTrialModel } from "../../config.js";
import { allWords, wordsOfStage, stageNumbers, matchWord } from "../data/words.js";
import { getState } from "../store.js";
import { isTried, wordTries } from "../game/progress.js";

export { renderLabWord, renderLabSentence } from "./lab.js";

// 다음에 해 볼 단어: 앞 단계부터 안 해 본 첫 단어(홈 '여기서부터'와 같음). 다 해 봤으면 가장 적게 해 본 단어
export function nextLabWord(s = getState(), words = allWords()) {
  for (const n of stageNumbers()) {
    const w = wordsOfStage(n).find((x) => !isTried(s, x.no));
    if (w) return w;
  }
  return words.slice().sort((a, b) => wordTries(s, a.no) - wordTries(s, b.no) || a.no - b.no)[0];
}

export function renderLabPick(el, { query = {} } = {}) {
  const s = getState(), words = allWords();
  const next = nextLabWord(s, words);
  const entry = (cls, label, to) => h("button", { class: `card sentence-entry ${cls}`, type: "button", onclick: () => go(to) },
    h("span", { class: "sentence-entry-icon", "aria-hidden": "true" }, icon("chat", { stroke: 2.2 })),
    h("span", { class: "sentence-entry-text" }, h("strong", {}, label)),
    h("span", { class: "sentence-entry-go", "aria-hidden": "true" }, "›"));
  el.append(h("section", { class: "lab-pick lab-hub" },
    header(t("L-01")),
    isTrialModel() ? h("p", { class: "trial-line" }, trialTag(), " ", h("span", { class: "muted small" }, t("L-04"))) : null,
    next ? h("div", { class: "card next-word" },
      h("span", { class: "next-label" }, t("L-60")),
      h("div", { class: "next-row" },
        signThumb(next, "next-thumb"),
        h("div", { class: "next-text" },
          h("strong", { class: "next-name" }, next.name),
          h("span", { class: "next-stage" }, stageLabel(next.stage)))),
      h("div", { class: "btn-col" },
        button(btn("S-09"), () => go(`/lab/word/${next.no}`), { kind: "primary" }),
        button(btn("L-38"), () => openWordPicker(), { kind: "secondary" }))) : null,
    h("div", { class: "entry-row" },
      entry("", btn("M-04"), "/lab/sentence"),
      entry("free-entry", t("M-24"), "/lab/sentence/free")),
    h("p", { class: "source" }, t("C-19"))));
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
    list), { sheet: true });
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
