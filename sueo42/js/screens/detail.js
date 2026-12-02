// [S3 단어 상세] 사전 영상(원본 그대로)·사전 표제어·수형 설명·출처를 한 화면에. 여기서 직접 해보기·뜻 맞히기로 바로 간다. 기록은 남기지 않는다.
import { h } from "../util.js";
import { t, btn, stageLabel } from "../copy.js";
import { header, dictVideo, button, go, icon } from "../ui.js";
import { wordByNo } from "../data/words.js";
import { startQuiz } from "./quiz.js";

export function renderDetail(el, { no }) {
  const w = wordByNo(no);
  if (!w) { go("/search"); return; }
  el.append(h("section", { class: "detail" },
    header(w.name, { backTo: "/search" }),
    h("p", { class: "stage-tag", "data-stage": w.stage }, stageLabel(w.stage)),
    dictVideo(w),
    h("p", { class: "hint" }, t("S-11")),
    h("dl", { class: "facts-card" },
      h("div", { class: "fact" }, h("span", { class: "fact-icon", "aria-hidden": "true" }, icon("book")),
        h("div", {}, h("dt", {}, t("S-06")), h("dd", {}, w.headword))),
      // (11/24 스크롤 줄이기) 수형 설명은 눌러서 펼침(뜻 맞히기 결과 판과 같은 방식)
      h("div", { class: "fact" }, h("span", { class: "fact-icon", "aria-hidden": "true" }, icon("hand")),
        h("div", {}, h("dt", {}, t("S-07")), h("dd", {},
          h("details", { class: "shape-more" }, h("summary", {}, btn("L-12")), h("p", {}, w.handshape), h("small", { class: "muted block" }, t("S-08"))))))),
    h("div", { class: "btn-col bottom-actions" },
      button(btn("S-09"), () => go(`/lab/word/${w.no}`), { kind: "primary" }),
      button(btn("S-10"), () => startQuiz(w.stage), { kind: "secondary" }))));
}
