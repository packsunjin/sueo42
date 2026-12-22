// [S2 검색] 42개 단어를 입력할 때마다 거르고(단어·사전 표제어), 단계 칩으로 좁힌다. 줄을 누르면 단어 상세.
// (12/22) '대화에 쓰는 말'(사전의 단어 129개, AI 는 모름) 칩을 더하고, 글자를 적으면 42개 → 대화에 쓰는 말 → 수어 문장 순서로 함께 찾는다.
// 사전에 없는 말(이름 등)은 지문자로 이어 준다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, go, icon, signThumb } from "../ui.js";
import { allWords, filterWords, stageNumbers } from "../data/words.js";
import { EXTRA, REAL } from "../data/talk.js";
import { getState } from "../store.js";
import { isTried } from "../game/progress.js";

// 다른 화면에 다녀와도 입력·칩이 남게 이 화면 밖에 둔다. stage: null 전체 / 1~7 / "extra" 대화에 쓰는 말
const memo = { query: "", stage: null };

export function renderSearch(el) {
  const list = h("ul", { class: "word-list" });
  const count = h("p", { class: "muted count" });
  const none = h("div", { class: "search-none", hidden: true }, h("p", {}, t("S-14")),
    button(btn("S-15"), () => go(`/talk/name?q=${encodeURIComponent(memo.query.trim().slice(0, 12))}`), { kind: "secondary" }));
  const input = h("input", { type: "search", class: "search-input", placeholder: t("S-02"),
    value: memo.query, "aria-label": t("S-01"), oninput: (e) => { memo.query = e.target.value; draw(); } });
  const chips = h("div", { class: "chips", role: "group" });

  function drawChips() {
    const pick = (v) => () => { memo.stage = v; drawChips(); draw(); };
    chips.replaceChildren(
      chip(t("S-03"), memo.stage == null, pick(null)),
      chip(t("S-12"), memo.stage === "extra", pick("extra")),
      ...stageNumbers().map((n) => chip(t("C-14", { n }), memo.stage === n, pick(n), n)));
  }

  function draw() {
    const q = memo.query.trim(), s = getState();
    const words = memo.stage === "extra" ? [] : filterWords(allWords(), q, memo.stage);
    const extra = memo.stage === "extra" || (memo.stage == null && q) ? filterWords(EXTRA, q) : [];
    // 수어 문장은 두 글자부터, 적은 글이 문장에 그대로 있을 때만
    const flat = q.replace(/\s+/g, "");
    const sents = memo.stage == null && flat.length > 1 && !/^[ㄱ-ㅎ]+$/.test(flat) ? REAL.filter((x) => x.text.replace(/\s+/g, "").includes(flat)) : [];
    const total = words.length + extra.length + sents.length;
    count.textContent = total ? t("S-05", { n: total }) : "";
    list.replaceChildren(
      ...words.map((w) => row(w, `/word/${w.no}`, t("C-14", { n: w.stage }), isTried(s, w.no))),
      ...extra.map((w) => row(w, `/word/x${w.id}`, w.topic)),
      ...sents.map((x) => h("li", { class: "wide" }, h("button", { class: "word-row", type: "button", onclick: () => go(`/talk/real/${x.id}`) },
        signThumb(x, "row-thumb"), h("span", { class: "word-meta" }, h("span", { class: "real-text" }, x.text), h("small", {}, t("S-16")))))));
    list.hidden = !total; none.hidden = !!total;
  }

  drawChips();
  draw();
  el.append(h("section", { class: "search" }, header(t("S-01")),
    h("label", { class: "search-field" }, icon("search", { stroke: 2.2 }), input), chips, count, list, none,
    h("p", { class: "source" }, t("C-19"))));
}

function row(w, path, label, tried) {
  return h("li", {}, h("button", { class: "word-row", type: "button", "data-stage": w.stage, onclick: () => go(path) },
    signThumb(w, "row-thumb"),
    h("span", { class: "word-meta" }, h("span", { class: "word-name" }, w.name), h("small", {}, label)),
    tried ? h("span", { class: "tried-mark", "aria-hidden": "true" }, icon("check", { stroke: 3 })) : null));
}

function chip(label, on, onclick, stage) {
  return h("button", { class: `chip ${on ? "on" : ""}`, "aria-pressed": on ? "true" : "false", onclick, "data-stage": stage ?? undefined }, label);
}
