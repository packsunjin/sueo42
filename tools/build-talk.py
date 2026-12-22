# [자료 도구] 국립국어원 한국수어사전에서 '대화'에 쓰는 자료(추가 단어 · 지문자 · 숫자 · 실제 문장)를 읽어
#   sueo42/js/data/talk-data.js 를 만든다. 영상·사진은 내려받지 않고 사전 주소만 적는다(앱이 사전 사이트 영상을 그대로 보여 줌).
#   - 항목 페이지마다 "저작자표시-비영리-변경금지" 표시가 있는지 확인하고, 없으면 멈춘다.
#   - 문장은 사전 '한국수어 용례' 원문 글자 그대로. 적힌 문장이 사전 페이지에 없으면 멈춘다.
#   - 영상·사진 주소를 모두 열어 보고(HEAD) 안 열리면 멈춘다.
# 사용:  python3 -I tools/build-talk.py --cache <임시 폴더>          (받은 것은 임시 폴더에 남겨 다시 돌릴 때 빠름)
#        python3 -I tools/build-talk.py --cache <임시 폴더> --fetch 0/3   (나눠서 미리 받기: 0/3, 1/3, 2/3 을 동시에)
import argparse, concurrent.futures as cf, datetime, html, json, os, re, subprocess, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sueo42")
SITE = "https://sldict.korean.go.kr"
MEDIA = f"{SITE}/multimedia/multimedia_files/convert/"
CC = "저작자표시-비영리-변경금지]"

# ── 추가 단어: (앱에 보이는 이름, 사전 항목 번호). 앱의 42개와 겹치지 않는 말만 ──
WORDS = {
    "인사": [("안녕하세요", 3331), ("안녕", 10949), ("감사합니다", 2372), ("미안하다", 9917), ("부탁", 22), ("수고", 6096), ("축하", 9038),
             ("만나다", 12165), ("헤어지다", 6802), ("약속", 12710)],
    "묻는 말": [("무엇", 7224), ("어디", 8799), ("언제", 8602), ("누구", 5394), ("왜", 7713), ("어떻게", 7256), ("얼마", 7806), ("질문", 11634)],
    "대답": [("예", 10824), ("아니다", 11433), ("싫다", 11998), ("이해", 5993), ("같이", 1397)],
    "사람": [("나", 11536), ("너", 6450), ("당신", 11845), ("우리", 8265), ("여러분", 8475), ("이름", 7059), ("나이", 9746), ("친구", 7028),
             ("가족", 6770), ("어머니", 8214), ("아버지", 2570), ("농인", 11016), ("청인", 3760), ("통역사", 4185), ("선생님", 12704), ("학생", 1362), ("의사", 7711)],
    "대화": [("수어", 11290), ("지문자", 8087), ("말하다", 6135), ("대화", 6215), ("배우다", 9131), ("설명", 10720), ("보여주다", 2539), ("적다", 24704),
             ("대답", 10996), ("연락", 8408), ("전화", 7229), ("문자", 10457), ("사진", 9175), ("통역", 10533), ("부르다", 11427), ("마스크", 10979)],
    "때": [("오늘", 7703), ("내일", 6442), ("어제", 8218), ("아침", 2231), ("낮", 11547), ("저녁", 11849), ("밤", 11241), ("잠깐", 4795), ("시작", 10420), ("끝", 8729)],
    "가게": [("식당", 6970), ("메뉴", 1862), ("먹다", 10419), ("물", 10981), ("커피", 8198), ("맛있다", 6456), ("맵다", 7312), ("뜨겁다", 7491), ("배고프다", 9387),
             ("예약", 6935), ("계산", 6933), ("카드", 9962), ("현금", 10245), ("영수증", 8169), ("포장", 8861), ("봉투", 7881), ("할인", 1393), ("비싸다", 5358), ("무료", 11216)],
    "길": [("여기", 8472), ("오른쪽", 6036), ("왼쪽", 12035), ("앞", 8144), ("뒤", 10313), ("위", 2470), ("아래", 7958), ("계단", 6929), ("엘리베이터", 10772), ("주차장", 255),
           ("집", 8410), ("약국", 7016), ("은행", 11464), ("타다", 4463), ("내리다", 6177), ("도착", 10336)],
    "마음과 몸": [("기쁘다", 3874), ("슬프다", 7240), ("화나다", 1086), ("걱정", 5127), ("사랑", 8240), ("예쁘다", 10826), ("멋지다", 4123), ("피곤", 12438), ("졸리다", 12117),
                 ("답답하다", 11833), ("아프다", 5621), ("약", 11990), ("덥다", 6492), ("위험", 7666), ("조용하다", 9351), ("시끄럽다", 10730), ("쉽다", 6574), ("어렵다", 437), ("바쁘다", 8334)],
    "함께": [("영화", 7145), ("취미", 9561), ("운동", 8925), ("여행", 8365), ("음악", 5520), ("책", 8165), ("생일", 2848), ("선물", 6257), ("주다", 8307)],
}

# ── 지문자 40자(사전 순서) ──
LETTERS = [("ㄱ", 9344), ("ㄴ", 12716), ("ㄷ", 12915), ("ㄹ", 10380), ("ㅁ", 12825), ("ㅂ", 10468), ("ㅅ", 10667), ("ㅇ", 12801), ("ㅈ", 11784), ("ㅊ", 9874),
           ("ㅋ", 12930), ("ㅌ", 9991), ("ㅍ", 10547), ("ㅎ", 9294), ("ㄲ", 11523), ("ㄸ", 12781), ("ㅃ", 10657), ("ㅆ", 10927), ("ㅉ", 9868),
           ("ㅏ", 10936), ("ㅑ", 9816), ("ㅓ", 9828), ("ㅕ", 10804), ("ㅗ", 10830), ("ㅛ", 10856), ("ㅜ", 11745), ("ㅠ", 12921), ("ㅡ", 10880), ("ㅣ", 11764),
           ("ㅐ", 9811), ("ㅒ", 9827), ("ㅔ", 11736), ("ㅖ", 12839), ("ㅘ", 10848), ("ㅙ", 10852), ("ㅚ", 11737), ("ㅝ", 11752), ("ㅞ", 10872), ("ㅟ", 11755), ("ㅢ", 11762)]

# ── 숫자: 사전에 항목이 있는 수만(두 수를 이어 붙여 새 수를 만들지 않는다) ──
NUMBERS = [(1, 12573), (2, 11057), (3, 11311), (4, 12528), (5, 11055), (6, 12841), (7, 12674), (8, 11419), (9, 11315), (10, 10919),
           (11, 11425), (12, 10923), (13, 12790), (14, 10921), (15, 12667), (16, 12791), (17, 12793), (18, 12669), (19, 11423), (20, 7249),
           (30, 8950), (40, 8939), (50, 8000), (60, 10879), (70, 3475), (80, 10056), (90, 5228), (100, 23949), (1000, 23981), (10000, 5426)]

# ── 실제 문장(한국수어 용례): 주제 → 용례 번호 ──
SENTENCES = {
    "인사와 소개": [357986, 357403, 357169, 357488, 359402, 357560, 357337, 361266, 357637, 357351, 357408, 358053, 357816, 357794],
    "묻고 답하기": [357996, 357602, 359432, 357645, 357647, 359401, 357480, 357354, 357547, 357472, 357321, 357303, 357482, 357418, 357481],
    "약속과 시간": [357604, 357275, 357722, 359442, 357976, 357276, 357277, 357278, 357514, 357989, 357730, 357982],
    "식당과 가게": [356949, 357702, 357698, 357033, 357578, 357419, 357532, 359440, 356836, 357045, 357329, 359393, 358041, 357968],
    "길과 교통": [359438, 358051, 359444, 357629, 357621, 358050, 357330, 357401, 357200, 358000, 357281, 359435],
    "몸과 마음": [357309, 357446, 357736, 357618, 357992, 357295, 357470, 357518, 357376, 359386, 357053, 357571, 358010, 357700, 357170, 357682, 357087],
    "수어와 농인, 청인": [357863, 358015, 358528, 357327, 357353, 356955, 357564, 357443, 357198, 357558, 358530, 357163, 357812, 358056, 357556, 359418,
                       358042, 357162, 358012, 359446, 357064, 357138, 357655, 357350],
    "막혔을 때": [357284, 357459, 359414, 359424, 357259, 357316, 357279],
}

T = lambda x: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", x))).strip()


def curl(url, data=None, head=False):
    cmd = ["curl", "-sL", "-m", "40", "-A", "Mozilla/5.0"]
    if head: cmd += ["-I", "-o", "/dev/null", "-w", "%{http_code} %{content_type} %{size_download} %header{content-length}"]
    if data: cmd += ["--data", data]
    return subprocess.run(cmd + [url], capture_output=True).stdout.decode("utf-8", "replace")


class Cache:
    def __init__(self, d): self.d = d; os.makedirs(d, exist_ok=True)
    def get(self, key, fn, ok):
        p = os.path.join(self.d, key + ".json")
        if os.path.exists(p): return json.load(open(p, encoding="utf-8"))
        for _ in range(5):
            v = fn()
            if ok(v):
                json.dump(v, open(p, "w", encoding="utf-8"), ensure_ascii=False)
                return v
        raise SystemExit(f"받지 못함: {key}")


short = lambda u, tail: u.replace("http://", "https://").removeprefix(MEDIA).removesuffix(tail)


def item(no):
    s = curl(f"{SITE}/front/sign/signContentsView.do?origin_no={no}&top_category=CTE")
    pv = re.search(r'id="preview" value="([^"]+)"', s)
    ph = list(dict.fromkeys(re.findall(r'<a class="example" href="([^"]+)"', s)))
    d = re.search(r"수형 설명</dt>(.*?)</dl>", s, re.S)
    k = re.search(r"한국어 대응표현</span>\s*</dt>\s*<dd>(.*?)</dd>", s, re.S)
    ex = {m.group(1): T(m.group(2)) for m in re.finditer(r'moveInfor\((\d+)\);">\s*(?:\d+\)\s*)?(.*?)</a>', s, re.S)}
    return dict(head=T(k.group(1)) if k else "", shape=[T(x) for x in re.findall(r"<dd>(.*?)</dd>", d.group(1), re.S)] if d else [],
                video=short(pv.group(1), "_105X105.jpg") if pv else "", photos=[short(u, "_700X466.jpg") for u in ph], cc=CC in s, ex=ex)


def sentence(args):
    sid, host = args
    s = curl(f"{SITE}/front/sign/include/controlPopVideoSpeed.do", f"origin_no={host}&top_category=CTE&refOriginNo={sid}&size=&speed=")
    m = re.search(r"(https?://[^\"']+?)_(?:320X240|700X466)\.mp4", s)
    return dict(video=short(m.group(1), "")) if m else dict(video="")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--fetch", default="")
    ap.add_argument("--hosts", default="", help="용례 번호 → 항목 번호 목록(json). 없으면 임시 폴더의 hosts.json")
    a = ap.parse_args()
    c = Cache(a.cache)
    hosts_path = a.hosts or os.path.join(a.cache, "hosts.json")
    hosts = {int(k): v for k, v in json.load(open(hosts_path, encoding="utf-8")).items()}   # 용례가 실린 항목
    sids = [i for v in SENTENCES.values() for i in v]
    assert len(sids) == len(set(sids)), "문장이 겹침"
    items = [n for v in WORDS.values() for _, n in v] + [n for _, n in LETTERS] + [n for _, n in NUMBERS] + [hosts[i] for i in sids]
    items = list(dict.fromkeys(items))
    names = [x for v in WORDS.values() for x, _ in v]
    assert len(names) == len(set(names)), "단어가 겹침"

    get_item = lambda n: c.get(f"item-{n}", lambda: item(n), lambda v: v["shape"] and v["video"])
    get_sen = lambda i: c.get(f"sen-{i}", lambda: sentence((i, hosts[i])), lambda v: v["video"])
    if a.fetch:
        k, of = map(int, a.fetch.split("/"))
        with cf.ThreadPoolExecutor(5) as ex:
            list(ex.map(get_item, items[k::of])); list(ex.map(get_sen, sids[k::of]))
        print("받음", a.fetch, len(items[k::of]), len(sids[k::of])); return

    I = {n: get_item(n) for n in items}
    S = {i: get_sen(i) for i in sids}
    bad = [n for n in items if not I[n]["cc"]]
    if bad: raise SystemExit(f"저작권 표시가 없는 항목: {bad}")

    word = lambda name, no, topic: dict(n=name, id=no, t=topic, h=I[no]["head"], s=I[no]["shape"][0], v=I[no]["video"])
    words = [word(x, n, topic) for topic, v in WORDS.items() for x, n in v]
    letters = [dict(c=ch, id=n, s=I[n]["shape"][0], v=I[n]["video"], p=I[n]["photos"][0]) for ch, n in LETTERS]
    numbers = [dict(k=k, id=n, h=I[n]["head"], s=I[n]["shape"][0], v=I[n]["video"], p=(I[n]["photos"] or [""])[0]) for k, n in NUMBERS]
    sens = []
    for topic, v in SENTENCES.items():
        for i in v:
            text = I[hosts[i]]["ex"].get(str(i))
            if not text: raise SystemExit(f"사전 페이지에서 문장을 못 찾음: {i}")
            sens.append(dict(id=i, t=topic, x=text, i=hosts[i], w=I[hosts[i]]["head"], v=S[i]["video"]))

    urls = [MEDIA + x["v"] + "_700X466.mp4" for x in words + letters + numbers + sens] + [MEDIA + x["p"] + "_700X466.jpg" for x in letters + numbers if x["p"]]
    def check(u):
        key = "head-" + re.sub(r"\W+", "_", u.removeprefix(MEDIA))
        return c.get(key, lambda: curl(u, head=True).split(" "), lambda r: r and r[0] == "200")
    with cf.ThreadPoolExecutor(12) as ex: R = list(ex.map(check, urls))
    wrong = [u for u, r in zip(urls, R) if not (r[1].startswith("video/") or r[1].startswith("image/"))]
    if wrong: raise SystemExit(f"영상·사진이 아님: {wrong[:5]}")

    J = lambda rows: "[\n" + ",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in rows) + "\n]"
    out = f"""// [대화 자료] tools/build-talk.py 가 만든 파일(손으로 고치지 않음). 국립국어원 한국수어사전의 추가 단어·지문자·숫자·실제 문장 주소 목록.
// 영상·사진·수형 설명·문장: 국립국어원 한국수어사전, 저작자표시-비영리-변경금지(항목 페이지마다 확인함). 영상은 사전 사이트에서 그대로 보여 준다.
// n 이름 · id 항목 번호 · t 주제 · h 사전 표제어 · s 수형 설명 · v 영상 · p 사진 · c 자모 · k 수 · x 문장 원문 · i 문장이 실린 항목 · w 그 항목 표제어
export const CHECKED = "{datetime.date.today().isoformat()}";
export const MEDIA = "{MEDIA}";
export const WORD_TOPICS = {json.dumps(list(WORDS), ensure_ascii=False)};
export const SENTENCE_TOPICS = {json.dumps(list(SENTENCES), ensure_ascii=False)};
export const WORDS = {J(words)};
export const LETTERS = {J(letters)};
export const NUMBERS = {J(numbers)};
export const SENTENCES = {J(sens)};
"""
    path = os.path.join(ROOT, "js", "data", "talk-data.js")
    open(path, "w", encoding="utf-8").write(out)
    print("단어", len(words), "지문자", len(letters), "숫자", len(numbers), "문장", len(sens), "주소 확인", len(urls), "→", os.path.getsize(path), "바이트")


if __name__ == "__main__":
    main()
