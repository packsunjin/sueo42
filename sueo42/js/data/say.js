// [수어 보내기 — 링크] (12/24) 링크에는 국립국어원 한국수어사전의 번호만 차례로 들어간다: #/say/3331-7224 = '안녕하세요'에 '무엇'으로 답함.
// 서버가 없으니 주고받은 것은 모두 링크 안에 있고, 이름·적은 글은 담지 않는다. 앱에 있는 수어(단어·숫자·문장)가 아닌 번호가 하나라도 있으면 그 링크는 읽지 않는다.
// 한 번에 하나씩: 여러 영상을 이어 붙여 새 문장을 만들지 않는다. 화면 요소를 만지지 않아 시험(Node)에서도 그대로 쓴다.
import { allWords, filterWords } from "./words.js";
import { EXTRA, NUMBERS, REAL, WORD_TOPICS, SENTENCE_TOPICS, extraByName, extraOfTopic, realOfTopic, findSigns, isDialogue } from "./talk.js";

export const MAX_TURNS = 12;            // 이보다 길어지면 앞에서부터 덜어 냄(링크가 너무 길어지지 않게)

// 사전 번호: 앱 단어 42개는 항목 페이지 주소에 들어 있고, 나머지는 id 가 곧 사전 번호. 네 목록의 번호는 겹치지 않는다(시험이 봄)
export const numberOf = (x) => (Number.isInteger(x.no) ? Number((/origin_no=(\d+)/.exec(x.page) || [])[1]) : x.id);
let table = null;
export function signOf(n) {
  const words = allWords();
  if (!table || table.count !== words.length) table = { count: words.length, map: new Map([...words, ...EXTRA, ...NUMBERS, ...REAL].map((x) => [numberOf(x), x])) };
  return table.map.get(Number(n)) || null;
}
export const textOf = (x) => x.text || x.name;

// "3331-7224" → [수어, 수어]. 하나라도 모르는 번호면 null(중간이 빠지면 누가 한 말인지 뒤바뀌어 보임)
export function readChain(s) {
  if (!/^\d{1,7}(-\d{1,7})*$/.test(String(s || ""))) return null;
  const list = String(s).split("-").slice(-MAX_TURNS).map(signOf);
  return list.every(Boolean) ? list : null;
}
export const writeChain = (list) => list.slice(-MAX_TURNS).map(numberOf).join("-");
// 친구에게 보내는 주소: say.html 은 대화창에 '수어로 말을 걸었어요' 카드가 보이게 하려고 따로 둔 작은 쪽(열면 바로 앱의 #/say/… 로 감)
export const chainUrl = (list, base) => new URL(`say.html#${writeChain(list)}`, base).href;
// 마지막 말을 한 쪽 = 상대. 뒤에서부터 번갈아 상대·나
export const sideOf = (list, i) => ((list.length - 1 - i) % 2 ? "me" : "them");

// ── 고르는 목록 ──
const byName = (name) => allWords().find((w) => w.name === name) || extraByName(name);
const FIRST = ["안녕하세요", "반갑다", "감사합니다", 357275, 359442];      // 숫자는 문장 번호: 내일 몇 시에 만날까요? / 영화 어땠어요?
// 권하는 대답: 그 말에 어울리는 수어를 앞에 놓을 뿐이고, 아래 목록에 전부 있다(무엇이 맞는 답인지 정하지 않음). AI 도구(클로드)로 쓴 초안, 농인 감수 전.
const AFTER_WORD = `안녕하세요 안녕하세요 반갑다 이름|안녕 안녕 반갑다 어디|반갑다 반갑다 안녕하세요 이름|감사합니다 괜찮다 감사합니다|미안하다 괜찮다 이해 왜|부탁 예 무엇 안되다|수고 감사합니다 수고|축하 감사합니다 기쁘다
만나다 좋다 언제 어디|헤어지다 안녕 내일 감사합니다|약속 언제 어디 바쁘다|언제 지금 오늘 내일 저녁|어디 여기 집 학교 식당|누구 나 친구 가족 선생님|무엇 영화 운동 여행 책|왜 바쁘다 피곤 모르다|어떻게 버스 전화 모르다|얼마 비싸다 무료 모르다|질문 무엇 예
예 감사합니다 언제 좋다|아니다 왜 이해 괜찮다|싫다 왜 이해 괜찮다|이해 감사합니다 좋다|같이 좋다 언제 어디|좋다 언제 어디 감사합니다|괜찮다 감사합니다 좋다|안되다 왜 언제 괜찮다|모르다 설명 다시 괜찮다|가다 어디 언제 같이|보다 무엇 좋다 언제|힘들다 이해 괜찮다 왜
취미 영화 운동 여행 음악|영화 좋다 언제 무엇|운동 같이 좋다 싫다|여행 좋다 어디 언제|음악 좋다 무엇 같이|책 좋다 무엇 어렵다|생일 축하 언제 선물|선물 감사합니다 무엇 기쁘다|배고프다 먹다 식당 같이|먹다 무엇 맛있다 같이|맛있다 먹다 어디 같이|커피 좋다 같이 뜨겁다|식당 어디 같이 예약
기쁘다 왜 좋다 축하|슬프다 왜 걱정 괜찮다|화나다 왜 미안하다 이해|걱정 괜찮다 감사합니다 왜|사랑 사랑 감사합니다|피곤 집 커피 이해|졸리다 집 커피 이해|답답하다 왜 천천히 이해|아프다 병원 약 걱정|덥다 물 이해 집|춥다 따뜻하다 커피 집|바쁘다 이해 언제 괜찮다|어렵다 천천히 다시 설명
지금 좋다 안되다 어디|오늘 좋다 안되다 어디|내일 좋다 안되다 어디|저녁 좋다 안되다 어디|기다리다 예 천천히 바쁘다|천천히 예 미안하다|다시 예 미안하다|급하다 왜 병원 화장실|잃어버리다 찾다 무엇 걱정`;
const AFTER_LINE = `357986 모르다 예쁘다 사진|357403 반갑다 알다 어디|357169 좋다 잘하다 같이|357488 멋지다 좋다 같이|359402 좋다 같이 어렵다|357560 예쁘다 좋다 왜|357337 예쁘다 좋다 왜|361266 사진 예쁘다 같이|357637 멋지다 왜 어렵다|357351 멋지다 잘하다 음악|357408 알다 왜 멋지다|358053 좋다 누구 친구|357816 기쁘다 좋다 가족|357794 좋다 전화 문자
357480 배우다 영화 쉽다|357354 모르다 학생 학교|357547 괜찮다 맛있다 좋다|357472 여행 집 없다 모르다|357321 가능 안되다 같이|357303 모르다 찾다 같이|357482 약속 바쁘다 잃어버리다|357418 여기 모르다 찾다|357481 부탁 질문 급하다
357604 좋다 언제 바쁘다 안되다|357275 아침 낮 저녁 안되다|357722 학교 식당 집 모르다|359442 좋다 만족 어렵다 졸리다|357976 예 기다리다 아니다|357276 지금 아침 낮 모르다|357277 지금 아침 낮 모르다|357278 지금 저녁 배고프다 모르다|357514 알다 어디 바쁘다|357989 싫다 괜찮다 집|357730 괜찮다 이해 언제|357982 바쁘다 좋다 누구
356949 예 기다리다 뜨겁다|357033 기다리다 언제 괜찮다|357578 같이 어디 배고프다|357419 무엇 맛있다 배고프다|357532 멋지다 맛있다 배고프다|359440 감사합니다 커피 모르다|356836 맛있다 먹다 좋다|357045 같이 비싸다 좋다|357329 예쁘다 보다 비싸다|359393 어디 예쁘다 멋지다|358041 할인 좋다 누구|357968 할인 반갑다 좋다
359438 이해 급하다 괜찮다|358051 천천히 알다 좋다|359444 위험 신중 알다|357629 위험 신중 감사합니다|357621 신중 천천히 알다|358050 같이 가다 알다|357330 지하철 같이 좋다|357401 피곤 멋지다 이해|357200 피곤 이해 급하다|358000 멋지다 운동 피곤|357281 위험 알다 감사합니다|359435 알다 왜 모르다
357309 병원 걱정 약|357446 걱정 병원 천천히|357736 기쁘다 좋다 약|357618 걱정 병원 천천히|357992 이해 피곤 배고프다|357295 이해 걱정 힘들다|357470 춥다 따뜻하다 이해|357518 이해 춥다 덥다|357376 이해 괜찮다 천천히|359386 이해 괜찮다 멋지다|357053 감사합니다 좋다 기쁘다|357571 찾다 모르다 여기|358010 전화 찾다 모르다|357700 괜찮다 누구 다시|357170 좋다 언제 어렵다|357682 축하 무엇 선물|357087 이해 영화 괜찮다
357863 감사합니다 아니다 어렵다|358015 잘하다 멋지다 같이|358528 누구 멋지다 좋다|357327 알다 배우다 맞다|357353 반갑다 알다 이해|356955 이해 대화 같이|357564 좋다 기쁘다 가족|357443 이해 답답하다 적다|357198 이해 미안하다 마스크|357558 알다 이해 문자|358530 답답하다 알다 이해|357163 맞다 배우다 이해|357812 배우다 지문자 멋지다|358056 멋지다 같이 좋다|357556 멋지다 어디 보다|359418 이해 만나다 왜|358042 이해 문자 알다|357162 멋지다 여행 사진|358012 알다 왜 같이|359446 멋지다 어디 알다|357064 같이 어디 언제|357138 왜 다시 걱정|357655 나 누구 이해|357350 알다 어렵다 감사합니다
357284 다시 천천히 미안하다|357459 질문 감사합니다 알다|359414 미안하다 알다 다시|359424 좋다 미안하다 영화|357259 미안하다 다시 천천히|357316 멋지다 책 좋다|357279 지금 아침 저녁 모르다`;
export const REPLIES = new Map((AFTER_WORD + "|" + AFTER_LINE).split(/[|\n]/).map((x) => x.split(" ")).map(([k, ...v]) => [k, v]));
const ASKS = ["예", "아니다", "모르다", "좋다", "괜찮다", "다시"], TELLS = ["좋다", "알다", "괜찮다", "왜", "감사합니다", "다시"];      // 어디에나 쓰는 대답: 물음에 / 그냥 하는 말에
export function suggest(last, max = 4) {
  if (!last) return FIRST.map((x) => (typeof x === "number" ? signOf(x) : byName(x))).filter(Boolean);
  const often = last.real ? (last.text.trim().endsWith("?") ? ASKS : TELLS) : ASKS;
  return [...new Set([...(REPLIES.get(last.real ? String(last.id) : last.name) || []), ...often.filter((n) => n !== last.name)])].map(byName).filter(Boolean).slice(0, max);
}
// 묶음: 말(주제별 + 배우는 42개 + 숫자) / 문장(주제별, 두 사람 말이 함께 든 영상은 뺌)
const TOPIC_ORDER = ["대답", "인사", "묻는 말", "때", "마음과 몸", "함께", "가게", "길", "사람", "대화"];
export const wordGroups = () => [...TOPIC_ORDER.filter((x) => WORD_TOPICS.includes(x)), ...WORD_TOPICS.filter((x) => !TOPIC_ORDER.includes(x))].map((name) => ({ name, list: extraOfTopic(name) }));
export const lineGroups = () => SENTENCE_TOPICS.map((name) => ({ name, list: realOfTopic(name).filter((s) => !isDialogue(s)) }));

// 적은 말로 찾기: 글에 나온 말의 수어 → 이름·표제어가 맞는 말 → 그 글이 그대로 든 문장
export function lookFor(text, max = 24) {
  const q = String(text).trim(), flat = q.replace(/\s+/g, "");
  if (!flat) return [];
  const num = /^\d+$/.test(flat) ? NUMBERS.filter((n) => n.value === Number(flat)) : [];
  const lines = flat.length > 1 && !/^[ㄱ-ㅎ]+$/.test(flat) ? REAL.filter((s) => !isDialogue(s) && s.text.replace(/\s+/g, "").includes(flat)) : [];
  return [...new Set([...num, ...findSigns(q).map((f) => f.sign), ...filterWords(allWords(), q), ...filterWords(EXTRA, q), ...lines])].slice(0, max);
}
