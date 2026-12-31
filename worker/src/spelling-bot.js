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

const rules = [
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
  // Nouns that can be followed by a particle and misspelled predicate stems.
  words({
    "몇일전": "며칠 전", "몇일후": "며칠 후", "몇일뒤": "며칠 뒤", "몇일동안": "며칠 동안",
    "며칠전": "며칠 전", "며칠후": "며칠 후", "며칠뒤": "며칠 뒤", "며칠동안": "며칠 동안",
    "몇일": "며칠", "오랫만": "오랜만", "오랜만이였": "오랜만이었", "오랫만이였": "오랜만이었",
    "역활": "역할", "맞춤뻡": "맞춤법", "맟춤법": "맞춤법", "마춤법": "맞춤법",
    "띄여쓰기": "띄어쓰기", "뛰어쓰기": "띄어쓰기", "띄어 쓰기": "띄어쓰기",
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
  words({"해야": "해야 "}, "", "(?=[되될됄돼됩합하할해했]|한다)"),
  words({"않되": "안 되", "않돼": "안 돼", "않됬": "안 됐", "않됐": "안 됐"}, wordStart, "(?=면|는|다|지|어|나|겠|고|서|었|습|네|게|던)"),
  // In a prohibition "안" is an adverb. Leave lexical 안되다 alone elsewhere.
  [/(?<=(?:면|서는) )안(?:돼요?|되요|됩니다|된다|되죠|되나요|되겠|될|되면|되는|되지|됨|됍니다)/u,
    word => "안 " + word.slice(1).replace("되요", "돼요").replace("됍", "됩")],
  // Leave the following predicate in the stream for chains like 할수있는것.
  [/(?:[할될갈볼줄쓸둘올알낼팔살쉴설놀]|됄|[가-힣]을|만날|걸릴|나올|배울|고를|만들|보낼|바꿀|나갈|지킬|느낄|끝낼|다룰|가질|도울|버릴|그럴|이럴|저럴|어쩔) ?수(?: ?(?:도|는|가|밖에))? ?(?=[있없])/u,
    word => word.replace(/^됄/, "될").replace(/ ?수 ?(도|는|가|밖에)? ?$/, " 수$1 ")],
  [/(?:[할될갈볼줄쓸올알낼살]|됄|[가-힣]을|만날|나올|걸릴|만들) ?(?:거에요|꺼예요|꺼에요|거예요|거야|거죠|거다|겁니다|꺼야|꺼다|꺼죠|꺼라)(?![\p{L}\p{N}_])/u,
    word => word.replace(/^됄/, "될").replace(/ ?(?:거에요|꺼예요|꺼에요|거예요)$/, " 거예요")
      .replace(/ ?[꺼거](야|죠|다|라)$/, " 거$1").replace(/ ?겁니다$/, " 겁니다")],
  [/(?:[할될갈볼줄쓸올알낼살한된본]|되는|하는|있는|없는|같은|[가-힣]을|만날|만들) ?것 ?같(?=은|아|다|습|이|았|고|지|네|군)/u,
    word => word.replace(/ ?것 ?같$/, " 것 같")],
  [/(?:[할될갈볼줄쓸올알낼살한된본]|되는|하는|있는|없는|같은|[가-힣]을|만날|만들)것(?=$|[^\p{L}]|이|을|은|도|만|과|으|에|처|보|입|인|들)/u,
    word => word.slice(0, -1) + " 것"],
  [/(?:[할될갈볼쓸올살]|이럴|그럴|저럴|했을|있을|없을|먹을|읽을|받을|썼을|만날|만들)때(?=$|[^\p{L}]|는|도|만|가|에|부|까|마|를)/u,
    word => word.slice(0, -1) + " 때"],
  [/(?:하는|되는|있는|없는|수정|작업|작성|편집|진행|검토|준비)중(?=$|[^\p{L}]|입|이|인|에)/u,
    word => word.slice(0, -1) + " 중"],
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
    "있슴니다": "있습니다", "없슴니다": "없습니다",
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
  [/(?<![\p{L}\p{N}_])(?:이 문서|문서|위키|아온위키|사용자|맞춤법|띄어쓰기|내용|관리자|편집자) (?:이|가|은|는|을|를|의|과|와|에서|에는|에도|에|로|으로)(?![\p{L}\p{N}_])/u,
    word => word.replace(/ ([^ ]+)$/, "$1")],
  words({"구지": "굳이", "금새": "금세", "설레임": "설렘", "안녕하세여": "안녕하세요",
    "안녕하새요": "안녕하세요", "안녕하세용": "안녕하세요", "할께여": "할게요",
    "안돼": "안 돼", "안돼요": "안 돼요", "안되": "안 돼", "안된다": "안 된다",
    "안됩니다": "안 됩니다", "안되나요": "안 되나요", "안될까요": "안 될까요",
    "안했어요": "안 했어요", "안했어": "안 했어",
    "안해요": "안 해요", "못했어요": "못 했어요", "한번더": "한 번 더"}),
  [/(?<![\p{L}\p{N}_])일부로(?= (?:그|하|한|해|했|가|온|늦|말|모|만|틀|쓴|쓰|다))/u, () => "일부러"],
  [/(?<![\p{L}\p{N}_])(?:작성|편집|수정|공개|사용|참고|확인|추가|삭제|등록|지원|이용|저장|변경|적용|검사|실행|연결|표시) (?=[하한할했해됩될된되])/u,
    word => word.replace(" ", "")]
];

// All alternatives use noncapturing groups internally. A single scan keeps
// offsets in the submitted text and prevents one rule editing another's output.
const allRules = [...rules, ...reviewRules];
function matcher(list) {
  return new RegExp(list.map(([pattern]) => "(" + pattern.source + ")").join("|"), "gu");
}
const automatic = matcher(rules);
const interactive = matcher(allRules);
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
  const pattern = editor ? interactive : automatic;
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
      for (const match of text.matchAll(pattern)) {
        const index = match.findIndex((value, i) => i > 0 && value !== undefined) - 1;
        const before = match[0], after = allRules[index][1](before);
        if (before === after) continue;
        const at = start + match.index, review = index >= rules.length;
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
