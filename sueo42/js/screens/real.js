// [실제 수어 문장 #/talk/real] (12/22) 국립국어원 한국수어사전에 용례로 실린 문장 영상을 주제별로 보고 따라 한다(대화의 말투·표정·순서를 익히는 곳).
// 따라 할 때는 내 모습을 거울처럼 비추기만 한다: AI 가 보지 않고, 저장·기록도 하지 않는다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, dictVideo, preloadVideo, spinner, signThumb, icon, go } from "../ui.js";
import { REAL, SENTENCE_TOPICS, realById, realOfTopic, isDialogue, findSigns } from "../data/talk.js";
import { stopCamera, CAMERA_OFF } from "../ai/camera.js";
import { openCamera, cameraError } from "./lab.js";
import { openSign } from "./scene.js";
import { sendButton } from "./send.js";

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

let hideMeaning = false, mirror = false;       // [뜻 가리기]와 거울은 다음 문장으로 넘어가도 그대로
export function renderRealOne(el, { id }) {
  const s = realById(id);
  if (!s) { go("/talk/real"); return; }
  const list = realOfTopic(s.topic), at = list.indexOf(s);
  // 뜻: 상대가 하는 말(하늘색 말풍선). 누르면 가리거나 보임
  const text = h("strong", { class: `big ${s.text.length > 30 ? "long" : ""}` });
  const eye = h("span", { class: "real-eye" });
  const bubble = h("button", { class: "say them tail real-meaning", type: "button", onclick: () => { hideMeaning = !hideMeaning; drawText(); } }, text, eye);
  const signs = findSigns(s.text);
  const words = h("div", { class: "real-words" }, h("h2", {}, t("V-06")),
    h("ul", { class: "say-row" }, signs.map((f) => h("li", {}, h("button", { class: "say-pill", type: "button", onclick: () => openSign(f.sign) }, f.label)))));
  function drawText() {
    text.textContent = isDialogue(s) ? s.text.replace(/\s+([가나]\s*:)/g, "\n$1") : s.text;      // 두 사람이 주고받는 문장은 한 사람에 한 줄씩
    bubble.classList.toggle("covered", hideMeaning);
    text.setAttribute("aria-hidden", String(hideMeaning));
    eye.textContent = btn(hideMeaning ? "V-05" : "V-04");
    words.hidden = hideMeaning || !signs.length;
  }

  // 거울: 내 모습을 비추기만 함(AI 가 보지 않음, 저장·기록 없음). 수업 화면과 같은 모양
  const video = h("video", { class: "cam-video", muted: true, playsInline: true });
  const slot = h("div", { class: "cam-stage mirror-slot" });
  const mirrorNote = h("p", { class: "muted small mirror-note", hidden: true }, t("V-12"));
  let live = false;
  const mark = (on) => { slot.classList.toggle("on", on); mirrorNote.hidden = !on; section.classList.toggle("mirroring", on); };
  async function start() {
    mirror = live = true; mark(true); slot.replaceChildren(spinner());
    const err = await openCamera(video);
    if (!live) return;
    if (err === CAMERA_OFF) { mirror = false; off(); return; }      // (12/31) 앱의 카메라 안내에서 [닫기]
    if (err) { slot.replaceChildren(cameraError(err, start)); return; }
    const fit = () => slot.style.setProperty("--cam-r", (video.videoWidth / video.videoHeight || 0.75).toFixed(4));
    fit(); video.addEventListener("loadedmetadata", fit, { once: true });
    slot.replaceChildren(h("div", { class: "cam-box" }, video, h("button", { class: "mirror-off", type: "button", "aria-label": btn("V-08"), onclick: () => { mirror = false; off(); } }, icon("close", { stroke: 2.6 }))));
    video.play().catch(() => {});
  }
  function off() {
    if (live) { live = false; stopCamera(); video.srcObject = null; }
    mark(false);
    slot.replaceChildren(h("button", { class: "mirror-open", type: "button", onclick: start }, icon("camera", { stroke: 2 }), h("span", {}, btn("V-07"))));
  }
  const onHide = () => { if (document.hidden && live) off(); };
  document.addEventListener("visibilitychange", onHide);

  let keep = false;        // 앞뒤 문장으로 갈 때만 거울을 켜 둠(다른 화면에 갔다 오면 카메라가 저절로 켜지지 않게)
  const move = (d) => { keep = mirror; go(`/talk/real/${list[(at + d + list.length) % list.length].id}`); };
  const clip = dictVideo(s, { label: t("V-01"), onReady: () => preloadVideo(list[(at + 1) % list.length]) });
  const section = h("section", { class: "lab real-one" },
    header(s.topic, { onBack: () => go(`/talk/real?t=${SENTENCE_TOPICS.indexOf(s.topic) + 1}`), act: sendButton(s) }),
    h("div", { class: "duo" }, h("div", { class: "duo-them" }, clip), h("div", { class: "duo-me" },
      bubble,
      words, slot, mirrorNote,
      h("div", { class: "bottom-actions sticky-actions two" },
        h("button", { class: "btn btn-secondary", type: "button", "aria-label": btn("V-09"), onclick: () => move(-1) }, icon("back", { stroke: 2.4 })),
        button(btn("V-10"), () => move(1), { kind: "primary", cls: "btn-big" })))));
  drawText();
  el.append(section);
  if (mirror) start(); else off();
  return () => { document.removeEventListener("visibilitychange", onHide); if (!keep) mirror = false; if (live) { live = false; stopCamera(); } };
}
