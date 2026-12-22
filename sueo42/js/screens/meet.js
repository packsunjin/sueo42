// [마주 보고 대화하기 #/talk/meet] (12/22) 폰 하나를 둘 사이에 놓고 글·손글씨로 이야기한다. 내가 쓰면 위쪽 절반에 위아래가 뒤집혀 상대가 바로 읽을 수 있다.
// 통역이 아니다: 쓴 글을 그대로 보여 주고, 글 안에 수어 영상이 있는 말이 있으면 '수어로도 해 볼 수 있는 말'로 알려 줄 뿐이다.
// [소리로 읽기]: 이 기기에 들어 있는 한국어 목소리만 쓴다(인터넷 목소리는 글이 밖으로 나가므로 안 씀). 그런 목소리가 없으면 버튼이 안 나온다.
// 쓴 말은 기록에 넣지 않고 어디로도 보내지 않는다(화면을 나가면 사라짐).
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { button, icon, openModal } from "../ui.js";
import { back } from "../router.js";
import { findSigns } from "../data/talk.js";
import { PHRASES } from "../data/phrases.js";
import { openSign } from "./scene.js";

const INK = { near: "#0f3d2b", far: "#0b5fa5" };     // 이쪽·저쪽이 쓴 손글씨 색
const sizeOf = (s) => { const n = [...s].length; return n <= 10 ? 44 : n <= 22 ? 36 : n <= 45 ? 28 : n <= 90 ? 22 : 18; };

export function renderMeet(el) {
  const S = { text: "", strokes: [], undo: null, flip: true, pen: false };
  const farText = h("p", { class: "meet-text", "aria-hidden": "true" });
  const farHint = h("p", { class: "meet-hint" }, t("W-13"));
  const input = h("textarea", { class: "meet-text meet-input", placeholder: t("W-02"), "aria-label": t("W-02"), rows: 3, maxlength: 200, autocomplete: "off",
    oninput: () => { S.text = input.value; S.undo = null; sync(); } });
  const near = board("near", input), far = board("far", farText, farHint);
  const signs = h("div", { class: "meet-signs" });
  const clearBtn = h("button", { class: "meet-btn", type: "button", onclick: clear });
  const flipBtn = h("button", { class: "meet-btn", type: "button", onclick: () => { S.flip = !S.flip; layout(); } });
  const synth = window.speechSynthesis;
  const koVoice = () => (synth ? synth.getVoices().find((v) => /^ko/i.test(v.lang) && v.localService) : null);
  const readBtn = h("button", { class: "meet-btn", type: "button", "aria-label": t("W-15"), title: t("W-15"), onclick: read }, icon("speaker", { stroke: 2.2 }));
  const seg = [["W-04", "text", false], ["W-05", "pen", true]].map(([id, ic, pen]) =>
    h("button", { class: "meet-seg", type: "button", onclick: () => { S.pen = pen; layout(); if (!pen) input.focus(); } }, icon(ic, { stroke: 2.2 }), h("span", {}, btn(id))));
  const section = h("section", { class: "meet", "aria-label": t("W-01") },
    far.el,
    h("div", { class: "meet-mid" },
      h("button", { class: "meet-btn", type: "button", "aria-label": btn("C-09"), onclick: () => back("/talk") }, icon("back", { stroke: 2.4 })),
      h("h1", {}, t("W-01")), flipBtn, clearBtn),
    near.el,
    signs,
    h("div", { class: "meet-tools" }, h("div", { class: "meet-segs", role: "group" }, seg), readBtn,
      h("button", { class: "meet-btn wide", type: "button", onclick: openPhrases }, icon("list", { stroke: 2.2 }), h("span", {}, btn("W-06")))));
  el.append(section);

  // 판 하나 = 글 + 그 위에 겹친 손글씨 칸
  function board(side, ...content) {
    const canvas = h("canvas", { class: "meet-ink" });
    const b = { side, canvas, el: h("div", { class: `meet-side ${side}` }, h("div", { class: "meet-board" }, content, canvas)) };
    let line = null;
    const at = (ev) => {      // 판 안에서의 자리(너비를 1로). 뒤집힌 쪽은 거꾸로 셈
      const r = canvas.getBoundingClientRect();
      let x = ev.clientX - r.left, y = ev.clientY - r.top;
      if (side === "far" && S.flip) { x = r.width - x; y = r.height - y; }
      return [x / r.width, y / r.width];
    };
    canvas.addEventListener("pointerdown", (ev) => {
      line = { side, pts: [at(ev)] }; S.strokes.push(line); S.undo = null;
      try { canvas.setPointerCapture(ev.pointerId); } catch { /* 무시 */ }
      if (side === "far") input.blur();
      sync();
    });
    canvas.addEventListener("pointermove", (ev) => { if (line) { (ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev]).forEach((e) => line.pts.push(at(e))); draw(); } });
    ["pointerup", "pointercancel"].forEach((n) => canvas.addEventListener(n, () => { line = null; }));
    return b;
  }
  function draw() {
    for (const b of [near, far]) {
      const r = b.canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);
      if (!r.width) continue;
      const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
      if (b.canvas.width !== W || b.canvas.height !== H) { b.canvas.width = W; b.canvas.height = H; }
      const g = b.canvas.getContext("2d");
      g.clearRect(0, 0, W, H);
      const low = Math.max(0, ...S.strokes.flatMap((s) => s.pts.map((p) => p[1])));
      const k = low * W > H ? (H / (low * W)) * 0.98 : 1;    // 판이 낮아지면(자판이 올라옴) 다 보이게 줄여 그림
      g.lineWidth = 4 * dpr * k; g.lineCap = "round"; g.lineJoin = "round";
      for (const s of S.strokes) {
        g.strokeStyle = INK[s.side]; g.beginPath();
        s.pts.forEach(([x, y], i) => (i ? g.lineTo(x * W * k, y * W * k) : g.moveTo(x * W * k, y * W * k)));
        if (s.pts.length === 1) g.lineTo(s.pts[0][0] * W * k + 0.1, s.pts[0][1] * W * k);
        g.stroke();
      }
    }
  }
  function sync() {
    farText.textContent = S.text;
    if (input.value !== S.text) input.value = S.text;
    section.style.setProperty("--meet-size", `${sizeOf(S.text)}px`);
    const empty = !S.text && !S.strokes.length;
    farHint.hidden = !empty;
    const canUndo = empty && S.undo;
    clearBtn.disabled = empty && !S.undo;
    drawRead();
    clearBtn.replaceChildren(icon(canUndo ? "replay" : "eraser", { stroke: 2.2 }), h("span", {}, btn(canUndo ? "W-14" : "W-07")));
    const found = findSigns(S.text).slice(0, 6);
    signs.replaceChildren(...(found.length
      ? [h("p", {}, t("W-10")), h("ul", {}, found.map((f) => h("li", {}, h("button", { class: "say-pill", type: "button", onclick: () => openSign(f.sign) }, f.label))))]
      : empty ? [h("p", {}, t("W-03")), h("p", {}, t("W-11"))] : []));
    draw();
  }
  function drawRead() { readBtn.hidden = !koVoice(); readBtn.disabled = !S.text.trim(); readBtn.setAttribute("aria-pressed", String(!!(synth && synth.speaking))); }
  function read() {
    if (synth.speaking) { synth.cancel(); drawRead(); return; }
    const say = new SpeechSynthesisUtterance(S.text);
    say.voice = koVoice(); say.lang = "ko-KR";
    say.onstart = say.onend = say.onerror = () => { if (section.isConnected) drawRead(); };
    synth.speak(say);
  }
  if (synth && synth.addEventListener) synth.addEventListener("voiceschanged", drawRead);   // 목소리 목록은 늦게 오기도 함
  function clear() {
    if (!S.text && !S.strokes.length && S.undo) { S.text = S.undo.text; S.strokes = S.undo.strokes; S.undo = null; }
    else { S.undo = { text: S.text, strokes: S.strokes }; S.text = ""; S.strokes = []; }
    sync();
  }
  function layout() {
    section.classList.toggle("flip", S.flip);
    section.classList.toggle("pen", S.pen);
    flipBtn.replaceChildren(icon("flip", { stroke: 2.2 }), h("span", {}, btn(S.flip ? "W-08" : "W-09")));
    seg.forEach((b, i) => b.setAttribute("aria-pressed", String(S.pen === (i === 1))));
    draw();
  }
  function openPhrases() {
    const m = openModal(h("div", { class: "phrase-sheet" },
      h("div", { class: "row-between" }, h("h2", {}, t("W-12")), button(btn("C-10"), () => m.close(), { kind: "chip" })),
      PHRASES.map((p) => h("section", {}, h("h3", {}, p.topic),
        h("ul", {}, p.list.map((x) => h("li", {}, h("button", { class: "phrase", type: "button", onclick: () => { m.close(); S.text = x; S.undo = null; sync(); } }, x))))))), { sheet: true });
  }

  // 자판이 올라오면 남은 높이에 맞춰 두 판을 같이 줄인다(상대 쪽 글이 계속 보이게)
  const vv = window.visualViewport;
  const fit = () => {
    if (vv) { section.style.height = `${vv.height}px`; section.style.top = `${vv.offsetTop}px`; section.classList.toggle("typing", vv.height < innerHeight * 0.75); }
    draw();
  };
  if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
  addEventListener("resize", fit);
  // 이야기하는 동안 화면이 꺼지지 않게(되는 브라우저만)
  let lock = null;
  const keepOn = async () => { try { if (!document.hidden && navigator.wakeLock) lock = await navigator.wakeLock.request("screen"); } catch { /* 안 되면 그냥 */ } };
  keepOn();
  document.addEventListener("visibilitychange", keepOn);
  layout(); sync(); fit();
  return () => {
    if (vv) { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); }
    removeEventListener("resize", fit);
    document.removeEventListener("visibilitychange", keepOn);
    if (synth) { synth.cancel(); if (synth.removeEventListener) synth.removeEventListener("voiceschanged", drawRead); }
    if (lock) lock.release().catch(() => {});
  };
}
