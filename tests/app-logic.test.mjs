// [앱 로직 시험] 브라우저 없이 Node 로 저장(store)·게임 계산(progress)·뜻 맞히기 문제(quiz)·검색(words)·시험용 순위(model)를 불러 흐름대로 돌려 본다.
// 실행: node --experimental-default-type=module tests/app-logic.test.mjs   (Node 20, 내장 모듈만)
// 화면 그리기(DOM)·카메라는 여기서 보지 않는다 — 브라우저에서 따로 확인.
import fs from "fs";
import os from "os";
import path from "path";
import assert from "assert/strict";
import { fileURLToPath, pathToFileURL } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP = path.join(ROOT, "sueo42");
const imp = (p) => import(pathToFileURL(path.join(APP, p)).href);

// ── 가짜 localStorage(브라우저 대신) ──
class FakeStorage {
  constructor(init = {}, { failWrite = false, failRead = false } = {}) { this.m = new Map(Object.entries(init)); this.failWrite = failWrite; this.failRead = failRead; }
  getItem(k) { if (this.failRead) throw new Error("read blocked"); return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.failWrite) throw new Error("QuotaExceededError"); this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
globalThis.localStorage = new FakeStorage();

const { CONFIG } = await imp("config.js");
const W = await imp("js/data/words.js");
const P = await imp("js/game/progress.js");
const S = await imp("js/store.js");
const Q = await imp("js/screens/quiz.js");
const M = await imp("js/ai/model.js");
const { t, COPY, BADGE_COPY } = await imp("js/copy.js");
const { localDate } = await imp("js/util.js");

let pass = 0, fail = 0;
async function check(name, fn) {
  try { await fn(); pass++; console.log("통과 ", name); }
  catch (e) { fail++; console.log("실패 ", name, "\n      ", e && e.message); }
}

// 단어: 실제 data/words.csv
const words = W.wordsFromCSV(fs.readFileSync(path.join(APP, "data/words.csv"), "utf8"));
W.setWords(words);
const today = localDate();
const KEY = CONFIG.STORAGE_KEY;

// 화면들이 기록으로 하는 계산을 한 번씩 다 해 본다(던지면 실패)
function exerciseScreens(s) {
  P.levelInfo(s); P.streak(s, today); P.last7(s, today); P.totals(s); P.triedCount(s, words);
  P.continueStage(s, words); P.learnedToday(s, today); P.earnedBadgeIds(s, words, today);
  for (const b of P.BADGES) P.badgeProgress(b.id, s, words);
  for (const n of W.stageNumbers()) { P.stageTried(s, words, n); P.stageDone(s, words, n); }
  P.sortRanking(s.ranking).forEach((r, i) => t("Q-25", { "순위": i + 1, "별명": r.name, s: r.score, n: r.stage, "날짜": r.date }));
  for (const [k, d] of Object.entries(s.badges)) assert.equal(typeof d, "string", `배지 날짜 ${k}`);
  for (const v of Object.values(s.best)) assert.ok(Number.isFinite(v), "최고 점수 숫자");
}

// ── 1. 단어 데이터 ──
await check("words.csv 42개·번호 1~42·단계 1~7 각 6개", () => {
  assert.equal(words.length, 42);
  assert.deepEqual(words.map((w) => w.no), Array.from({ length: 42 }, (_, i) => i + 1));
  assert.deepEqual(W.stageNumbers(), [1, 2, 3, 4, 5, 6, 7]);
  for (const n of W.stageNumbers()) assert.equal(W.wordsOfStage(n).length, 6, `단계 ${n}`);
  assert.equal(new Set(words.map((w) => w.name)).size, 42, "단어 이름 중복 없음");
});

// ── 2. 첫 실행·깨진 저장값 ──
await check("첫 실행(빈 저장소) → 빈 기록, 저장 가능", () => {
  globalThis.localStorage = new FakeStorage();
  assert.equal(S.initStore(), true);
  assert.deepEqual(S.getState(), P.emptyState());
  exerciseScreens(S.getState());
});

const BROKEN = {
  "JSON 아님": "{garbage",
  "null": "null",
  "숫자": "42",
  "배열": "[1,2]",
  "버전 2": JSON.stringify({ version: 2, words: { 1: { quiz: 1 } } }),
  "ranking:[null]": JSON.stringify({ version: 1, ranking: [null] }),
  "ranking 안쪽 엉뚱한 값": JSON.stringify({ version: 1, ranking: [null, 1, "x", [], {}, { name: 5, score: 10 }, { name: "가", score: "10", stage: 1, at: 1 }, { name: "ok", score: 30, stage: 2, at: 5, date: "2026-11-10" }] }),
  "ranking 객체": JSON.stringify({ version: 1, ranking: { a: 1 } }),
  "words 배열": JSON.stringify({ version: 1, words: [1, 2] }),
  "words 안쪽 null·문자·음수": JSON.stringify({ version: 1, words: { 1: null, 2: "x", 3: [1], 4: { quiz: -3, lab: "a" }, 5: { quiz: 2, lab: 1 }, abc: { quiz: 1 } } }),
  "words __proto__": '{"version":1,"words":{"__proto__":{"quiz":1},"7":{"quiz":1}}}',
  "days 안쪽 엉뚱한 값": JSON.stringify({ version: 1, days: [null, 5, {}, "어제", "2026-11-10", "2026-11-10"] }),
  "days 문자열": JSON.stringify({ version: 1, days: "2026-11-10" }),
  "badges 배열": JSON.stringify({ version: 1, badges: ["first"] }),
  "badges 안쪽 엉뚱한 값": JSON.stringify({ version: 1, badges: { first: { x: 1 }, camera: 1, nope: "2026-11-10", streak3: "2026-11-10" } }),
  "best 문자열": JSON.stringify({ version: 1, best: "x" }),
  "best 안쪽 엉뚱한 값": JSON.stringify({ version: 1, best: { 1: "60", 2: null, 3: 40, x: 10 } }),
  "숫자 칸이 문자·무한": JSON.stringify({ version: 1, labTries: "abc", quizRounds: 1e309 }).replace("null", "1e999"),
  "모든 칸 null": JSON.stringify({ version: 1, words: null, days: null, badges: null, best: null, ranking: null, lastName: null, badgeStage: "x", cameraIntroSeen: "yes", labTries: null, quizRounds: null }),
  "lastName 객체": JSON.stringify({ version: 1, lastName: { a: 1 } }),
};
for (const [name, txt] of Object.entries(BROKEN)) {
  await check(`깨진 저장값: ${name} → 멈추지 않고 화면 계산·기록이 됨`, () => {
    globalThis.localStorage = new FakeStorage({ [KEY]: txt });
    S.initStore();
    const s = S.getState();
    exerciseScreens(s);
    assert.ok(Array.isArray(s.ranking) && s.ranking.every((r) => r && typeof r.name === "string" && Number.isFinite(r.score)));
    assert.ok(Array.isArray(s.days) && s.days.every((d) => typeof d === "string"));
    assert.equal(typeof s.lastName, "string");
    assert.ok(Number.isFinite(s.labTries) && Number.isFinite(s.quizRounds));
    assert.equal(Object.getPrototypeOf(s.words), Object.prototype, "words 원형 오염 없음");
    // 그 위에 실제 기록을 해도 던지지 않음
    S.recordQuizAnswer(1); S.recordQuizRound(1, 10); S.recordLabChoice(2); S.recordLabRetry();
    S.addRanking({ name: "시험", score: 10, stage: 1 });
    exerciseScreens(S.getState());
  });
}

await check("깨진 값 안의 쓸 수 있는 항목은 남김", () => {
  globalThis.localStorage = new FakeStorage({ [KEY]: BROKEN["ranking 안쪽 엉뚱한 값"] });
  S.initStore();
  assert.deepEqual(S.getState().ranking.map((r) => r.name), ["ok"]);
  globalThis.localStorage = new FakeStorage({ [KEY]: BROKEN["words 안쪽 null·문자·음수"] });
  S.initStore();
  assert.deepEqual(S.getState().words, { 5: { quiz: 2, lab: 1 } });
});

await check("읽기 실패 → 빈 기록 / 쓰기 실패 → 메모리만 + E-11 한 번", () => {
  globalThis.localStorage = new FakeStorage({}, { failRead: true });
  S.initStore();
  assert.deepEqual(S.getState(), P.emptyState());
  globalThis.localStorage = new FakeStorage({}, { failWrite: true });
  let warned = 0;
  S.setStorageWarn(() => warned++);
  assert.equal(S.initStore(), false);
  assert.equal(S.isMemoryOnly(), true);
  S.recordQuizAnswer(1); S.recordQuizAnswer(2);
  assert.equal(S.getState().words["2"].quiz, 1, "메모리에는 남음");
  assert.ok(warned <= 1, "E-11 은 한 번만");
  S.setStorageWarn(() => {});
});

// ── 3. 뜻 맞히기 한 판 ──
await check("문제 출제: 단계마다 6문제, 보기 4개·정답 1개·중복 없음 (단계 7 × 200판)", () => {
  for (const n of W.stageNumbers()) {
    for (let k = 0; k < 200; k++) {
      const r = Q.newRound(n, words);
      assert.equal(r.items.length, CONFIG.QUIZ_QUESTIONS);
      assert.equal(new Set(r.items.map((q) => q.word.no)).size, 6, "같은 판에 같은 단어 두 번 없음");
      for (const q of r.items) {
        assert.equal(q.word.stage, n);
        assert.equal(q.options.length, CONFIG.QUIZ_OPTIONS);
        assert.equal(new Set(q.options.map((o) => o.no)).size, 4, "보기 중복");
        assert.equal(new Set(q.options.map((o) => o.name)).size, 4, "보기 이름 중복");
        assert.equal(q.options.filter((o) => o.no === q.word.no).length, 1, "정답 1개");
      }
    }
  }
});

await check("60초 챌린지: 42개를 한 바퀴 돌 때까지 같은 단어가 안 나오고, 보기 4개·정답 1개", () => {
  const r = Q.newChallenge(words);
  const seen = new Set();
  for (let i = 0; i < words.length; i++) {
    const q = Q.nextChallengeQuestion(r);
    assert.ok(!seen.has(q.word.no), "한 바퀴 안에 같은 단어");
    seen.add(q.word.no);
    assert.equal(q.options.length, CONFIG.QUIZ_OPTIONS);
    assert.equal(q.options.filter((o) => o.no === q.word.no).length, 1);
  }
  assert.equal(seen.size, words.length);
  Q.nextChallengeQuestion(r);   // 다 쓰면 다시 채움
  assert.equal(r.items.length, words.length + 1);
});

await check("한 판: 채점 → 점수 → 별명 랭킹 → 기록·레벨·배지·연속 학습 반영, 다시 읽어도 같음", () => {
  globalThis.localStorage = new FakeStorage();
  S.initStore();
  const events = [];
  S.setEventSink((ev) => events.push(...ev));
  const round = Q.newRound(1, words);
  // 4개는 정답, 2개는 오답을 고른 것처럼(quiz.js choose() 와 같은 순서)
  round.items.forEach((q, i) => {
    const pick = i < 4 ? q.word : q.options.find((o) => o.no !== q.word.no);
    q.chosen = pick.no;
    if (pick.no === q.word.no) round.score += CONFIG.QUIZ_POINTS_PER_ANSWER;
    S.recordQuizAnswer(q.word.no);
  });
  assert.equal(Q.correctCount(round), 4);
  assert.equal(round.score, 40);
  S.recordQuizRound(round.stage, round.score);
  const at = S.addRanking({ name: "별명하나", score: round.score, stage: round.stage });
  const s = S.getState();
  assert.equal(s.quizRounds, 1);
  assert.equal(s.best["1"], 40);
  assert.equal(P.triedCount(s, words), 6);
  assert.ok(P.stageDone(s, words, 1), "단계 1 다 해 봄");
  assert.deepEqual(s.days, [today]);
  assert.equal(P.streak(s, today), 1);
  assert.equal(P.levelScore(s), 6);                      // 6문제 × 1
  assert.equal(P.levelInfo(s).level, 1);
  assert.ok(s.badges.first && s.badges.stage, "첫걸음·단계 하나 다 배지");
  assert.equal(s.badgeStage, 1);
  assert.equal(s.ranking[0].name, "별명하나"); assert.equal(s.ranking[0].at, at);
  const types = events.map((e) => e.type + (e.id ? ":" + e.id : e.stage ? ":" + e.stage : ""));
  assert.ok(types.includes("day") && types.includes("badge:first") && types.includes("stage:1") && types.includes("badge:stage"), types.join(","));
  // 저장된 값을 다시 읽기(새로고침 흉내)
  const saved = globalThis.localStorage.getItem(KEY);
  S.initStore();
  assert.deepEqual(S.getState(), JSON.parse(saved));
  S.setEventSink(() => {});
});

await check("레벨 오르기·최고 점수는 높을 때만·랭킹 정렬(점수↓, 동점은 먼저 올린 것)·10개까지", () => {
  globalThis.localStorage = new FakeStorage();
  S.initStore();
  for (let i = 0; i < 10; i++) S.recordQuizAnswer(1 + (i % 6));
  assert.equal(P.levelInfo(S.getState()).level, 2);
  S.recordQuizRound(2, 30); S.recordQuizRound(2, 20);
  assert.equal(S.getState().best["2"], 30);
  for (let i = 0; i < 12; i++) S.addRanking({ name: "n" + i, score: (i % 3) * 10, stage: 1 });
  const r = S.getState().ranking;
  assert.equal(r.length, CONFIG.RANKING_SIZE);
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].score > r[i].score || (r[i - 1].score === r[i].score && r[i - 1].at <= r[i].at));
});

await check("연속 학습: 어제·그제 기록 있으면 오늘 학습 시 3일, 3일 연속 배지", () => {
  const { addDays } = { addDays: (d, n) => { const [y, m, dd] = d.split("-").map(Number); return localDate(new Date(y, m - 1, dd + n)); } };
  globalThis.localStorage = new FakeStorage({ [KEY]: JSON.stringify({ version: 1, days: [addDays(today, -2), addDays(today, -1)] }) });
  S.initStore();
  assert.equal(P.streak(S.getState(), today), 2, "오늘 안 했으면 어제부터");
  S.recordQuizAnswer(3);
  assert.equal(P.streak(S.getState(), today), 3);
  assert.ok(S.getState().badges.streak3);
});

await check("직접 해보기 기록: [맞아요]/고르기 = lab+1·시도+1, [다시 해보기] = 시도만+1, 레벨 점수 2", () => {
  globalThis.localStorage = new FakeStorage();
  S.initStore();
  S.recordLabChoice(5); S.recordLabRetry();
  const s = S.getState();
  assert.equal(s.words["5"].lab, 1); assert.equal(s.labTries, 2);
  assert.equal(P.levelScore(s), 2);
  assert.ok(s.badges.camera, "카메라 앞으로 배지");
  assert.deepEqual(s.days, [today]);
});

await check("기록 지우기 → 빈 기록, 저장소에서도 지움", () => {
  S.recordQuizAnswer(1);
  S.clearAll();
  assert.deepEqual(S.getState(), P.emptyState());
  assert.equal(globalThis.localStorage.getItem(KEY), null);
});

// ── 4. 검색 → 단어 상세 ──
await check("검색: 단어·사전 표제어로 걸러짐, 없는 말은 0개, 단계 칩", () => {
  assert.deepEqual(W.filterWords(words, "버스").map((w) => w.name), ["버스"]);
  assert.ok(W.filterWords(words, "무방하다").some((w) => w.name === "괜찮다"), "사전 표제어로도 찾음");
  assert.equal(W.filterWords(words, "없는단어zz").length, 0);
  assert.equal(W.filterWords(words, "", 3).length, 6);
  assert.equal(W.filterWords(words, "  ").length, 42);
});

await check("단어 상세: 42개 모두 영상(mp4, https)·사전 페이지·표제어·수형 설명·출처 문구", () => {
  for (const w of words) {
    assert.match(w.video, /^https:\/\/sldict\.korean\.go\.kr\/.+\.mp4$/, `${w.name} 영상`);
    assert.match(w.page, /^https:\/\/sldict\.korean\.go\.kr\//, `${w.name} 사전 페이지`);
    assert.ok(w.headword && w.handshape, `${w.name} 표제어·수형 설명`);
    const src = t("C-12", { "사전 표제어": w.headword });
    assert.ok(src.includes(w.headword) && !src.includes("{"), `${w.name} 출처`);
    assert.equal(W.wordByNo(String(w.no)), w);
  }
});

// ── 5. 직접 해보기(모델 없음 → 시험용) ──
await check("MODEL_URL 비었음 → 시험용 순위: 서로 다른 2개, 42개 안의 이름, 확률 없음 (500번)", async () => {
  const saved = CONFIG.MODEL_URL;
  CONFIG.MODEL_URL = ""; // 모델을 끈 경우(시험용) 경로를 본다
  try {
  const names = new Set(words.map((w) => w.name));
  for (let i = 0; i < 500; i++) {
    const r = await M.rank([], words);
    assert.deepEqual(Object.keys(r).sort(), ["names", "trial"]);
    assert.equal(r.trial, true);
    assert.equal(r.names.length, CONFIG.LAB_RANK_SIZE);
    assert.notEqual(r.names[0], r.names[1]);
    r.names.forEach((n) => assert.ok(names.has(n)));
  }
  M.preload(); // 모델 없으면 아무것도 안 함(던지지 않음)
  } finally { CONFIG.MODEL_URL = saved; }
});

// ── 7. (12/02) 틀린 단어 모음·연습 판·랭킹 따로 자르기 ──
await check("틀린 단어 모음: 틀리면 들어가고 맞히면 빠짐, 엉뚱한 값은 버림, 레벨·배지·목표에는 영향 없음", () => {
  globalThis.localStorage = new FakeStorage();
  S.initStore();
  S.setEventSink(() => {});
  S.recordQuizAnswer(3, false);
  S.recordQuizAnswer(5, false);
  assert.deepEqual(Object.keys(S.getState().missed).sort(), ["3", "5"]);
  S.recordQuizAnswer(3, true);
  assert.deepEqual(Object.keys(S.getState().missed), ["5"]);
  // 맞음/틀림과 상관없이 같은 참여 기록(레벨 점수·오늘 목표)
  const a = P.emptyState(), b = P.emptyState();
  P.applyRecord(a, words, today, P.RECORD.quizAnswer(1, true));
  P.applyRecord(b, words, today, P.RECORD.quizAnswer(1, false));
  assert.equal(P.levelScore(a), P.levelScore(b));
  assert.equal(P.dailyPoints(a, today), P.dailyPoints(b, today));
  assert.deepEqual(a.badges, b.badges);
  // 저장값 검사
  const KEY = CONFIG.STORAGE_KEY;
  globalThis.localStorage = new FakeStorage({ [KEY]: JSON.stringify({ version: 1, missed: { "7": 1, "__proto__": 1, "x": 1, "8": 2, "9": "1" } }) });
  S.initStore();
  assert.deepEqual(S.getState().missed, { "7": 1 });
  S.clearAll();
  assert.deepEqual(S.getState().missed, {});
});

await check("뜻 맞히기 게임: 설명 보고 맞히기(답이 드러나는 단어 제외·보기 4개)·거꾸로 맞히기(영상 2개)·틀린 단어만", () => {
  const s = P.emptyState();
  assert.equal(Q.newPractice("missed", words, Math.random, s).items.length, 0, "틀린 단어가 없으면 빈 판");
  for (let k = 0; k < 100; k++) {
    const d = Q.newPractice("desc", words, Math.random, s);
    assert.equal(d.items.length, CONFIG.QUIZ_QUESTIONS);
    assert.equal(d.game, "desc");
    for (const q of d.items) {
      assert.ok(!Q.DESC_EXCLUDE.includes(q.word.no), "설명에 답이 드러나는 단어는 안 나옴");
      assert.ok(q.word.handshape && !q.word.handshape.includes(q.word.name), `설명에 단어 이름: ${q.word.name}`);
      assert.equal(q.options.length, CONFIG.QUIZ_OPTIONS);
      assert.equal(q.options.filter((o) => o.no === q.word.no).length, 1);
    }
    const r = Q.newPractice("reverse", words, Math.random, s);
    assert.equal(r.game, "reverse");
    for (const q of r.items) { assert.equal(q.options.length, 2); assert.equal(new Set(q.options.map((o) => o.no)).size, 2); assert.ok(q.options.some((o) => o.no === q.word.no)); }
  }
  s.missed = { "9": 1 };
  const ms = Q.newPractice("missed", words, Math.random, s);
  assert.deepEqual(ms.items.map((q) => q.word.no), [9]);
  assert.ok(ms.practice && ms.game === "meaning");
});

await check("랭킹: 60초 챌린지와 단계 한 판은 따로 상위 N개씩 남음(챌린지 점수가 단계 기록을 밀어내지 않음)", () => {
  const rows = [];
  for (let i = 0; i < 15; i++) rows.push({ name: "c" + i, score: 500 + i, stage: CONFIG.CHALLENGE_STAGE, date: "", at: i });
  for (let i = 0; i < 3; i++) rows.push({ name: "s" + i, score: 20 + i, stage: 1, date: "", at: 100 + i });
  const r = P.sortRanking(rows);
  assert.equal(r.filter((x) => x.stage === CONFIG.CHALLENGE_STAGE).length, CONFIG.RANKING_SIZE);
  assert.equal(r.filter((x) => x.stage === 1).length, 3);
});

// ── (12/22) 대화 ──
const T = await imp("js/data/talk.js");
const SC = await imp("js/data/scenes.js");
const { spell } = await imp("js/data/hangul.js");
const { PHRASES } = await imp("js/data/phrases.js");
const { MANNERS } = await imp("js/data/manners.js");

await check("문장 퀴즈·지문자 퀴즈: 보기 3·4개, 정답 하나, 글자 겹침 없음, 단어 기록에는 안 들어감", () => {
  for (let k = 0; k < 60; k++) {
    const a = Q.newPractice("sent", words), b = Q.newPractice("letter", words);
    for (const [r, n] of [[a, 3], [b, 4]]) {
      assert.equal(r.items.length, CONFIG.QUIZ_QUESTIONS); assert.ok(r.practice);
      assert.equal(new Set(r.items.map((q) => q.word.id)).size, r.items.length, "같은 문제 두 번 안 나옴");
      for (const q of r.items) {
        assert.equal(q.options.length, n);
        assert.equal(new Set(q.options.map((o) => o.name)).size, n, "보기 글자가 겹치지 않음");
        assert.equal(q.options.filter((o) => o.id === q.word.id).length, 1);
      }
    }
    for (const q of a.items) assert.ok(q.word.real && !T.isDialogue(q.word) && q.word.text.length <= Q.SENT_MAX);
    for (const q of b.items) assert.ok(q.word.photo && !q.word.moving, "움직이는 글자는 사진으로 못 물어봄");
  }
  assert.ok(T.LETTERS.filter((l) => l.moving).map((l) => l.name).join("").includes("ㄲ"));
  globalThis.localStorage = new FakeStorage(); S.initStore();
  S.recordOther();
  const s = S.getState();
  assert.equal(s.others, 1); assert.deepEqual(s.words, {}); assert.deepEqual(s.days, [today]); assert.equal(P.dailyPoints(s, today), CONFIG.LEVEL_QUIZ_POINTS);
  S.clearAll();
});

await check("상황 대화: 상대 말은 사전 문장·단어 영상만, 대답은 42개(그 단계까지) 또는 '+' 단어, 다음 차례가 모두 이어짐, 42개가 다 나옴", () => {
  const byName = new Map(words.map((w) => [w.name, w])), used = new Set();
  assert.equal(new Set(SC.SCENES.map((s) => s.id)).size, SC.SCENES.length);
  for (const n of W.stageNumbers()) assert.ok(SC.stageScene(n), `${n}단계 마무리 대화`);
  for (const s of SC.SCENES) {
    const ids = s.turns.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, s.id);
    s.turns.forEach((turn) => {
      const at = `${s.id}/${turn.id}`;
      if (turn.real) { const r = T.realById(turn.real); assert.ok(r, `${at} 문장`); assert.ok(!T.isDialogue(r), `${at} 답이 든 문장`); }
      else if (turn.sign) assert.ok(byName.has(turn.sign) || T.extraByName(turn.sign), `${at} 단어`);
      else assert.ok(turn.me, `${at} 상대 말이 없음`);
      assert.ok(turn.replies.length >= 3 && turn.replies.length <= 4, at);
      assert.equal(new Set(turn.replies.map((r) => r.word)).size, turn.replies.length, `${at} 대답 겹침`);
      for (const r of turn.replies) {
        assert.ok(r.text, at);
        if (r.extra) { assert.ok(T.extraByName(r.word), `${at} ${r.word}`); assert.ok(!byName.has(r.word)); }
        else { const w = byName.get(r.word); assert.ok(w, `${at} ${r.word}`); used.add(r.word); if (s.stage) assert.ok(w.stage <= s.stage, `${at} ${r.word} 는 아직 안 배운 단어`); }
        assert.ok(r.next === "end" || ids.includes(r.next), `${at} → ${r.next}`);
      }
    });
  }
  assert.deepEqual(words.map((w) => w.name).filter((n) => !used.has(n)), [], "어느 대화에도 안 나오는 단어");
});

await check("지문자: 어떤 글자도 사전에 있는 지문자로만 풀림 · 적은 글에서 수어 찾기", () => {
  for (let c = 0xac00; c < 0xd7a4; c += 1) for (const j of spell(String.fromCharCode(c))[0].jamo) if (!T.letterOf(j)) assert.fail(`${String.fromCharCode(c)} 의 ${j}`);
  assert.deepEqual(spell("수어").map((x) => x.jamo.join("")), ["ㅅㅜ", "ㅇㅓ"]);
  assert.deepEqual(spell("값")[0].jamo, ["ㄱ", "ㅏ", "ㅂ", "ㅅ"]);
  assert.deepEqual(spell("A1")[0].jamo, []);
  const found = (x) => T.findSigns(x).map((f) => f.sign.name);
  assert.deepEqual(found("화장실은 어디예요?"), ["화장실", "어디"]);
  assert.deepEqual(found("천천히 말씀해 주세요").slice(0, 2), ["천천히", "말하다"]);
  assert.deepEqual(found("얼마 전에"), []);
  assert.deepEqual(found("ㅋㅋㅋ"), []);
  assert.ok(T.sentencesWith(words.find((w) => w.name === "좋다")).length > 0);
});

await check("서비스 워커가 맡는 사전 영상 = 앱 단어 42개 = media/sldict 복사본", () => {
  const sw = fs.readFileSync(path.join(APP, "sw.js"), "utf8");
  const list = /DICT_COPIES = new Set\("([\d ]+)"/.exec(sw)[1].split(" ").sort();
  const csv = words.map((w) => /MOV(\d+)_700X466\.mp4$/.exec(w.video)[1]).sort();
  const files = fs.readdirSync(path.join(APP, "media/sldict")).map((f) => (/^MOV(\d+)_700X466\.mp4$/.exec(f) || [])[1]).filter(Boolean).sort();
  assert.deepEqual(list, csv); assert.deepEqual(files, csv);
});

await check("copy.md 12/22 절이 앱의 글자와 같다(문구·배지·대화 대답·자주 쓰는 말·대화 예절)", async () => {
  const md = fs.readFileSync(path.join(APP, "../docs/spec/copy.md"), "utf8");
  const part = md.slice(md.indexOf("## 12/22 대화 확장 문구"));
  assert.ok(part.length > 1000);
  const { COPY, BADGE_COPY, ERROR_COPY } = await imp("js/copy.js");
  const rows = new Map([...part.matchAll(/^\| ([A-Z]+-\d+) \| (.*) \|$/gm)].map((m) => [m[1], m[2]]));
  for (const [id, text] of rows) {
    const e = ERROR_COPY[id], want = COPY[id] !== undefined ? COPY[id] : e ? [e.when, e.text, e.buttons.join(" ")].join(" | ") : [BADGE_COPY[id].name, BADGE_COPY[id].how, BADGE_COPY[id].got].join(" | ");
    assert.equal(text, want, id);
  }
  for (const id of Object.keys(COPY)) if (/^[DWVNPGOKYA]-/.test(id)) assert.ok(rows.has(id), id);
  for (const id of [...Object.keys(COPY), ...Object.keys(ERROR_COPY), ...Object.keys(BADGE_COPY)]) if (!/^ST-T/.test(id)) assert.ok(md.includes(id), `${id} 가 copy.md 에 없음`);   // ST-T1~3 은 한 줄로 적혀 있음
  const PH = await imp("js/data/phrases.js"), MA = await imp("js/data/manners.js");
  const said = [...SC.SCENES.flatMap((s) => [s.title, s.role, ...s.turns.flatMap((x) => [x.lead, ...x.replies.map((r) => `**${r.extra ? "+" : ""}${r.word}** ${r.text}`)])]),
    ...PH.PHRASES.flatMap((p) => [p.topic, ...p.list]), ...MA.MANNERS.flatMap((m) => [m.title, m.text])].filter(Boolean);
  for (const x of said) assert.ok(part.includes(x), x);
  const LE = await imp("js/data/lessons.js");      // (12/23) 수업 첫 화면의 자리 설명
  for (const l of LE.LESSONS) assert.ok(part.includes(`| ${l.id} | ${l.words.join(", ")} | ${LE.lessonTurns(l).map((x) => x.lead).join(" / ")} |`), l.id);
});

// (12/31) 개인정보처리방침과 폰이 띄우는 글: 스토어와 사람이 믿고 읽는 글이라 copy.md 와 한 글자도 다르면 안 됨
await check("개인정보처리방침(privacy.html)·폰이 띄우는 글(native/)이 copy.md 와 같다", () => {
  const read = (p) => fs.readFileSync(path.join(APP, "..", p), "utf8");
  const plain = (x) => x.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
  const md = read("docs/spec/copy.md"), page = read("sueo42/privacy.html");
  const main = /<main[\s\S]*<\/main>/.exec(page)[0].replace(/<svg[\s\S]*?<\/svg>/g, "");
  const shown = [...main.matchAll(/<(h1|h2|dt|dd|p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => plain(m[2]));
  const kept = md.slice(md.indexOf("<!-- 방침 시작 -->"), md.indexOf("<!-- 방침 끝 -->")).split("\n").filter((l) => /^(#### |- )/.test(l)).map((l) => l.replace(/^(#### |- )/, ""));
  assert.ok(shown.length > 20); assert.deepEqual(shown, kept);
  assert.doesNotMatch(page, /<script/, "방침은 자바스크립트 없이 열려야 함");
  const old = read("native/old.html"), plist = read("native/ios/App/App/Info.plist");
  const phone = [/<h1>(.*?)<\/h1>/.exec(old)[1], /<p>(.*?)<\/p>/.exec(old)[1],
    /NSCameraUsageDescription<\/key>\s*<string>(.*?)</.exec(plist)[1], /NSPhotoLibraryAddUsageDescription<\/key>\s*<string>(.*?)</.exec(plist)[1]];
  for (const x of phone) assert.ok(md.includes(`| ${x} |`), x);
});

await check("CSS 의 100vh 는 100svh 와 같이 쓴다(폰의 100vh 는 주소창이 숨은 높이라 화면이 밀림)", () => {
  for (const f of ["app.css", "talk.css"]) {
    const css = fs.readFileSync(path.join(APP, "css", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/([a-z-]+): *100vh;(.{0,40})/g)) assert.ok(m[2].includes(`${m[1]}: 100svh`), `${f}: ${m[0]}`);
    assert.ok(!/calc\([^)]*100vh/.test(css), `${f}: calc 안의 100vh`);
  }
});

await check("농인 의견 받기: 묶음 15개, 열쇠 안 겹침, 저장값 검사, 글로 만들기", async () => {
  const R = await imp("js/data/review.js");
  const g = R.reviewGroups({ phrases: "자주 쓰는 말", manners: "대화 예절" }), items = g.flatMap(R.groupItems);
  assert.equal(g.length, SC.SCENES.length + 2);
  assert.equal(new Set(items.map((i) => i.key)).size, items.length);
  const o = R.cleanOpinions(JSON.parse(`{"${items[0].key}":{"ok":true,"x":1},"a":1,"b":{"ok":"y"},"__proto__":{"ok":true}}`));
  assert.deepEqual(o[items[0].key], { ok: true }); assert.ok(!("a" in o) && !("b" in o));
  o[items[1].key] = { ok: false, note: "이렇게\n바꿔요" };
  const text = R.reviewText(g, o, { title: "의견", them: "상대", me: "대답", ok: "자연스러워요", fix: "고치면 좋겠어요" }, "2026-12-22");
  assert.match(text, /자연스러워요/); assert.match(text, /고치면 좋겠어요: 이렇게 바꿔요/); assert.equal(text.split("\n").filter((x) => x.startsWith("- ")).length, 2);
});

await check("추가 단어·문장·지문자·숫자: 주소가 모두 사전 사이트, 42개와 이름이 안 겹침, 검색됨", () => {
  const names = new Set(words.map((w) => w.name));
  for (const x of [...T.EXTRA, ...T.REAL, ...T.LETTERS, ...T.NUMBERS]) {
    assert.match(x.video, /^https:\/\/sldict\.korean\.go\.kr\/.+\/MOV\d+_700X466\.mp4$/, x.name);
    assert.match(x.page, /^https:\/\/sldict\.korean\.go\.kr\/.+origin_no=\d+$/, x.name);
    assert.ok(x.headword, x.name);
  }
  for (const x of T.EXTRA) { assert.ok(!names.has(x.name), x.name); assert.ok(T.WORD_TOPICS.includes(x.topic)); assert.ok(x.handshape, x.name); }
  assert.equal(new Set(T.EXTRA.map((x) => x.name)).size, T.EXTRA.length);
  assert.deepEqual(W.filterWords(T.EXTRA, "예약").map((x) => x.name), ["예약"]);
});

// ── (12/23) 수업·길·다시 보기 ──
const LS = await imp("js/data/lessons.js");
const PT = await imp("js/game/path.js");
await check("수업 14개: 42개 단어가 한 번씩, 수업 단어는 모두 그 수업 상대 말의 대답, 보기는 배운 단어만 3개 이상", () => {
  assert.equal(LS.LESSONS.length, 14);
  assert.deepEqual(LS.LESSONS.flatMap((l) => l.words).sort(), words.map((w) => w.name).sort(), "빠지거나 겹친 단어");
  for (const n of W.stageNumbers()) assert.deepEqual(LS.lessonsOf(n).flatMap((l) => l.words).sort(), W.wordsOfStage(n).map((w) => w.name).sort(), `${n}단계`);
  const order = LS.LESSONS.flatMap((l) => l.words);
  for (const l of LS.LESSONS) {
    const turns = LS.lessonTurns(l), said = new Set(turns.flatMap((x) => x.replies.map((r) => r.word)));
    for (const w of l.words) assert.ok(said.has(w), `${l.id} 의 ${w} 는 대답에 없음`);
    for (const x of turns) {
      assert.ok(x.lead, `${l.id}/${x.id} 자리 설명`);
      assert.ok(x.real || x.sign, `${l.id}/${x.id} 상대 말`);
      assert.ok(x.replies.length >= 3, `${l.id}/${x.id} 보기 ${x.replies.length}개`);
      const last = order.indexOf(l.words[l.words.length - 1]);
      for (const r of x.replies) assert.ok(order.indexOf(r.word) <= last, `${l.id}/${x.id} ${r.word} 는 아직 안 배움`);
      const text = x.real ? T.realById(x.real).text : x.text;
      assert.ok(!x.lead.includes(text), "자리 설명이 뜻을 말함");
    }
  }
});

await check("길 21칸: 처음은 1단계 첫 수업, 단어를 다 해 보면 다음 칸, 예전 기록(마무리 문장)도 이어짐, 다 하면 다른 대화 → 날마다 문장", () => {
  const s = P.emptyState(), day = "2026-12-23";
  assert.equal(PT.PATH_SIZE, 21); assert.equal(PT.STAGES.flatMap(PT.stepsOf).length, 21);
  assert.equal(PT.nextStep(s, words, day).key, "1a");
  const tryWord = (name) => P.applyRecord(s, words, day, P.RECORD.quizAnswer(words.find((w) => w.name === name).no, true));
  LS.lessonById("1a").words.forEach(tryWord);
  assert.equal(PT.nextStep(s, words, day).key, "1b");
  LS.lessonById("1b").words.forEach(tryWord);
  assert.equal(PT.nextStep(s, words, day).key, "movie");
  s.sentences["11"] = day;                                         // 예전 버전에서 1단계 마무리 문장을 만든 사람
  assert.equal(PT.nextStep(s, words, day).key, "2a");
  assert.ok(PT.stagePathDone(s, 1, words));
  words.forEach((w) => tryWord(w.name));
  for (const x of SC.SCENES) if (x.stage) s.scenes[x.id] = day;
  assert.equal(PT.pathCount(s, words), 21);
  const seen = [];
  for (let k = 0; k < 7; k++) { const n = PT.nextStep(s, words, day); seen.push(n.kind); if (n.kind === "talk") { assert.equal(n.stage, null); s.scenes[n.scene.id] = day; } }
  assert.deepEqual(seen, ["talk", "talk", "talk", "talk", "talk", "talk", "real"]);
  assert.notEqual(PT.nextStep(s, words, day).key, PT.nextStep(s, words, "2026-12-24").key, "날마다 다른 문장");
});

await check("홈의 단계 순서: 지금 단계가 맨 앞(펼쳐짐), 남은 단계, 끝낸 단계는 뒤. 건너뛰어 해도 다 끝내도 7단계가 한 번씩만", () => {
  const day = "2026-12-26", order = (s) => PT.stageOrder(s, words, PT.nextStep(s, words, day));
  const finish = (s, n) => { LS.lessonsOf(n).flatMap((l) => l.words).forEach((name) => P.applyRecord(s, words, day, P.RECORD.quizAnswer(words.find((w) => w.name === name).no, true))); s.scenes[SC.stageScene(n).id] = day; };
  const fresh = P.emptyState();
  assert.deepEqual(order(fresh), { now: 1, rest: [2, 3, 4, 5, 6, 7], done: [] });
  const five = P.emptyState(); [1, 2, 3, 4].forEach((n) => finish(five, n));
  assert.deepEqual(order(five), { now: 5, rest: [6, 7], done: [1, 2, 3, 4] }, "5단계 하는 사람은 5단계가 영상 바로 밑");
  const jump = P.emptyState(); finish(jump, 3);
  assert.deepEqual(order(jump), { now: 1, rest: [2, 4, 5, 6, 7], done: [3] }, "3단계만 먼저 끝낸 사람");
  const all = P.emptyState(); PT.STAGES.forEach((n) => finish(all, n));
  assert.deepEqual(order(all), { now: null, rest: [], done: [1, 2, 3, 4, 5, 6, 7] });
  const home = fs.readFileSync(new URL("../sueo42/js/screens/home.js", import.meta.url), "utf8");
  assert.ok(/t\("H-37"/.test(home) && /t\("C-25"\)/.test(home) && /class: "step-flag" \}, t\("H-06"\)/.test(home), "칸마다 이름표(수업 1·수업 2·대화)와 '여기서부터'가 눈에 보이게");
});

await check("다시 보기: 맞히면 1·3·7일로 늘고, 같은 날 또 맞혀도 그대로, 다른 답이면 다음 날, 카메라로는 안 움직임, 저장값 검사", () => {
  const s = P.emptyState(), due = () => (s.review["1"] || {}).due;
  P.applyRecord(s, words, "2026-12-01", P.RECORD.labChoice(1));
  assert.equal(due(), undefined);
  assert.deepEqual(P.dueWords(s, words, "2026-12-01").map((w) => w.no), [1], "카메라로만 해 본 단어는 지금 볼 것");
  P.applyRecord(s, words, "2026-12-01", P.RECORD.quizAnswer(1, true)); assert.equal(due(), "2026-12-02");
  P.applyRecord(s, words, "2026-12-01", P.RECORD.quizAnswer(1, true)); assert.equal(due(), "2026-12-02", "같은 날 또 맞혀도 그대로");
  assert.deepEqual(P.dueWords(s, words, "2026-12-01"), []);
  P.applyRecord(s, words, "2026-12-02", P.RECORD.quizAnswer(1, true)); assert.equal(due(), "2026-12-05");
  P.applyRecord(s, words, "2026-12-05", P.RECORD.quizAnswer(1, true)); assert.equal(due(), "2026-12-12");
  P.applyRecord(s, words, "2026-12-06", P.RECORD.quizAnswer(1, false)); assert.equal(due(), "2026-12-07"); assert.equal(s.review["1"].box, 0);
  assert.equal(P.dueWords(s, words, "2026-12-30").length, 1, "안 해 본 단어는 넣지 않음");
  globalThis.localStorage = new FakeStorage({ [KEY]: '{"version":1,"review":{"3":{"box":2,"due":"2026-12-09"},"4":{"box":99,"due":"2026-12-09"},"5":{"box":1,"due":"x"},"6":1,"__proto__":{"box":1,"due":"2026-12-09"}}}' });
  S.initStore();
  assert.deepEqual(S.getState().review, { 3: { box: 2, due: "2026-12-09" } });
  S.clearAll();
});

// ── (12/23) 손만으로 하기 · 느린 폰 메우기 ──
const TL = await imp("js/ai/touchless.js");
const NZ = await imp("js/ai/normalize.js");
// 시험용으로 만든 단순한 손(실제 사람 좌표가 아님). 손바닥 길이 = size(px), 손목 = (x, y), 손가락은 위로. 엄지 쪽 = 오른쪽
const W0 = 480, H0 = 640, BODY0 = { nose: [0.5, 0.25], rs: [0.375, 0.4], ls: [0.625, 0.4] };     // 어깨너비 120px, 어깨 높이 256px
function makeHand(thumb, open, { x = 300, y = 330, size = 45, spread = 0, label = "Right" } = {}) {
  const p = Array.from({ length: 21 }, () => [0, 0]);
  [[5, 0.3, -0.95], [9, 0.05, -1], [13, -0.18, -0.95], [17, -0.4, -0.85]].forEach(([m, mx, my], k) => {
    const a = ((1.5 - k) * spread * Math.PI) / 180, at = (n) => [mx + Math.sin(a) * n, my - Math.cos(a) * n];
    p[m] = [mx, my];
    [p[m + 1], p[m + 2], p[m + 3]] = open[k] ? [at(0.42), at(0.68), at(0.9)] : [at(0.35), at(0.08), at(-0.16)];
  });
  p[1] = [0.25, -0.2]; p[2] = [0.42, -0.5]; p[3] = thumb ? [0.8, -0.75] : [0.36, -0.75]; p[4] = thumb ? [1.1, -0.95] : [0.12, -0.8];
  return { label, landmarks: p.map(([u, v]) => [(x + u * size) / W0, (y + v * size) / H0]) };
}
const shotOf = (hands, body = BODY0) => ({ width: W0, height: H0, hands, body });
const UPHAND = makeHand(true, [1, 1, 1, 1]), LOW = makeHand(true, [1, 1, 1, 1], { y: 620 });
function play(starter, plan, step = 66) {     // plan: [[손 배열, 몇 ms], …] → [[일, 시각], …]
  const got = []; let now = 1000;
  for (const [hands, ms, body] of plan) for (const end = now + ms; now < end; now += step) { const r = starter.push(shotOf(hands, body === undefined ? BODY0 : body), now); if (r) got.push([r, now]); }
  return got;
}
await check("손만으로: 손을 내렸다가 올리면 시작하고, 내리면 끝난다", () => {
  const s = TL.createStarter();
  const got = play(s, [[[], 900], [[UPHAND], 1500], [[LOW], 1200]]);
  assert.deepEqual(got.map((g) => g[0]), ["start", "stop"]);
  assert.ok(got[0][1] - 1900 <= 140, "올리고 두 장 안에 시작");
  assert.ok(got[1][1] - 3400 >= 400 && got[1][1] - 3400 <= 800, "내린 뒤 0.5초쯤에 끝");
});
await check("손만으로: 처음부터 올려 둔 손·한 장만 잡힌 손·스친 손으로는 기록하지 않는다", () => {
  assert.deepEqual(play(TL.createStarter(), [[[UPHAND], 3000]]), [], "먼저 내려야 함");
  assert.deepEqual(play(TL.createStarter(), [[[], 900], [[UPHAND], 60], [[], 900]]), [], "한 장은 잘못 본 것");
  assert.deepEqual(play(TL.createStarter(), [[[], 900], [[UPHAND], 260], [[], 1200]]).map((g) => g[0]), ["start", "cancel"]);
});
await check("손만으로: 얼굴·어깨가 안 보이면 기다리고, 폰을 만지는 큰 손은 세지 않는다", () => {
  assert.deepEqual(play(TL.createStarter(), [[[], 900, null], [[UPHAND], 1500, null]]), []);
  const big = makeHand(true, [1, 1, 1, 1], { size: 110 });
  assert.equal(TL.touching(shotOf([big])), true); assert.equal(TL.touching(shotOf([UPHAND])), false);
  assert.deepEqual(play(TL.createStarter(), [[[], 900], [[big], 900], [[UPHAND], 900]]), [], "폰을 누르고 손을 거두는 동안 시작되지 않음");
  assert.deepEqual(play(TL.createStarter(), [[[], 900], [[big], 300], [[], 900], [[UPHAND], 900], [[], 900]]).map((g) => g[0]), ["start", "stop"], "한 번 내리면 다시 됨");
});
await check("손만으로: 아주 길게 들고 있어도 8초에 끝난다", () => {
  const got = play(TL.createStarter(), [[[], 900], [[UPHAND], 12000]]);
  assert.equal(got[1][0], "stop"); assert.ok(got[1][1] - got[0][1] <= 8100);
});
const SIGNS = { 1: [false, [1, 0, 0, 0]], 2: [false, [1, 1, 0, 0]], 3: [false, [1, 1, 1, 0]], 4: [false, [1, 1, 1, 1], { spread: 14 }], 5: [true, [0, 0, 0, 0]], 6: [true, [1, 0, 0, 0]] };
const numHand = (n, o = {}) => { const [th, op, x = {}] = SIGNS[n]; return makeHand(th, op, { ...x, ...o }); };
await check("숫자 수어 1~6을 읽고, 주먹·힘 뺀 편 손·다섯 손가락 편 손은 읽지 않는다", () => {
  for (const n of [1, 2, 3, 4, 5, 6]) assert.equal(TL.signNumber(numHand(n).landmarks, W0, H0), n, `숫자 ${n}`);
  for (const hd of [makeHand(false, [0, 0, 0, 0]), makeHand(false, [1, 1, 1, 1]), makeHand(true, [1, 1, 1, 1], { spread: 14 }), makeHand(true, [1, 1, 0, 0])]) assert.equal(TL.signNumber(hd.landmarks, W0, H0), 0);
  const flip = numHand(3).landmarks.map(([x, y]) => [1 - x, y]);       // 반대 손(거울)도 같게
  assert.equal(TL.signNumber(flip, W0, H0), 3);
});
function hold(picker, plan, step = 66) {
  const got = []; let now = 0, k = 0;
  for (const [hands, ms] of plan) for (const end = now + ms; now < end; now += step) { const r = picker.push(shotOf(hands), now); k = Math.max(k, r.k); if (r.done) got.push([r.no, now]); }
  return { got, k };
}
await check("숫자로 고르기: 잠깐 들고 있으면 한 번만 골라지고, 도중에 내리면 골라지지 않는다", () => {
  const a = hold(TL.createPicker(5), [[[], 500], [[numHand(2)], 3500]]);
  assert.equal(a.got.length, 1); assert.equal(a.got[0][0], 2); assert.ok(a.got[0][1] >= 1650 && a.got[0][1] <= 1950);
  const b = hold(TL.createPicker(5), [[[], 500], [[numHand(2)], 700], [[], 700], [[numHand(2)], 700], [[], 500]]);
  assert.deepEqual(b.got, []); assert.ok(b.k > 0.5);
  assert.deepEqual(hold(TL.createPicker(5), [[[], 500], [[numHand(2)], 700], [[numHand(3)], 700]]).got, [], "도중에 바꾸면 처음부터");
});
await check("숫자로 고르기: 방금 한 수어의 끝 모양·후보보다 큰 숫자·서로 다른 두 숫자로는 골라지지 않는다", () => {
  assert.deepEqual(hold(TL.createPicker(5), [[[numHand(1)], 4000]]).got, [], "손을 한 번 내려야 함");
  assert.deepEqual(hold(TL.createPicker(4), [[[], 500], [[numHand(5)], 2000]]).got, [], "후보가 4개면 5는 없음");
  assert.deepEqual(hold(TL.createPicker(5), [[[], 500], [[numHand(1), numHand(3, { x: 180, label: "Left" })], 2000]]).got, []);
  assert.deepEqual(hold(TL.createPicker(5), [[[], 500], [[numHand(1, { y: 620 })], 2000]]).got, [], "내려 둔 손은 세지 않음");
});
await check("숫자로 고르기: 하던 수어로 골라지지 않게 두 손을 올렸거나, 움직이거나, 얼굴 앞에 있는 손은 읽지 않는다", () => {
  const other = makeHand(true, [1, 1, 1, 1], { x: 180, label: "Left" });
  assert.deepEqual(hold(TL.createPicker(5), [[[], 500], [[numHand(1), other], 2500]]).got, [], "두 손");
  assert.deepEqual(hold(TL.createPicker(5), [[[], 500], [[numHand(1, { x: 240, y: 190 })], 2500]]).got, [], "얼굴 앞");
  const p = TL.createPicker(5); let done = 0;
  for (let i = 0; i < 8; i++) p.push(shotOf([]), i * 66);
  for (let i = 0; i < 60; i++) if (p.push(shotOf([numHand(1, { y: 330 + 60 * Math.sin(i / 3) })]), 528 + i * 66).done) done += 1;
  assert.equal(done, 0, "움직이는 손");
});
await check("느린 폰 메우기: 초당 15장이면 30장으로, 빠른 기기·시각 없는 자료는 그대로", () => {
  const at = (x, tm, label = "Right") => ({ width: W0, height: H0, body: BODY0, t: tm, hands: [makeHand(false, [1, 0, 0, 0], { x, label })] });
  const slow = Array.from({ length: 16 }, (_, i) => at(200 + i * 4, 5000 + i * 66.667));
  const out = NZ.evenFrames(slow);
  assert.equal(out.length, 31);
  assert.ok(Math.abs(out[1].hands[0].landmarks[0][0] * W0 - 202) < 0.01, "두 장의 가운데");
  out.forEach((f, i) => assert.ok(i === 0 || Math.abs(f.t - out[i - 1].t - 1000 / 30) < 0.01));
  const fast = Array.from({ length: 31 }, (_, i) => at(200 + i, 5000 + i * 33.3));
  assert.equal(NZ.evenFrames(fast), fast);
  const bare = slow.map(({ t: _t, ...f }) => f);
  assert.equal(NZ.evenFrames(bare), bare);
  assert.deepEqual(NZ.evenFrames([]), []);
});
await check("느린 폰 메우기: 손이 사라지거나 두 손 이름이 같아도 지어내지 않는다(가까운 장면 그대로)", () => {
  const f = (tm, hands) => ({ width: W0, height: H0, body: BODY0, t: tm, hands });
  const r = makeHand(false, [1, 0, 0, 0]), l = makeHand(false, [1, 0, 0, 0], { x: 180, label: "Left" });
  const out = NZ.evenFrames([f(0, [r]), f(100, [r, l]), f(200, []), f(300, [r, { ...l, label: "Right" }]), f(400, [r])]);
  assert.deepEqual(out.map((x) => x.hands.length), [1, 1, 2, 2, 2, 0, 0, 0, 2, 2, 2, 1, 1]);
});

// ── 6. 문구 ──
await check("문구 표: 대화·손만으로 하기(D- V- W- N- P- G- O- F- Y-) 문구·대본·예절에 점수·확률·정답·채점·번역 앱 표현 없음", () => {
  const bad = /점수|\d+점|\{s\}점|확률|%|퍼센트|정확도|신뢰도|일치율|틀렸|맞았|정답|오답|채점|잘했어요|완벽|합격|성공|실패|번역/;
  for (const [k, v] of Object.entries(COPY)) if (/^[DVWNPGOFYA]-/.test(k)) assert.doesNotMatch(v, bad, `${k}: ${v}`);
  for (const s of SC.SCENES) for (const x of [s.title, s.role, ...s.turns.flatMap((u) => [u.lead || "", ...u.replies.map((r) => r.text)])]) assert.doesNotMatch(x, bad, `${s.id}: ${x}`);
  assert.doesNotMatch(JSON.stringify(PHRASES), bad); assert.doesNotMatch(JSON.stringify(MANNERS), bad);
});

// ── 수어 보내기(12/24): 링크에는 사전 번호만 ──
await check("수어 보내기 링크: 번호가 겹치지 않고, 쓰고 읽으면 그대로, 모르는 번호·다른 글자가 섞이면 읽지 않음", async () => {
  const Y = await imp("js/data/say.js"), T = await imp("js/data/talk.js");
  const all = [...words, ...T.EXTRA, ...T.NUMBERS, ...T.REAL], nums = all.map(Y.numberOf);
  assert.ok(nums.every((n) => Number.isInteger(n) && n > 0)); assert.equal(new Set(nums).size, all.length, "번호 겹침");
  for (const x of all) assert.equal(Y.signOf(Y.numberOf(x)), x, x.name);
  const list = [all[0], T.EXTRA[0], T.REAL[3]];
  assert.deepEqual(Y.readChain(Y.writeChain(list)), list);
  assert.equal(Y.chainUrl(list, "https://sueo42.onrender.com/"), `https://sueo42.onrender.com/say.html#${list.map(Y.numberOf).join("-")}`);
  for (const bad of ["", undefined, "abc", "3331-", "-3331", "3331--7224", "3331-99999", "3331 7224", "<b>1</b>", "3331-7224?x=1", "12345678"]) assert.equal(Y.readChain(bad), null, String(bad));
  const long = Array.from({ length: 40 }, () => T.EXTRA[1]);
  assert.equal(Y.writeChain(long).split("-").length, Y.MAX_TURNS); assert.equal(Y.readChain(long.map(Y.numberOf).join("-")).length, Y.MAX_TURNS);
  assert.deepEqual([0, 1, 2, 3].map((i) => Y.sideOf([1, 2, 3, 4], i)), ["me", "them", "me", "them"], "마지막 말이 상대");
});
await check("수어 보내기: 권하는 말·묶음·찾기가 모두 앱에 있는 수어, 두 사람 말이 같이 든 문장은 고르는 목록에 없음", async () => {
  const Y = await imp("js/data/say.js"), T = await imp("js/data/talk.js");
  for (const last of [...words, ...T.EXTRA, ...T.NUMBERS, ...T.REAL]) { const s = Y.suggest(last, 4); assert.equal(s.length, 4, last && last.name); assert.equal(new Set(s).size, 4); s.forEach((x) => assert.equal(Y.signOf(Y.numberOf(x)), x)); }
  // 권하는 대답(REPLIES): 적힌 말이 모두 앱에 있는 수어이고, 보낼 수 있는 문장마다 그 문장에 맞춰 적어 둔 대답이 있다
  const named = new Set([...words, ...T.EXTRA].map((x) => x.name)), lines = new Map(T.REAL.map((x) => [String(x.id), x]));
  for (const [k, v] of Y.REPLIES) { assert.ok(named.has(k) || lines.has(k), k); v.forEach((n) => assert.ok(named.has(n), `${k} → ${n}`)); assert.equal(new Set(v).size, v.length, k); }
  for (const x of T.REAL) if (!T.isDialogue(x)) assert.ok(Y.REPLIES.has(String(x.id)), x.text);
  const doc = fs.readFileSync(path.join(ROOT, "docs/spec/copy.md"), "utf8");
  for (const [k, v] of Y.REPLIES) assert.ok(doc.includes(`| ${lines.has(k) ? lines.get(k).text : k} | ${v.join(" · ")} |`), `copy.md 와 다름: ${k}`);
  assert.deepEqual(Y.suggest(null).map(Y.textOf), ["안녕하세요", "반갑다", "감사합니다", "내일 몇 시에 만날까요?", "영화 어땠어요?"]);
  assert.equal(Y.wordGroups().reduce((n, g) => n + g.list.length, 0), T.EXTRA.length);
  assert.ok(Y.lineGroups().every((g) => g.list.length && g.list.every((s) => !T.isDialogue(s))));
  assert.deepEqual(Y.lookFor("내일 몇 시").map(Y.textOf), ["내일", "얼마", "내일 몇 시에 만날까요?"]);
  assert.deepEqual(Y.lookFor("3").map((x) => x.name).slice(0, 1), ["3"]); assert.deepEqual(Y.lookFor("  "), []); assert.deepEqual(Y.lookFor("쿼카"), []);
});
await check("링크를 여는 작은 쪽(say.html): 번호만 앱으로 넘기고, 카드 그림이 있다", () => {
  const html = fs.readFileSync(path.join(APP, "say.html"), "utf8");
  assert.match(html, /location\.replace\("\.\/#\/say\/" \+ location\.hash\.replace\(\/\[\^0-9-\]\/g, ""\)\)/);
  for (const f of ["index.html", "say.html"]) { const m = /og:image" content="https:\/\/sueo42\.onrender\.com\/(img\/[^"]+)"/.exec(fs.readFileSync(path.join(APP, f), "utf8")); assert.ok(m && fs.existsSync(path.join(APP, m[1])), f); }
  assert.ok(fs.readFileSync(path.join(APP, "sw.js"), "utf8").includes('"say.html"'), "오프라인 저장 목록");
});

// ── (12/24) 내가 직접 해서 보내기: 점과 선 그림(js/ai/figure.js)과 GIF(js/gif.js) ──
const G = await imp("js/gif.js"), FG = await imp("js/ai/figure.js");

// GIF 를 다시 장면으로 푼다(만든 파일이 정말 그 그림인지 보려고)
function readGif(b) {
  const u16 = (i) => b[i] | (b[i + 1] << 8), W0 = u16(6), H0 = u16(8), frames = [], screen = new Uint8Array(W0 * H0).fill(255);
  let i = 13 + 3 * (1 << ((b[10] & 7) + 1)), clear = -1, cs = 0;
  while (b[i] !== 0x3b) {
    if (b[i] === 0x21 && b[i + 1] === 0xf9) { clear = b[i + 3] & 1 ? b[i + 6] : -1; cs = u16(i + 4); i += 8; }
    else if (b[i] === 0x21) { i += 2; while (b[i]) i += b[i] + 1; i += 1; }
    else {
      assert.equal(b[i], 0x2c);
      const x = u16(i + 1), y = u16(i + 3), w = u16(i + 5), h0 = u16(i + 7), min = b[i + 10], data = [];
      i += 11;
      while (b[i]) { for (let k = 1; k <= b[i]; k++) data.push(b[i + k]); i += b[i] + 1; }
      i += 1;
      const px = unLzw(min, data);
      assert.equal(px.length, w * h0);
      px.forEach((c, k) => { if (c !== clear) screen[(y + Math.floor(k / w)) * W0 + x + (k % w)] = c; });
      frames.push({ px: screen.slice(), cs });
    }
  }
  return { width: W0, height: H0, frames };
}
function unLzw(min, data) {
  const CLEAR = 1 << min, out = [];
  let size, table, prev, at = 0, acc = 0, have = 0;
  const reset = () => { table = Array.from({ length: CLEAR + 2 }, (_, k) => [k]); size = min + 1; prev = null; };
  reset();
  for (;;) {
    while (have < size) { acc |= data[at++] << have; have += 8; }
    const code = acc & ((1 << size) - 1);
    acc >>>= size; have -= size;
    if (code === CLEAR) { reset(); continue; }
    if (code === CLEAR + 1) return out;
    const word = table[code] || [...prev, prev[0]];
    for (const v of word) out.push(v);
    if (prev && table.length < 4096) { table.push([...prev, word[0]]); if (table.length === 1 << size && size < 12) size += 1; }
    prev = word;
  }
}

await check("움직이는 그림 파일: 만든 GIF 를 풀면 장면이 한 칸도 다르지 않고, 보이는 시간도 그대로", () => {
  const width = 97, height = 61, palette = Array.from({ length: 24 }, (_, k) => [k * 10, 255 - k * 10, k]);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = Uint8Array.from({ length: width * height }, () => Math.floor(rnd() * 24)), dot = noise.slice(), flat = new Uint8Array(width * height).fill(3);
  dot[width * 30 + 40] = (dot[width * 30 + 40] + 1) % 24;
  const px = [noise, dot, dot, flat, noise, flat];                 // 다 다른 장면 · 한 칸만 다른 장면 · 똑같은 장면
  const frames = px.map((p) => ({ px: p, ms: 83.4 })), gif = readGif(G.encodeGif({ width, height, palette, frames }));
  assert.deepEqual([gif.width, gif.height, gif.frames.length], [width, height, px.length]);
  gif.frames.forEach((f, i) => assert.deepEqual(f.px, px[i], `장면 ${i}`));
  assert.equal(gif.frames.reduce((n, f) => n + f.cs, 0), Math.round((83.4 * px.length) / 10));
});

// 시험용 장면: 어깨너비 128px. 손은 점 21개를 동그랗게 놓은 것(수어 모양 아님)
const dots21 = (x, y) => ({ label: "Right", landmarks: Array.from({ length: 21 }, (_, k) => [x + Math.cos(k) * 0.03, y + Math.sin(k) * 0.04, k / 100]) });
const shot = (t0, ...hands) => ({ width: 640, height: 480, t: t0, hands, face: null, body: { rs: [0.4, 0.5], ls: [0.6, 0.5], re: null, le: null, rw: null, lw: null } });

await check("점과 선 그림: 수어하는 동안만 남기고, 잠깐 안 잡힌 장면은 건너뛰되 없는 손을 지어내지 않는다", () => {
  const up = dots21(0.45, 0.6), rest = dots21(0.4, 0.97);
  const all = Array.from({ length: 31 }, (_, i) => i * 100).map((ms) => {
    if (ms < 500 || ms > 2500) return shot(ms, rest);                // 손을 내려 둠
    if (ms === 900 || ms === 1000) return shot(ms);                   // 0.3초 동안 안 잡힘 → 건너뜀
    if (ms > 1500 && ms < 2200) return shot(ms);                     // 0.7초 넘게 안 잡힘 → 그대로 둠
    return shot(ms, up);
  });
  const kept = FG.steady(FG.trimmed(all)), at = kept.map((f) => f.t);
  assert.ok(kept.every((f) => all.includes(f)), "찍은 장면만");
  assert.deepEqual([at[0], at[at.length - 1]], [300, 2700]);
  assert.ok(!at.includes(900) && !at.includes(1000) && at.includes(1600) && at.includes(2100));
  assert.deepEqual(FG.trimmed([shot(0), shot(100)]), []);             // 손이 한 번도 없으면 그림을 만들지 않음
});

await check("점과 선 그림: 찾은 손만 그리고, 내려놓은 손 때문에 사람이 작아지지 않고, 같은 장면은 늘 같은 그림", () => {
  const paint = FG.createPainter(), up = shot(0, dots21(0.45, 0.6)), none = shot(100), WHITE = 2;
  const at = FG.placeOf([up, none]), white = (f) => paint(f, at).filter((v) => v === WHITE).length;
  assert.ok(white(up) > 400);
  assert.equal(white(none), 0);
  assert.equal(paint(up, at).length, FG.SIZE ** 2);
  assert.deepEqual(paint(up, at), paint(up, at));
  for (const p of up.hands[0].landmarks) { const X = p[0] * 640 * at.s + at.x, Y0 = p[1] * 480 * at.s + at.y; assert.ok(X > 0 && X < FG.SIZE && Y0 > 0 && Y0 < FG.SIZE); }
  assert.equal(FG.placeOf([shot(0, dots21(0.45, 0.6), dots21(0.2, 0.98)), none]).s, at.s);
  assert.equal(FG.FACE.length, new Set(FG.FACE).size, "얼굴 점 번호가 겹치지 않음");
});

// 장면 읽기(figure-read.js)를 가짜 일꾼으로: 손 일꾼은 hands.js 의 handTracker 를 바꿔 끼우고, 몸·얼굴 일꾼은 가짜 Worker 가 바로 답한다
await check("점 찾기: 손 일꾼이 카메라의 마지막 장면을 보고 있으면 기다렸다가 모든 장면을 보고, 장면은 하나도 남기지 않는다", async () => {
  const { handTracker } = await imp("js/ai/hands.js"), { createReader } = await imp("js/ai/figure-read.js"), { FACE } = await imp("js/ai/figure.js");
  const fakeDir = fs.mkdtempSync(path.join(os.tmpdir(), "sueo42-")), sources = CONFIG.AI_SOURCES; globalThis.__stamps = [];
  fs.writeFileSync(path.join(fakeDir, "vision_bundle.mjs"), `const many = (n) => Array.from({ length: n }, (_, i) => ({ x: i / 100, y: .5, visibility: i === 16 ? .1 : .9 }));
export const FilesetResolver = { forVisionTasks: async (w) => w };
export const PoseLandmarker = { createFromOptions: async () => (globalThis.__poses = (globalThis.__poses || 0) + 1, { detectForVideo: (b, ts) => { if (!(b.width > 0)) globalThis.__empty = true; globalThis.__stamps.push(ts); return { landmarks: [many(33)] }; }, close() {} }) };
export const FaceLandmarker = { createFromOptions: async () => ({ detectForVideo: () => ({ faceLandmarks: [many(478)] }), close() {} }) };`);
  const keep = { Worker: globalThis.Worker, document: globalThis.document, bitmap: globalThis.createImageBitmap }, open = new Set();
  const pic = (n) => { const b = { n, width: 4, close() { b.width = 0; open.delete(b); } }; open.add(b); return b; };
  globalThis.document = { baseURI: "http://localhost/" };
  globalThis.createImageBitmap = async (b) => { if (!open.has(b)) throw new Error("이미 버린 장면"); return pic(b.n); };
  globalThis.Worker = class { postMessage(m) { setTimeout(() => { if (m.type === "init") this.onmessage({ data: { type: "ready" } }); else { m.bitmap.close(); this.onmessage({ data: { type: "points", id: m.id, body: null, face: null } }); } }, 1); } terminate() {} };
  let busy = false, waiting = [], refused = 0;
  const free = () => { busy = false; waiting.splice(0).forEach((f) => f()); };
  const fakes = {
    usingWorker: true,
    loadWorker: () => Promise.resolve(),
    whenIdle: () => (busy ? new Promise((f) => waiting.push(f)) : Promise.resolve()),
    send: async (b, ts, { onHands }) => { if (busy) { refused++; return { sent: false }; } busy = true; const copy = await createImageBitmap(b); setTimeout(() => { copy.close(); free(); onHands([{ n: b.n }]); }, 2); return { sent: true }; },
  };
  const real = Object.fromEntries([...Object.keys(fakes), "detect"].map((k) => [k, Object.getOwnPropertyDescriptor(handTracker, k)]));
  const put = (k, value) => Object.defineProperty(handTracker, k, { configurable: true, value });
  Object.entries(fakes).forEach(([k, v]) => put(k, v));
  try {
    const shots = () => Array.from({ length: 8 }, (_, n) => ({ t: n * 80, width: 4, height: 3, bmp: Promise.resolve(pic(n)) }));
    busy = true; setTimeout(free, 30);                                 // 카메라의 마지막 장면을 아직 보는 중
    const reader = createReader(), seen = [], out = await reader.read(shots(), (f, i) => seen.push(i));
    assert.ok(refused > 0, "바쁜 때를 겪음");
    assert.deepEqual(out.map((f) => f.hands[0].n), [0, 1, 2, 3, 4, 5, 6, 7]); assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7]);
    assert.equal(open.size, 0, "다 본 뒤 남은 장면");
    busy = true; const cut = reader.read(shots(), () => {}); setTimeout(() => reader.stop(), 10); assert.equal(await cut, null);   // 기다리는 도중에 나감
    free(); await new Promise((r) => setTimeout(r, 20)); assert.equal(open.size, 0, "그만둔 뒤 남은 장면");
    // 일꾼을 못 쓰는 브라우저(예전 아이폰): 손도 몸·얼굴도 화면 스레드에서 본다. MediaPipe 자리에는 가짜 파일
    reader.close(); put("usingWorker", false); put("loadWorker", () => Promise.reject(new Error("일꾼에서 WebGL 을 못 씀"))); put("detect", (b) => { if (b.n === 3) throw new Error("이 장면만 고장"); return [{ n: b.n }]; });
    globalThis.Worker = class { constructor() { throw new Error("일꾼을 띄우면 안 됨"); } };
    CONFIG.AI_SOURCES = [{ MEDIAPIPE_DIR: "file:///없는-곳" }, { MEDIAPIPE_DIR: pathToFileURL(fakeDir).href }].map((x) => ({ ...x, POSE_MODEL_URL: "p", FACE_MODEL_URL: "f" }));      // 첫 주소가 안 되면 다음 주소
    const old = createReader(), got = await old.read(shots(), () => {});
    assert.deepEqual(got.map((f) => (f.hands[0] ? f.hands[0].n : null)), [0, 1, 2, null, 4, 5, 6, 7]);
    assert.deepEqual(got[0].body, { rs: [.12, .5], ls: [.11, .5], re: [.14, .5], le: [.13, .5], rw: null, lw: [.15, .5] }, "흐린 손목은 없는 점");
    assert.equal(got[0].face.length, FACE.length); assert.equal(open.size, 0, "화면 스레드에서 다 본 뒤 남은 장면");
    const before = globalThis.__stamps.slice(); await old.read(shots(), () => {}); assert.ok(globalThis.__stamps.length > before.length && globalThis.__stamps.every((x, i, l) => !i || x > l[i - 1]), "시각은 늘 커짐(같은 장면을 다시 봐도)");
    const half = old.read(shots(), () => {}); setTimeout(() => old.close(), 4); assert.equal(await half, null); await new Promise((r) => setTimeout(r, 20)); assert.equal(open.size, 0, "화면 스레드에서 그만둔 뒤 남은 장면");
    for (let i = 0; i < 5; i++) { const again = createReader(); await again.load(); again.close(); }      // 드나들어도 새로 만들지 않음(WebGL 이 쌓이면 손 찾기가 멈춤)
    assert.equal(globalThis.__poses, 1);
    const gone = pic(0); gone.close(); const { createFinder } = await imp("js/ai/figure-find.js"), f = await createFinder({ bundle: `${pathToFileURL(fakeDir).href}/vision_bundle.mjs`, pick: FACE });
    assert.deepEqual(f.find(gone, 1), { body: null, face: null }); assert.ok(!globalThis.__empty, "이미 버린 장면은 MediaPipe 에 넘기지 않음");
  } finally {
    for (const [k, d] of Object.entries(real)) Object.defineProperty(handTracker, k, d);
    globalThis.Worker = keep.Worker; globalThis.document = keep.document; globalThis.createImageBitmap = keep.bitmap;
    CONFIG.AI_SOURCES = sources; fs.rmSync(fakeDir, { recursive: true, force: true }); delete globalThis.__stamps; delete globalThis.__poses; delete globalThis.__empty;
  }
});

await check("손 찾기(화면 스레드): 속도를 재는 도중에 카메라가 꺼져도 고장 나지 않고, 고장 나면 새로 만들어 되살아난다", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sueo42-")), sources = CONFIG.AI_SOURCES, keep = { document: globalThis.document, bitmap: globalThis.createImageBitmap, warn: console.warn };
  // 진짜 MediaPipe 처럼: 빈 장면이나 뒤로 간 시각을 받으면 그 뒤로 계속 실패하는 가짜
  fs.writeFileSync(path.join(dir, "vision_bundle.mjs"), `export const FilesetResolver = { forVisionTasks: async (w) => w };
export const HandLandmarker = { createFromOptions: async (f, o) => { globalThis.__hands.push(o.baseOptions.delegate); let bad = false, last = -1; return { close() {}, detectForVideo(v, ts) { if (!((v.videoWidth ?? v.width) > 0) || ts <= last) bad = true; last = ts; if (bad) throw new Error("Graph has errors"); return { handedness: [[{ categoryName: "Left" }]], landmarks: [[{ x: .1, y: .2, z: .3 }]] }; } }; } };
export const PoseLandmarker = { createFromOptions: async () => ({ detectForVideo: () => ({ landmarks: [] }), close() {} }) };`);
  globalThis.__hands = []; globalThis.document = { baseURI: "http://localhost/" }; console.warn = () => {};
  let open = 0; globalThis.createImageBitmap = async (v) => { if (!(v.videoWidth > 0)) throw new Error("빈 장면"); open++; return { width: v.videoWidth, height: 3, close() { open--; } }; };
  CONFIG.AI_SOURCES = [{ MEDIAPIPE_DIR: pathToFileURL(dir).href, HAND_MODEL_URL: "h", POSE_MODEL_URL: "p" }];
  try {
    const { handTracker: k } = await import(`${pathToFileURL(path.join(APP, "js/ai/hands.js")).href}?own`), video = { videoWidth: 0 };
    const hand = [{ label: "Left", landmarks: [[.1, .2]] }], wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await k.load(); await k.tune(video); assert.equal(open, 0); video.videoWidth = 4;      // 카메라가 이미 꺼졌으면 재지 않고 다음에
    const measuring = k.tune(video); setTimeout(() => { video.videoWidth = 0; }, 60); await measuring;      // 재는 도중에 화면을 나감
    assert.equal(open, 0, "재려고 떠 둔 장면은 버림"); assert.deepEqual(k.detect(video, 1), [], "빈 장면은 넘기지 않음");
    video.videoWidth = 4; assert.deepEqual(k.detect(video, performance.now()), hand); assert.deepEqual(k.detect(video, 5, { z: true })[0].landmarks, [[.1, .2, .3]], "앞선 시각도 됨");
    assert.equal(globalThis.__hands.length, 1, "멀쩡하면 다시 만들지 않음");
    for (let i = 1; i <= 4; i++) {      // 넘겨진 뒤 고장(그래픽이 끊김 등)
      const sick = { get videoWidth() { sick.n = (sick.n || 0) + 1; return sick.n > 1 ? 0 : 4; } };
      assert.deepEqual(k.detect(sick, performance.now()), []); await wait(15);
      assert.deepEqual(k.detect(video, performance.now()), i <= 3 ? hand : [], `${i}번째 고장`);
    }
    assert.equal(globalThis.__hands.length, 4, "세 번까지만 새로"); await k.load(); assert.deepEqual(k.detect(video, performance.now()), hand, "화면에 다시 들어오면 처음부터");
  } finally { globalThis.document = keep.document; globalThis.createImageBitmap = keep.bitmap; console.warn = keep.warn; CONFIG.AI_SOURCES = sources; delete globalThis.__hands; fs.rmSync(dir, { recursive: true, force: true }); }
});

await check("그림판 확인(gl.js): 아이폰용 크롬은 일꾼에서 돌리고, 일꾼에서 장면을 못 읽는 예전 아이폰은 화면 스레드로 보내고, 안드로이드는 건드리지 않는다", async () => {
  const keep = ["navigator", "document", "OffscreenCanvas"].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  const set = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value });
  const IOS = (v, tail) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${v} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${tail}`;
  let n = 0, lost = 0;
  const run = async (userAgent, { gl = true, page = false } = {}) => {
    set("navigator", { userAgent }); set("document", page ? { createElement: (x) => ({ made: x }) } : undefined);
    set("OffscreenCanvas", gl === null ? undefined : class { getContext(k) { return gl && k === "webgl2" ? { getExtension: () => ({ loseContext() { lost++; } }) } : null; } });
    const m = await import(`${pathToFileURL(path.join(APP, "js/ai/gl.js")).href}?${++n}`);
    try { const a = m.glCanvas(); m.glCanvas(); return !a.canvas ? "default" : a.canvas.made ? "page" : "off"; } catch (e) { assert.equal(e.message, m.NO_GL); return "no"; }
  };
  try {
    assert.equal(await run("Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36", { gl: false }), "default");
    assert.equal(await run("Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0", { gl: false }), "default");
    assert.equal(lost, 0);
    assert.equal(await run(IOS("17_7", "CriOS/129.0.6668.46 Mobile/15E148 Safari/604.1")), "off"); assert.equal(lost, 1, "확인에 쓴 그림판은 한 번만 만들고 놓아줌");
    assert.equal(await run(IOS("18_1", "Version/18.1 Mobile/15E148 Safari/604.1")), "off");
    assert.equal(await run(IOS("16_7", "Mobile/15E148 KAKAOTALK/10.8.5"), { gl: false }), "no");      // OffscreenCanvas 는 있지만 WebGL 은 안 됨
    assert.equal(await run(IOS("15_8", "Version/15.6 Mobile/15E148 Safari/604.1"), { gl: null }), "no");
    assert.equal(await run(IOS("16_7", "Mobile/15E148 KAKAOTALK/10.8.5"), { gl: false, page: true }), "page");
  } finally { for (const [k, d] of keep) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } }
});

await check("내가 직접 해서 보내기: 카메라 장면을 밖으로 내보내는 길이 없고, 일꾼 파일이 오프라인 저장 목록에 있다", () => {
  const read = (f) => fs.readFileSync(path.join(APP, f), "utf8");
  for (const f of ["js/screens/send-me.js", "js/ai/figure-read.js", "js/ai/figure-worker.js", "js/ai/figure-find.js", "js/ai/gl.js", "js/ai/figure.js", "js/gif.js"]) assert.doesNotMatch(read(f), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|indexedDB|MediaRecorder/, f);
  assert.ok(read("sw.js").includes('"js/ai/figure-worker.js"'));
  for (const src of CONFIG.AI_SOURCES) assert.match(src.FACE_MODEL_URL, /face_landmarker\.task$/);
  assert.ok(fs.existsSync(path.join(APP, CONFIG.AI_SOURCES[CONFIG.AI_SOURCES.length - 1].FACE_MODEL_URL)), "앱에 든 얼굴 모델");
});

await check("가까운 농아인협회: 시·도 17곳이 한 번씩, 한국농아인협회 누리집으로만", () => {
  const src = fs.readFileSync(path.join(APP, "js/screens/talk.js"), "utf8"), list = JSON.parse(/const REGIONS = (\[[^\]]+\])/.exec(src)[1]);
  assert.equal(new Set(list).size, 17);
  assert.match(src, /https:\/\/www\.deafkorea\.com\/sub_introduce\/association\.php\?sch_area=\$\{encodeURIComponent\(r\)\}/);
});

// ── 카메라(12/23): 켜지는 동안 화면을 나가면 늦게 온 카메라를 바로 끄고, 두 화면이 같이 켜 달라고 해도 한 번만 켠다 ──
await check("카메라: 켜지는 중에 나가면 꺼짐 · 두 화면이 겹쳐도 한 대만 · 다시 켜기", async () => {
  const made = [], wait = [];
  const camera = () => { const track = { readyState: "live", stop() { this.readyState = "ended"; } }; made.push(track); return { getTracks: () => [track], getVideoTracks: () => [track] }; };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia: () => new Promise((ok, no) => wait.push({ ok: () => ok(camera()), no })) } } });
  globalThis.isSecureContext = true;
  const C = await imp("js/ai/camera.js"), video = { readyState: 4, setAttribute() {}, play: async () => {} }, live = () => made.filter((x) => x.readyState === "live").length;
  let p = C.startCamera(video); C.stopCamera(); wait.pop().ok();                     // 허용 창이 떠 있는 동안 나감
  assert.equal(await p, C.CAMERA_OFF); assert.equal(live(), 0); assert.equal(C.isOn(), false);
  const a = C.startCamera(video); C.stopCamera(); const b = C.startCamera(video);      // 나갔다가 바로 다른 카메라 화면으로
  assert.equal(wait.length, 1); wait.pop().ok();
  assert.deepEqual([await a, await b], [C.CAMERA_OFF, null]); assert.equal(live(), 1); assert.equal(C.isOn(), true);
  assert.equal(await C.startCamera(video), null); assert.equal(made.length, 2);        // 켜져 있으면 그대로 씀
  C.stopCamera(); assert.equal(live(), 0);
  p = C.startCamera(video); const warn = console.warn; console.warn = () => {}; wait.pop().no(Object.assign(new Error("x"), { name: "NotAllowedError" }));
  assert.equal(await p, "E-03"); console.warn = warn;
  p = C.startCamera(video); wait.pop().ok(); assert.equal(await p, null); assert.equal(live(), 1); C.stopCamera(); assert.equal(live(), 0);
});

await check("문구 표: 직접 해보기(L-) 문구에 점수·확률·%·맞음/틀림 없음", () => {
  for (const [k, v] of Object.entries(COPY)) {
    if (!k.startsWith("L-")) continue;
    assert.doesNotMatch(v, /점수|\d+점|확률|%|틀렸|맞았|정답|오답|채점/, `${k}: ${v}`);
  }
  for (const b of Object.values(BADGE_COPY)) assert.doesNotMatch(b.name + b.how + b.got, /확률|%|틀렸/);
  assert.equal(t("S4-최고", { s: 50 }), "최고 50점");
});

console.log(`\n결과: 통과 ${pass} / 실패 ${fail}`);
process.exit(fail ? 1 : 0);
