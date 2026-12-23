// [마주 보고 대화하기 #/talk/meet] (12/22) 폰 하나를 둘 사이에 놓고 글·손글씨로 이야기한다. 내가 쓰면 위쪽 절반에 위아래가 뒤집혀 상대가 바로 읽을 수 있다.
// 통역이 아니다: 쓴 글을 그대로 보여 주고, 글 안에 수어 영상이 있는 말이 있으면 '수어로도 해 볼 수 있는 말'로 알려 줄 뿐이다.
// [소리로 읽기]: 이 기기에 들어 있는 한국어 목소리만 쓴다(인터넷 목소리는 글이 밖으로 나가므로 안 씀). 그런 목소리가 없으면 버튼이 안 나온다.
// 쓴 말은 기록에 넣지 않고 어디로도 보내지 않는다(화면을 나가면 사라짐).
// (12/23) [말로 쓰기]: 내가 한 말이 글이 되어 상대 쪽에 바로 나온다(js/speech.js — 말소리가 브라우저 회사 서버로 가므로 처음에 알리고 허락을 받음).
// (12/23) 글에 나온 말의 사전 수어 영상을 상대 쪽에 바로 세워서 보여 줄 수 있다([상대에게 보여 주기]). 영상은 사전 것 그대로, 출처도 같이.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { button, dictVideo, icon, openModal, sourceLine, toast } from "../ui.js";
import { canListen, speechAllowed, allowSpeech, listen } from "../speech.js";
import { back } from "../router.js";
import { findSigns } from "../data/talk.js";
import { PHRASES } from "../data/phrases.js";
import { openSign } from "./scene.js";

const INK = { near: "#0f3d2b", far: "#0b5fa5" };     // 이쪽·저쪽이 쓴 손글씨 색
const sizeOf = (s) => { const n = [...s].length; return n <= 10 ? 44 : n <= 22 ? 36 : n <= 45 ? 28 : n <= 90 ? 22 : 18; };

export function renderMeet(el) {
  const S = { text: "", strokes: [], undo: null, flip: true, pen: false, sign: null, stopEar: null };
  const farText = h("p", { class: "meet-text", "aria-hidden": "true" });
  const farHint = h("p", { class: "meet-hint" }, t("W-13"));
  const input = h("textarea", { class: "meet-text meet-input", placeholder: t("W-02"), "aria-label": t("W-02"), rows: 3, maxlength: 200, autocomplete: "off",
    oninput: () => { const v = input.value; hush(); Object.assign(S, { text: v, undo: null, sign: null }); sync(); } });
  const near = board("near", input), far = board("far", farText, farHint);
  const signs = h("div", { class: "meet-signs" });
  const clearBtn = h("button", { class: "meet-btn", type: "button", onclick: clear });
  const flipBtn = h("button", { class: "meet-btn", type: "button", onclick: () => { S.flip = !S.flip; layout(); } });
  const synth = window.speechSynthesis;
  const koVoice = () => (synth ? synth.getVoices().find((v) => /^ko/i.test(v.lang) && v.localService) : null);
  // 아래 도구: 그림 + 짧은 이름, 한 줄
  const tool = (ic, id, onclick) => h("button", { class: "meet-tool", type: "button", onclick }, icon(ic, { stroke: 2.1 }), h("span", {}, btn(id)));
  const readBtn = tool("speaker", "W-15", read);
  const earBtn = canListen() ? tool("mic", "W-16", ear) : null;
  const seg = [["W-04", "text", false], ["W-05", "pen", true]].map(([id, ic, pen]) => tool(ic, id, () => { hush(); S.pen = pen; layout(); if (!pen) input.focus(); }));
  const section = h("section", { class: "meet", "aria-label": t("W-01") },
    far.el,
    h("div", { class: "meet-mid" },
      h("button", { class: "btn-back", type: "button", "aria-label": btn("C-09"), onclick: () => back("/talk") }, icon("back", { stroke: 2.4 })),
      h("h1", {}, t("W-01")), flipBtn, clearBtn),
    near.el,
    signs,
    h("div", { class: "meet-tools" }, seg, earBtn, readBtn, tool("list", "W-06", openPhrases)));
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
    drawFar();
    const found = findSigns(S.text).slice(0, 6);
    signs.replaceChildren(...(S.sign
      ? [h("div", { class: "row-between" }, h("p", {}, t("W-28", { "단어": S.sign.name })), button(btn("W-19"), () => { S.sign = null; sync(); }, { kind: "chip" }))]
      : found.length
        ? [h("p", {}, t("W-10")), h("ul", {}, found.map((f) => h("li", {}, h("button", { class: "say-pill", type: "button", onclick: () => pickSign(f.sign) }, f.label))))]
        : empty ? [h("p", {}, t("W-03")), h("p", {}, t(earBtn ? "W-27" : "W-11"))] : []));
    draw();
  }
  // 수어 영상 창. 마주 보기일 때는 상대 쪽에 바로 세워서 보여 줄 수 있음
  function pickSign(sign) {
    openSign(sign, S.flip ? { act: (close) => button([icon("flip", { stroke: 2.2 }), btn("W-18")], () => { close(); S.sign = sign; sync(); }, { kind: "primary", cls: "btn-big" }) } : {});
  }
  let shown = null;
  function drawFar() {
    if (S.sign === shown) return;
    shown = S.sign;
    const old = far.el.querySelector(".meet-video");
    if (old) old.remove();
    far.el.classList.toggle("showing", !!shown);
    if (shown) far.el.append(h("div", { class: "meet-video" }, dictVideo(shown, { tools: false, source: sourceLine(shown, { link: false }) })));
  }
  // 말로 쓰기: 처음 한 번은 말소리가 어디로 가는지 알리고 허락을 받음
  function ear() {
    if (S.stopEar) { S.stopEar(); return; }
    if (speechAllowed()) { hear(); return; }
    const m = openModal(h("div", { class: "phrase-sheet" }, h("h2", {}, t("W-20")), h("p", {}, t("W-21")),
      h("div", { class: "btn-col sheet-acts" }, button(btn("W-22"), () => { allowSpeech(); m.close(); hear(); }, { kind: "primary", cls: "btn-big" }), button(btn("W-23"), () => m.close(), { kind: "secondary" }))), { sheet: true });
  }
  const hush = () => { if (S.stopEar) S.stopEar(true); };      // 다른 도구를 쓰거나 화면을 떠나면 바로 그만 들음
  function hear() {
    if (synth) synth.cancel();
    S.pen = false; S.sign = null; layout();
    input.blur();
    const before = { text: S.text, strokes: S.strokes };      // 못 들었으면 쓰던 것을 그대로 돌려놓음
    S.text = ""; S.strokes = [];
    const mark = (on) => {
      earBtn.classList.toggle("on", on); earBtn.setAttribute("aria-pressed", String(on));
      earBtn.lastChild.textContent = btn(on ? "W-17" : "W-16");
      input.placeholder = t(on ? "W-26" : "W-02"); farHint.textContent = t(on ? "W-29" : "W-13");
    };
    mark(true); sync();
    let got = false;
    S.stopEar = listen({
      onText: (text) => { if (!section.isConnected || !text) return; got = true; S.text = text.slice(0, 200); S.undo = null; sync(); },
      onEnd: (why) => {
        S.stopEar = null;
        if (!section.isConnected) return;
        mark(false);
        if (!got && !S.strokes.length) Object.assign(S, before);      // 듣는 동안 상대가 쓴 손글씨는 지우지 않음
        sync();
        if (why) toast(t(why === "blocked" ? "W-24" : "W-25"));
      } });
  }
  function drawRead() { readBtn.hidden = !koVoice(); readBtn.disabled = !S.text.trim(); readBtn.setAttribute("aria-pressed", String(!!(synth && synth.speaking))); }
  function read() {
    hush();
    if (synth.speaking) { synth.cancel(); drawRead(); return; }
    const say = new SpeechSynthesisUtterance(S.text);
    say.voice = koVoice(); say.lang = "ko-KR";
    say.onstart = say.onend = say.onerror = () => { if (section.isConnected) drawRead(); };
    synth.speak(say);
  }
  if (synth && synth.addEventListener) synth.addEventListener("voiceschanged", drawRead);   // 목소리 목록은 늦게 오기도 함
  function clear() {
    hush();
    if (!S.text && !S.strokes.length && S.undo) { S.text = S.undo.text; S.strokes = S.undo.strokes; S.undo = null; }
    else { S.undo = { text: S.text, strokes: S.strokes }; S.text = ""; S.strokes = []; S.sign = null; }
    sync();
  }
  function layout() {
    if (!S.flip && S.sign) { S.sign = null; sync(); }
    section.classList.toggle("flip", S.flip);
    section.classList.toggle("pen", S.pen);
    flipBtn.replaceChildren(icon("flip", { stroke: 2.2 }), h("span", {}, btn(S.flip ? "W-08" : "W-09")));
    seg.forEach((b, i) => b.setAttribute("aria-pressed", String(S.pen === (i === 1))));
    draw();
  }
  function openPhrases() {
    hush();
    const m = openModal(h("div", { class: "phrase-sheet" },
      h("div", { class: "row-between" }, h("h2", {}, t("W-12")), button(btn("C-10"), () => m.close(), { kind: "chip" })),
      PHRASES.map((p) => h("section", {}, h("h3", {}, p.topic),
        h("ul", {}, p.list.map((x) => h("li", {}, h("button", { class: "phrase", type: "button", onclick: () => { m.close(); S.text = x; S.undo = null; S.sign = null; sync(); } }, x))))))), { sheet: true });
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
  const onHide = () => { if (document.hidden) hush(); };
  document.addEventListener("visibilitychange", onHide);
  layout(); sync(); fit();
  return () => {
    hush();
    document.removeEventListener("visibilitychange", onHide);
    if (vv) { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); }
    removeEventListener("resize", fit);
    document.removeEventListener("visibilitychange", keepOn);
    if (synth) { synth.cancel(); if (synth.removeEventListener) synth.removeEventListener("voiceschanged", drawRead); }
    if (lock) lock.release().catch(() => {});
  };
}
