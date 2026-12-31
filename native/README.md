# 수어42 설치하는 앱 (안드로이드·아이폰)

웹(`sueo42/`)의 화면을 앱 안에 통째로 담은 것이다. 브라우저를 여는 앱이 아니다. 화면·AI·단어 영상 42개·사전 그림이 앱 안에 있어서 인터넷이 없어도 열린다.
웹도 그대로 쓴다. 화면 코드는 하나(`sueo42/`)이고, 앱에서만 다른 일은 `sueo42/js/native.js` 한 파일이 맡는다.

만든 도구: Capacitor 9.2.1(MIT). 왜 이렇게 했는지, 웹과 무엇이 다른지, 폰에서 볼 것은 [docs/spec/app.md](../docs/spec/app.md). 스토어에 올리는 순서와 적을 글은 [store/README.md](store/README.md).

## 안드로이드 시험판 만들기

필요한 것: Node.js 24 이상, Android Studio(자바와 안드로이드 SDK 가 같이 깔림. SDK 는 Android 37)

```bash
cd native
npm ci
npm run android:open
```

Android Studio 가 열리면(처음에는 필요한 것을 받느라 오래 걸림) 폰을 선으로 잇고 ▶ 를 누르면 깔린다(폰의 개발자 옵션에서 'USB 디버깅'을 켜야 함). 설치 파일만 필요하면 Build 메뉴에서 APK 를 만든다.
터미널만으로 만들려면 자바 21과 `ANDROID_HOME`(안드로이드 SDK 가 있는 곳)이 잡혀 있어야 한다: `npm run android` → `native/android/app/build/outputs/apk/debug/app-debug.apk`

### 설치 파일(.apk)을 폰에 까는 법

파일을 폰으로 옮겨 누른다. 처음에는 폰이 '출처를 알 수 없는 앱' 설치를 허용할지 묻는다.

**갤럭시에서 '설치할 수 없다'고 나오면** 설정 → 보안 및 개인정보 보호 → **보안 위험 자동 차단**을 잠시 끄고 깐 다음 **다시 켠다**. One UI 6.1.1 이상으로 나온 갤럭시는 처음부터 켜져 있어서 스토어 밖의 앱을 모두 막는다([삼성전자서비스 안내](https://www.samsungsvc.co.kr/solution/1711930)). 스토어에 올린 뒤에는 필요 없다.

- 이름은 **수어42 시험판**. 스토어에 올릴 앱과 이름표가 달라서 둘 다 깔아 둘 수 있다
- 시험판의 서명은 컴퓨터마다 다르다. 깔 때 '앱이 설치되지 않음'이라고 나오면 깔려 있던 시험판을 지우고 다시 깐다(기록도 지워짐)

## 아이폰에 깔아 보기

필요한 것: 맥, Xcode, Node.js 24 이상

```bash
cd native
npm ci
npm run ios
```

Xcode 가 열리면 왼쪽 맨 위 `App` → Signing & Capabilities → Team 에 자기 애플 계정을 고르고, 아이폰을 선으로 이어 ▶ 를 누른다.
돈을 내지 않은 애플 계정으로도 자기 아이폰에는 깔 수 있지만 7일이 지나면 다시 깔아야 한다([애플 설명](https://developer.apple.com/support/compare-memberships/)). 다른 사람에게 나눠 주거나 앱스토어에 올리려면 애플 개발자 등록(1년 99달러)이 필요하다.

**아이폰 앱은 아직 한 번도 빌드해 보지 못했다**(만든 곳에 맥이 없었음). 처음 열 때 고칠 것이 나올 수 있다.

## 화면을 고친 뒤

1. `sueo42/` 를 고친다(웹과 앱이 같이 바뀜)
2. 대화 자료(사전 영상·그림)를 바꿨으면 앱을 만드는 명령이 새 그림을 저절로 받는다. 새로 생긴 `native/media/*.jpg` 는 저장소에 같이 넣는다
3. `npm run android` 또는 `npm run ios` 로 앱을 다시 만든다. 웹은 main 에 올리면 바뀌지만 **앱은 새로 만들어 스토어에 다시 올려야** 바뀐다

## 스토어에 올릴 파일 만들기 (안드로이드)

서명 열쇠는 **한 번만 만들고, 만든 사람이 보관한다.** 저장소·카톡·드라이브 공유 폴더에 올리지 않는다. 비밀번호와 함께 두 곳에 백업한다.

```bash
keytool -genkeypair -v -keystore sueo42-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

`native/android/keystore.properties` 를 만들어 넣는다(커밋되지 않게 막아 둠):

```
storeFile=/열쇠/파일/경로/sueo42-upload.jks
storePassword=비밀번호
keyAlias=upload
keyPassword=비밀번호
```

```bash
npm run android:store
```

`native/android/app/build/outputs/bundle/release/app-release.aab` 를 Play Console 에 올린다. 올릴 때마다 `android/app/build.gradle` 의 `versionCode` 를 1씩 올린다. 아이폰은 Xcode 의 `Build` 숫자를 올린다.

## 바꾸면 안 되는 것

| 값 | 까닭 |
|---|---|
| 앱 이름표 `com.sueo42.app` | 스토어에 한 번 올리면 영영 못 바꿈. 바꾸고 싶으면 **처음 올리기 전에** |
| `capacitor.config.json` 의 `androidScheme`·`iosScheme`·`hostname` | 바꾸면 이미 깐 사람의 기록이 사라짐 |
| 안드로이드 권한 넷(인터넷·연결됐는지 보기·카메라·진동) | 더하면 개인정보처리방침과 스토어 답도 같이 고쳐야 함. 시험이 지킴 |

## 폴더

```
native/
  capacitor.config.json   앱 이름표·배경색·시작 화면
  package.json            쓰는 부품과 버전(모두 MIT, 버전 고정)
  scripts/make-www.mjs    ../sueo42 에서 앱에 담을 것만 골라 www/ 를 만듦
  scripts/licenses.mjs    오픈소스 라이선스 쪽을 만듦
  scripts/get-media.mjs   앱에 담을 사전 그림·1단계 대화 영상 가운데 빠진 것을 받아 옴 → media/ (만드는 명령이 먼저 부름)
  scripts/gradle.mjs      안드로이드 앱 만들기를 윈도우·맥·리눅스에 맞게 부름
  media/                  사전 그림(저장소에 있음)과 1단계 대화 영상 4개(저장소에 없음, 만들 때 받음). 출처·조건은 안의 README
  old.html                폰의 화면 부품(WebView)이 너무 오래됐을 때 뜨는 쪽
  brand/, store/          아이콘 원본(tools/app-icons.py 로 만듦), 스토어에 낼 것
  android/                안드로이드 프로젝트(AppTools.java = 사진첩 저장·설정 열기)
  ios/                    아이폰 프로젝트
```

`www/`·`node_modules/`·만들어진 앱 파일은 저장소에 넣지 않는다.

## 점검

- `node --test tests/native.test.mjs` : 앱에서만 다른 일, 담는 파일, 권한, 라이선스 쪽
- 폰에서 볼 것: [docs/spec/app.md](../docs/spec/app.md) 5절
