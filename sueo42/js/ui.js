// [공통 화면 부품] 선 아이콘(인라인 SVG)·토스트(아이콘 알약)·창(모달)·오류 상자·사전 영상 칸·레벨 막대처럼 여러 화면이 같이 쓰는 것.
import { playDone } from "./sound.js";
import { h } from "./util.js";
import { t, btn, errorCopy, BADGE_COPY, unbracket } from "./copy.js";
import { CONFIG } from "../config.js";
import { go, back } from "./router.js";
import { BADGES } from "./game/progress.js";
import { thumbOf } from "./data/words.js";
import { openSettings } from "./native.js";

// 사전 영상의 작은 그림(국립국어원 한국수어사전이 주는 215×161 그대로, 편집 안 함). 못 불러오면 자리만 남김
export function signThumb(w, cls = "thumb") {
  const src = thumbOf(w);
  if (!src) return null;
  const img = h("img", { class: cls, src, alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" });
  img.addEventListener("error", () => img.classList.add("broken"), { once: true });
  return img;
}

// 지문자·숫자의 사전 사진(작은 것·큰 것). 숫자 몇 개는 사진이 없어 영상의 첫 그림을 씀
export function signPic(x, cls, big) {
  const src = (big ? x.photo : x.small) || x.video.replace(/_700X466\.mp4$/, "_215X161.jpg");
  const img = h("img", { class: cls, src, alt: "", loading: big ? "eager" : "lazy", decoding: "async", referrerpolicy: "no-referrer" });
  img.addEventListener("error", () => img.classList.add("broken"), { once: true });
  return img;
}

// ── 선 아이콘(직접 그린 단순한 SVG, 외부 이미지 없음) ──
const ICONS = {
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  quiz: '<path d="M4 4.5h16v11.5H10l-5 4v-4H4z"/><path d="M9.8 8.6a2.3 2.3 0 1 1 3.3 2c-.7.4-1.1.8-1.1 1.6"/><path d="M12 14.3v.1"/>',
  camera: '<path d="M3.5 8h3.5l1.8-2.6h6.4L17 8h3.5v11.5h-17z"/><circle cx="12" cy="13.5" r="3.6"/>',
  chart: '<path d="M4 20h16"/><path d="M6.5 20v-7"/><path d="M12 20V5.5"/><path d="M17.5 20v-10"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  expand: '<path d="M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  move: '<path d="M12 3v18M3 12h18"/><path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  medal: '<circle cx="12" cy="14" r="5.5"/><path d="M8.5 3.5 10.5 9M15.5 3.5 13.5 9"/><path d="m12 11.8.9 1.6 1.7.3-1.2 1.2.3 1.7-1.7-.8-1.7.8.3-1.7-1.2-1.2 1.7-.3z"/>',
  up: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.6v.1"/>',
  flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1 3 2 3 0-4-1-6 1-9z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5v-7a1.5 1.5 0 0 1 3 0V12"/><path d="M14 11.5V6a1.5 1.5 0 0 1 3 0v8.5a6.5 6.5 0 0 1-11.4 4.3L3.8 16a1.6 1.6 0 0 1 2.4-2.1L8 15.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a2 2 0 0 0 2.5 4H8M16 6h3a2 2 0 0 1-2.5 4H16"/><path d="M12 13v4M8.5 20.5h7M10 17h4v3.5h-4z"/>',
  talk: '<path d="M3.5 4.5h11v8h-6l-3 2.6v-2.6h-2z"/><path d="M17 9h3.5v8h-2v2.6l-3-2.6H10v-2"/>',
  people: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.4"/><path d="M2.8 19.5c.4-3.6 2.4-5.4 5.2-5.4s4.8 1.8 5.2 5.4"/><path d="M15.2 14.4c3-.4 5.2 1.3 5.8 4.6"/>',
  flip: '<path d="M4 12h16"/><path d="M12 3.5 8.5 7h7z"/><path d="M12 20.5 8.5 17h7z"/>',
  pen: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/><path d="m13.5 7 3.5 3.5"/>',
  text: '<path d="M5 6.5V5h14v1.5"/><path d="M12 5v14M9.5 19h5"/>',
  eraser: '<path d="M9 19.5h11"/><path d="m4.5 14 8.5-8.5 6 6-8 8H8z"/><path d="m9 9.5 6 6"/>',
  replay: '<path d="M5 12a7 7 0 1 0 2.2-5.1"/><path d="M4.5 4v4h4"/>',
  pause: '<path d="M9 6.5v11"/><path d="M15 6.5v11"/>',
  speaker: '<path d="M5 9.5v5h3.2l4.8 4v-13l-4.8 4z"/><path d="M16.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18.8 6.5a7.8 7.8 0 0 1 0 11"/>',
  play: '<path d="M7.5 4.8v14.4L19 12z" fill="currentColor"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  mic: '<rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  send: '<path d="M20.5 3.5 10.6 13.4"/><path d="M20.5 3.5 14.2 20.5l-3.6-7.1-7.1-3.6z"/>',
  slow: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.3l2.8 1.7"/><path d="M9.5 3h5"/>',
  list: '<path d="M8.5 6H20M8.5 12H20M8.5 18H20"/><path d="M4 6h.1M4 12h.1M4 18h.1"/>',
  abc: '<path d="M4 17V7h7"/><path d="M15 6v12M15 12h4"/>',
  manner: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  // 상황 대화의 자리 그림
  film: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M8 6v12M16 6v12M3.5 10H8M3.5 14H8M16 10h4.5M16 14h4.5"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/><path d="M6 6c3 3.4 3 8.6 0 12M18 6c-3 3.4-3 8.6 0 12"/>',
  ticket: '<path d="M3.5 7h17v3a2 2 0 0 0 0 4v3h-17v-3a2 2 0 0 0 0-4z"/><path d="M14.5 9.5v5"/>',
  bell: '<path d="M4.5 17a7.5 7.5 0 0 1 15 0z"/><path d="M3 20h18M12 9.5V6.5M10 6h4"/>',
  bag: '<rect x="4" y="8" width="16" height="11.5" rx="2"/><path d="M9 8V5h6v3M4 13.5h16"/>',
  cross: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  fork: '<path d="M7 3.5v17M4.5 3.5v4a2.5 2.5 0 0 0 5 0v-4"/><path d="M17 20.5v-17c-2.2 1.6-3 4.4-3 8h3"/>',
  cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="m9.5 15 1.8 1.8 3.2-3.6"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  bowl: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M9.5 7.5c0-1.5 1.2-1.5 1.2-3M13.5 7.5c0-1.5 1.2-1.5 1.2-3"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
};
export function icon(name, { stroke = 2, fill = "none" } = {}) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", fill);
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", String(stroke));
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.innerHTML = ICONS[name] || "";
  return svg;
}

// ── 머리(제목 + [뒤로]) ──
export function header(title, { backTo, onBack, act } = {}) {
  const fn = onBack || (backTo !== undefined ? () => back(backTo) : null);
  return h("header", { class: "screen-head" },
    fn ? h("button", { class: "btn-back", onclick: fn, "aria-label": btn("C-09") }, icon("back", { stroke: 2.4 }), h("span", { class: "sr-only" }, btn("C-09"))) : null,
    h("h1", {}, title), act || null);
}

// '점과 선으로 바뀐 나' 그림: 얼굴과 어깨만(손 모양은 수어로 읽힐 수 있어 그리지 않음)
export function dotFace() {
  const box = h("span", { class: "dot-face" });
  box.innerHTML = `<svg viewBox="0 0 200 150" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M30 146 58 112h84l28 34" stroke="#628d3f" stroke-width="5"/><path d="M100 12c-22 0-33 14-32 36 1 24 15 44 32 44s31-20 32-44c1-22-10-36-32-36Z" stroke="#628d3f" stroke-width="2.5"/>
    <g stroke="#0f2a1d" stroke-width="4"><path d="m79 38 8-4 8 2M105 36l8-2 8 4"/></g><g fill="#0f2a1d"><ellipse cx="87" cy="47" rx="4.4" ry="3"/><ellipse cx="113" cy="47" rx="4.4" ry="3"/></g><path d="M89 72c7 6 15 6 22 0" stroke="#0f2a1d" stroke-width="3"/>
    <g fill="#fff" stroke="#0f2a1d" stroke-width="2.5"><circle cx="58" cy="112" r="6"/><circle cx="142" cy="112" r="6"/></g></svg>`;
  return box;
}

// ── 버튼 ──
export function button(label, onclick, { kind = "primary", disabled = false, cls = "" } = {}) {
  return h("button", { class: `btn btn-${kind} ${cls}`, onclick, disabled }, label);
}

// ── 오류 상자: copy.md E-번호 문구 + 버튼(handlers 는 버튼 글자 → 함수) ──
export function errorBox(id, handlers = {}) {
  const e = errorCopy(id);
  return h("div", { class: "error-box", role: "alert" },
    h("p", {}, e.text),
    e.buttons.length ? h("div", { class: "btn-row" },
      e.buttons.map((b) => {
        const label = unbracket(b);
        const fn = handlers[label] || (label === btn("A-08") ? openSettings : null);
        return fn ? button(label, fn, { kind: "secondary" }) : null;
      })) : null);
}

export function spinner(text = t("C-08")) {
  return h("div", { class: "loading", role: "status" }, h("span", { class: "spin", "aria-hidden": "true" }), h("span", {}, text));
}

// ── 사전 영상 칸: 자동 재생·반복·소리 없음, 로딩 표시, 실패 시 E-02, [느리게 보기] ──
// opts.onReady / opts.onError / opts.source(출처 줄 요소)
// (12/22) 못 불러왔을 때: opts.skip 이 있으면(퀴즈) [사전에서 보기] 대신 [이 문제 건너뛰기](사전 쪽에 답이 적혀 있음) / opts.extraError 안내 아래 덧붙일 글 /
//         opts.small 이면 [다시 시도]만(영상 고르기 카드, 카메라 위의 작은 영상, 견주기처럼 칸이 작은 곳. 안내·건너뛰기·사전 링크는 칸 밖에)
// (12/22) opts.loop: false 면 한 번만 재생(상황 대화의 상대 말) / opts.onEnded: 한 번 끝났을 때 / opts.label: 읽기 프로그램용 이름
// (12/22) 다음에 볼 영상을 미리 받아 둠: 대화·문제가 넘어갈 때 기다리지 않게. 같은 주소의 영상 칸이 생기면 받아 둔 것을 그대로 쓴다.
// 데이터 절약을 켠 폰에서는 하지 않고, 화면 밖 영상을 미리 받지 않는 브라우저에서는 전처럼 그때 받는다
const early = new Map();      // 주소 → video
export function preloadVideo(word) {
  if (!word || !word.video || early.has(word.video) || (navigator.connection && navigator.connection.saveData)) return;
  const v = h("video", { muted: true, playsInline: true, preload: "auto" });
  v.setAttribute("playsinline", "");
  v.muted = v.defaultMuted = true;
  v.addEventListener("error", () => early.delete(word.video), { once: true });
  v.src = word.video;
  early.set(word.video, v);
  if (early.size > 3) { const [url, old] = early.entries().next().value; early.delete(url); old.removeAttribute("src"); old.load(); }
}
function takeEarly(url) {
  const v = early.get(url);
  early.delete(url);
  return v && !v.error ? v : null;
}

// 다시 부를 주소: 앱 단어 42개는 앱에 있는 복사본(고치지 않은 같은 영상), 나머지는 같은 사전 주소
const spareUrl = (word) => (Number.isInteger(word.no) ? `media/sldict/${word.video.split("/").pop()}` : word.video);

// (12/31) 인터넷이 끊긴 것이 분명할 때: '사전 사이트에서 보기'를 권하지 않고 연결하라고 알린 뒤, 연결되면 저절로 다시 부른다
const offline = () => navigator.onLine === false;
const whenOnline = (box, again) => addEventListener("online", () => { if (box.isConnected) again(); }, { once: true });

export function dictVideo(word, opts = {}) {
  const wrap = h("div", { class: "video-wrap" });
  const box = h("div", { class: "video-box" });
  const loading = spinner();
  const still = signThumb(word, "hero-still");      // (12/23) 영상이 오기 전에 사전 그림을 먼저(빈 칸으로 기다리지 않게)
  if (still) still.loading = "eager";
  let video;
  let slow = false, waiting = false, first = true;
  let retried = false, again = 0;      // (12/22) 사전 사이트가 잠깐 오류를 주면 저절로 한 번 더 부름
  const speedBtn = button(btn("C-17"), () => {
    slow = !slow;
    if (video) video.playbackRate = slow ? 0.5 : 1;
    speedBtn.textContent = slow ? btn("C-18") : btn("C-17");
  }, { kind: "chip" });

  // (12/22) 안내 칸: 영상이 끊겼을 때 + VIDEO_SLOW_MS 넘게 안 올 때(사전 사이트가 응답이 없으면 '불러오는 중'에 갇히지 않게). 늦게라도 오면 치우고 재생
  let late = 0;
  // 칸은 안내 글·버튼만큼 늘어난다(.has-error) — 작은 영상 칸 안에서 버튼이 잘리지 않게
  const setTrouble = (on) => {
    const old = box.querySelector(".video-error");
    if (old) old.remove();
    box.classList.toggle("has-error", on);
    wrap.classList.toggle("no-video", on);
  };
  const trouble = () => {
    loading.remove();
    if (still) still.remove();
    setTrouble(true);
    const off = offline();
    if (off) whenOnline(box, () => { if (box.classList.contains("has-error")) mount(); });
    box.append(h("div", { class: "video-error", role: "alert" },
      opts.small ? null : h("p", {}, off ? errorCopy("E-22").text : opts.skip ? t("Q-78") : errorCopy("E-02").text),
      h("div", { class: "video-error-acts" },
        button(btn("C-11"), () => mount(), { kind: "chip" }),
        opts.small ? null
          : opts.skip ? button(btn("Q-30"), opts.skip, { kind: "chip" })
            : off ? null : button(btn("C-13"), () => window.open(word.page, "_blank", "noopener"), { kind: "chip" })),
      opts.extraError || null));
    opts.onError && opts.onError();
  };

  function mount(auto = false) {
    clearTimeout(again);
    if (auto) video.remove();            // 저절로 다시: 기다린 시간은 이어서 세고, 안내가 이미 떠 있으면 그대로 둠
    else {
      clearTimeout(late);
      retried = false;
      box.replaceChildren();
      setTrouble(false);
      late = setTimeout(() => { if (box.isConnected) trouble(); }, CONFIG.VIDEO_SLOW_MS);
    }
    const kept = first ? takeEarly(word.video) : null;
    first = false;
    video = kept || h("video", { muted: true, playsInline: true, preload: "auto" });
    video.autoplay = true;
    video.loop = opts.loop !== false;
    video.setAttribute("aria-label", opts.label || t("L-10"));
    video.setAttribute("playsinline", "");
    video.muted = true;
    video.defaultMuted = true;
    const ready = () => {
      clearTimeout(late);
      loading.remove();
      if (still) still.remove();
      setTrouble(false);
      video.playbackRate = slow ? 0.5 : 1;
      video.play().catch(() => {});
      opts.onReady && opts.onReady();
    };
    if (video.readyState >= 2) queueMicrotask(ready);        // 미리 받아 둔 것: 부른 쪽 준비가 끝난 바로 뒤에
    else video.addEventListener("loadeddata", ready, { once: true });
    if (opts.onEnded) video.addEventListener("ended", () => opts.onEnded());
    video.addEventListener("error", () => {
      // (12/22) 앱을 새로 올린 직후에는 옛 서비스 워커가 새 사전 영상을 막을 수 있음 → 새 것으로 바뀌면 저절로 한 번 다시 부름
      const sw = navigator.serviceWorker;
      if (sw && sw.addEventListener && !waiting) { waiting = true; sw.addEventListener("controllerchange", () => { if (box.isConnected) mount(); }, { once: true }); }
      if (!retried) { retried = true; again = setTimeout(() => { if (box.isConnected) mount(true); }, 700); return; }
      clearTimeout(late);
      video.remove();
      trouble();
    }, { once: true });
    if (auto) box.prepend(video); else box.append(...[still, video, loading].filter(Boolean));
    if (!kept) video.src = auto ? spareUrl(word) : word.video;
  }
  mount();

  // (12/23) 영상 바로 아래 띠 하나: 왼쪽 출처, 오른쪽 누르는 것(느리게 보기 등). opts.tools: false 면 출처만, 배열이면 그 버튼들을 앞에 더 놓음
  wrap.append(box, h("div", { class: "video-bar" }, opts.source || sourceLine(word),
    opts.tools === false ? null : h("div", { class: "video-tools" }, opts.tools || null, speedBtn)));
  wrap.pause = () => video && video.pause();
  wrap.replay = (rate = 1) => {   // 처음부터 다시(상황 대화의 '다시'·'천천히')
    if (!video || !video.isConnected) { mount(); return; }
    slow = rate < 1;
    speedBtn.textContent = slow ? btn("C-18") : btn("C-17");
    video.playbackRate = rate;
    video.currentTime = 0;
    video.play().catch(() => {});
  };
  wrap.duration = () => (video ? video.duration : NaN);   // 직접 해보기 녹화 길이용(초, 모르면 NaN)
  return wrap;
}

// 출처 줄 C-12(표제어 있음) 또는 C-19(표제어 없음, 뜻 맞히기 문제 중)
// (12/22) 문장 영상(word.real)은 용례가 실린 항목 이름을 적은 C-23, 지문자·숫자(word.letter)는 C-26
const shortHead = (x) => { const a = x.split(","); return a.length > 3 ? `${a.slice(0, 3).join(",")}…` : x; };     // 표제어가 많은 항목은 앞의 셋만(전체는 사전 링크에서)
export function sourceLine(word, { hideHeadword = false, link = true } = {}) {
  return h("p", { class: "source" },
    hideHeadword ? t(word.real ? "C-24" : word.letter ? "C-27" : "C-19")
      : word.real ? t("C-23", { "표제어": word.from }) : word.letter ? t("C-26", { "표제어": word.headword }) : t("C-12", { "사전 표제어": shortHead(word.headword) }),
    link && !hideHeadword ? [" ", dictLink(word)] : null);
}

export function dictLink(word) {
  return h("a", { class: "dict-link", href: word.page, target: "_blank", rel: "noopener" }, btn("C-13"));
}

// ── (12/23) 두 사람 화면: 위(넓은 화면은 왼쪽) = 상대, 아래(오른쪽) = 나 ──
export const duo = (them, me, { cls = "" } = {}) => h("section", { class: `duo ${cls}` }, h("div", { class: "duo-them" }, them), h("div", { class: "duo-me" }, me));

// 홈 맨 위의 말 거는 사람: 소리 없이 두 번 보여 주고 쉰다. 데이터 절약·움직임 줄이기를 켰거나 저절로 재생이 안 되면 사전 그림과 재생 버튼만.
// 못 불러와도 오류 상자 없이 그림과 재생 버튼으로 둔다(홈의 다른 것은 그대로 쓸 수 있게). 인터넷이 끊겨 있으면 한 줄로 알리고, 연결되면 저절로 다시
export function greetVideo(item, { times = 2 } = {}) {
  const box = h("div", { class: "video-box" });
  const still = signThumb(item, "hero-still");
  const playBtn = h("button", { class: "hero-play", type: "button", "aria-label": btn("C-29"), hidden: true, onclick: () => start() }, h("span", {}, icon("play", { stroke: 1.5 })));
  const note = h("p", { class: "hero-note", role: "status", hidden: true }, t("H-39"));
  const failed = () => { if (still) still.style.visibility = ""; playBtn.hidden = false; spare = false; if (offline()) { note.hidden = false; whenOnline(box, start); } };
  let video = null, left = times, spare = false;
  function make(src) {
    video = h("video", { muted: true, playsInline: true, preload: "auto", "aria-label": t("L-10") });
    video.setAttribute("playsinline", ""); video.muted = video.defaultMuted = true;
    video.style.opacity = "0";
    video.addEventListener("loadeddata", () => { video.style.opacity = "1"; if (still) still.style.visibility = "hidden"; });
    video.addEventListener("ended", () => { if (--left > 0) video.play().catch(() => {}); else playBtn.hidden = false; });
    video.addEventListener("error", () => { video.remove(); video = null; if (!spare) { spare = true; make(spareUrl(item)); video.play().catch(() => {}); } else failed(); }, { once: true });
    video.src = src;
    box.insertBefore(video, playBtn);
  }
  function start() {
    left = times; playBtn.hidden = note.hidden = true;
    if (!video) make(item.video);
    else video.currentTime = 0;
    video.play().catch(() => { playBtn.hidden = false; });
  }
  box.append(...[still, playBtn, note].filter(Boolean));
  if (navigator.connection && navigator.connection.saveData) playBtn.hidden = false; else start();      // 데이터 절약이면 눌러야 나옴('동작 줄이기'는 보지 않음, 12/07 사장)
  return box;
}

// ── 단어를 묶음마다 알약으로(검색·단어 고르기 창이 같이 씀). 해 본 단어는 단계 색으로 채움 ──
export function wordGroup(title, stage, words, onPick, tried = () => false) {
  return h("section", { class: "word-group", "data-stage": stage }, h("h2", {}, title), h("ul", { class: "say-row" }, words.map((w) => h("li", {},
    h("button", { class: `say-pill ${tried(w) ? "tried" : ""}`, type: "button", onclick: () => onPick(w) }, w.name, tried(w) ? h("span", { class: "sr-only" }, t("C-16")) : null)))));
}

// ── 레벨 막대 ──
export function levelBar(info) {
  return h("div", { class: "level-bar" },
    h("div", { class: "bar bar-thick" }, h("span", { style: { width: `${Math.round(info.ratio * 100)}%` } })),
    h("span", { class: "bar-label" }, info.toNext == null ? t("R-04") : t("R-03", { k: info.toNext })));
}

// ── 창(모달·아래에서 올라오는 창) ──
export function openModal(content, { sheet = false, onClose } = {}) {
  const layer = h("div", { class: `modal-layer ${sheet ? "sheet" : ""}` });
  const panel = h("div", { class: "modal-panel", role: "dialog", "aria-modal": "true" }, content);
  layer.append(panel);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  // (11/25) Esc 로 닫기, Tab 은 창 안에서만 돌기, 닫으면 창을 연 버튼으로 포커스 돌려주기
  const opener = document.activeElement;
  const focusables = () => [...panel.querySelectorAll("button, input, a[href], summary, [tabindex]:not([tabindex='-1'])")].filter((el) => !el.disabled && el.offsetParent !== null);
  layer.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const f = focusables(); if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  let closed = false;
  function close() {
    if (closed) return; closed = true;
    layer.remove(); onClose && onClose();
    if (opener && opener.isConnected && opener.focus) opener.focus();
  }
  document.body.append(layer);
  const title = panel.querySelector("h2, h3, .modal-text");
  if (title) { title.id = title.id || `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; panel.setAttribute("aria-labelledby", title.id); }
  const first = panel.querySelector("input, button");
  first && first.focus();
  return { close, layer };
}

// 간단 확인 창: 글 + 버튼 두 개
export function confirmModal(text, okLabel, cancelLabel, onOk) {
  const m = openModal(h("div", {},
    h("p", { class: "modal-text" }, text),
    h("div", { class: "btn-row" },
      button(okLabel, () => { m.close(); onOk(); }, { kind: "primary" }),
      button(cancelLabel, () => m.close(), { kind: "secondary" }))));
  return m;
}

// E-11 저장 안 됨 안내
export function showStorageWarning() {
  const e = errorCopy("E-11");
  const m = openModal(h("div", {},
    h("p", { class: "modal-text" }, e.text),
    h("div", { class: "btn-row" }, button(btn("C-10"), () => m.close(), { kind: "secondary" }))));
}

// ── 토스트(2.5초, 차례로) ──
let celebrateHold = false, celebrateQueue = [];      // 아래 holdCelebrations
const toastQueue = [];
let toastBusy = false;
export function toast(text, onClick, kind = "info") {
  toastQueue.push({ text, onClick, kind });
  if (!toastBusy) nextToast();
}
function nextToast() {
  const at = toastQueue.findIndex((x) => !celebrateHold || x.kind === "info");      // 문제·대화 중에는 기록 알림을 끝날 때까지 미룸
  const item = at < 0 ? null : toastQueue.splice(at, 1)[0];
  if (!item) { toastBusy = false; return; }
  toastBusy = true;
  const el = h("div", { class: "toast", role: "status", onclick: () => { item.onClick && item.onClick(); } },
    h("span", { class: `toast-icon ${item.kind}` }, icon(TOAST_ICON[item.kind] || "info", { stroke: 2.4 })),
    h("span", {}, item.text));
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => { el.remove(); nextToast(); }, 250);
  }, CONFIG.TOAST_MS);
}

// 기록 이벤트 → 토스트 문구(T-01~T-04)
// ── (11/19) 축하 화면: 레벨·단계·배지·오늘의 목표(모두 참여 기준). 직접 해보기에서 생긴 일은 여기 오지 않음(main.js) ──
// 뜻 맞히기 문제를 푸는 동안에는 모아 뒀다가 결과 화면에서 한 번에 보여 준다(holdCelebrations)
export function holdCelebrations(on) {
  celebrateHold = on;
  if (!on && !toastBusy) nextToast();
  if (!on && celebrateQueue.length) { const q = celebrateQueue; celebrateQueue = []; celebrate(q); }
}
const CELEBRATE_ICON = { level: "up", stage: "check", badge: "medal", goal: "target" };
const CONFETTI = ["#17804f", "#a6e35a", "#ffc23d", "#1c9cf0", "#ff4b2b"];
export function celebrate(events) {
  const big = events.filter((e) => CELEBRATE_ICON[e.type]);
  if (!big.length) return;
  if (celebrateHold) { celebrateQueue.push(...big); return; }
  playDone();
  const order = ["level", "badge", "stage", "goal"];
  big.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  const top = big[0];
  const confetti = h("div", { class: "confetti", "aria-hidden": "true" },
    Array.from({ length: 36 }, (_, i) => h("i", { style: {
      left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length],
      "--d": `${(i % 9) * 0.07}s`, "--r": `${(i * 47) % 360}deg`, "--x": `${((i * 29) % 60) - 30}px`,
    } })));
  const m = openModal(h("div", { class: `celebrate kind-${top.type}` },
    confetti,
    h("span", { class: "celebrate-icon", "aria-hidden": "true" }, icon(CELEBRATE_ICON[top.type], { stroke: 2.4 })),
    h("h2", {}, eventToastText(big[0])),
    // (11/25) 한꺼번에 여러 개 받으면 나머지는 따로 목록으로(제목과 섞여 헷갈리지 않게)
    big.length > 1 ? h("ul", { class: "celebrate-more" }, big.slice(1).map((e) => h("li", {}, eventToastText(e)))) : null,
    h("div", { class: "btn-col" }, button(btn("T-06"), () => m.close(), { kind: "primary" }))));
}

export function eventToastText(ev) {
  if (ev.type === "badge") return t("T-01", { "배지 이름": BADGE_COPY[badgeCopyId(ev.id)].name });
  if (ev.type === "day") return t("T-02", { d: ev.streak });
  if (ev.type === "level") return t("T-03", { n: ev.level });
  if (ev.type === "stage") return t("T-04", { n: ev.stage });
  if (ev.type === "goal") return t("T-05");
  return "";
}
// 기록 이벤트 → 토스트 아이콘 종류(배지 금색 메달, 연속 학습 주황 불꽃, 레벨 주색 화살표, 단계 초록 체크)
export const eventToastKind = (ev) => ({ badge: "badge", day: "day", level: "level", stage: "stage", goal: "goal" }[ev.type] || "info");
const TOAST_ICON = { badge: "medal", day: "flame", level: "up", stage: "check", goal: "target", info: "info" };
export const badgeCopyId = (id) => BADGES.find((b) => b.id === id).copy;

// "시험용" 표시
export const trialTag = () => h("span", { class: "tag-trial" }, t("L-03"));

export { go };
