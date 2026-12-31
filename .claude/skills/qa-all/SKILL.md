---
name: qa-all
description: 수어42 전체 점검: 테스트 + 모든 화면 스크린샷(iPhone 13·SE·넓은 화면) + 기능 흐름(뜻 맞히기·직접 해보기·문장 만들기). 큰 디자인·기능 변경 뒤에 쓴다.
---
1. `cd sueo42 && python3 -m http.server 8091` 을 백그라운드로 켠다(이미 켜져 있으면 다시 켜지 않음). 끝나면 끈다.
2. `node --test tests/app-logic.test.mjs tests/game.test.mjs tests/normalize.test.mjs tests/native.test.mjs` 통과 확인.
3. Playwright(`require('playwright')`, 크로미움 사전 설치됨, 다시 설치 금지)로 `http://localhost:8091/#/…` 의 화면을 찍는다: start, home, search, word/8, quiz, quiz/play/1(문제·답 고른 뒤·결과), ranking, records, info, lab, lab/word/2, lab/sentence, lab/sentence/free. 기기: iPhone 13, iPhone SE, 1280×800.
   - 카메라가 필요한 화면은 가짜 카메라 옵션(`--use-fake-device-for-media-stream`)을 쓰고, 사전 영상은 테스트 환경에서 안 불러와질 수 있어 `video` 에 `loadeddata` 이벤트를 보내 진행시킨다.
   - 스크린샷·스크립트는 임시 폴더(scratchpad)에 둔다. 저장소에 넣지 않는다.
4. 각 화면에서 글씨가 안 보이는 곳, 가로 스크롤, 잘린 버튼, 콘솔 오류(`pageerror`)를 찾는다. 직접 해보기 연습 화면의 세로 스크롤(iPhone 13 0px, SE는 작게)도 잰다.
5. 결과를 화면별로 짧게 보고한다. 실기기·실제 카메라 정확도는 못 본다고 적는다.
