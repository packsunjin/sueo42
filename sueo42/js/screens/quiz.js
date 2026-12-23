// [뜻 맞히기] (12/02 탭 개편) 뜻 맞히기 탭 = 설명 퀴즈·영상 고르기 + 틀린 단어 다시 풀기, 챌린지 탭 = 60초 챌린지 + 랭킹. 단계별 한 판은 홈 단계 머리글에서.
// S5·S5' 문제(2×2 보기)·아래에서 올라오는 결과 판(정답 초록 / 아니면 회색, 정답 옆 사전 근거·출처), S6 한 판 결과, S7 별명 창, S8 랭킹.
// 점수·정답·랭킹은 이 기능에만 있다. 한 판 중에는 탭 바를 숨긴다(main.js HIDE_TABBAR).
import { h, shuffle, sample, charLen } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, dictVideo, preloadVideo, sourceLine, signThumb, go, openModal, confirmModal, icon, holdCelebrations } from "../ui.js";
import { CONFIG } from "../../config.js";
import { allWords } from "../data/words.js";
import { REAL, LETTERS, isDialogue } from "../data/talk.js";
import { getState, recordQuizAnswer, recordQuizRound, recordQuizPractice, recordOther, addRanking } from "../store.js";
import { sortRanking } from "../game/progress.js";
import { playRight, playSoft, playDone } from "../sound.js";

// 지금 하는 한 판(새로고침하면 사라짐 — 점수는 남지 않고 푼 문제 기록만 남는다)
let current = null;

// (11/28) 답을 고르면 짧게 진동(지원하는 폰만). 맞으면 한 번, 아니면 부드럽게 두 번 — 소리·색 판정과 같은 수준의 알림일 뿐 점수는 아님
const haptic = (right) => { try { navigator.vibrate && navigator.vibrate(right ? 18 : [10, 40, 10]); } catch { /* 무시 */ } right ? playRight() : playSoft(); };

// 문제와 보기를 구별하는 번호: 앱 단어 42개는 no, (12/22) 사전 문장·지문자는 사전 번호 id
const keyOf = (w) => (w.no === undefined ? w.id : w.no);

// 문제 하나: 그 단어 + 나머지에서 무작위 3개, 보기 순서도 무작위
export function makeQuestion(word, all, rnd = Math.random, nOptions = CONFIG.QUIZ_OPTIONS) {
  const others = sample(all.filter((w) => keyOf(w) !== keyOf(word)), nOptions - 1, rnd);
  return { word, options: shuffle([word, ...others], rnd), chosen: null, skipped: false };
}

export function newRound(stage, all = allWords(), rnd = Math.random) {
  const ws = shuffle(all.filter((w) => w.stage === Number(stage)), rnd).slice(0, CONFIG.QUIZ_QUESTIONS);
  return { stage: Number(stage), items: ws.map((w) => makeQuestion(w, all, rnd)), index: 0, score: 0,
    combo: 0, bestCombo: 0, done: false, isBest: false, uploadedAt: null };
}

// (11/28) 60초 챌린지: 42개 전체에서 무작위로 끝없이 내고, 시간이 다 되면 끝. 정답·점수·랭킹은 뜻 맞히기에만 있다는 규칙 안
export function newChallenge(all = allWords(), rnd = Math.random) {
  return { stage: CONFIG.CHALLENGE_STAGE, challenge: true, items: [], bag: [], all, rnd, index: 0, score: 0, timeLeft: CONFIG.CHALLENGE_SECONDS,
    combo: 0, bestCombo: 0, done: false, isBest: false, uploadedAt: null };
}
// 가방에서 하나씩 뽑고(42개를 한 바퀴 돌 때까지 같은 단어가 안 나옴), 다 쓰면 다시 섞어 채움
export function nextChallengeQuestion(round) {
  if (!round.bag.length) round.bag = shuffle(round.all, round.rnd);
  const q = makeQuestion(round.bag.pop(), round.all, round.rnd);
  round.items.push(q);
  return q;
}

// (12/02) 뜻 맞히기 탭의 게임: 'desc' 설명 퀴즈(사전 수형 설명 글 → 단어 4개) / 'reverse' 영상 고르기(단어 → 사전 영상 2개) /
// 'missed' 틀린 단어 다시 풀기(영상 → 뜻). 정답은 모두 사전이 근거. 점수는 보여 주지만 최고 점수·랭킹에는 넣지 않고 판 수(참여)만 센다.
// 문제 단어가 없으면 시작하지 않는다
// (12/22) 'sent' 문장 퀴즈(사전에 실린 실제 수어 문장 영상 → 뜻 3개) / 'letter' 지문자 퀴즈(지문자 사진 → 글자 4개).
//   42개 단어가 아니라서 단어 기록(별·틀린 단어)에는 안 넣고 참여(오늘의 목표·연속 학습)만 센다
export const PRACTICE_MODES = ["missed", "desc", "reverse", "sent", "letter"];
export const SENT_MAX = 24;       // 보기가 한눈에 들어오게 24자까지의 문장만(두 사람이 주고받는 '가: 나:' 문장도 뺌)
const N_OPTIONS = { reverse: 2, sent: 3 };
// 설명 글에 답이 드러나는 단어는 '설명 퀴즈'에서 뺀다(사전 원문을 고치지 않고 문제에서만 제외):
// 22 화장실·34 택시(결합정보에 W·C, 'Taxi'), 25 시간(설명에 '한 시간'), 26 빨리('빠르게'), 41 천천히('천천히')
export const DESC_EXCLUDE = [22, 25, 26, 34, 41];
export function practicePool(mode, s = getState(), all = allWords()) {
  if (mode === "missed") return all.filter((w) => s.missed && s.missed[String(w.no)] === 1);
  if (mode === "desc") return all.filter((w) => w.handshape && !DESC_EXCLUDE.includes(w.no));
  if (mode === "sent") return REAL.filter((x) => !isDialogue(x) && x.text.length <= SENT_MAX);
  if (mode === "letter") return LETTERS.filter((x) => x.photo && !x.moving);
  return all;
}
const isOther = (mode) => mode === "sent" || mode === "letter";
export function newPractice(mode, all = allWords(), rnd = Math.random, s = getState()) {
  const nOpt = N_OPTIONS[mode] || CONFIG.QUIZ_OPTIONS;
  const pool = practicePool(mode, s, all);
  const ws = shuffle(pool, rnd).slice(0, CONFIG.QUIZ_QUESTIONS);
  return { stage: mode, practice: true, game: mode === "missed" ? "meaning" : mode, items: ws.map((w) => makeQuestion(w, isOther(mode) ? pool : all, rnd, nOpt)),
    index: 0, score: 0, combo: 0, bestCombo: 0, done: false, isBest: false, uploadedAt: null };
}
export function startPractice(mode) {
  const r = newPractice(mode);
  if (!r.items.length) return;
  current = r;
  go(`/quiz/play/${mode}`);
}
// 결과 화면 [뒤로]·마지막 버튼이 어디로 가는지: 챌린지 → 챌린지 탭, 게임·틀린 단어 → 뜻 맞히기 탭, 단계 → 홈(단계는 홈에 있음)
const roundKind = (round) => (round.stage === CONFIG.CHALLENGE_STAGE ? "challenge" : PRACTICE_MODES.includes(round.stage) ? "practice" : "stage");
const homeOf = (round) => ({ challenge: "/challenge", practice: "/quiz", stage: "/home" })[roundKind(round)];

export const correctCount = (round) => round.items.filter((q) => q.chosen === keyOf(q.word)).length;

// (11/24) 틀린 문제만 다시: 결과 화면에서 틀린 단어로 짧은 판. 랭킹·최고 점수·판 수에는 넣지 않음(일부 단어만이라).
// 고른 답은 그대로 단어 기록(별·오늘의 목표)에 들어감
// (12/22) 한 문제라도 골랐는지: 영상이 안 와서 모두 건너뛴 판은 판 수·학습한 날·배지에 넣지 않음
const played = (round) => round.items.some((q) => q.chosen !== null);
export const missedWords = (round) => round.items.filter((q) => !q.skipped && q.chosen !== null && q.chosen !== keyOf(q.word)).map((q) => q.word);
export function startReview(round, all = allWords(), rnd = Math.random) {
  const ws = missedWords(round);
  if (!ws.length) return;
  const other = isOther(round.game);
  const pool = other ? practicePool(round.game) : all;
  current = { stage: round.stage, game: other ? round.game : undefined, items: shuffle(ws, rnd).map((w) => makeQuestion(w, pool, rnd, other ? N_OPTIONS[round.game] : undefined)), index: 0, score: 0,
    combo: 0, bestCombo: 0, done: false, isBest: false, uploadedAt: null, review: true };
  // 같은 주소(결과 화면)면 라우터가 다시 그리지 않으므로 직접 그림
  if (location.hash === `#/quiz/play/${round.stage}`) { const el = document.getElementById("app"); if (el) rerender(el); }
  else go(`/quiz/play/${round.stage}`);
}

// 단계 카드·단어 상세의 [이 단계 뜻 맞히기]·[한 판 더] 에서 부름: 새 판을 만들고 문제 화면으로
export function startQuiz(stage) {
  if (PRACTICE_MODES.includes(stage)) { startPractice(stage); return; }
  current = Number(stage) === CONFIG.CHALLENGE_STAGE ? newChallenge() : newRound(stage);
  go(`/quiz/play/${stage}`);
}

// ── 뜻 맞히기 탭(12/02 개편 2): 홈(단계별 영상 → 뜻)과 다른 게임 두 가지 + 틀린 단어 다시 풀기 한 줄 ──
export function renderQuizHome(el) {
  const s = getState(), words = allWords();
  const nMissed = practicePool("missed", s, words).length;
  const day = Math.floor(Date.now() / 864e5), pick = (list, i = 0) => list[(day + i) % list.length];     // 보기 그림은 날마다 하나씩 바뀜
  const still = (w) => signThumb(w, "tile-still"), letter = pick(practicePool("letter"));
  const shape = pick(practicePool("desc", s, words).filter((w) => w.handshape.length > 24));
  const tile = (mode, title, sub, ...art) => h("li", {}, h("button", { class: `game-tile game-${mode}`, type: "button", onclick: () => startPractice(mode) },
    h("span", { class: "tile-art", "aria-hidden": "true" }, art), h("strong", {}, t(title)), h("span", { class: "game-sub" }, t(sub))));
  el.append(h("section", { class: "fit quiz-home" },
    header(t("Q-01")),
    h("ul", { class: "game-grid" },
      tile("sent", "Q-69", "Q-70", still(pick(practicePool("sent"))), h("i", { class: "tile-ask" }, "?")),
      tile("desc", "Q-62", "Q-67", h("i", { class: "tile-text" }, shape.handshape)),
      tile("reverse", "Q-64", "Q-68", still(pick(words)), still(pick(words, 7))),
      tile("letter", "Q-71", "Q-72", h("img", { class: "tile-photo", src: letter.photo, alt: "", loading: "lazy", referrerpolicy: "no-referrer", onerror: (e) => e.target.classList.add("broken") }), h("i", { class: "tile-ask" }, "?"))),
    nMissed ? h("button", { class: "row review-row", type: "button", onclick: () => startPractice("missed") },
      h("span", { class: "hub-icon", "aria-hidden": "true" }, icon("target", { stroke: 2.2 })),
      h("span", { class: "row-text" }, h("strong", {}, t("Q-50"))),
      h("span", { class: "pill" }, t("Q-51", { n: nMissed })), icon("next", { stroke: 2.4 })) : null,
    h("p", { class: "source" }, t("C-27"))));
}

// ── 챌린지 탭(12/02): 60초 챌린지 + 이 기기 랭킹(챌린지·단계 한 판 따로) ──
export function renderChallengeHome(el, { query = {} } = {}) {
  const s = getState();
  const hl = Number(query.hl) || null;
  const best = s.best[CONFIG.CHALLENGE_STAGE];
  const all = sortRanking(s.ranking);
  const isCh = (r) => r.stage === CONFIG.CHALLENGE_STAGE;
  const rows = (list) => h("ol", { class: "rank-list" }, list.map((r) => h("li", { class: r.at === hl ? "hl" : "" },
    h("span", { class: "row-text" }, h("strong", {}, r.name), h("small", {}, isCh(r) ? r.date : `${t("C-14", { n: r.stage })}, ${r.date}`)), h("b", {}, t("Q-06", { s: r.score })))));
  const ch = all.filter(isCh), st = all.filter((r) => !isCh(r));
  el.append(h("section", { class: "fit challenge-home" },
    header(t("C-22")),
    h("div", { class: "challenge-hero" },
      h("div", { class: "dial", "aria-hidden": "true" }, dial()),
      // 처음이면 어떻게 하는지, 해 봤으면 최고 점수
      h("div", { class: "challenge-text" }, h("h2", {}, t("Q-39")), best === undefined ? h("p", {}, t("Q-40")) : h("strong", {}, t("S4-최고", { s: best }))),
      h("button", { class: "btn btn-dark btn-big", type: "button", onclick: () => startQuiz(CONFIG.CHALLENGE_STAGE) }, btn("Q-45"))),
    h("div", { class: "rank-zone" }, h("h2", {}, t("Q-24")),
      all.length ? [
        ch.length ? rows(ch) : null,
        st.length ? [h("h3", {}, t("Q-61")), rows(st)] : null,
      ] : h("p", { class: "muted" }, t("Q-26")))));
}
// 초시계 눈금 60개(다섯마다 굵게). 화면을 열 때 한 바퀴 켜짐
function dial() {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-50 -50 100 100");
  for (let i = 0; i < 60; i++) {
    const l = document.createElementNS(NS, "line"), big = i % 5 === 0;
    for (const [k, v] of Object.entries({ x1: 0, x2: 0, y1: -47, y2: big ? -36 : -40, transform: `rotate(${i * 6})`, class: big ? "big" : "" })) l.setAttribute(k, v);
    l.style.animationDelay = `${i * 14}ms`;
    svg.append(l);
  }
  const n = document.createElementNS(NS, "text");
  n.setAttribute("y", 14); n.textContent = CONFIG.CHALLENGE_SECONDS;
  svg.append(n);
  return svg;
}

// ── S5·S6 한 판 ──
export function renderQuizPlay(el, { stage }) {
  if (!current || String(current.stage) !== String(stage)) {
    // 연습 판(문자열 주소)은 새로고침하면 처음부터 고를 수 있게 뜻 맞히기 탭으로
    if (!/^\d+$/.test(String(stage))) { current = null; go("/quiz"); return; }
    current = Number(stage) === CONFIG.CHALLENGE_STAGE ? newChallenge() : newRound(stage);
  }
  if (current.challenge && !current.done) { renderChallenge(el, current); return; }
  if (!current.items.length && !current.challenge) { go("/quiz"); return; }
  if (current.done) renderResult(el, current);
  else if (current.game === "desc") renderDescQuestion(el, current);
  else if (current.game === "reverse") renderReverseQuestion(el, current);
  else if (isOther(current.game)) renderOtherQuestion(el, current);
  else renderQuestion(el, current);
}

// (11/19) 연속 정답 보너스: QUIZ_COMBO_FROM 개째 연속 정답부터 한 문제에 QUIZ_COMBO_BONUS 점 더. 점수·정답은 뜻 맞히기에만(강연 규칙)
export function answerPoints(combo) {
  return CONFIG.QUIZ_POINTS_PER_ANSWER + (combo >= CONFIG.QUIZ_COMBO_FROM ? CONFIG.QUIZ_COMBO_BONUS : 0);
}

function renderQuestion(el, round) {
  holdCelebrations(true);   // 문제 푸는 동안 축하 화면은 결과 화면까지 미룸
  const q = round.items[round.index];
  const total = round.items.length;
  const scoreEl = h("span", { class: "pill score" }, t("Q-06", { s: round.score }));
  const comboEl = h("span", { class: "pill combo", hidden: round.combo < 2 },
    icon("flame", { stroke: 1.8, fill: "currentColor" }), t("Q-32", { c: round.combo }));
  const sourceSlot = h("div", { class: "source-slot" }, sourceLine(q.word, { hideHeadword: true }));
  const answerArea = h("div", { class: "answer-area" });
  const section = h("section", { class: "quiz-play" });
  const optionBtns = q.options.map((w) => h("button", { class: "option", disabled: true,
    onclick: () => choose(w) }, w.name));
  const optionsBox = h("div", { class: "options loading-dim" }, optionBtns);

  const video = dictVideo(q.word, {
    source: sourceSlot,
    onReady: () => { if (q.chosen === null) { optionsBox.classList.remove("loading-dim"); optionBtns.forEach((b) => (b.disabled = false)); } preloadQuestion(round); },
    skip: () => skip(),
  });

  function choose(w) {
    if (q.chosen !== null) return;          // 한 번 고르면 바꿀 수 없음
    q.chosen = w.no;
    const right = w.no === q.word.no;
    let gained = 0;
    if (right) {
      round.combo += 1;
      round.bestCombo = Math.max(round.bestCombo, round.combo);
      gained = answerPoints(round.combo);
      round.score += gained;
    } else round.combo = 0;
    recordQuizAnswer(q.word.no, right);     // 정답이든 아니든 그 문제 단어 quiz +1, 틀린 단어 모음 갱신
    haptic(right);
    scoreEl.textContent = t("Q-06", { s: round.score });
    comboEl.hidden = round.combo < 2;
    comboEl.lastChild.textContent = t("Q-32", { c: round.combo });
    if (right && round.combo >= 2) { comboEl.classList.remove("bump"); void comboEl.offsetWidth; comboEl.classList.add("bump"); }
    optionBtns.forEach((b, i) => {
      b.disabled = true;
      const o = q.options[i];
      if (o.no === q.word.no) b.classList.add("is-answer");
      else if (o.no === w.no) b.classList.add("is-chosen");
    });
    sourceSlot.replaceChildren(sourceLine(q.word, { link: false }));
    // 화면 아래에 고정된 결과 판: 정답이면 초록(Q-07), 아니면 회색(Q-08). 빨강·흔들림·X 표시 없음
    const kind = right ? "ok" : "primary";  // 정답 판은 초록 버튼, 회색 판은 주색 버튼
    const panel = h("div", { class: `answer-panel ${right ? "ok" : "neutral"}`, role: "status", "aria-live": "polite" },
      h("div", { class: "answer-panel-inner" },
        h("p", { class: "answer-msg" },
          right ? h("span", { class: "msg-icon" }, icon("check", { stroke: 3 })) : null,
          h("span", {}, !right ? t("Q-08", { "단어": q.word.name })
            : round.combo >= CONFIG.QUIZ_COMBO_FROM ? t("Q-33", { p: gained, c: round.combo }) : t("Q-07"))),
        evidenceBox(q.word),
        h("div", { class: "bottom-actions" }, round.index + 1 < total
          ? button(btn("Q-10"), () => next(), { kind })
          : button(btn("Q-11"), () => finish(), { kind }))));
    section.classList.add("answered");   // 답을 고르면 영상을 줄여 보기·결과 판이 한 화면에
    answerArea.replaceChildren(panel);
    // 판이 가린 만큼 아래 여백을 줘서 위 내용(영상·보기)을 끝까지 볼 수 있게
    // (11/24) 판 아래로 페이지를 늘리지 않음(판이 정답·근거를 다 보여 주므로 가려진 보기를 보려고 스크롤할 필요 없음)
  }

  function skip() {                          // 영상을 못 불러온 문제: 점수·기록 없이 넘어감
    q.skipped = true;
    if (round.index + 1 < total) next(); else finish();
  }
  function next() { round.index++; rerender(el); }
  function finish() {
    round.done = true;
    playDone();
    if (round.review) { rerender(el); return; }   // 다시 풀기 판은 랭킹·최고 점수·판 수에 안 넣음
    if (round.practice) { if (round.stage !== "missed" && played(round)) recordQuizPractice(); rerender(el); return; }   // 게임 판: 판 수만(최고 점수·랭킹 없음). 틀린 단어 판은 판 수에도 안 넣음
    const prevBest = getState().best[round.stage];
    round.isBest = round.score > 0 && (prevBest === undefined || round.score > prevBest);
    if (played(round)) recordQuizRound(round.stage, round.score);
    rerender(el);
  }

  const onBack = () => confirmModal(t("Q-27"), btn("Q-28"), btn("Q-29"), () => { const to = homeOf(round); current = null; go(to); });
  section.append(
    h("div", { class: "quiz-top" },
      h("button", { class: "btn-back", onclick: onBack, "aria-label": btn("C-09") }, icon("back", { stroke: 2.4 }), h("span", { class: "sr-only" }, btn("C-09"))),
      h("div", { class: "bar bar-thick", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": total, "aria-valuenow": round.index + 1 },
        h("span", { style: { width: `${((round.index + 1) / total) * 100}%` } })),
      comboEl,
      scoreEl),
    h("p", { class: "sr-only" }, t("Q-04", { i: round.index + 1, n: total })),
    video,
    h("h2", { class: "question" }, t("Q-05")),
    optionsBox,
    answerArea);
  el.append(section);
}

// (11/28) 60초 챌린지 화면: 영상 → 2×2 보기 → 고르면 바로 다음 문제. 시간은 영상이 나오는 동안만 흐른다(느린 인터넷에 불리하지 않게)
function renderChallenge(el, round) {
  holdCelebrations(true);
  const q = round.items[round.index] || nextChallengeQuestion(round);
  const section = h("section", { class: "quiz-play challenge" });
  const timeEl = h("span", { class: "pill score" }, t("Q-41", { s: Math.ceil(round.timeLeft) }));
  const scoreEl = h("span", { class: "pill score" }, t("Q-06", { s: round.score }));
  const comboEl = h("span", { class: "pill combo", hidden: round.combo < 2 },
    icon("flame", { stroke: 1.8, fill: "currentColor" }), t("Q-32", { c: round.combo }));
  const barFill = h("span", { style: { width: `${(round.timeLeft / CONFIG.CHALLENGE_SECONDS) * 100}%` } });
  let live = false, locked = false, timer = null, last = 0;
  const optionBtns = q.options.map((w) => h("button", { class: "option", disabled: true, onclick: () => choose(w) }, w.name));
  const optionsBox = h("div", { class: "options loading-dim" }, optionBtns);
  const stop = () => { if (timer) { clearInterval(timer); timer = null; } };

  const video = dictVideo(q.word, {
    source: sourceLine(q.word, { hideHeadword: true }),
    onReady: () => { live = true; last = performance.now(); optionsBox.classList.remove("loading-dim"); optionBtns.forEach((b) => (b.disabled = false)); preloadVideo(round.bag[round.bag.length - 1]); },
    skip: () => { stop(); round.items.pop(); round.index = round.items.length; rerender(el); },
  });

  function tick() {
    if (!document.body.contains(section)) { stop(); return; }   // 다른 화면으로 나갔으면 멈춤
    const now = performance.now();
    if (live && !locked) round.timeLeft -= (now - last) / 1000;
    last = now;
    if (round.timeLeft <= 0) { round.timeLeft = 0; stop(); finish(); return; }
    timeEl.textContent = t("Q-41", { s: Math.ceil(round.timeLeft) });
    barFill.style.width = `${(round.timeLeft / CONFIG.CHALLENGE_SECONDS) * 100}%`;
  }

  function choose(w) {
    if (q.chosen !== null || round.timeLeft <= 0) return;
    q.chosen = w.no; locked = true;
    const right = w.no === q.word.no;
    if (right) {
      round.combo += 1; round.bestCombo = Math.max(round.bestCombo, round.combo);
      round.score += answerPoints(round.combo);
    } else round.combo = 0;
    recordQuizAnswer(q.word.no, right);
    haptic(right);
    scoreEl.textContent = t("Q-06", { s: round.score });
    comboEl.hidden = round.combo < 2; comboEl.lastChild.textContent = t("Q-32", { c: round.combo });
    optionBtns.forEach((b, i) => { b.disabled = true; const o = q.options[i]; if (o.no === q.word.no) b.classList.add("is-answer"); else if (o.no === w.no) b.classList.add("is-chosen"); });
    // 맞으면 짧게, 아니면 정답을 조금 더 보여 준 뒤 다음 문제(그동안 시간은 멈춤)
    setTimeout(() => { if (!document.body.contains(section)) return; stop(); round.index += 1; rerender(el); }, right ? 500 : 1100);
  }

  function finish() {
    round.done = true;
    playDone();
    const prevBest = getState().best[round.stage];
    round.items = round.items.filter((x) => x.chosen !== null);   // 안 푼 마지막 문제는 뺌
    round.isBest = round.score > 0 && (prevBest === undefined || round.score > prevBest);
    if (played(round)) recordQuizRound(round.stage, round.score);
    rerender(el);
  }

  const onBack = () => { confirmModal(t("Q-27"), btn("Q-28"), btn("Q-29"), () => { stop(); current = null; go("/challenge"); }); };
  section.append(
    h("div", { class: "quiz-top" },
      h("button", { class: "btn-back", onclick: onBack, "aria-label": btn("C-09") }, icon("back", { stroke: 2.4 }), h("span", { class: "sr-only" }, btn("C-09"))),
      h("div", { class: "bar bar-thick", role: "timer" }, barFill),
      comboEl, timeEl, scoreEl),
    video, optionsBox);
  el.append(section);
  timer = setInterval(tick, 100);
}

// ── (12/02) 새 게임 공통: 위 막대(뒤로·진행·연속·점수), 답 고르기 계산, 아래 결과 판 ──
function quizTop(round, total, onBack) {
  const scoreEl = h("span", { class: "pill score" }, t("Q-06", { s: round.score }));
  const comboEl = h("span", { class: "pill combo", hidden: round.combo < 2 },
    icon("flame", { stroke: 1.8, fill: "currentColor" }), t("Q-32", { c: round.combo }));
  const el = h("div", { class: "quiz-top" },
    h("button", { class: "btn-back", onclick: onBack, "aria-label": btn("C-09") }, icon("back", { stroke: 2.4 }), h("span", { class: "sr-only" }, btn("C-09"))),
    h("div", { class: "bar bar-thick", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": total, "aria-valuenow": round.index + 1 },
      h("span", { style: { width: `${((round.index + 1) / total) * 100}%` } })),
    comboEl, scoreEl);
  const update = () => {
    scoreEl.textContent = t("Q-06", { s: round.score });
    comboEl.hidden = round.combo < 2;
    comboEl.lastChild.textContent = t("Q-32", { c: round.combo });
  };
  return { el, update };
}
function scoreAnswer(round, q, chosenNo) {
  q.chosen = chosenNo;
  const right = chosenNo === keyOf(q.word);
  let gained = 0;
  if (right) {
    round.combo += 1;
    round.bestCombo = Math.max(round.bestCombo, round.combo);
    gained = answerPoints(round.combo);
    round.score += gained;
  } else round.combo = 0;
  if (q.word.no !== undefined) recordQuizAnswer(q.word.no, right);   // 맞든 틀리든 참여 기록은 같다(틀린 단어 모음만 바뀜)
  else recordOther();                                                 // 문장·지문자: 참여만
  haptic(right);
  return { right, gained };
}
function answerPanel(round, q, right, gained, total, next, finish, ...evidence) {
  const kind = right ? "ok" : "primary";
  return h("div", { class: `answer-panel ${right ? "ok" : "neutral"}`, role: "status", "aria-live": "polite" },
    h("div", { class: "answer-panel-inner" },
      h("p", { class: "answer-msg" },
        right ? h("span", { class: "msg-icon" }, icon("check", { stroke: 3 })) : null,
        h("span", {}, !right ? (q.word.real ? t("Q-75", { "문장": q.word.text }) : q.word.letter ? t("Q-76", { "글자": q.word.name }) : t("Q-08", { "단어": q.word.name }))
          : round.combo >= CONFIG.QUIZ_COMBO_FROM ? t("Q-33", { p: gained, c: round.combo }) : t("Q-07"))),
      evidence,
      h("div", { class: "bottom-actions" }, round.index + 1 < total
        ? button(btn("Q-10"), next, { kind })
        : button(btn("Q-11"), finish, { kind }))));
}
function endPractice(el, round) {
  round.done = true;
  playDone();
  // 판 수만(최고 점수·랭킹 없음). 틀린 단어 판은 일부 단어만이라 판 수에 안 넣음(11/24 '틀린 문제만 다시'와 같은 기준)
  if (!round.review && round.practice && round.stage !== "missed" && played(round)) recordQuizPractice();
  rerender(el);
}
// 다음 문제의 영상을 미리 받음(영상 고르기는 두 개)
function preloadQuestion(round) {
  const next = round.items[round.index + 1];
  if (next) (round.game === "reverse" ? next.options : [next.word]).forEach(preloadVideo);
}
const leaveRound = (round) => confirmModal(t("Q-27"), btn("Q-28"), btn("Q-29"), () => { const to = homeOf(round); current = null; go(to); });

// 설명 퀴즈: 사전 수형 설명(원문 그대로) → 단어 4개. 문제 중에는 표제어 없는 출처(C-19), 답을 고르면 표제어 출처(C-12)와 사전 영상
function renderDescQuestion(el, round) {
  holdCelebrations(true);
  const q = round.items[round.index], total = round.items.length;
  const section = h("section", { class: "quiz-play game-play-desc" });
  const top = quizTop(round, total, () => leaveRound(round));
  const sourceSlot = h("div", { class: "desc-source" }, sourceLine(q.word, { hideHeadword: true }));
  const answerArea = h("div", { class: "answer-area" });
  const optionBtns = q.options.map((w) => h("button", { class: "option", type: "button", onclick: () => choose(w) }, w.name));
  function choose(w) {
    if (q.chosen !== null) return;
    const { right, gained } = scoreAnswer(round, q, w.no);
    top.update();
    optionBtns.forEach((b, i) => {
      b.disabled = true;
      const o = q.options[i];
      if (o.no === q.word.no) b.classList.add("is-answer");
      else if (o.no === w.no) b.classList.add("is-chosen");
    });
    sourceSlot.replaceChildren(sourceLine(q.word, { link: false }));
    section.classList.add("answered");
    answerArea.replaceChildren(answerPanel(round, q, right, gained, total,
      () => { round.index++; rerender(el); }, () => endPractice(el, round), dictVideo(q.word, { source: h("span"), tools: false })));
  }
  section.append(top.el,
    h("p", { class: "sr-only" }, t("Q-04", { i: round.index + 1, n: total })),
    h("h2", { class: "question" }, t("Q-63")),
    h("blockquote", { class: "desc-card" }, h("span", { class: "quote-mark", "aria-hidden": "true" }, "“"), h("p", { class: "desc-text" }, q.word.handshape)),
    sourceSlot,
    h("div", { class: "options" }, optionBtns),
    answerArea);
  el.append(section);
  preloadVideo(q.word);         // 답을 고르면 나올 영상
}

// 영상 고르기: 단어 하나 → 사전 영상 2개(편집 없이 그대로) 중 고르기. 두 영상이 다 나오면 고를 수 있다.
// 문제 중에는 영상 아래 표제어를 보이지 않고(C-19), 답을 고르면 두 영상 아래 단어 이름과 정답 출처(C-12)를 보인다
function renderReverseQuestion(el, round) {
  holdCelebrations(true);
  const q = round.items[round.index], total = round.items.length;
  const section = h("section", { class: "quiz-play game-play-reverse" });
  const top = quizTop(round, total, () => leaveRound(round));
  const answerArea = h("div", { class: "answer-area" });
  const ready = new Set();       // 영상이 나온 카드(같은 영상이 다시 불려도 한 번만 셈)
  let skipped = false;
  const skip = () => {   // 영상을 못 불러온 문제: 점수·기록 없이 넘어감
    if (skipped || q.chosen !== null) return;
    skipped = true; q.skipped = true;
    if (round.index + 1 < total) { round.index++; rerender(el); } else endPractice(el, round);
  };
  const trouble = h("div", { class: "rev-trouble", role: "status" }, h("p", {}, t("Q-78")), button(btn("Q-30"), skip, { kind: "secondary" }));
  const names = [];
  const cards = q.options.map((w, i) => {
    const name = h("span", { class: "rev-name" }, t("Q-66", { n: i + 1 }));
    names.push(name);
    const v = dictVideo(w, { source: h("span"), tools: false, onError: () => { if (q.chosen !== null) return; cards[i].classList.remove("loading-dim"); answerArea.replaceChildren(trouble); },
      onReady: () => { ready.add(i); if (ready.size === q.options.length && q.chosen === null) { trouble.remove(); cards.forEach((c) => { c.classList.remove("loading-dim"); c.setAttribute("aria-disabled", "false"); }); preloadQuestion(round); } } });
    const card = h("div", { class: "rev-option loading-dim", role: "button", tabindex: "0", "aria-disabled": "true", "aria-label": t("Q-66", { n: i + 1 }) }, v, name);
    const pick = (ev) => {
      if (ev && ev.target && ev.target.closest && ev.target.closest("button")) return;   // 영상 칸 안 [다시 시도] 등은 고르기가 아님
      if (card.getAttribute("aria-disabled") === "true") return;
      choose(w);
    };
    card.addEventListener("click", pick);
    card.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); } });
    return card;
  });
  function choose(w) {
    if (q.chosen !== null) return;
    const { right, gained } = scoreAnswer(round, q, w.no);
    top.update();
    cards.forEach((c, i) => {
      c.setAttribute("aria-disabled", "true");
      const o = q.options[i];
      names[i].textContent = o.name;
      if (o.no === q.word.no) c.classList.add("is-answer");
      else if (o.no === w.no) c.classList.add("is-chosen");
    });
    section.classList.add("answered");
    answerArea.replaceChildren(answerPanel(round, q, right, gained, total,
      () => { round.index++; rerender(el); }, () => endPractice(el, round), sourceLine(q.word)));
  }
  section.append(top.el,
    h("p", { class: "sr-only" }, t("Q-04", { i: round.index + 1, n: total })),
    h("h2", { class: "question" }, t("Q-65", { "단어": q.word.name })),
    h("p", { class: "source rev-source" }, t("C-19")),   // 결과 판이 아래를 덮어도 보이게 영상 위에
    h("div", { class: "rev-grid" }, cards),
    answerArea);
  el.append(section);
}

// (12/22) 문장 퀴즈(사전 문장 영상 → 뜻)·지문자 퀴즈(사전 사진 → 글자). 정답은 사전에 적힌 그대로
function renderOtherQuestion(el, round) {
  holdCelebrations(true);
  const q = round.items[round.index], total = round.items.length, sent = round.game === "sent";
  const section = h("section", { class: `quiz-play game-play-${round.game}` });
  const top = quizTop(round, total, () => leaveRound(round));
  const answerArea = h("div", { class: "answer-area" });
  const optionBtns = q.options.map((w) => h("button", { class: "option", type: "button", disabled: sent, onclick: () => choose(w) }, w.name));
  const options = h("div", { class: `options ${sent ? "one-col loading-dim" : ""}` }, optionBtns);
  const next = () => { round.index++; rerender(el); };
  const skip = () => { q.skipped = true; if (round.index + 1 < total) next(); else endPractice(el, round); };
  const clue = sent
    ? dictVideo(q.word, { source: h("p", { class: "source" }, t("C-24")), label: t("V-01"), skip,
        onReady: () => { if (q.chosen === null) { options.classList.remove("loading-dim"); optionBtns.forEach((b) => (b.disabled = false)); } preloadQuestion(round); } })
    : h("div", { class: "letter-card" }, letterPhoto(q.word, skip), h("p", { class: "source" }, t("C-27")));
  function choose(w) {
    if (q.chosen !== null) return;
    const { right, gained } = scoreAnswer(round, q, keyOf(w));
    top.update();
    optionBtns.forEach((b, i) => {
      b.disabled = true;
      const o = q.options[i];
      if (keyOf(o) === keyOf(q.word)) b.classList.add("is-answer");
      else if (o === w) b.classList.add("is-chosen");
    });
    section.classList.add("answered");
    answerArea.replaceChildren(answerPanel(round, q, right, gained, total, next, () => endPractice(el, round),
      sent ? null : h("p", { class: "letter-shape" }, q.word.handshape), sourceLine(q.word)));
  }
  section.append(top.el,
    h("p", { class: "sr-only" }, t("Q-04", { i: round.index + 1, n: total })),
    clue, h("h2", { class: "question" }, t(sent ? "Q-73" : "Q-74")), options, answerArea);
  el.append(section);
}

// 지문자 사진 칸. 사진이 안 오면 [다시 시도]·[이 문제 건너뛰기]
function letterPhoto(word, skip) {
  const box = h("div", { class: "letter-photo" });
  const load = () => {
    const img = h("img", { src: word.photo, alt: "", referrerpolicy: "no-referrer" });
    const fail = () => { clearTimeout(late); if (img.isConnected) box.replaceChildren(h("p", {}, t("Q-77")), h("div", { class: "btn-row" }, button(btn("C-11"), load, { kind: "secondary" }), button(btn("Q-30"), skip, { kind: "secondary" }))); };
    const late = setTimeout(() => { if (!img.complete) fail(); }, CONFIG.VIDEO_SLOW_MS);
    img.addEventListener("load", () => clearTimeout(late), { once: true });
    img.addEventListener("error", fail, { once: true });
    box.replaceChildren(img);
  };
  load();
  return box;
}

// 정답 옆 근거 상자 Q-09: 사전 표제어·수형 설명(눌러서 펼침)·출처·[사전에서 보기]
function evidenceBox(w) {
  return h("div", { class: "evidence" },
    h("h3", {}, t("Q-09", { "단어": w.name })),
    h("p", { class: "ev-word" }, w.headword),
    h("details", { class: "shape-more" }, h("summary", {}, btn("L-12")), h("p", {}, w.handshape)),
    sourceLine(w));
}

function renderResult(el, round) {
  const c = correctCount(round);
  queueMicrotask(() => holdCelebrations(false));   // 결과 화면을 그린 뒤 모아 둔 축하를 보여 줌
  const kind = roundKind(round);
  const uploadBtn = round.review || round.practice || !round.score ? null :   // (11/25) 0점은 랭킹에 올리지 않음. 연습 판은 랭킹 없음
    button(btn("Q-15"), () => openNicknameSheet(round), { kind: "primary", disabled: !!round.uploadedAt });
  const missed = missedWords(round);
  const again = round.stage === "missed" && !practicePool("missed").length ? null   // 틀린 단어를 다 맞혀 목록이 비면 [한 판 더] 없음
    : button(btn(round.challenge ? "Q-46" : "Q-16"), () => startQuiz(round.stage), { kind: "secondary" });
  const reviewBtn = missed.length ? button(btn("Q-35"), () => startReview(round), { kind: "secondary" }) : null;
  const acts = [uploadBtn, reviewBtn, again, button(btn(kind === "challenge" ? "Q-59" : kind === "practice" ? "Q-58" : "Q-17"), () => { const to = homeOf(round); current = null; go(to); }, { kind: "secondary" })].filter(Boolean);
  acts[0].classList.replace("btn-secondary", "btn-primary");      // 맨 앞 버튼 하나만 진하게
  const isRight = (q) => q.chosen === keyOf(q.word), long = round.game === "sent";
  const open = (q) => go(q.word.real ? `/talk/real/${q.word.id}` : q.word.letter ? "/talk/name?t=letters" : `/word/${q.word.no}`);
  el.append(h("section", { class: `fit quiz-result ${round.challenge ? "is-challenge" : ""}` },
    header(kind === "challenge" ? t("C-22") : t("Q-01"), { onBack: () => { current = null; go(homeOf(round)); } }),
    h("div", { class: `result-card ${round.isBest ? "is-best" : ""}` },
      h("h2", {}, round.review ? t("Q-36") : round.challenge ? t("Q-42") : t("Q-12")),
      h("p", { class: "result-score" }, round.review ? t("Q-37", { n: round.items.length, c }) : round.challenge || round.practice ? t("Q-43", { n: round.items.length, c, s: round.score }) : t("Q-13", { c, s: round.score })),
      h("span", { class: "result-dots", "aria-hidden": "true" }, round.items.map((q) => h("i", { class: isRight(q) ? "on" : "" }))),
      round.bestCombo >= 2 ? h("p", {}, t("Q-34", { c: round.bestCombo })) : null,
      round.isBest ? h("p", {}, h("span", { class: "pill pill-gold" }, t("Q-14"))) : null),
    h("ul", { class: long ? "rows result-words" : "say-row result-words" }, round.items.map((q) => h("li", {},
      h("button", { class: long ? "row" : `say-pill ${isRight(q) ? "right" : ""}`, type: "button", onclick: () => open(q) },
        isRight(q) ? icon("check", { stroke: 3.2 }) : null, long ? h("span", { class: "row-text" }, h("strong", {}, q.word.name)) : q.word.name,
        isRight(q) ? h("span", { class: "sr-only" }, "정답") : q.skipped ? h("small", { class: "muted" }, t("Q-31")) : null)))),
    isOther(round.game) ? null : h("p", { class: "muted small" }, t("Q-18")),
    h("div", { class: "bottom-actions result-acts" }, acts)));
}

// ── S7 별명 입력(아래에서 올라오는 창) ──
function openNicknameSheet(round) {
  const input = h("input", { type: "text", class: "nick-input", placeholder: t("Q-20"),
    value: getState().lastName || "", autocomplete: "off", "aria-label": t("Q-19") });
  const ok = button(btn("Q-22"), submit, { kind: "primary" });
  const valid = () => { const n = charLen(input.value.trim()); return n >= 1 && n <= CONFIG.NICKNAME_MAX; };
  const counter = h("p", { class: "nick-count muted small", "aria-live": "polite" });
  const sync = () => {   // (11/25) 몇 자인지 보여 줘서 8자를 넘으면 왜 안 눌리는지 알게
    ok.disabled = !valid();
    const n = charLen(input.value.trim());
    counter.textContent = t("Q-38", { k: n, max: CONFIG.NICKNAME_MAX });
    counter.classList.toggle("over", n > CONFIG.NICKNAME_MAX);
  };
  input.addEventListener("input", sync);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && valid()) submit(); });
  sync();
  const m = openModal(h("div", { class: "nick-sheet" },
    h("h2", {}, t("Q-19")),
    input,
    counter,
    h("p", { class: "muted small" }, t("Q-21")),
    h("div", { class: "btn-col" }, ok, button(btn("Q-23"), () => m.close(), { kind: "secondary" }))), { sheet: true });

  function submit() {
    if (!valid() || round.uploadedAt) return;
    round.uploadedAt = addRanking({ name: input.value.trim(), score: round.score, stage: round.stage });
    m.close();
    go(`/challenge?hl=${round.uploadedAt}`);
  }
}

// ── S8 랭킹(이 기기): (12/02) 챌린지 탭으로 옮김. 예전 주소 #/ranking 도 같은 화면 ──
export function renderRanking(el, ctx) { renderChallengeHome(el, ctx); }

// 같은 주소 안에서 문제·결과를 다시 그림
function rerender(el) {
  el.replaceChildren();
  renderQuizPlay(el, { stage: current.stage });
  window.scrollTo(0, 0);
}
