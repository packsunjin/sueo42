---
name: deploy
description: 수어42 배포 순서(규칙 검사 → 테스트 → 버전 올리기 → 커밋 → 개발 브랜치와 main 푸시 → 배포 주소에서 버전 확인). 사장이 "배포해"라고 하면 쓴다.
---
1. `rules-check` 스킬(또는 qa 에이전트)로 규칙 검사. 문제 있으면 고친 뒤 다시.
2. `node --test tests/app-logic.test.mjs tests/game.test.mjs tests/normalize.test.mjs tests/native.test.mjs` 가 전부 통과해야 함(`tests/*.mjs` 는 생성기 make-norm-testcases.mjs 까지 돌려 docs/tech/norm-testcases.json 을 다시 쓰므로 쓰지 않음).
3. `sueo42/sw.js`의 `VERSION`을 올린다(예: `sueo42-2026-11-28h` → `…28i`, 날짜가 바뀌면 날짜도).
4. 커밋 메시지는 한국어로 무엇이 바뀌었는지만(모델 이름 쓰지 않음). 끝에 시스템이 알려 준 Co-Authored-By·Claude-Session 줄을 붙인다.
5. 푸시: `git push origin HEAD:ccr-a96dd1fa-dkvsz9` 그리고 `git push origin HEAD:main`. 강제 푸시 금지. 화면을 절반만 바꾼 상태는 main 에 올리지 않는다(중간 저장은 개발 브랜치만).
6. 확인: `curl -s https://sueo42.onrender.com/sw.js | grep VERSION` 이 새 버전이 될 때까지 4초 간격으로(최대 약 3분) 기다린다. 바뀐 파일 하나(예: css)도 curl 로 확인.
7. 사장에게: 무엇이 바뀌었는지, 확인한 것, **실기기에서 못 본 것**을 솔직하게 보고.
