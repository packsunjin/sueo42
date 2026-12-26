// [길] (12/23) 홈의 길 = 단계마다 수업 2개 + 대화 1개(21칸). 어디까지 했는지, 다음에 할 것이 무엇인지, 홈에 단계를 어떤 순서로 보일지 여기 한 곳에서 정한다.
// 홈 맨 위의 말 거는 영상·큰 버튼·'여기서부터' 칸이 모두 nextStep() 하나를 쓴다. 잠금은 없다(어느 칸이든 눌러서 할 수 있음).
// 수업을 했는지는 '그 수업 단어를 모두 해 봤는지'로 본다 → 예전 버전부터 쓰던 기록이 그대로 이어진다.
import { LESSONS, lessonsOf } from "../data/lessons.js";
import { SCENES, stageScene, openScenes } from "../data/scenes.js";
import { REAL, isDialogue } from "../data/talk.js";
import { stageSentence } from "../data/sentences.js";
import { isTried, sceneDone } from "./progress.js";

export const STAGES = [...new Set(LESSONS.map((l) => l.stage))];
export const stepsOf = (stage) => [
  ...lessonsOf(stage).map((lesson) => ({ key: lesson.id, kind: "lesson", stage, lesson })),
  { key: stageScene(stage).id, kind: "talk", stage, scene: stageScene(stage) },
];

const byName = (words) => new Map(words.map((w) => [w.name, w]));
export function lessonDone(state, lesson, words) {
  const m = byName(words);
  return lesson.words.every((n) => { const w = m.get(n); return w && isTried(state, w.no); });
}
// 단계 대화: 끝까지 했거나, 예전 버전에서 그 자리에 있던 '마무리 문장'을 만들었으면 한 것으로 본다
export const talkDone = (state, stage) => sceneDone(state, stageScene(stage).id) || !!(state.sentences || {})[(stageSentence(stage) || {}).id];
export const stepDone = (state, step, words) => (step.kind === "lesson" ? lessonDone(state, step.lesson, words) : step.stage ? talkDone(state, step.stage) : sceneDone(state, step.scene.id));
export const stagePathDone = (state, stage, words) => stepsOf(stage).every((x) => stepDone(state, x, words));

// 다음에 할 것: 길의 첫 빈칸 → 언제나 할 수 있는 대화 중 안 한 것 → 날마다 다른 실제 문장 하나
export function nextStep(state, words, today) {
  for (const n of STAGES) for (const step of stepsOf(n)) if (!stepDone(state, step, words)) return step;
  const open = openScenes().find((x) => !sceneDone(state, x.id));
  if (open) return { key: open.id, kind: "talk", stage: null, scene: open };
  const list = REAL.filter((r) => !isDialogue(r)), day = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86400000);
  const real = list[day % list.length];
  return { key: `real-${real.id}`, kind: "real", stage: null, real };
}
// (12/26) 홈에 단계를 보이는 순서: 지금 하는 단계(펼쳐 둠) → 남은 단계 → 끝낸 단계. 1~7 그대로면 뒤 단계를 하는 사람은 지금 단계가 화면 아래로 밀려 안 보인다.
// 단계를 다 끝냈으면 now 는 null
export function stageOrder(state, words, next) {
  const now = next.stage || null, done = STAGES.filter((n) => stagePathDone(state, n, words));
  return { now, rest: STAGES.filter((n) => n !== now && !done.includes(n)), done };
}
export const pathCount = (state, words) => STAGES.flatMap(stepsOf).filter((x) => stepDone(state, x, words)).length;
export const PATH_SIZE = STAGES.length * 3;
export { SCENES };
