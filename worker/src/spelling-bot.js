import { mapPlainText } from "./spelling-text.js";

// Spaces are not valid in registered usernames. Never accept a bot identity
// or a replacement from the request itself.
export const SPELLING_BOT = "맞춤법 봇";

// Automatic edits are deliberately narrower than an interactive suggestion.
// Match complete expressions or a stem followed by a known ending. Avoid
// ambiguous words such as 일부로, 구지, 금새 and 안되다.
const replacements = new Map([
  ["몇일", "며칠"], ["오랫만", "오랜만"], ["역활", "역할"],
  ["왠만", "웬만"], ["웬지", "왠지"], ["어의없", "어이없"],
  ["희안", "희한"], ["꼼꼼이", "꼼꼼히"], ["일일히", "일일이"],
  ["됬", "됐"], ["되요", "돼요"], ["뵈요", "봬요"], ["뵐께요", "뵐게요"],
  ["아니예요", "아니에요"], ["아니였", "아니었"], ["뭐에요", "뭐예요"],
  ["안되요", "안 돼요"], ["않되요", "안 돼요"], ["않돼요", "안 돼요"],
  ["할께", "할게"], ["갈께", "갈게"], ["볼께", "볼게"], ["줄께", "줄게"],
  ["할거에요", "할 거예요"], ["될거에요", "될 거예요"], ["갈거에요", "갈 거예요"],
  ["거에요", "거예요"], ["달께", "달게"], ["쓸께", "쓸게"],
  ["됍니다", "됩니다"], ["됄", "될"], ["됀", "된"],
  ["않됩니다", "안 됩니다"], ["않된다", "안 된다"], ["않돼", "안 돼"],
  ["어떻하", "어떡하"], ["도데체", "도대체"], ["곰곰히", "곰곰이"],
  ["깨끗히", "깨끗이"], ["됄거에요", "될 거예요"]
]);

// A single pass prevents partial matches from being rewritten a second time.
const pattern = new RegExp([
  /(?<![\p{L}\p{N}_])(?:몇일(?=$|[^\p{L}]|간|째|이|을|은|만|에|도|로|전|후|뒤|동안|부터|까지)|오랫만|역활|왠만(?=하|한|해|했|히)|어의없|희안(?=하|한|해|했|히)|어떻하(?=지|면|나|죠|겠|는|려고)|아니였)/u,
  /(?<![\p{L}\p{N}_])(?:웬지|일일히|꼼꼼이|도데체|곰곰히|깨끗히|안되요|않되요|않돼요|않돼|않됩니다|않된다|아니예요|뭐에요|거에요)(?![\p{L}\p{N}_])/u,
  /됬(?=$|[^\p{L}]|[다어습고지으던나네을는었길더냐잖겠듯기대음구소답군아])/u,
  /(?:될|할|갈|됄)거에요(?![\p{L}\p{N}_])/u,
  /(?:되요|뵈요|뵐께요|됍니다)(?![\p{L}\p{N}_])/u,
  /(?:할|갈|볼|줄|쓸|달)께(?=요?(?:$|[^\p{L}\p{N}_]))/u,
  /(?:할|될|됄|볼|갈|줄|쓸|둘|올|알|낼|만날|걸릴|나올|배울|얻을|고를|읽을|먹을|받을|찾을|만들|있을|없을)(?:수 ?| 수)(?:있|없)/u,
  /됀(?=$|[^\p{L}]|다|지)|됄(?=$|[^\p{L}]|지|까|텐|거)/u
].map(rule => rule.source).join("|"), "gu");
export const mayNeedSpelling = new RegExp(pattern.source, "u");

function keepLine(line) {
  // Protect section anchors, citations and examples of misspellings.
  return /^\s*(?:=|>|#)/.test(line) ||
    /["“”‘’「」『』]|(?<!')'(?!')/.test(line) ||
    /(?:잘못된 표기|틀린 표현|오탈자|오타 예시|잘못된 표현)/.test(line);
}

export function correctSpelling(source, previous = null) {
  if (source === previous || !mayNeedSpelling.test(source)) return null;
  const unchanged = new Set(previous?.split(/\r?\n/));
  let count = 0, end = -1, skip = false;
  const content = mapPlainText(source, (text, start) => {
    if (start >= end) {
      const begin = start ? source.lastIndexOf("\n", start - 1) + 1 : 0;
      end = source.indexOf("\n", start);
      if (end < 0) end = source.length;
      const line = source.slice(begin, end).replace(/\r$/, "");
      skip = unchanged.has(line) || keepLine(line);
    }
    if (skip) return text;
    return text.replace(pattern, match => {
      count++;
      return replacements.get(match) ?? match.replace(/^됄/, "될").replace(/ ?수 ?([있없])$/, " 수 $1");
    });
  });
  if (!count || content === source || content.length > 200000) return null;
  return { content, count };
}
