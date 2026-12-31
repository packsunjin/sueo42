// [S17 정보·출처] 사전 영상·MediaPipe 출처, (모델 연결 뒤에만) AI-Hub 출처, AI 순위·카메라 안내. 'AI 도구로 만든 코드' 표기는 앱 화면에 넣지 않는다(README 에만).
import { h } from "../util.js";
import { t } from "../copy.js";
import { header, icon } from "../ui.js";
import { CONFIG, isTrialModel } from "../../config.js";
import { inApp, appVersion } from "../native.js";

export function renderInfo(el) {
  const version = h("span", {});
  if (inApp) appVersion().then((v) => { version.textContent = t("A-07", { v }); }, () => {});
  el.append(h("section", { class: "info" },
    header(t("I-01"), { backTo: "/records" }),
    h("p", { class: "info-dream" }, t("I-09")),
    h("ul", { class: "card info-list" },
      item("book", t("I-02")),
      item("talk", t("I-07")),
      item("people", t("I-08")),
      item("hand", t("I-03")),
      isTrialModel() ? null : item("cpu", t("I-04")),
      item("info", t("I-05")),
      item("shield", t("I-06")),
      item("send", t("I-11")),
      CONFIG.SPEECH_TO_TEXT && !inApp ? item("mic", t("I-10")) : null),      // [말로 쓰기]는 웹에만 있음
    h("p", { class: "muted small info-foot" }, h("a", { href: "privacy.html" }, t("A-06")), inApp ? h("a", { href: "licenses.html" }, t("A-09")) : null, version)));
}

function item(ic, text) {
  return h("li", {}, h("span", { class: "fact-icon", "aria-hidden": "true" }, icon(ic)), h("span", {}, text));
}
