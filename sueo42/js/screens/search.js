// [S2 단어 검색] 적지 않았을 때는 배우는 단어 42개를 단계별로 한눈에(해 본 단어는 단계 색), '대화에 쓰는 말' 129개는 주제별로 보여 준다.
// 글자를 적으면 42개 → 대화에 쓰는 말 → 수어 문장 순서로 함께 찾는다(사전 표제어·자음만도 됨).
// 사전에 없는 말(이름 등)은 지문자로, 앱에 없는 말은 국립국어원 공식 사전 찾기로 이어 준다.
import { h } from "../util.js";
import { t, btn, stageLabel } from "../copy.js";
import { header, button, go, icon, signThumb, wordGroup } from "../ui.js";
import { allWords, filterWords, stageNumbers, wordsOfStage } from "../data/words.js";
import { EXTRA, REAL } from "../data/talk.js";
import { getState } from "../store.js";
import { isTried } from "../game/progress.js";

// 다른 화면에 다녀와도 적은 글과 보던 칸이 남게 이 화면 밖에 둔다
const memo = { query: "", extra: false };

export function renderSearch(el) {
  const body = h("div", { class: "search-body", "aria-live": "polite" });
  const seg = h("div", { class: "seg", role: "group" });
  // 앱에 없는 말: 공식 사전의 찾기 칸에 같은 말을 넣어 새 창으로 엶(사전 사이트 위쪽 찾기 칸과 같은 방식)
  const word = h("input", { type: "hidden", name: "searchKeyword" });
  const officialBtn = h("button", { class: "btn btn-secondary", type: "submit" });
  const official = h("form", { class: "official", method: "post", action: "https://sldict.korean.go.kr/front/search/searchAllList.do", target: "_blank", rel: "noopener" }, h("p", {}, t("S-21")), word, officialBtn);
  const input = h("input", { type: "search", class: "search-input", placeholder: t("S-02"), value: memo.query, "aria-label": t("S-01"), oninput: () => { memo.query = input.value; draw(); } });

  function draw() {
    const q = memo.query.trim();
    seg.hidden = !!q;
    seg.replaceChildren(...[[false, "S-22"], [true, "S-12"]].map(([on, id]) =>
      h("button", { type: "button", "aria-pressed": String(memo.extra === on), onclick: () => { memo.extra = on; draw(); } }, t(id))));
    body.replaceChildren(...(q ? found(q) : memo.extra ? topics() : stages()));
    const letters = /^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(q);      // 자음만 적은 찾기는 공식 사전에서 안 됨
    official.hidden = !q || letters;
    word.value = q; officialBtn.textContent = btn("S-20", { "말": q.length > 10 ? `${q.slice(0, 10)}…` : q });
  }
  draw();
  el.append(h("section", { class: "search" }, header(t("S-01")),
    h("label", { class: "search-field" }, icon("search", { stroke: 2.2 }), input), seg, body, official,
    h("p", { class: "source" }, t("C-19"))));
}

const stages = () => { const s = getState(); return stageNumbers().map((n) => wordGroup(stageLabel(n), n, wordsOfStage(n), (w) => go(`/word/${w.no}`), (w) => isTried(s, w.no))); };
const topics = () => [...new Set(EXTRA.map((w) => w.topic))].map((topic) => wordGroup(topic, undefined, EXTRA.filter((w) => w.topic === topic), (w) => go(`/word/x${w.id}`)));

function found(q) {
  const s = getState(), words = filterWords(allWords(), q), extra = filterWords(EXTRA, q);
  // 수어 문장은 두 글자부터, 적은 글이 문장에 그대로 있을 때만
  const flat = q.replace(/\s+/g, "");
  const sents = flat.length > 1 && !/^[ㄱ-ㅎ]+$/.test(flat) ? REAL.filter((x) => x.text.replace(/\s+/g, "").includes(flat)) : [];
  const total = words.length + extra.length + sents.length;
  if (!total) return [h("div", { class: "search-none" }, h("p", {}, t("S-14")),
    button(btn("S-15"), () => go(`/talk/name?q=${encodeURIComponent(q.slice(0, 12))}`), { kind: "secondary" }))];
  return [h("p", { class: "muted count" }, t("S-05", { n: total })), h("ul", { class: "word-list" },
    words.map((w) => row(w, `/word/${w.no}`, t("C-14", { n: w.stage }), isTried(s, w.no))),
    extra.map((w) => row(w, `/word/x${w.id}`, w.topic)),
    sents.map((x) => h("li", { class: "wide" }, h("button", { class: "word-row", type: "button", onclick: () => go(`/talk/real/${x.id}`) },
      signThumb(x, "row-thumb"), h("span", { class: "word-meta" }, h("span", { class: "real-text" }, x.text), h("small", {}, t("S-16")))))))];
}

function row(w, path, label, tried) {
  return h("li", {}, h("button", { class: "word-row", type: "button", onclick: () => go(path) },
    signThumb(w, "row-thumb"),
    h("span", { class: "word-meta" }, h("span", { class: "word-name" }, w.name), h("small", {}, label)),
    tried ? h("span", { class: "tried-mark", role: "img", "aria-label": t("C-16") }, icon("check", { stroke: 3 })) : null));
}
