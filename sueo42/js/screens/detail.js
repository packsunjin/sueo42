// [S3 단어 상세] 사전 영상(원본 그대로)·사전 표제어·수형 설명·출처를 한 화면에. 여기서 직접 해보기·뜻 맞히기로 바로 간다. 기록은 남기지 않는다.
// (12/22) #/word/x번호 = 대화에 쓰는 말(사전의 다른 단어). AI 가 배운 42개가 아니라서 직접 해보기 버튼이 없다.
// '이 말이 나오는 곳': 이 말을 쓰는 상황 대화와 수어 문장으로 이어 준다.
import { h } from "../util.js";
import { t, btn, stageLabel } from "../copy.js";
import { header, dictVideo, dictLink, button, go, openModal, signThumb } from "../ui.js";
import { wordByNo } from "../data/words.js";
import { extraById, sentencesWith } from "../data/talk.js";
import { SCENES, sceneWords } from "../data/scenes.js";
import { startQuiz } from "./quiz.js";
import { sendButton } from "./send.js";

export function renderDetail(el, { no }) {
  const extra = /^x\d+$/.test(no);
  const w = extra ? extraById(no.slice(1)) : wordByNo(no);
  if (!w) { go("/search"); return; }
  // (12/23) 수업의 단어 화면과 같은 틀: 위(왼쪽) 사전 영상, 아래(오른쪽) 이름·표제어·수형 설명·나오는 곳·버튼
  const section = h("section", { class: "lab detail" },
    header(w.name, { backTo: "/search", act: sendButton(w) }),
    h("div", { class: "duo" }, h("div", { class: "duo-them" }, dictVideo(w, { source: h("p", { class: "source" }, t("C-19"), " ", dictLink(w)) })),   // 표제어는 바로 아래에 있어서 출처 줄에는 다시 쓰지 않음
      h("div", { class: "duo-me" },
        h("p", { class: "stage-tag", "data-stage": w.stage }, extra ? w.topic : stageLabel(w.stage)),
        h("dl", { class: "facts" },
          h("dt", {}, t("S-06")), h("dd", {}, w.headword),
          h("dt", {}, t("S-07")), h("dd", { class: "handshape" }, w.handshape),
          uses(w)),
        extra ? h("p", { class: "muted small detail-note" }, t("S-13"))
          : h("div", { class: "bottom-actions" },
            button(btn("S-09"), () => go(`/lab/word/${w.no}`), { kind: "primary", cls: "btn-big" }),
            button(btn("S-10"), () => startQuiz(w.stage), { kind: "secondary" })))));
  el.append(section);
  let width = innerWidth;
  const fit = () => { if (section.isConnected) fitVideo(section, el); };
  const onResize = () => { if (innerWidth !== width) { width = innerWidth; fit(); } };   // 주소창이 숨거나 나올 때도 resize 가 와서, 폭이 바뀔 때만 다시 맞춤
  addEventListener("resize", onResize);
  fit();
  if (document.fonts) document.fonts.ready.then(fit);
  return () => removeEventListener("resize", onResize);
}

// 사전 표제어·수형 설명의 길이가 단어마다 달라서 화면에 다 들어가게 영상 높이를 줄인다(비율 그대로, 화면 높이의 19% 까지만)
function fitVideo(section, app) {
  const box = section.querySelector(".video-box");
  if (!box || innerWidth >= 900) return;
  const pills = section.querySelectorAll(".say-row .say-pill"), spare = pills.length > 2 ? pills[1] : null;      // '이 말이 나오는 곳'이 셋이면 두 번째 대화
  const left = () => app.getBoundingClientRect().bottom + scrollY - innerHeight;   // 문서 높이가 아니라 내용(#app)의 끝으로 잼
  const shrink = () => { section.style.removeProperty("--video-h"); const over = left(); if (over > 0) section.style.setProperty("--video-h", `${Math.floor(Math.max(innerHeight * 0.19, box.getBoundingClientRect().height - over))}px`); };
  if (spare) spare.hidden = false;
  shrink();
  if (spare && left() > 0) { spare.hidden = true; shrink(); }      // 그래도 넘치면(설명이 긴 단어) 하나를 접음
}

// 이 말이 나오는 곳: 상황 대화 두 개까지 + 수어 문장
function uses(w) {
  const scenes = SCENES.filter((s) => sceneWords(s).includes(w.name)).slice(0, 2), sents = sentencesWith(w);
  if (!scenes.length && !sents.length) return null;
  return [h("dt", {}, t("S-17")), h("dd", { class: "say-row" },
    scenes.map((s) => h("button", { class: "say-pill", type: "button", onclick: () => go(`/talk/scene/${s.id}`) }, t("S-18", { "제목": s.title }))),
    sents.length ? h("button", { class: "say-pill", type: "button", onclick: () => openSentences(w, sents) }, t("S-19", { n: sents.length })) : null)];
}

function openSentences(w, sents) {
  const m = openModal(h("div", { class: "sent-sheet" },
    h("div", { class: "row-between" }, h("h2", {}, w.name), button(btn("C-10"), () => m.close(), { kind: "chip" })),
    h("ul", { class: "word-list" }, sents.map((x) => h("li", { class: "wide" }, h("button", { class: "word-row", type: "button", onclick: () => { m.close(); go(`/talk/real/${x.id}`); } },
      signThumb(x, "row-thumb"), h("span", { class: "real-text" }, x.text))))),
    h("p", { class: "source" }, t("C-24"))), { sheet: true });
}
