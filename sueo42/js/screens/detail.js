// [S3 단어 상세] 사전 영상(원본 그대로)·사전 표제어·수형 설명·출처를 한 화면에. 여기서 직접 해보기·뜻 맞히기로 바로 간다. 기록은 남기지 않는다.
// (12/22) #/word/x번호 = 대화에 쓰는 말(사전의 다른 단어). AI 가 배운 42개가 아니라서 직접 해보기 버튼이 없다.
// '이 말이 나오는 곳': 이 말을 쓰는 상황 대화와 수어 문장으로 이어 준다.
import { h } from "../util.js";
import { t, btn, stageLabel } from "../copy.js";
import { header, dictVideo, button, go, icon, openModal, signThumb } from "../ui.js";
import { wordByNo } from "../data/words.js";
import { extraById, sentencesWith } from "../data/talk.js";
import { SCENES, sceneWords } from "../data/scenes.js";
import { startQuiz } from "./quiz.js";

export function renderDetail(el, { no }) {
  const extra = /^x\d+$/.test(no);
  const w = extra ? extraById(no.slice(1)) : wordByNo(no);
  if (!w) { go("/search"); return; }
  el.append(h("section", { class: "detail" },
    header(w.name, { backTo: "/search" }),
    h("p", { class: "stage-tag", "data-stage": w.stage }, extra ? w.topic : stageLabel(w.stage)),
    dictVideo(w),
    h("p", { class: "hint" }, t("S-11")),
    h("dl", { class: "facts-card" },
      fact("book", t("S-06"), w.headword),
      // (11/24 스크롤 줄이기) 수형 설명은 눌러서 펼침(뜻 맞히기 결과 판과 같은 방식)
      fact("hand", t("S-07"), h("details", { class: "shape-more" }, h("summary", {}, btn("L-12")), h("p", {}, w.handshape), h("small", { class: "muted block" }, t("S-08")))),
      usesFact(w)),
    extra ? h("p", { class: "muted small" }, t("S-13"))
      : h("div", { class: "btn-col bottom-actions" },
        button(btn("S-09"), () => go(`/lab/word/${w.no}`), { kind: "primary" }),
        button(btn("S-10"), () => startQuiz(w.stage), { kind: "secondary" }))));
}

const fact = (ic, title, value) => h("div", { class: "fact" }, h("span", { class: "fact-icon", "aria-hidden": "true" }, icon(ic)),
  h("div", {}, h("dt", {}, title), h("dd", {}, value)));

function usesFact(w) {
  const scenes = SCENES.filter((s) => sceneWords(s).includes(w.name)).slice(0, 2), sents = sentencesWith(w);
  if (!scenes.length && !sents.length) return null;
  return fact("talk", t("S-17"), h("span", { class: "say-row" },
    scenes.map((s) => h("button", { class: "say-pill", type: "button", onclick: () => go(`/talk/scene/${s.id}`) }, t("S-18", { "제목": s.title }))),
    sents.length ? h("button", { class: "say-pill", type: "button", onclick: () => openSentences(w, sents) }, t("S-19", { n: sents.length })) : null));
}

function openSentences(w, sents) {
  const m = openModal(h("div", { class: "sent-sheet" },
    h("div", { class: "row-between" }, h("h2", {}, w.name), button(btn("C-10"), () => m.close(), { kind: "chip" })),
    h("ul", { class: "word-list" }, sents.map((x) => h("li", { class: "wide" }, h("button", { class: "word-row", type: "button", onclick: () => { m.close(); go(`/talk/real/${x.id}`); } },
      signThumb(x, "row-thumb"), h("span", { class: "real-text" }, x.text))))),
    h("p", { class: "source" }, t("C-24"))), { sheet: true });
}
