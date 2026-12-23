// [수업 자료] (12/23) 단계마다 수업 2개. 수업 하나 = 상대가 수어로 한 말 1~2개 + 그 말에 대답할 때 쓰는 단어 2~4개.
// 상대 말과 대답은 그 단계 '상황 대화'(scenes.js)의 차례를 그대로 쓴다(turns 의 id = 그 대화의 차례 id). 새 문장을 만들지 않는다.
// lead: 그 말이 나온 자리(뜻은 적지 않음 — 수업 첫 화면에서 알아보는 것이 목적). AI 도구로 쓴 초안, 농인 감수 전.
import { stageScene, turnOf } from "./scenes.js";

const RAW = [
  ["1a", 1, ["좋다", "가다", "안되다"], [["ask", "친구가 말을 걸어요."]]],
  ["1b", 1, ["괜찮다", "보다", "힘들다"], [["when", "친구와 약속을 잡고 있어요."], ["busy", "며칠 뒤에 친구를 만났어요."]]],
  ["2a", 2, ["알다", "모르다", "내키다"], [["ball", "새로 사귄 친구가 자기 이야기를 해요."]]],
  ["2b", 2, ["잘하다", "가능", "지하철"], [["game", "친구가 같이 하자고 해요."], ["place", "어디서 만날지 이야기해요."]]],
  ["3a", 3, ["반갑다", "만족", "어지럽다", "맞다"], [["how", "친구와 영화를 보고 나왔어요."]]],
  ["3b", 3, ["신중", "잃어버리다"], [["phone", "친구가 가방을 뒤지고 있어요."], ["ice", "이제 집에 가요."]]],
  ["4a", 4, ["찾다", "없다", "화장실"], [["form", "나는 행사장 안내 데스크에 있어요."], ["camera", "다른 사람이 왔어요."]]],
  ["4b", 4, ["사용", "건너다", "돈"], [["toilet", "안내 데스크에 또 다른 사람이 왔어요."], ["price", "한 사람이 더 왔어요."]]],
  ["5a", 5, ["지금", "빨리", "시간"], [["start", "수어 교실에서 옆 사람이 말을 걸어요."]]],
  ["5b", 5, ["다시", "있다", "필요"], [["list", "옆 사람이 곤란해 보여요."], ["book", "선생님이 왔어요."]]],
  ["6a", 6, ["따뜻하다", "춥다", "다르다"], [["cold", "친구들과 여행을 떠나는 아침이에요."]]],
  ["6b", 6, ["버스", "택시", "기다리다"], [["how", "무엇을 타고 갈지 이야기해요."], ["ready", "이제 떠날 시간이에요."]]],
  ["7a", 7, ["병원", "급하다", "천천히"], [["cough", "친구가 기운이 없어 보여요."], ["pill", "다음 날 친구를 다시 만났어요."]]],
  ["7b", 7, ["받다", "사다", "학교"], [["text", "친구가 휴대폰을 보다가 말해요."], ["gift", "친구가 웃으며 말해요."]]],
];

export const LESSONS = RAW.map(([id, stage, words, turns], i) => ({ id, stage, part: i % 2 + 1, words, turns: turns.map(([turn, lead]) => ({ id: turn, lead })) }));
export const lessonById = (id) => LESSONS.find((l) => l.id === id);
export const lessonsOf = (stage) => LESSONS.filter((l) => l.stage === Number(stage));
export const lessonOfWord = (name) => LESSONS.find((l) => l.words.includes(name));

// 이 수업까지 배운 단어 이름들(대답 보기는 이 안에서만 보여 준다)
export function taughtBy(lesson) {
  return new Set(LESSONS.slice(0, LESSONS.indexOf(lesson) + 1).flatMap((l) => l.words));
}

// 수업의 상대 말: 그 단계 대화의 차례 + 이 수업의 자리 설명 + 배운 대답만. 다음 차례(next)는 쓰지 않는다
export function lessonTurns(lesson) {
  const scene = stageScene(lesson.stage), taught = taughtBy(lesson);
  return lesson.turns.map(({ id, lead }) => {
    const turn = turnOf(scene, id);
    return { ...turn, lead, replies: turn.replies.filter((r) => !r.extra && taught.has(r.word)) };
  });
}
