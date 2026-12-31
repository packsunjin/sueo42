// [기록 저장] 이 기기 localStorage(키 sueo42-v1)에 기록을 읽고 쓴다. 읽기 실패·형식이 다르면 빈 기록, 쓰기 실패면 이번 창 메모리에만(E-11).
import { keepRecords } from "./native.js";      // (12/31) 설치한 앱에서만 일함
import { CONFIG } from "../config.js";
import { emptyState, applyRecord, RECORD, sortRanking, BADGES } from "./game/progress.js";
import { allWords } from "./data/words.js";
import { SCENES } from "./data/scenes.js";
import { localDate } from "./util.js";

let state = emptyState();
let memoryOnly = false;          // 저장이 안 되는 브라우저(시크릿 모드 등)
let storageWarned = false;       // E-11 을 이번 창에서 이미 띄웠는지
const listeners = new Set();     // 기록이 바뀌면 부름(상태 줄 갱신 등)
let eventSink = () => {};        // 토스트로 보낼 곳(main.js 가 정함)
let warnSink = () => {};         // E-11 띄울 곳

function storage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

// ── 저장값 거르기 도구 ──
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const count = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);       // 0 이상 정수만
const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isNoKey = (k) => /^[1-9]\d{0,3}$/.test(k);                              // 단어 번호·단계 번호 열쇠("__proto__" 같은 것 막음)
const AI_CHECK_MAX = 200;   // AI 확인 기록은 최근 200번만
const BADGE_IDS = new Set(BADGES.map((b) => b.id));
const SCENE_IDS = new Set(SCENES.map((x) => x.id));

function cleanRankRow(r) {
  if (!isObj(r)) return null;
  const name = typeof r.name === "string" ? r.name.trim() : "";
  if (!name || !Number.isFinite(r.score) || !Number.isFinite(r.stage) || !Number.isFinite(r.at)) return null;
  return { name: [...name].slice(0, CONFIG.NICKNAME_MAX).join(""), score: r.score, stage: r.stage,
    date: isDay(r.date) ? r.date : "", at: r.at };
}

// 저장된 값이 game.md 모양인지 칸마다(안쪽 항목까지) 확인한다. 알 수 없는 값은 버리고 기본값으로 채운다.
// 어떤 값이 들어 있어도 던지지 않는다. version 이 1 이 아니거나 객체가 아니면 null(→ 빈 기록).
export function normalize(raw) {
  if (!isObj(raw) || raw.version !== 1) return null;
  const s = emptyState();
  if (isObj(raw.words)) {
    for (const [k, c] of Object.entries(raw.words)) {
      if (!isNoKey(k) || !isObj(c)) continue;
      const quiz = count(c.quiz), lab = count(c.lab), talk = count(c.talk);
      if (quiz + lab + talk > 0) s.words[k] = talk ? { quiz, lab, talk } : { quiz, lab };
    }
  }
  if (Array.isArray(raw.days)) s.days = [...new Set(raw.days.filter(isDay))].sort();
  if (isObj(raw.badges)) {
    for (const [k, d] of Object.entries(raw.badges)) if (BADGE_IDS.has(k) && isDay(d)) s.badges[k] = d;
  }
  if (Number.isInteger(raw.badgeStage) && raw.badgeStage > 0) s.badgeStage = raw.badgeStage;
  if (isObj(raw.best)) {
    for (const [k, v] of Object.entries(raw.best)) if (isNoKey(k) && Number.isFinite(v) && v >= 0) s.best[k] = v;
  }
  if (isObj(raw.missed)) {   // (12/02) 틀린 단어 모음: 단어 번호 열쇠·값 1만
    for (const [k, v] of Object.entries(raw.missed)) if (isNoKey(k) && v === 1) s.missed[k] = 1;
  }
  if (isObj(raw.review)) {   // (12/23) 다시 볼 날
    for (const [k, v] of Object.entries(raw.review)) if (isNoKey(k) && isObj(v) && Number.isInteger(v.box) && v.box >= 0 && v.box < CONFIG.REVIEW_DAYS.length && isDay(v.due)) s.review[k] = { box: v.box, due: v.due };
  }
  if (Array.isArray(raw.ranking)) s.ranking = sortRanking(raw.ranking.map(cleanRankRow).filter(Boolean));
  if (typeof raw.lastName === "string") s.lastName = [...raw.lastName].slice(0, CONFIG.NICKNAME_MAX).join("");
  s.cameraIntroSeen = raw.cameraIntroSeen === true;
  s.labTries = count(raw.labTries);
  s.quizRounds = count(raw.quizRounds);
  if (Array.isArray(raw.aiChecks)) {   // (11/25) AI 확인 기록
    s.aiChecks = raw.aiChecks.filter((r) => isObj(r) && isNoKey(String(r.ai)) && isNoKey(String(r.me)))
      .map((r) => ({ ai: Number(r.ai), me: Number(r.me) })).slice(-AI_CHECK_MAX);
  }
  if (isObj(raw.sentences)) {   // (11/27) 끝까지 만든 문장
    for (const [k, d] of Object.entries(raw.sentences)) if (/^\d{1,3}$/.test(k) && isDay(d)) s.sentences[k] = d;
  }
  if (isObj(raw.scenes)) {   // (12/22) 끝까지 한 상황 대화
    for (const [k, d] of Object.entries(raw.scenes)) if (SCENE_IDS.has(k) && isDay(d)) s.scenes[k] = d;
  }
  s.pairs = count(raw.pairs);
  s.others = count(raw.others);
  if (isObj(raw.daily)) {   // (11/19) 오늘의 목표
    for (const [k, v] of Object.entries(raw.daily)) if (isDay(k) && Number.isFinite(v) && v > 0) s.daily[k] = Math.floor(v);
  }
  return s;
}

// 앱 시작 때 한 번. 돌려주는 값: 저장을 쓸 수 있는지
export function initStore() {
  const ls = storage();
  try {
    const txt = ls ? ls.getItem(CONFIG.STORAGE_KEY) : null;
    state = (txt && normalize(JSON.parse(txt))) || emptyState();
  } catch {
    state = emptyState();
  }
  try {
    if (!ls) throw new Error("no storage");
    const k = CONFIG.STORAGE_KEY + "-test";
    ls.setItem(k, "1"); ls.removeItem(k);
    memoryOnly = false;
  } catch {
    memoryOnly = true;
  }
  return !memoryOnly;
}

function save() {
  if (!memoryOnly) {
    try { storage().setItem(CONFIG.STORAGE_KEY, JSON.stringify(state)); }
    catch { memoryOnly = true; }
  }
  keepRecords();
  if (memoryOnly && !storageWarned) { storageWarned = true; warnSink(); }
  listeners.forEach((f) => f(state));
}

export const getState = () => state;
export const isMemoryOnly = () => memoryOnly;
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const setEventSink = (f) => { eventSink = f; };
export const setStorageWarn = (f) => { warnSink = f; };
export const markStorageWarned = () => { storageWarned = true; };

// 기록 하나 적용 → 저장 → 생긴 일 보내기. from: "quiz" | "lab" (직접 해보기에서 생긴 일은 축하 화면 없이 토스트만 — main.js)
function record(mutate, opts = {}) {
  const { from = "quiz", ...rest } = opts;
  const events = applyRecord(state, allWords(), localDate(), mutate, rest);
  save();
  if (events.length) eventSink(events, { from });
  return events;
}

export const recordQuizAnswer = (no, right) => record(RECORD.quizAnswer(no, right));
export const recordQuizPractice = () => record(RECORD.quizPractice());
export const recordQuizRound = (stage, score) => record(RECORD.quizRound(stage, score));
// (11/25) aiNo: AI 가 ①로 본 단어. 사람이 고른 단어(no)와 함께 'AI 확인 기록'에 남긴다(사람이 AI 를 확인한 기록 — 사람 점수 아님)
export const recordLabChoice = (no, aiNo) => {
  if (Number.isInteger(aiNo) && Number.isInteger(no)) {
    if (!Array.isArray(state.aiChecks)) state.aiChecks = [];
    state.aiChecks.push({ ai: aiNo, me: no });
    if (state.aiChecks.length > AI_CHECK_MAX) state.aiChecks.splice(0, state.aiChecks.length - AI_CHECK_MAX);
  }
  return record(RECORD.labChoice(no), { from: "lab" });   // 1-6 에서 씀
};
// (11/27) 문장을 끝까지 만든 날(처음 한 번만). 점수 아님. 배지(B-15·B-16)를 위해 record 로 적용
export const recordSentenceDone = (id) => record((st) => {
  if (!isObj(st.sentences)) st.sentences = {};
  if (!st.sentences[id]) st.sentences[id] = localDate();
}, { from: "lab" });
export const recordLabRetry = () => record(RECORD.labRetry(), { from: "lab" });        // 1-6 에서 씀

// (12/22) 대화: 눌러서 고른 대답 / 끝까지 한 대화 / 둘이서 맞히기 한 판. 생긴 일은 토스트로만(직접 해보기와 같은 기준)
export const recordTalkPick = (no) => record(RECORD.talkPick(no), { from: "lab" });
export const recordSceneDone = (id) => record(RECORD.sceneDone(id, localDate()), { from: "lab" });
export const recordPairDone = () => record(RECORD.pairDone(), { from: "lab" });
export const recordOther = () => record(RECORD.other());   // 문장·지문자 퀴즈 한 문제

// 랭킹에 올리기(학습 기록이 아니므로 학습한 날에 넣지 않음). 돌려주는 값: 올린 줄의 at
export function addRanking({ name, score, stage }) {
  const at = Date.now();
  state.ranking = sortRanking([...state.ranking, { name, score, stage, date: localDate(), at }]);
  state.lastName = name;
  save();
  return at;
}

export function setCameraIntroSeen() { state.cameraIntroSeen = true; save(); } // 1-6 에서 씀

// 기록 지우기(S18)
export function clearAll() {
  state = emptyState();
  const ls = storage();
  try { ls && ls.removeItem(CONFIG.STORAGE_KEY); } catch { /* 메모리만 지움 */ }
  keepRecords();
  listeners.forEach((f) => f(state));
}
