// [설정] 주소·열 이름·게임 숫자를 바꾸는 곳. 다른 파일은 고치지 않아도 되게 한다.
import { inApp } from "./js/native.js";

export const CONFIG = {
  SITE_URL: "https://sueo42.onrender.com/",   // (12/31) 설치한 앱에서 친구에게 보내는 링크의 웹 주소(웹에서는 지금 열린 주소). 옮기면 index.html·say.html 의 og:image 도 같이
  WORDS_CSV_URL: "data/words.csv",        // 이 파일만 읽는다(시트 직접 읽기 없음)
  STORAGE_KEY: "sueo42-v1",               // game.md 7절
  COLUMNS: {
    number: "번호", name: "단어", headword: "사전 표제어", handshape: "수형 설명",
    video: "영상", category: "분류", page: "항목 페이지", aihub: "AI-Hub 문장 수", stage: "단계",
  },
  // 출처 문구는 여기 두지 않고 js/copy.js 의 C-12·C-19·I-04 를 그대로 쓴다

  // ── AI 모델 (3-4 에서 채움). 비어 있으면 직접 해보기 순위는 "시험용"(무작위) ──
  MODEL_URL: "model/model.json",          // 3-4(11/16) 연결. 비우면 "시험용"(무작위)
  MODEL_LABELS_URL: "model/labels.json",
  // (12/09) 무거운 AI 파일(약 24MB)은 무료 공개 CDN 에서 먼저 받는다 — Render 월 전송량(무료 5GB)을 아끼려고.
  // CDN 파일은 vendor/ 복사본과 바이트까지 같은 파일(12/09 비교함). CDN 이 안 되면 두 번째(vendor/)로 다시 받는다
  AI_SOURCES: [
    {
      TFJS_URL: "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js",
      MEDIAPIPE_DIR: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14",
      HAND_MODEL_URL: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
      POSE_MODEL_URL: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
      FACE_MODEL_URL: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    },
    {
      TFJS_URL: "vendor/tfjs@4.22.0/tf.min.js",
      MEDIAPIPE_DIR: "vendor/mediapipe/tasks-vision@0.10.14",
      HAND_MODEL_URL: "vendor/mediapipe/hand_landmarker/float16-1/hand_landmarker.task",
      POSE_MODEL_URL: "vendor/mediapipe/pose_landmarker/lite-float16-1/pose_landmarker_lite.task", // 11/16 몸 기준 위치(코·양어깨)
      FACE_MODEL_URL: "vendor/mediapipe/face_landmarker/float16-1/face_landmarker.task", // 12/24 점과 선 그림의 얼굴(내가 직접 해서 보내기에서만 받음)
    },
  ],
  MEDIAPIPE_FILE: "vision_bundle.mjs",
  LAB_RECORD_SECONDS: 3,                  // 사전 영상 길이를 모를 때만 쓰는 값. 11/16 부터 녹화 = 사전 영상 길이(LAB_RECORD_MIN~MAX 로 자름)
  LAB_RECORD_MIN: 2,
  LAB_RECORD_MAX: 8,
  LAB_MIN_HAND_RATIO: 0.5,                // (11/16 부터 앱은 안 씀 — 동작 뒤 손을 내리면 비율이 떨어져 E-09 가 났음. 시험 파일용으로 남김)
  LAB_MIN_HAND_FRAMES: 10,               // 손이 잡힌 프레임이 이보다 적으면 E-09(약 0.3초)
  LAB_RANK_SIZE: 2,
  HANDEDNESS_FLIP: false,                 // structure.md 4-3. 11/18 실제 사람 영상 42개로 확인: false 상위1 38/42, true 5/42 → false(MediaPipe 라벨 그대로 = 실제 손)
  LAB_LOW_DATA_MAX: 3,                    // 결재 4: AI-Hub 문장 수가 이 값 이하면 L-13 안내(3-1 뒤 다시 정함)

  // ── 게임 숫자 (game.md, 2026-11-09 결재) ──
  STAGE_COUNT: 7,
  WORDS_PER_STAGE: 6,
  LEVEL_THRESHOLDS: [0, 10, 25, 45, 70, 100, 140, 190, 250, 320], // 레벨 1~10 에 필요한 누적 레벨 점수
  LEVEL_QUIZ_POINTS: 1,                   // 뜻 맞히기 1문제 = 1
  LEVEL_LAB_POINTS: 2,                    // 직접 해보기 기록 1개 = 2
  QUIZ_QUESTIONS: 6,
  CHALLENGE_STAGE: 99,                    // (11/28) 60초 챌린지의 '단계 번호'(최고 점수·랭킹 열쇠로만 씀, 실제 단계는 1~7)
  CHALLENGE_SECONDS: 60,
  QUIZ_OPTIONS: 4,
  QUIZ_POINTS_PER_ANSWER: 10,
  QUIZ_COMBO_FROM: 3,                     // (11/19) 뜻 맞히기에서만: 이 개수째 연속 정답부터
  QUIZ_COMBO_BONUS: 5,                    //   한 문제에 이만큼 더(정답 점수는 뜻 맞히기에만 — 강연 규칙)
  DAILY_GOAL: 10,                         // (11/19) 오늘의 목표: 레벨 점수와 같은 셈(뜻 맞히기 1문제 1, 직접 해보기 1번 2). 맞고 틀림은 안 봄
  STAR_STEPS: [1, 3, 5],                  // (11/19) 단어 별 1·2·3개: 그 단어를 해 본 횟수(뜻 맞히기 + 직접 해보기)
  REVIEW_DAYS: [1, 3, 7, 14, 30, 60],     // (12/23) 뜻을 맞힌 단어를 다시 보여 주는 날 수(맞힐 때마다 한 칸씩). 다른 답을 고르면 맨 앞으로
  RANKING_SIZE: 10,
  NICKNAME_MAX: 8,
  SPEECH_TO_TEXT: true,                   // (12/23) 마주 보고 대화하기 [말로 쓰기]. 말소리가 브라우저 회사 서버로 가므로 끄려면 false
  TOAST_MS: 2500,
  VIDEO_SLOW_MS: 12000,                   // (12/22) 사전 영상이 이만큼 안 오면 [다시 시도]·[건너뛰기]를 보여 준다(늦게 오면 그대로 재생)
};

// (12/31) 설치한 앱에는 AI 파일이 들어 있다 → 밖에서 받지 않는다.
// 아이폰 앱 안에서는 .mjs 를 자바스크립트로 알려 주지 않을 수 있어(그러면 불러오기가 막힘) 같은 파일을 .js 이름으로 담았다(native/scripts/make-www.mjs)
if (inApp) { CONFIG.AI_SOURCES = CONFIG.AI_SOURCES.slice(-1); CONFIG.MEDIAPIPE_FILE = "vision_bundle.js"; }

// 모델이 연결됐는지(아니면 직접 해보기 결과에 "시험용")
export const isTrialModel = () => !CONFIG.MODEL_URL;
