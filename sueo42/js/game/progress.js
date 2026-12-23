// [게임 계산] 단계·레벨·연속 학습·배지를 저장된 기록에서 계산한다(game.md). 맞고 틀림은 보지 않고 횟수·날짜만 센다.
// (11/19 게임 요소 늘림) 오늘의 목표(하루 레벨 점수 10)·단어 별(해 본 횟수 1·3·5번)·배지 5개 더. 모두 참여 기준.
import { CONFIG } from "../../config.js";
import { addDays } from "../util.js";
import { SENTENCES } from "../data/sentences.js";
import { SCENES } from "../data/scenes.js";

// 배지 8개(순서 = copy.md B-01~B-08)
export const BADGES = [
  { id: "first",   copy: "B-01" },                    // 처음 학습
  { id: "camera",  copy: "B-02" },                    // 직접 해보기 기록 1번
  { id: "choice5", copy: "B-03", goal: 5 },           // 결과 화면 세 버튼 5번(labTries)
  { id: "stage",   copy: "B-04", goal: 6 },           // 아무 단계 6/6
  { id: "streak3", copy: "B-05" },
  { id: "lab10",   copy: "B-06", goal: 10 },          // 직접 해보기 기록 10번
  { id: "streak7", copy: "B-07" },
  { id: "all42",   copy: "B-08", goal: 42 },          // 해 본 단어 42개
  // (11/19) 참여 기준 배지 5개 더
  { id: "goal1",   copy: "B-10" },                    // 오늘의 목표 처음 채움
  { id: "quiz10",  copy: "B-12", goal: 10 },          // 뜻 맞히기 10판(점수와 상관없이 끝낸 판)
  { id: "star3",   copy: "B-13" },                    // 한 단어를 5번 해서 별 3개
  { id: "goal7",   copy: "B-11", goal: 7 },           // 오늘의 목표를 채운 날 7일(이어지지 않아도 됨)
  { id: "streak14", copy: "B-14" },                   // 14일 연속
  // (11/27) 문장 만들기 참여 배지(끝까지 만든 것만 봄, AI 순위·기회 쓴 수는 안 봄)
  { id: "sent1",   copy: "B-15" },                    // 문장 하나 끝까지 만들기
  { id: "final7",  copy: "B-16", goal: 7 },           // 단계 마무리 문장 7개 모두
  // (12/22) 대화 참여 배지(끝까지 이어 간 것만 봄, AI 순위·무엇을 골랐는지는 안 봄)
  { id: "talk1",   copy: "B-17" },                    // 상황 대화 하나 끝까지
  { id: "pair1",   copy: "B-20" },                    // 둘이서 맞히기 한 판
  { id: "talk7",   copy: "B-18", goal: 7 },           // 단계 마무리 대화 7개 모두
  { id: "talkall", copy: "B-19", goal: SCENES.length }, // 상황 대화 모두
];
const FINAL_IDS = SENTENCES.filter((x) => x.stage).map((x) => String(x.id));
export const sentencesDone = (state) => Object.keys(state.sentences || {}).length;
export const finalsDone = (state) => FINAL_IDS.filter((id) => state.sentences && state.sentences[id]).length;

const STAGE_SCENES = SCENES.filter((x) => x.stage).map((x) => x.id);
export const sceneDone = (state, id) => !!(state.scenes && state.scenes[id]);
export const scenesDone = (state) => SCENES.filter((x) => sceneDone(state, x.id)).length;
export const stageScenesDone = (state) => STAGE_SCENES.filter((id) => sceneDone(state, id)).length;

export function emptyState() {
  return {
    version: 1,
    words: {},          // { "번호": { quiz, lab, talk? } } — talk: 대화에서 눌러서 고른 대답·둘이서 맞히기에서 보여 준 횟수(12/22)
    labTries: 0,        // 결과 화면 세 버튼 누른 총횟수(배지 3)
    quizRounds: 0,
    days: [],           // 학습한 날 YYYY-MM-DD
    badges: {},         // { 배지id: 받은 날 }
    badgeStage: null,   // 배지 4 를 받게 한 단계 번호(B-04 문구의 {n})
    best: {},           // { 단계: 이 기기 최고 점수 } (S4 단계 카드 copy.js "S4-최고", S6 Q-14 판단)
    ranking: [],        // [{ name, score, stage, date, at }]
    lastName: "",
    cameraIntroSeen: false,
    scenes: {},         // (12/22) 끝까지 한 상황 대화 { 대화 id: 처음 끝낸 날 } — 참여 기록
    pairs: 0,           // (12/22) 둘이서 맞히기를 끝까지 한 판 수
    others: 0,          // (12/22) 문장 퀴즈·지문자 퀴즈에서 푼 문제 수(42개 단어가 아니라 따로 셈)
    sentences: {},      // (11/27) 끝까지 만든 문장 { 문장 id: 처음 끝낸 날 } — 참여 기록(맞고 틀림 아님)
    aiChecks: [],       // (11/25) 직접 해보기에서 사람이 AI 추정을 확인한 기록 [{ ai: AI ①번 단어 번호, me: 사람이 고른 단어 번호 }] 최근 200개
    daily: {},          // (11/19) { YYYY-MM-DD: 그날 레벨 점수 } — 오늘의 목표
    review: {},         // (12/23) 단어마다 다음에 다시 볼 날 { 번호: { box: 0~5, due: YYYY-MM-DD } } — 뜻 문제로만 움직임(카메라 결과는 안 봄, 점수로 보여 주지 않음)
    missed: {},         // (12/02) 뜻 맞히기에서 고른 답이 정답과 달랐던 단어 { 번호: 1 } — 다시 맞히면 빠짐. 뜻 맞히기 '틀린 단어 다시 풀기'에만 씀(레벨·배지·목표에는 안 씀)
  };
}

// ── (12/23) 잊을 때쯤 다시 보기: 뜻을 맞히면 다음 날 → 3일 → 7일 → … 로 늘고, 다른 답을 고르면 다음 날 다시 ──
export function scheduleReview(state, no, right, today) {
  if (!state.review || typeof state.review !== "object") state.review = {};
  const k = String(no), cur = state.review[k], last = CONFIG.REVIEW_DAYS.length - 1;
  if (right && cur && cur.due > today) return;       // 아직 날이 안 됐는데 또 맞힌 것은 날을 늘리지 않음(하루에 여러 번 해도 그대로)
  const box = right ? Math.min(cur ? cur.box + 1 : 0, last) : 0;
  state.review[k] = { box, due: addDays(today, CONFIG.REVIEW_DAYS[box]) };
}
// 다시 볼 때가 된 단어(해 본 단어만). 오래된 것부터. 뜻 문제를 푼 적 없는 단어(카메라로만 해 본 것·예전 기록)는 지금 볼 것으로 친다
export function dueWords(state, words, today) {
  const at = (w) => ((state.review || {})[String(w.no)] || {}).due || "";
  return words.filter((w) => isTried(state, w.no) && at(w) <= today).sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : a.no - b.no));
}

// ── (11/19) 오늘의 목표 · 단어 별 ──
export const dailyPoints = (state, day) => (state.daily && state.daily[day]) || 0;
export const goalDone = (state, day) => dailyPoints(state, day) >= CONFIG.DAILY_GOAL;
export const goalDays = (state) => Object.keys(state.daily || {}).filter((d) => goalDone(state, d)).length;
const sumOf = (c) => (c.quiz || 0) + (c.lab || 0) + (c.talk || 0);
export const wordTries = (state, no) => sumOf(wc(state, no));
export function wordStars(state, no) {
  const n = wordTries(state, no);
  return CONFIG.STAR_STEPS.filter((k) => n >= k).length;
}
export function maxTries(state) {
  let m = 0;
  for (const c of Object.values(state.words)) m = Math.max(m, sumOf(c));
  return m;
}

const wc = (state, no) => state.words[String(no)] || { quiz: 0, lab: 0 };
export const isTried = (state, no) => sumOf(wc(state, no)) > 0;

export function triedCount(state, words) {
  return words.filter((w) => isTried(state, w.no)).length;
}

export function stageTried(state, words, stage) {
  return words.filter((w) => w.stage === stage && isTried(state, w.no)).length;
}

export function stageDone(state, words, stage) {
  const ws = words.filter((w) => w.stage === stage);
  return ws.length > 0 && ws.every((w) => isTried(state, w.no));
}

// 이어서 할 단계: 단계 1부터 해 본 단어가 6개 미만인 첫 단계, 모두 다 했으면 1
export function continueStage(state, words) {
  const stages = [...new Set(words.map((w) => w.stage))].sort((a, b) => a - b);
  return stages.find((s) => !stageDone(state, words, s)) ?? stages[0] ?? 1;
}

export function totals(state) {
  let quiz = 0, lab = 0, talk = 0;
  for (const c of Object.values(state.words)) { quiz += c.quiz || 0; lab += c.lab || 0; talk += c.talk || 0; }
  return { quiz, lab, talk };
}

// 레벨 점수 = (뜻 맞히기 문제 수 + 눌러서 고른 대답 + 문장·지문자 문제 수) × 1 + 직접 해보기 기록 수 × 2
export function levelScore(state) {
  const { quiz, lab, talk } = totals(state);
  return (quiz + talk + (state.others || 0)) * CONFIG.LEVEL_QUIZ_POINTS + lab * CONFIG.LEVEL_LAB_POINTS;
}

// { level, toNext(다음 레벨까지 남은 횟수, 최고면 null), ratio(막대 0~1) }
export function levelInfo(state) {
  const pts = levelScore(state);
  const T = CONFIG.LEVEL_THRESHOLDS;
  let level = 1;
  for (let i = 0; i < T.length; i++) if (pts >= T[i]) level = i + 1;
  if (level >= T.length) return { level, toNext: null, ratio: 1 };
  const lo = T[level - 1], hi = T[level];
  return { level, toNext: hi - pts, ratio: (pts - lo) / (hi - lo) };
}

// 연속 학습: 오늘부터 거꾸로, 오늘 아직 안 했으면 어제부터
export function streak(state, today) {
  const set = new Set(state.days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export const learnedToday = (state, today) => state.days.includes(today);

// 최근 7일(오래된 날 → 오늘): [{ date, done }]
export function last7(state, today) {
  const set = new Set(state.days);
  return Array.from({ length: 7 }, (_, i) => { const date = addDays(today, i - 6); return { date, done: set.has(date) }; });
}

// 배지 진행 { k, n } — 횟수 배지만(B-09). 나머지는 null
export function badgeProgress(id, state, words) {
  switch (id) {
    case "choice5": return { k: Math.min(state.labTries, 5), n: 5 };
    case "lab10": return { k: Math.min(totals(state).lab, 10), n: 10 };
    case "stage": {
      const stages = [...new Set(words.map((w) => w.stage))];
      return { k: Math.max(0, ...stages.map((s) => stageTried(state, words, s))), n: 6 };
    }
    case "all42": return { k: triedCount(state, words), n: words.length };
    case "quiz10": return { k: Math.min(state.quizRounds, 10), n: 10 };
    case "final7": return { k: finalsDone(state), n: FINAL_IDS.length };
    case "talk7": return { k: stageScenesDone(state), n: STAGE_SCENES.length };
    case "talkall": return { k: scenesDone(state), n: SCENES.length };
    case "goal7": return { k: Math.min(goalDays(state), 7), n: 7 };
    case "star3": { const top = CONFIG.STAR_STEPS[CONFIG.STAR_STEPS.length - 1]; return { k: Math.min(maxTries(state), top), n: top }; }
    default: return null;
  }
}

// 지금 기록으로 받을 자격이 있는 배지 id 목록
export function earnedBadgeIds(state, words, today) {
  const { lab } = totals(state);
  const st = streak(state, today);
  const stages = [...new Set(words.map((w) => w.stage))];
  const ok = {
    first: state.days.length > 0,
    camera: lab >= 1,
    choice5: state.labTries >= 5,
    stage: stages.some((s) => stageDone(state, words, s)),
    streak3: st >= 3,
    lab10: lab >= 10,
    streak7: st >= 7,
    all42: words.length > 0 && triedCount(state, words) >= words.length,
    goal1: goalDays(state) >= 1,
    quiz10: state.quizRounds >= 10,
    star3: maxTries(state) >= CONFIG.STAR_STEPS[CONFIG.STAR_STEPS.length - 1],
    goal7: goalDays(state) >= 7,
    streak14: st >= 14,
    sent1: sentencesDone(state) >= 1,
    final7: FINAL_IDS.length > 0 && finalsDone(state) >= FINAL_IDS.length,
    talk1: scenesDone(state) >= 1,
    pair1: (state.pairs || 0) >= 1,
    talk7: stageScenesDone(state) >= STAGE_SCENES.length,
    talkall: scenesDone(state) >= SCENES.length,
  };
  return BADGES.map((b) => b.id).filter((id) => ok[id]);
}

// 기록 하나를 적용하고 생긴 일을 돌려준다. mutate(state) 가 기록을 바꾼다.
// 돌려주는 events: [{type:"day", streak}, {type:"goal"}, {type:"level", level}, {type:"stage", stage}, {type:"badge", id}]
export function applyRecord(state, words, today, mutate, { learning = true } = {}) {
  const before = {
    today: learnedToday(state, today),
    level: levelInfo(state).level,
    done: new Set([...new Set(words.map((w) => w.stage))].filter((s) => stageDone(state, words, s))),
    pts: levelScore(state),
    goal: goalDone(state, today),
  };
  mutate(state, today);
  if (learning && !state.days.includes(today)) state.days.push(today);
  state.days.sort();
  // 오늘의 목표: 이번 기록으로 늘어난 레벨 점수만큼 오늘 칸에 더함. 60일 넘은 칸은 지움
  const gained = levelScore(state) - before.pts;
  if (gained > 0) {
    state.daily = state.daily || {};
    state.daily[today] = dailyPoints(state, today) + gained;
    const old = addDays(today, -60);
    for (const d of Object.keys(state.daily)) if (d < old) delete state.daily[d];
  }

  const events = [];
  if (!before.today && learnedToday(state, today)) events.push({ type: "day", streak: streak(state, today) });
  if (!before.goal && goalDone(state, today)) events.push({ type: "goal" });
  const lv = levelInfo(state).level;
  if (lv > before.level) events.push({ type: "level", level: lv });
  const newDone = [...new Set(words.map((w) => w.stage))].sort((a, b) => a - b)
    .filter((s) => !before.done.has(s) && stageDone(state, words, s));
  for (const s of newDone) events.push({ type: "stage", stage: s });
  for (const id of earnedBadgeIds(state, words, today)) {
    if (state.badges[id]) continue;
    state.badges[id] = today;
    if (id === "stage") state.badgeStage = newDone[0] ?? before.done.values().next().value ?? null;
    events.push({ type: "badge", id });
  }
  return events;
}

// 기록 종류별 바꾸는 함수(game.md 1절 표)
const bump = (state, no, key) => {
  const k = String(no);
  const c = state.words[k] || { quiz: 0, lab: 0 };
  c[key] = (c[key] || 0) + 1;
  state.words[k] = c;
};
export const RECORD = {
  quizAnswer: (no, right) => (s, today) => {                     // 보기 하나 고름(정답이든 아니든 quiz +1)
    bump(s, no, "quiz");
    if (right === undefined) return;
    if (today) scheduleReview(s, no, right, today);
    if (!s.missed || typeof s.missed !== "object") s.missed = {};
    if (right) delete s.missed[String(no)]; else s.missed[String(no)] = 1;   // 틀린 단어 모음(뜻 맞히기 안에서만 씀)
  },
  quizPractice: () => (s) => { s.quizRounds += 1; },            // (12/02) 설명 보고 맞히기·거꾸로 맞히기 판 끝: 판 수만(최고 점수·랭킹 없음)
  quizRound: (stage, score) => (s) => {                         // 한 판 끝
    s.quizRounds += 1;
    if (!(stage in s.best) || score > s.best[stage]) s.best[stage] = score;
  },
  labChoice: (no) => (s) => { bump(s, no, "lab"); s.labTries += 1; }, // [맞아요]·[다른 동작이었어요]→고름
  labRetry: () => (s) => { s.labTries += 1; },                  // [다시 해보기]
  talkPick: (no) => (s) => { bump(s, no, "talk"); },             // (12/22) 대화에서 눌러서 고른 대답 · 둘이서 맞히기에서 보여 준 단어
  sceneDone: (id, day) => (s) => {                               // (12/22) 상황 대화를 끝까지 한 날(처음 한 번만)
    if (!s.scenes || typeof s.scenes !== "object") s.scenes = {};
    if (!s.scenes[id]) s.scenes[id] = day;
  },
  pairDone: () => (s) => { s.pairs = (s.pairs || 0) + 1; },
  other: () => (s) => { s.others = (s.others || 0) + 1; },
};

// 랭킹: 점수 높은 순, 동점은 먼저 올린 것(at 작은 것) 위, 상위 N개
// (12/02) 60초 챌린지 점수와 단계 한 판 점수는 따로 상위 N개씩 남긴다(챌린지는 문제 수 제한이 없어 점수가 커서, 한 줄로 자르면 단계 기록이 밀려남)
export function sortRanking(list) {
  const by = (a, b) => b.score - a.score || a.at - b.at;
  const isCh = (r) => r.stage === CONFIG.CHALLENGE_STAGE;
  const ch = list.filter(isCh).sort(by).slice(0, CONFIG.RANKING_SIZE);
  const st = list.filter((r) => !isCh(r)).sort(by).slice(0, CONFIG.RANKING_SIZE);
  return [...st, ...ch].sort(by);
}
