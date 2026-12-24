# vendor/ 파일 출처 (2026-11-09 받음)

결선장 인터넷이 불안정해도 직접 해보기가 돌도록 라이브러리를 저장소 안에 둔다(결재 2026-11-09 구조 7·8).
파일은 받은 그대로이며 고치지 않았다. 버전은 고정한다(latest 금지).

(2026-12-09) Render 무료 전송량(월 5GB)을 아끼려고 앱은 아래 "원본 주소"(CDN)에서 먼저 받고, 안 되면 이 vendor/ 복사본을 쓴다(`config.js` AI_SOURCES). 사전 영상 복사본(`media/sldict/`)도 jsDelivr(이 저장소 커밋 b217c58의 같은 파일)에서 먼저 받는다(`sw.js` VIDEO_CDN).

| 파일 (vendor/…) | 원본 주소 | 크기(바이트) | sha256 |
|---|---|---|---|
| mediapipe/tasks-vision@0.10.14/vision_bundle.mjs | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs | 136,870 | e77f281f9619150d937023c355bae170e9120e3b9e43f1e23a2a7bee07197669 |
| mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.js | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.js | 209,826 | 9440cf0cc0cea21800e31581ec32aeedcc5fbf9df4509796bbc7d3f99e52ab9c |
| mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm | 9,423,986 | f82a8e6c05e08a44cc9f9e7ec5f845935bcbb1b1500ebe8c2f4812fb4e2917dc |
| mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_nosimd_internal.js | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_nosimd_internal.js | 209,735 | abe9b6fbeaf86fcb53a5edce3926c82ccb0619e18fed4d9d9ce561ee7f55e054 |
| mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_nosimd_internal.wasm | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_nosimd_internal.wasm | 9,294,247 | 38b61feab2fd7934e05cbe9f68baa308978a5e3b7f85c1913bb8ae89b8ef8b97 |
| mediapipe/hand_landmarker/float16-1/hand_landmarker.task | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task | 7,819,105 | fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1 |
| mediapipe/pose_landmarker/lite-float16-1/pose_landmarker_lite.task (11/16 추가, 몸 기준 위치용) | https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task | 5,777,746 | 59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a |
| mediapipe/face_landmarker/float16-1/face_landmarker.task (12/24 추가, '내가 직접 해서 보내기'의 얼굴 선에만 씀) | https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task | 3,758,596 | 64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff |
| tfjs@4.22.0/tf.min.js | https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js | 1,469,843 | 300dfae273d20b4046f46a06d735688f03675a807561e9bcb5f664eb2f3d2831 |
| LICENSE-mediapipe.txt | https://raw.githubusercontent.com/google-ai-edge/mediapipe/master/LICENSE | 12,331 | 8707eef0533987efc5b155d64761eeb6e20793f50b9bd1a68dad1cf4719d0ed8 |
| LICENSE-tfjs.txt | https://raw.githubusercontent.com/tensorflow/tfjs/master/LICENSE | 11,358 | cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30 |
| (11/18 추가, 글꼴) pretendard@1.3.9/LICENSE.txt | https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/LICENSE.txt | 4,419 | b04538c9abec39a3db75108cf0af0fd9c77032fe8aa2cf38345b4d250e98e38e |
| (11/19 최적화) pretendard-variable@1.3.9/Pretendard42.woff2 | npm pretendard@1.3.9 dist/web/variable/woff2/PretendardVariable.woff2 를 tools/font-subset.py 로 앱 글자 978자·굵기 400~800 만 남김(12/24 다시 만듦, OFL 허용 범위의 부분 글꼴) | 140,616 | 495d38091b67081efc0bf1e7256ce4ba04a519718e6ae4f2787342ba6b47fd6c |
| pretendard-variable@1.3.9/woff2-dynamic-subset/*, pretendardvariable-dynamic-subset.css | npm pretendard@1.3.9 dist/web/variable/ 그대로(92조각, 필요한 글자 조각만 브라우저가 받음) | — | — |
| pretendard-variable@1.3.9/LICENSE.txt | pretendard@1.3.9/LICENSE.txt 복사(OFL 1.1) | 4,419 | 위와 같음 |
| (11/18 추가, 숫자·영문 글꼴) geist@1.3.1/Geist-Variable.woff2 | https://cdn.jsdelivr.net/npm/geist@1.3.1/dist/fonts/geist-sans/Geist-Variable.woff2 | 56,800 | 28258d0621216948416a859d32487ab6ad1c9effa0d08795698e70be3c917630 |
| geist@1.3.1/LICENSE.txt | https://cdn.jsdelivr.net/npm/geist@1.3.1/LICENSE.TXT | 4,368 | 930853ee1daa68554d9e35c8a9175affb74f699fad9a5da6ee5ebe76379d9137 |
| (11/18 추가, Astryx Butter 글꼴) outfit@5.3.0/outfit-latin-wght-normal.woff2 | https://cdn.jsdelivr.net/npm/@fontsource-variable/outfit@5.3.0/files/outfit-latin-wght-normal.woff2 | 32,292 | 6c18d579fd87c3776be068b762cbc83fde3acb543d49eabd3ade842eb987e887 |
| outfit@5.3.0/LICENSE.txt | https://cdn.jsdelivr.net/npm/@fontsource-variable/outfit@5.3.0/LICENSE | 4,387 | 0e5fcef5d93bfcae273c11c00f0bb453d3b5491860e1ac8b658767b7577c938f |
| sarina@5.3.0/sarina-latin-400-normal.woff2 | https://cdn.jsdelivr.net/npm/@fontsource/sarina@5.3.0/files/sarina-latin-400-normal.woff2 | 20,052 | a07b214a6adb30f87ff8a7d88a34c6491877e8fa5ce0bfae2ae69ba8d6551182 |
| sarina@5.3.0/LICENSE.txt | https://cdn.jsdelivr.net/npm/@fontsource/sarina@5.3.0/LICENSE | 4,410 | 376888371648399be316b93e253b3533502e04a50989c9df804986a414e550a1 |
| astryx-theme-butter@0.7.16/LICENSE.txt | https://cdn.jsdelivr.net/npm/@astryxdesign/theme-butter@0.7.16/LICENSE | 1,077 | a6855be541fc8f446acd1bc4f2f8efce1ace6dce71dba32fcd8da553ee54b473 |

## 라이선스
- @mediapipe/tasks-vision 0.10.14: Apache-2.0 (패키지 package.json `"license": "Apache-2.0"`, 원문 LICENSE-mediapipe.txt)
- @tensorflow/tfjs 4.22.0: Apache-2.0 (패키지 package.json `"license": "Apache-2.0"`, 원문 LICENSE-tfjs.txt)
- npm 패키지 안에는 LICENSE 파일이 없어 원 저장소(github.com/google-ai-edge/mediapipe, github.com/tensorflow/tfjs) 의 LICENSE 를 받아 두었다.
- MediaPipe 모델 파일(손·몸·얼굴): **Apache License 2.0** (12/24 확인, 전에는 '확인 못 함'). 구글 공식 모델 카드에 적혀 있음: Hand Tracking (Lite/Full) with Fairness Oct 2021 · BlazePose GHUM 3D · MediaPipe Face Mesh V2 · Blendshape V2 · MediaPipe BlazeFace (Short Range), 모두 https://storage.googleapis.com/mediapipe-assets/ 의 PDF.
  - 얼굴 모델 카드의 한계: 얼굴이 80도 넘게 돌아갔거나, 8도 넘게 기울었거나, 반 넘게 가려졌거나, 너무 멀면 잘 안 됨. 얼굴을 알아보거나(누구인지) 신원을 확인하는 모델이 아니라고 적혀 있음.
- 크기 7개는 docs/tech/structure.md 2절(2026-11-05 확인 값)과 모두 같다.
- Pretendard 1.3.9 (11/18 추가, 앱 글꼴): SIL Open Font License 1.1, 원문 pretendard@1.3.9/LICENSE.txt. 저작자 길형진(orioncactus). 한국어 자주 쓰는 글자만 담은 subset 4굵기.
- Geist 1.3.1 (11/18 추가, 숫자·영문 글꼴, taste-skill 이 정해 준 글꼴): SIL Open Font License 1.1, 원문 geist@1.3.1/LICENSE.txt. 저작자 Vercel. 한글은 Pretendard.
- Outfit 5.3.0(fontsource) · Sarina 5.3.0(fontsource) (11/18 추가, Meta Astryx「Butter」테마의 글꼴): 둘 다 SIL Open Font License 1.1, 원문 각 폴더 LICENSE.txt. 영문·숫자만 있어 한글은 Pretendard.
- Meta Astryx「Butter」테마 색·둥글기·그림자·움직임 값(11/18): @astryxdesign/theme-butter 0.7.16 의 dist/theme.css 에서 옮겨 css/app.css 맨 위 :root 에 적음. MIT License, Copyright (c) Meta Platforms, Inc. and affiliates. 원문 astryx-theme-butter@0.7.16/LICENSE.txt. React 컴포넌트는 쓰지 않음(값만).
- Fredoka(fontsource 5.3.0, 굵기 700, SIL Open Font License 1.1, Copyright 2016 The Fredoka Project Authors) (11/19): 로고 img/logo.svg 의 숫자 "42" 윤곽만 옮겨 씀. 글꼴 파일은 앱에 넣지 않음
