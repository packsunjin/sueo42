// [실제 수어 문장 #/talk/real] (12/22) 국립국어원 한국수어사전에 용례로 실린 문장 영상을 주제별로 보고 따라 한다(대화의 말투·표정·순서를 익히는 곳).
// 따라 할 때는 내 모습을 거울처럼 비추기만 한다: AI 가 보지 않고, 저장·기록도 하지 않는다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, dictVideo, preloadVideo, spinner, signThumb, icon, go } from "../ui.js";
import { REAL, SENTENCE_TOPICS, realById, realOfTopic, isDialogue, findSigns } from "../data/talk.js";
import { stopCamera } from "../ai/camera.js";
import { openCamera, cameraError } from "./lab.js";
import { openSign } from "./scene.js";

const TOPIC_ICON = ["heart", "quiz", "slow", "star", "move", "heart", "hand", "chat"];

export function renderReal(el, { query = {} } = {}) {
  const topic = SENTENCE_TOPICS[Number(query.t) - 1];
  if (!topic) {
    el.append(h("section", { class: "real-topics" },
      header(t("V-01"), { backTo: "/talk" }),
      h("p", {}, t("V-02", { n: REAL.length })),
      h("ul", { class: "topic-grid" }, SENTENCE_TOPICS.map((name, i) => { const list = realOfTopic(name); return h("li", {},
        h("button", { class: "topic-card", type: "button", onclick: () => go(`/talk/real?t=${i + 1}`) },
          signThumb(list[0], "topic-img"), h("span", { class: "topic-text" }, h("strong", {}, name), h("small", {}, t("S-05", { n: list.length }))))); })),
      h("p", { class: "source" }, t("C-24"))));
    return;
  }
  el.append(h("section", { class: "real-list" },
    header(topic, { onBack: () => go("/talk/real") }),
    h("ul", { class: "word-list" }, realOfTopic(topic).map((s) => h("li", {},
      h("button", { class: "word-row", type: "button", onclick: () => go(`/talk/real/${s.id}`) },
        signThumb(s, "row-thumb"), h("span", { class: "real-text" }, s.text))))),
    h("p", { class: "source" }, t("C-24"))));
}

let hideMeaning = false;       // [뜻 가리기]는 다음 문장으로 넘어가도 그대로
export function renderRealOne(el, { id }) {
  const s = realById(id);
  if (!s) { go("/talk/real"); return; }
  const list = realOfTopic(s.topic), at = list.indexOf(s);
  const text = h("p", { class: "real-line", "aria-live": "polite" });
  const eye = button("", () => { hideMeaning = !hideMeaning; drawText(); }, { kind: "chip" });
  function drawText() { text.textContent = s.text; text.classList.toggle("covered", hideMeaning); text.setAttribute("aria-hidden", String(hideMeaning)); eye.textContent = btn(hideMeaning ? "V-05" : "V-04"); words.hidden = hideMeaning || !signs.length; }
  const signs = findSigns(s.text);
  const words = h("div", { class: "real-words" }, h("h2", {}, t("V-06")),
    h("ul", { class: "say-row" }, signs.map((f) => h("li", {}, h("button", { class: "say-pill", type: "button", onclick: () => openSign(f.sign) }, f.label)))));

  // 거울
  const video = h("video", { class: "mirror-video", muted: true, playsInline: true });
  const box = h("div", { class: "mirror", hidden: true });
  let on = false;
  const camBtn = button([icon("camera", { stroke: 2.2 }), btn("V-07")], () => (on ? off() : start()), { kind: "chip", cls: "btn-icon" });
  const label = (id) => camBtn.replaceChildren(icon("camera", { stroke: 2.2 }), btn(id));
  async function start() {
    on = true; box.hidden = false; box.replaceChildren(spinner()); label("V-08");
    section.classList.add("with-mirror");
    const err = await openCamera(video);
    if (!on) { stopCamera(); return; }
    box.replaceChildren(err ? cameraError(err, start) : video);
    if (!err) video.play().catch(() => {});
  }
  function off() { on = false; stopCamera(); video.srcObject = null; box.hidden = true; box.replaceChildren(); label("V-07"); section.classList.remove("with-mirror"); }
  const onHide = () => { if (document.hidden && on) off(); };
  document.addEventListener("visibilitychange", onHide);

  const move = (d) => go(`/talk/real/${list[(at + d + list.length) % list.length].id}`);
  const clip = dictVideo(s, { label: t("V-01"), onReady: () => preloadVideo(list[(at + 1) % list.length]) });
  clip.querySelector(".video-tools").append(camBtn);
  const mirrorNote = h("p", { class: "muted small mirror-note" }, t("V-12"));
  const section = h("section", { class: "real-one" },
    header(s.topic, { onBack: () => go(`/talk/real?t=${SENTENCE_TOPICS.indexOf(s.topic) + 1}`) }),
    clip,
    box,
    mirrorNote,
    h("div", { class: "real-meaning" }, text, eye),
    isDialogue(s) ? h("p", { class: "muted small" }, t("V-11")) : null,
    words,
    h("div", { class: "bottom-actions sticky-actions real-nav" },
      button(btn("V-09"), () => move(-1), { kind: "secondary" }), button(btn("V-10"), () => move(1), { kind: "primary" })));
  drawText();
  el.append(section);
  return () => { document.removeEventListener("visibilitychange", onHide); if (on) { on = false; stopCamera(); } };
}
