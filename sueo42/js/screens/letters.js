// [이름·숫자 #/talk/name] (12/22) 쓴 이름을 지문자 사진으로 한 글자씩 보여 주고(차례로 보기), 자음·모음 표와 숫자 표를 눌러 영상을 본다.
// 사진·영상은 국립국어원 한국수어사전 것을 그대로 쓴다. 사전에 항목이 있는 글자·숫자만 보여 주고, 없는 모양은 만들지 않는다(겹받침은 두 글자로 나눔).
// 쓴 이름은 저장하지 않는다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, icon } from "../ui.js";
import { LETTERS, NUMBERS, letterOf } from "../data/talk.js";
import { spell } from "../data/hangul.js";
import { openSign } from "./scene.js";

const STEP_MS = 1100, MOVE_MS = 2800, MOVE_WAIT_MS = 6000;      // 차례로 보기: 한 글자를 보여 주는 시간(움직이는 글자는 영상이라 더 길게, 영상이 안 오면 6초 뒤 넘어감)
const NAME_MAX = 8, SAMPLE = "수어";   // 아무것도 안 썼을 때 보여 주는 예
const TABS = [["name", "N-02"], ["letters", "N-03"], ["numbers", "N-04"]];

// 사전 사진(작은 것·큰 것). 숫자 몇 개는 사진이 없어 영상의 첫 그림을 씀
const pic = (x, cls, big) => {
  const src = big ? x.photo || x.video.replace(/_700X466\.mp4$/, "_215X161.jpg") : x.small || x.video.replace(/_700X466\.mp4$/, "_215X161.jpg");
  const img = h("img", { class: cls, src, alt: "", loading: big ? "eager" : "lazy", decoding: "async", referrerpolicy: "no-referrer" });
  img.addEventListener("error", () => img.classList.add("broken"), { once: true });
  return img;
};

const clip = (x) => {          // 움직이는 글자: 영상이 올 때까지는 사전 사진이 보임
  const v = h("video", { class: "name-photo", muted: true, loop: true, playsInline: true, preload: "auto", poster: x.photo || null, "aria-label": x.name });
  v.muted = v.defaultMuted = true; v.setAttribute("playsinline", "");
  v.src = x.video;
  return v;
};

export function renderLetters(el, { query = {} } = {}) {
  let stop = () => {};
  const panel = h("div");
  const seg = TABS.map(([k, id]) => h("button", { class: "seg-btn", type: "button", onclick: () => {
    history.replaceState(null, "", `#/talk/name${k === "name" ? "" : `?t=${k}`}`);   // 새로고침해도 같은 표(뒤로 가기 기록은 늘리지 않음)
    open(k);
  } }, btn(id)));
  function open(tab) {
    stop(); stop = () => {};
    seg.forEach((b, i) => b.setAttribute("aria-pressed", String(TABS[i][0] === tab)));
    panel.className = `letters-panel ${tab}`;
    panel.replaceChildren();
    if (tab === "letters") panel.append(grid(LETTERS));
    else if (tab === "numbers") panel.append(h("p", { class: "muted small" }, t("N-12", { n: NUMBERS.length })), grid(NUMBERS));
    else stop = namePanel(panel, query.q);
  }
  el.append(h("section", { class: "letters" },
    header(t("N-01"), { backTo: "/talk" }),
    h("div", { class: "seg", role: "group" }, seg),
    panel,
    h("p", { class: "source" }, t("C-27"))));
  open(TABS.some(([k]) => k === query.t) ? query.t : "name");
  return () => stop();
}

const grid = (list) => h("ul", { class: "letter-grid" }, list.map((x) => h("li", {},
  h("button", { class: "letter-tile", type: "button", onclick: () => openSign(x) }, pic(x, "letter-img"), h("strong", {}, x.name)))));

let kept = "";             // 표를 보고 돌아와도 쓰던 이름이 남게(이 창 메모리에만)
function namePanel(panel, first) {
  if (first) kept = String(first).slice(0, NAME_MAX);
  let steps = [], now = 0, timer = null, run = 0;
  const input = h("input", { type: "text", class: "name-input", placeholder: t("N-05"), "aria-label": t("N-05"), maxlength: NAME_MAX, value: kept, autocomplete: "off",
    oninput: () => { kept = input.value; build(); } });
  const word = h("p", { class: "name-word", "aria-hidden": "true" });
  const big = h("button", { class: "name-big", type: "button", onclick: () => { if (steps[now]) { pause(); openSign(steps[now].sign); } } });
  const strip = h("ol", { class: "name-strip" });
  const note = h("p", { class: "muted small" });
  const about = h("p", { class: "name-about" }, t("N-06"));
  const play = button("", () => (timer ? pause() : start()), { kind: "primary", cls: "btn-big" });
  panel.append(input, about, word, big, strip, note, h("div", { class: "bottom-actions sticky-actions" }, play));

  function build() {
    pause();
    about.hidden = !!input.value.trim();
    const chars = spell(input.value.trim() || SAMPLE);
    steps = chars.flatMap((c, ci) => c.jamo.map((j) => ({ ci, sign: letterOf(j) }))).filter((x) => x.sign);
    now = 0;
    word.replaceChildren(...chars.map((c) => h("span", {}, c.ch)));
    strip.replaceChildren(...steps.map((s, i) => h("li", {}, h("button", { type: "button", "aria-label": s.sign.name, onclick: () => { pause(); show(i); } }, pic(s.sign, "strip-img"), h("strong", {}, s.sign.name)))));
    strip.style.setProperty("--n", Math.max(1, Math.min(8, steps.length)));      // 여덟 글자까지는 한 줄에
    steps.forEach((s) => { if (s.sign.moving) s.clip = clip(s.sign); else if (s.sign.photo) new Image().src = s.sign.photo; });     // 넘어갈 때 끊기지 않게 미리 받음
    note.textContent = [chars.some((c) => !c.jamo.length) ? t("N-11") : "", chars.some((c) => c.split) ? t("N-09") : "", t("N-10")].filter(Boolean).join(" ");
    panel.classList.toggle("no-name", !steps.length);
    play.disabled = !steps.length;
    show(0);
  }
  function show(i) {
    now = i;
    const s = steps[i];
    big.hidden = !s;
    if (s) big.replaceChildren(s.clip || pic(s.sign, "name-photo", true), h("strong", {}, s.sign.name));
    if (s && s.clip) { s.clip.currentTime = 0; s.clip.play().catch(() => {}); }
    [...word.children].forEach((x, k) => x.classList.toggle("on", !!s && k === s.ci));
    [...strip.children].forEach((x, k) => x.classList.toggle("on", k === i));
  }
  function start() {
    show(0); label(true);
    const mine = (run += 1);
    const next = () => { if (now + 1 < steps.length) { show(now + 1); hold(); } else pause(); };
    const hold = () => {
      const s = steps[now];
      timer = setTimeout(next, s.clip ? (s.clip.readyState >= 2 ? MOVE_MS : MOVE_WAIT_MS) : STEP_MS);
      // 움직이는 글자는 영상이 나온 때부터 셈
      if (s.clip && s.clip.readyState < 2) s.clip.addEventListener("loadeddata", () => { if (run === mine && steps[now] === s) { clearTimeout(timer); timer = setTimeout(next, MOVE_MS); } }, { once: true });
    };
    hold();
  }
  function pause() { run += 1; clearTimeout(timer); timer = null; label(false); }
  function label(on) { play.replaceChildren(icon(on ? "pause" : "arrow", { stroke: 2.4 }), btn(on ? "N-08" : "N-07")); play.classList.add("btn-icon"); }
  build();
  return pause;
}
