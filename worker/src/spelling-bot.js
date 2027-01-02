import { mapPlainText } from "./spelling-text.js";

// Spaces are not valid in registered usernames. Never accept a bot identity
// or a replacement from the request itself.
export const SPELLING_BOT = "맞춤법 봇";

// Each match is a single source edit. Put longer phrases before their stems
// so e.g. "안되요" produces one suggestion with the correct spacing.
const wordStart = /(?<![\p{L}\p{N}_])/u.source;
const wordEnd = /(?![\p{L}\p{N}_])/u.source;
function words(entries, before = wordStart, after = wordEnd) {
  const keys = Object.keys(entries).sort((a, b) => b.length - a.length);
  return [new RegExp(before + "(?:" + keys.join("|") + ")" + after, "u"), word => entries[word]];
}

// Match a modifier, not every Hangul syllable ending with ㄹ or ㄴ. The
// latter would silently split names and nouns such as 서울, 건물 and 사전.
const future = /(?:[할될갈볼줄쓸둘올알낼팔살쉴설놀탈뛸칠]|됄|[가-힣]을|만날|걸릴|나올|배울|고를|만들|보낼|바꿀|나갈|지킬|느낄|끝낼|다룰|가질|도울|버릴|그럴|이럴|저럴|어쩔|드릴|바뀔|보일|열릴|들릴|다닐|오를|내릴|커질|생길|고칠|알릴|쓰일|읽힐|나타날|자랄|일어날|바랄|가르칠|멈출|갖출|생겨날|부를)/u.source;
const present = /(?:하는|되는|돼는|있는|없는|같은|다른|않는|싶은|좋은|많은|맞는|보는|오는|가는|쓰는|보이는|아는|모르는|만든|나온|바꾸는|만나는|읽는|받는|찾는|먹는|배우는|만드는|이런|그런|저런|어떤|[한된됀본쓴])/u.source;
const modifier = "(?:" + future + "|" + present + ")";
function spacing(start, rest, replace) {
  const normalize = word => word.replace(/됬/g, "됐").replace(/됄/g, "될").replace(/됀/g, "된").replace(/돼는/g, "되는");
  return [new RegExp(start + rest.source, "u"), word => replace(normalize(word))];
}
const insertBeforeLast = word => word.slice(0, -1) + " " + word.slice(-1);
const actions = /(?:작성|편집|수정|공개|사용|참고|확인|추가|삭제|등록|지원|이용|저장|변경|적용|검사|실행|연결|표시|검토|설명|입력|출력|업로드|검색|생성|제공|공유|작동|설치|업데이트|관리|교정|정리|테스트|참여|기여|방문|시작|종료|로그인|로그아웃)/u.source;

const rules = [
  // mapPlainText already protects wiki links, URIs and code. Also consume
  // bare image/document filenames as a unit, without modifying any offsets.
  [/(?<![\p{L}\p{N}_.-])[\p{L}\p{N}_.-]+\.(?:webp|png|jpe?g|svg|gif|avif|bmp|ico|heic|pdf|txt|md|zip|webm|mp[34]|wav|ogg|hwp|docx?|xlsx?|json|html?|js|css)(?![a-z0-9])/iu,
    word => word],
  words({
    "않되요": "안 돼요", "안되요": "안 돼요", "않돼요": "안 돼요", "않돼": "안 돼",
    "않됩니다": "안 됩니다", "않된다": "안 된다", "않되": "안 돼", "안됍니다": "안 됩니다",
    "아니예요": "아니에요", "뭐에요": "뭐예요", "뭐예여": "뭐예요", "거에요": "거예요",
    "왠일": "웬일", "웬지": "왠지", "도데체": "도대체", "도대채": "도대체",
    "곰곰히": "곰곰이", "꼼꼼이": "꼼꼼히", "일일히": "일일이", "깨끗히": "깨끗이",
    "일찌기": "일찍이", "어떡게": "어떻게", "어떻케": "어떻게",
    "오랜만에요": "오랜만이에요", "오랫만이에요": "오랜만이에요",
    "어쨋든": "어쨌든", "어쨋던": "어쨌든",
    "아뭏든": "아무튼", "함부러": "함부로",
    "왠만큼": "웬만큼", "않녕하세요": "안녕하세요",
    "안녕 하세요": "안녕하세요", "안녕 하십니까": "안녕하십니까",
    "감사 합니다": "감사합니다", "죄송 합니다": "죄송합니다", "감사함니다": "감사합니다",
    "죄송함니다": "죄송합니다", "감사합니디": "감사합니다", "반갑슴니다": "반갑습니다",
    "안녕하십니가": "안녕하십니까", "뵜어요": "뵀어요", "뵜습니다": "뵀습니다",
    "있슴니다": "있습니다", "없슴니다": "없습니다"
  }),
  [/(?<![\p{L}\p{N}_])(?:(?:몇|두|세|네|여러|한두)가지|(?:몇|첫|두|세|네|다섯|여섯|일곱|여덟|아홉|열)번째)(?=$|[^\p{L}\p{N}_]|[의로가이고였에을를는은도만씩인입와보마중나냐든면])/u,
    word => word.slice(0,-2) + " " + word.slice(-2)],
  // A duration followed by a relative time is one suggestion. Numeric
  // notation such as 2026년, 2시간 or 10분 remains a single unit.
  [/(?<![\p{L}\p{N}_])(?:몇 ?(?:년|달|개월|주일|주|시간|분|초)|[0-9]+(?:년|개월|주일|주|일|시간|분|초)) ?(?:전|후|뒤|동안)(?=$|[^\p{L}\p{N}_]|[의에이부까으도만쯤마과지])(?:에|부터|까지)?/u,
    word => word.replace(/^몇 ?/, "몇 ").replace(/ ?(전|후|뒤|동안)/, " $1")],
  [/(?<![\p{L}\p{N}_])몇(?:개|번|명|장|마리|권|줄|곳|대|분|초|주일|주|달|배|달러|살|차례|학년)(?=$|[^\p{L}\p{N}_]|[의가이을를은는인입도만씩정으에와과나간])/u,
    word => "몇 " + word.slice(1)],
  // Nouns that can be followed by a particle and misspelled predicate stems.
  words({
    "몇일전": "며칠 전", "몇일후": "며칠 후", "몇일뒤": "며칠 뒤", "몇일동안": "며칠 동안",
    "며칠전": "며칠 전", "며칠후": "며칠 후", "며칠뒤": "며칠 뒤", "며칠동안": "며칠 동안",
    "몇일": "며칠", "오랫만": "오랜만", "오랜만이였": "오랜만이었", "오랫만이였": "오랜만이었",
    "역활": "역할", "맞춤뻡": "맞춤법", "맟춤법": "맞춤법", "마춤법": "맞춤법",
    "띄여쓰기": "띄어쓰기", "뛰어쓰기": "띄어쓰기", "띄어 쓰기": "띄어쓰기",
    "뛰여쓰기": "띄어쓰기", "뛰어 쓰기": "띄어쓰기", "띄워쓰기": "띄어쓰기",
    "어의없": "어이없", "어의 없": "어이없",
    "어떻하": "어떡하", "어떻했": "어떡했", "아니였": "아니었",
    "어짜피": "어차피", "어느세": "어느새",
    "몇년": "몇 년", "몇시간": "몇 시간", "몇개월": "몇 개월",
    "어제밤": "어젯밤", "설겆이": "설거지"
  }, wordStart, ""),
  words({"희안": "희한", "왠만": "웬만"}, wordStart, "(?=하|한|해|했|히|함|할)"),
  words({"왠일": "웬일"}, wordStart, "(?=이|인|로|일|입)"),
  words({"어떻해": "어떡해"}, wordStart, "(?=요?(?:$|[.!?…]))"),
  words({"어떻해": "어떻게"}, wordStart, "(?= (?:하|한|해|할|되|된|쓰|읽|만들|보))"),
  words({"어떻게": "어떻게 "}, wordStart, "(?=[하해할했되된돼됩])"),
  [/(?<![\p{L}\p{N}_])(?:문서|위키|아온위키|사용자|관리자|편집자|이미지|링크|글자|오류|자료|정보|서버|제목|내용|파일|본문|사진|편집|기능|수정|문법|맞춤법|띄어쓰기|아이콘|댓글|토론|페이지|도움말|사이트|기록|목록|코드|검색|계정|주소|분류|검색어|라이선스|비밀번호) (?:은|는|을|를|에서|에선|에도|에는|에게|한테|으로|으로는|부터|까지|처럼)(?![\p{L}\p{N}_])/u,
    word => word.replace(" ", "")],
  [/(?:다음과|이와|이것과|위와|아래와|것과|앞과)(?=같(?:다|은|이|습니다|았다|아|고|게|지만))/u, word => word + " "],
  [/(?:쓰고|하고|가고|보고|되고|찾고|알고|읽고|먹고|오고|배우고|만들고|받고|주고)(?=싶(?:다|어|은|고|었|습|지|네|을|다며))/u, word => word + " "],
  [/(?:하나도|아무도|전혀)(?=없(?:다|어|는|었|지|습|으|음))/u, word => word + " "],
  [/(?:했는|됐는|되었는|하는|되는|있는|없는|맞는|아닌|먹는|읽는|쓰는|가는|오는|맞았는) 지(?=$|[^\p{L}\p{N}_]|[는도를가만])/u, word => word.replace(/ 지$/, "지")],
  [/(?:해야|아야|어야|봐야|와야|줘야|겨야|여야|셔야|러야|려야|켜야|가야|돼야|져야|워야)(?=[되될됄돼됩합하할해했]|한다)/u, word => word + " "],
  [new RegExp(wordStart + actions + " (?=합니다|합니까|했습니다|하겠습니다|하였|하기|하는|하다|하며|하고|하자|해요|해서|했다|했어|하려|되었|됩니다|된다|됐다|되는|될 ?수|할 ?수|할 ?때)", "u"),
    word => word.trimEnd()],
  [/(?:하지|되지|있지|맞지|없지|않지|보지|오지|가지|쓰지|읽지|보이지|그렇지|좋지|같지|옳지|쉽지|어렵지|적지|싶지|알지|지나지|많지|바뀌지|들지|나오지|지켜지지|지지)(?=않(?:다|은|을|아|는|고|았|습|음|지|게|으면|으니|으려|기|도록|더|네))/u,
    word => word + " "],
  // Leave the next modifier available for another edit, e.g. 안되는게있다.
  [/(?<![\p{L}\p{N}_])잘안(?=되|돼|됩|됐|될|됬)/u, () => "잘 안 "],
  [/(?<![\p{L}\p{N}_])안(?=(?:되는|돼는) ?게 ?(?:있|없|뭐|많)|(?:되는|된|될) ?(?:오류|버그|문제))/u, () => "안 "],
  [/(?<=(?:작동이|입력이|실행이|로그인이|검색이|저장이|수정이|편집이|설치가|표시가|적용이|연결이|재생이|지원이|사용이) )안(?=되|돼|됩|될|됐|됬|됄|됍)/u, () => "안 "],
  [/(?<![\p{L}\p{N}_])않(?=(?:되|돼|됬|됐)(?:면|는|다|지|어|나|겠|고|서|었|습|네|게|던))/u, () => "안 "],
  // In a prohibition "안" is an adverb. Leave lexical 안되다 alone elsewhere.
  [/(?<=면|서는) ?안(?=돼|되요|됩니다|된다|되죠|되나요|되겠|될|되면|되는|되지|됨|됍니다|됄)/u, () => " 안 "],
  // Leave the following predicate in the stream for chains like 할수있는것.
  spacing(future, / ?수(?: ?(?:도|는|가|만|밖에|조차|까지는|밖에는|밖에도|밖엔))? ?(?=[있없])/u,
    word => word.replace(/ ?수 ?(도|는|가|만|밖에|조차|까지는|밖에는|밖에도|밖엔)? ?$/, " 수$1 ")),
  spacing(future, / ?(?:거에요|꺼예요|꺼에요|거예요|거야|거죠|거다|겁니다|꺼야|꺼다|꺼죠|꺼라)(?![\p{L}\p{N}_])/u,
    word => word.replace(/ ?(?:거에요|꺼예요|꺼에요|거예요)$/, " 거예요")
      .replace(/ ?[꺼거](야|죠|다|라)$/, " 거$1").replace(/ ?겁니다$/, " 겁니다")),
  spacing(modifier, / ?(?:것|거) ?(?=같(?:은|아|다|습|이|았|고|지|네|군|더|으|기|을|긴|나))/u,
    word => word.replace(/ ?(것|거) ?$/, " $1 ")),
  spacing(modifier, /것(?=$|[^\p{L}]|이|을|은|도|만|과|으|에|처|보|입|인|들|까|조|마|뿐|이라|이지)/u, insertBeforeLast),
  spacing(present, /(?:게|건|걸|거)(?=$|[^\p{L}\p{N}_]|지|데|가|야|죠|다|라|고|예요|였|니|냐|든)/u, insertBeforeLast),
  spacing(modifier, / ?(?:게|건|거) ?(?=있|없|맞|아니|아닌|아님|어디|뭐)/u,
    word => word.replace(/ ?(게|건|거) ?$/, " $1 ")),
  spacing(future, / ?때 ?(?:마다|부터|까지|에도|에는|인데|였다)/u, word => word.replace(/ ?때 ?/, " 때")),
  spacing(future, /때(?=$|[^\p{L}]|는|도|만|가|에|를|의|와|라|이|인|였|다|쯤|로|조|보)/u, insertBeforeLast),
  spacing(future, / ?줄 ?(?=알(?:았|겠|다|고|아|지|면|려|수)|모르|몰랐|모른)/u, word => word.replace(/ ?줄 ?$/, " 줄 ")),
  [/(?:하는|되는|있는|없는|수정|작업|작성|편집|진행|검토|준비|논의|토론|검사|개발|테스트|점검|공사|업데이트|실행|사용|업로드|다운로드|연결|저장|처리|교정|운영|수리|업무)중(?=$|[^\p{L}]|입|이|인|에|으|임)/u, insertBeforeLast],
  [/(?<=[가-힣]) (?:입니다|입니까|이었다|이었습니다|이에요)(?![\p{L}\p{N}_])/u, word => word.trimStart()],
  // Future and conjectural endings. Require a stem and a known ending so names
  // and loanwords containing 겟 (e.g. 타겟) remain intact.
  [/(?<=[가-힣])겟(?=습니다|습니까|어요|네요|는데|다(?:고|는|면|[^\p{L}\p{N}_]|$)|지(?:만|요|[^\p{L}\p{N}_]|$)|죠|구나|군요|어(?:[^\p{L}\p{N}_]|$))/u, () => "겠"],
  words({"틀렷": "틀렸", "그랫": "그랬", "햇": "했", "됫": "됐", "없엇": "없었", "있엇": "있었",
    "햇엇": "했었", "했엇": "했었", "갓": "갔", "왓": "왔", "봣": "봤"},
    "", "(?=습니다|어요|다" + wordEnd + "|는데|네요|었어요)"),
  words({
    "됍니다": "됩니다", "됨니다": "됩니다", "됍니까": "됩니까", "됬": "됐",
    "되요": "돼요", "뵈요": "봬요", "뵐께요": "뵐게요", "되서": "돼서",
    "돼나요": "되나요", "돼면": "되면", "돼는": "되는", "돼고": "되고", "됌": "됨",
    "했읍니다": "했습니다", "됐읍니다": "됐습니다", "됬읍니다": "됐습니다",
    "있읍니다": "있습니다", "없읍니다": "없습니다", "했슴니다": "했습니다",
    "있슴니다": "있습니다", "없슴니다": "없습니다", "있슴다": "있습니다", "없슴다": "없습니다",
    "햇습니다": "했습니다", "됬슴니다": "됐습니다", "됐슴니다": "됐습니다",
    "돼는데": "되는데", "됄까요": "될까요",
    "할려고": "하려고", "갈려고": "가려고", "볼려고": "보려고", "될려고": "되려고"
  }, "", wordEnd),
  [/됬(?=$|[^\p{L}]|[다어습고지으던나네을는었길더냐잖겠듯기대음구소답군아])/u, () => "됐"],
  [/됀(?=$|[^\p{L}]|다|지|다고|건)|됄(?=$|[^\p{L}]|지|까|텐|거|때|수)/u, word => word === "됀" ? "된" : "될"],
  [/(?:할|갈|볼|줄|쓸|뵐|올|낼|드릴|먹을|읽을|만들|배울|보낼|있을|받을|찾을|지킬)께(?=요?(?:$|[^\p{L}\p{N}_]))/u,
    word => word.slice(0,-1) + "게"]
];

// These words may be valid names or have another meaning. They are never
// applied by the server and are unchecked in the editor until reviewed.
const reviewRules = [
  [/(?<![\p{L}\p{N}_])(?:문서|위키|아온위키|사용자|맞춤법|띄어쓰기|내용|관리자|편집자|제목|이미지|링크|파일|이름|페이지|주소) (?:이|가|의|과|와|에|로)(?![\p{L}\p{N}_])/u,
    word => word.replace(/ ([^ ]+)$/, "$1")],
  words({"한가지": "한 가지", "한번에": "한 번에", "가끔식": "가끔씩", "함꼐": "함께",
    "안되는": "안 되는", "안되는데": "안 되는데", "안될": "안 될",
    "구지": "굳이", "금새": "금세", "설레임": "설렘", "안녕하세여": "안녕하세요",
    "안녕하새요": "안녕하세요", "안녕하세용": "안녕하세요", "할께여": "할게요",
    "안돼": "안 돼", "안돼요": "안 돼요", "안되": "안 돼", "안된다": "안 된다",
    "안됩니다": "안 됩니다", "안되나요": "안 되나요", "안될까요": "안 될까요",
    "안했어요": "안 했어요", "안했어": "안 했어",
    "안해요": "안 해요", "못했어요": "못 했어요", "한번더": "한 번 더"}),
  [/(?<![\p{L}\p{N}_])일부로(?= (?:그|하|한|해|했|가|온|늦|말|모|만|틀|쓴|쓰|다))/u, () => "일부러"],
  [new RegExp(wordStart + actions + " (?=[하한할했해합됩될된되])", "u"),
    word => word.replace(" ", "")]
];

// Scan the original prose, never a previous rule's output. Keeping each
// pattern separate preserves flags (e.g. .PNG) and lets V8 quickly skip
// irrelevant text instead of trying a large alternation on each syllable.
const allRules = [...rules, ...reviewRules].map(([pattern, replace], index) => ({
  pattern: new RegExp(pattern.source, pattern.flags + "g"), replace, review: index >= rules.length
}));
function collectMatches(text, editor) {
  const hits = [];
  for (const rule of allRules) {
    if (rule.review && !editor) break;
    rule.pattern.lastIndex = 0;
    let match;
    while ((match = rule.pattern.exec(text))) {
      // First rule wins at a shared start. A context-only suggestion must
      // never hide an automatic replacement later in the same phrase.
      if (hits[match.index]) continue;
      if (rule.review && hits.length > match.index &&
          hits.slice(match.index, match.index + match[0].length).some(hit => !hit.review)) continue;
      hits[match.index] = {before: match[0], replace: rule.replace, review: rule.review};
    }
  }
  return hits;
}
// The actual word boundaries are only known after removing wiki delimiters.
// Testing the full correction regex against the raw document loses matches
// before a newline, a table separator or the end of an emphasis span.
export const mayNeedSpelling = /[가-힣]/;

function keepLine(line) {
  return /^\s*(?:=|>|#)/.test(line) ||
    /(?:잘못된 표기|틀린 표현|오탈자|오타 예시|잘못된 표현|틀린 표기|잘못된 맞춤법)/.test(line);
}

// The editor scans all prose, including unchanged lines. Server-side edits
// operate on submitted lines only and never include contextual suggestions.
function inspect(source, previous, editor) {
  // Moving a line keeps it intact. Repeating it one more time is a new edit.
  const unchanged = new Map();
  if (previous != null) {
    for (const raw of previous.split(/\r?\n/)) {
      unchanged.set(raw, (unchanged.get(raw) || 0) + 1);
    }
  }
  const changes = [];
  let line = 1, end = -1, skip = false, hasText = false;
  mapPlainText(source, (text, start) => {
    if (start >= end) {
      // A protected construct may have crossed several source lines.
      if (editor) {
        for (let i = Math.max(0, end); i < start; i++) if (source[i] === "\n") line++;
      }
      const begin = start ? source.lastIndexOf("\n", start - 1) + 1 : 0;
      end = source.indexOf("\n", start);
      if (end < 0) end = source.length;
      const raw = source.slice(begin, end).replace(/\r$/, "");
      const remaining = unchanged.get(raw) || 0;
      if (remaining) unchanged.set(raw, remaining - 1);
      skip = remaining > 0 || keepLine(raw);
    }
    if (!skip && /[가-힣]/.test(text)) {
      hasText = true;
      const hits = collectMatches(text, editor);
      for (let pos = 0; pos < hits.length; pos++) {
        const hit = hits[pos];
        if (!hit) continue;
        const { before, review } = hit;
        const at = start + pos, after = hit.replace(before);
        pos += before.length - 1;
        if (before === after) continue;
        const last = changes.at(-1);
        // Show a chain such as 할수있을거에요 as one coherent replacement.
        if (last && last.review === review && last.start + last.before.length === at && last.before.length < 32) {
          last.before += before;
          last.after += after;
        } else {
          changes.push({start: at, before, after, line, review});
        }
      }
    }
    return text;
  });
  return { changes, hasText };
}

export function inspectSpelling(source) {
  return inspect(source, null, true);
}

// All locations refer to the original string. Reject invalid or stale ranges
// and return the adjusted selection together with the text in a single pass.
export function applySpellingChanges(source, changes, selectionStart = 0, selectionEnd = 0) {
  const parts = [];
  let previousEnd = 0, start = selectionStart, end = selectionEnd;
  for (const change of changes) {
    const {start: at, before, after} = change;
    if (at < previousEnd || !source.startsWith(before, at)) return null;
    parts.push(source.slice(previousEnd, at), after);
    previousEnd = at + before.length;
    const adjust = point => point <= at ? 0 : point >= previousEnd
      ? after.length - before.length : Math.min(0, at + after.length - point);
    start += adjust(selectionStart);
    end += adjust(selectionEnd);
  }
  parts.push(source.slice(previousEnd));
  const content = parts.join("");
  return content.length <= 200000 ? {content, start, end} : null;
}

export function correctSpelling(source, previous = null) {
  if (source === previous || !mayNeedSpelling.test(source)) return null;
  const { changes } = inspect(source, previous, false);
  if (!changes.length) return null;
  const result = applySpellingChanges(source, changes);
  return result ? { content: result.content, count: changes.length } : null;
}
