const assert = require("node:assert/strict");

(async () => {
  const { correctSpelling, inspectSpelling, applySpellingChanges } = await import("../worker/src/spelling-bot.js");
  function verify(before, after, count, previous) {
    assert.deepEqual(correctSpelling(before, previous), { content: after, count });
    assert.equal(correctSpelling(after), null, "the correction must not trigger another edit");
  }

  verify("이건 왠일인가요? 도데체 어떻게해야할지 모르겟습니다.",
    "이건 웬일인가요? 도대체 어떻게 해야 할지 모르겠습니다.", 4);
  verify("알겟어요. 하겟는데요. 살펴보겟습니까? 잘 되겟죠?",
    "알겠어요. 하겠는데요. 살펴보겠습니까? 잘 되겠죠?", 4);
  verify("몇일 뒤에 만날수있어요. 오랫만에 뵈요!", "며칠 뒤에 만날 수 있어요. 오랜만에 봬요!", 4);
  verify("수정이 됬습니다. 할수 있어요. 갈 수없어요.", "수정이 됐습니다. 할 수 있어요. 갈 수 없어요.", 3);
  verify("이렇게 하면 안되요. 그게 아니예요. 될거에요.", "이렇게 하면 안 돼요. 그게 아니에요. 될 거예요.", 3);
  verify("웬지 왠만하면 될 것 같아요. 정리할께요.", "왠지 웬만하면 될 것 같아요. 정리할게요.", 3);
  verify("||[[역활]]||'''역활'''|| 몇일 ||\r\n준비가 됬어요.",
    "||[[역활]]||'''역할'''|| 며칠 ||\r\n준비가 됐어요.", 3);
  verify("😊 몇일 [br] {{{몇일}}} 몇일", "😊 며칠 [br] {{{몇일}}} 며칠", 2);
  verify("듣고 쓸수있다. 볼 수있다. 읽을수 없다.", "듣고 쓸 수 있다. 볼 수 있다. 읽을 수 없다.", 3);
  verify("됄 수있다. 됄수없다. 됄 수 있다.", "될 수 있다. 될 수 없다. 될 수 있다.", 3);
  verify("안녕 하세요. 이 문서는 테스트 입니다. 맞춤뻡을 틀렷습니다.",
    "안녕하세요. 이 문서는 테스트입니다. 맞춤법을 틀렸습니다.", 4);
  verify("몇일전 오랫만에 뵜어요. 감사 합니다.", "며칠 전 오랜만에 뵀어요. 감사합니다.", 4);
  verify("어떻게해야되요? 어떻게 해야됄까요? 하면 안됩니다.",
    "어떻게 해야 돼요? 어떻게 해야 될까요? 하면 안 됩니다.", 3);
  verify("어떻해요? 어떻해 하면 되나요? 어쨋든 함부러 쓰면 안돼요.",
    "어떡해요? 어떻게 하면 되나요? 어쨌든 함부로 쓰면 안 돼요.", 5);
  verify("편집할때 수정중인 문서를 확인할수도있어요.", "편집할 때 수정 중인 문서를 확인할 수도 있어요.", 3);
  verify("제가 할수있는것은 읽을수있을거에요. 할수도없을것같아요.",
    "제가 할 수 있는 것은 읽을 수 있을 거예요. 할 수도 없을 것 같아요.", 3);
  verify("‘몇일’은 예시이고 몇일전 오랫만에 뵜어요.", "‘몇일’은 예시이고 며칠 전 오랜만에 뵀어요.", 3);
  verify('||<bgcolor="#eee">할수있어요|| [[몇일]] 몇일', '||<bgcolor="#eee">할 수 있어요|| [[몇일]] 며칠', 2);
  verify("{{{#!wiki\n{{{할수있다}}} 안되요\n}}}\n[[갈꺼야]] 갈꺼야.", "{{{#!wiki\n{{{할수있다}}} 안되요\n}}}\n[[갈꺼야]] 갈 거야.", 1);
  verify("삽입한 문장이에요.\n새 역활", "삽입한 문장이에요.\n새 역할", 1, "삽입한 문장이에요.\n기존 역할");
  const prior = "몇일 전\r\n[[몇일]] 이후에도 됬다.";
  const appended = prior.replaceAll("\r\n", "\n") + "\n몇일 뒤";
  assert.deepEqual(correctSpelling(appended, prior), {
    content: "몇일 전\n[[몇일]] 이후에도 됬다.\n며칠 뒤", count: 1
  });
  for (const keep of [
    "", "며칠 전에 할 수 있었습니다. 그만해도 돼요.",
    "이곳은 타겟입니다. 타겟은 스펠링을 확인할 예정입니다. [[모르겟습니다]]",
    "기록의 일부로 남긴다. 구지면의 금새는 알려지지 않았다.",
    "반드시 반듯이 앉아야 한다. 설레임과 안되다",
    "구지 금새 일부로 설레임 안돼요 안됩니다. 국가의 일부로 남는다.",
    "갑자기 웬일이죠? 왠지 요즘 일이 안되다. 붓으로 선을 잇다.",
    "할 수 있는 것은 분명해요. 올 거예요. 먹을 때 볼 수도 있어요.",
    "할수록 갈수록 먹을수록 갈수기 물때 양말 한 켤레 설렘",
    "== 몇일 ==\n> 몇일 뒤에\n## 준비가 됬어요.",
    "“역활을 맡았다.”\n'몇일'은 잘못된 표기입니다.",
    "https://example.com/몇일 [[역활|몇일]] [include(틀:몇일)]",
    "{{{#!syntax js\n몇일\n}}}\n[[몇일",
    "가".repeat(199994) + " 할수있다."
  ]) assert.equal(correctSpelling(keep), null);
  assert.equal(correctSpelling("몇일", "몇일"), null);
  assert.equal(correctSpelling("몇일 전\n친구", "친구\n몇일 전"), null);
  // The same prose must be checked at a line break and at each wiki boundary,
  // even when there is no other match elsewhere to trigger a full scan.
  for (const [source, expected] of [
    ["틀렷다\n안녕하세요", "틀렸다\n안녕하세요"],
    ["금방 알겟다\r\n나머지", "금방 알겠다\r\n나머지"],
    ["'''틀렷다'''", "'''틀렸다'''"], ["||틀렷다||", "||틀렸다||"],
    ["틀렷다[br]", "틀렸다[br]"], ["틀렷다[[문서]]", "틀렸다[[문서]]"],
    ["맞겟다, 다음", "맞겠다, 다음"], ["틀렷다 그리고", "틀렸다 그리고"]
  ]) {
    verify(source, expected, 1);
    const suggested = inspectSpelling(source).changes.filter(item => !item.review);
    assert.equal(applySpellingChanges(source, suggested).content, expected);
  }
  // The pre-existing line must stay untouched even if it contains a typo.
  assert.deepEqual(correctSpelling("몇일\n몇일", "몇일"), { content:"몇일\n며칠", count:1 });
  assert.deepEqual(correctSpelling("앞\n몇일\n몇일\n몇일", "몇일\r\n앞\r\n몇일"),
    { content:"앞\n몇일\n몇일\n며칠", count:1 });
  verify("할수있슴니다. 갈수없슴니다.", "할 수 있습니다. 갈 수 없습니다.", 2);
  verify("그럴수도 있다. 어쩔수없이 해야한다.", "그럴 수도 있다. 어쩔 수 없이 해야 한다.", 3);
  verify("할수밖에 없다. 할수는 있다. 될수가 없어.", "할 수밖에 없다. 할 수는 있다. 될 수가 없어.", 3);
  verify("할 수밖에없다. 바꿀수 도 있고 그럴수없어.", "할 수밖에 없다. 바꿀 수도 있고 그럴 수 없어.", 3);
  verify("설겆이를 햇다. 웬만하면 지킬께요.", "설거지를 했다. 웬만하면 지킬게요.", 3);
  for (const valid of ["지난달께 마쳤다. 이달께 문을 연다.", "어쩔 수 없이 해야 한다.",
    "입구에 있는 수도관과 우물은 다르다.", "연습할수록 잘하게 됩니다.", "금방 알겠다는 뜻이다."]) {
    assert.equal(correctSpelling(valid), null, valid);
  }
  // Editor matches have original source offsets, even across nested markup,
  // emoji and multiline literals. Applying a subset leaves other matches intact.
  const source = "😊 몇일전\n{{{예제\n[[안되요]]}}}\n구지 할수있을거에요. [[몇일]]";
  const {changes, hasText} = inspectSpelling(source);
  assert.equal(hasText, true);
  assert.deepEqual(changes.map(c => [c.line, c.before, c.review]), [
    [1,"몇일전",false], [4,"구지",true], [4,"할수있을거에요",false]
  ]);
  for (const change of changes) assert.equal(source.slice(change.start, change.start + change.before.length), change.before);
  const safe = changes.filter(c => !c.review);
  const selected = applySpellingChanges(source, safe, source.indexOf("구지"), source.length);
  assert.equal(selected.content, correctSpelling(source).content);
  assert.equal(selected.start, selected.content.indexOf("구지"));
  assert.equal(selected.end, selected.content.length);
  assert.equal(applySpellingChanges(source, [changes[1]]).content, source.replace("구지", "굳이"));
  assert.equal(applySpellingChanges("수정된 본문", changes), null);
  assert.equal(applySpellingChanges(source, [...changes].reverse()), null);
  const full = "가".repeat(199994) + " 할수있다.";
  assert.equal(applySpellingChanges(full, inspectSpelling(full).changes), null);
  assert.deepEqual(inspectSpelling("[[맞춤뻡]] {{{몇일}}}"), {changes: [], hasText: false});
  assert.deepEqual(inspectSpelling("올바른 문장입니다."), {changes: [], hasText: true});
  // The save-time bot and preselected editor suggestions must produce the
  // same corrected prose in one pass, including combinations of rules.
  for (const [text, expected] of [
    ["안되는게 있슴다. 뛰어쓰기 이런것들도 다 잡게", "안 되는 게 있습니다. 띄어쓰기 이런 것들도 다 잡게"],
    ["안되는게있습니다. 되요? 됬어요.", "안 되는 게 있습니다. 돼요? 됐어요."],
    ["몇가지 문서 를 검사 합니다.", "몇 가지 문서를 검사합니다."],
    ["이 문서 를 수정 합니다. 댓글 을 확인 할때마다", "이 문서를 수정합니다. 댓글을 확인할 때마다"],
    ["몇시간전부터 두번째 파일 을 사용 할수있을것같다.", "몇 시간 전부터 두 번째 파일을 사용할 수 있을 것 같다."],
    ["몇년전, 3일전에, 15년동안, 2주뒤, 몇명과 몇권", "몇 년 전, 3일 전에, 15년 동안, 2주 뒤, 몇 명과 몇 권"],
    ["여러가지가 있다. 첫번째와 세번째를 읽을때 마다", "여러 가지가 있다. 첫 번째와 세 번째를 읽을 때마다"],
    ["열릴수조차없다. 노래할줄알았다.", "열릴 수조차 없다. 노래할 줄 알았다."],
    ["실행이 안됩니다. 작동이 안됬을때 하면안되는것", "실행이 안 됩니다. 작동이 안 됐을 때 하면 안 되는 것"],
    ["않되는게 있어요. 입력할수있는거아닌가요?", "안 되는 게 있어요. 입력할 수 있는 거 아닌가요?"],
    ["이런것도 할수있을거같아요. 해줘야하는거아닌가요?", "이런 것도 할 수 있을 거 같아요. 해줘야 하는 거 아닌가요?"],
    ["교정중인 글은 다음과같다. 논의중입니다.", "교정 중인 글은 다음과 같다. 논의 중입니다."],
    ["확인하지않음. 작동하지않는다. 보고싶은게있다.", "확인하지 않음. 작동하지 않는다. 보고 싶은 게 있다."],
    ["문서 에서 무엇을 하는 지 모릅니다.", "문서에서 무엇을 하는지 모릅니다."],
    ["바꿀수밖엔없다. 고칠때마다 알릴수도있다.", "바꿀 수밖엔 없다. 고칠 때마다 알릴 수도 있다."],
    ["  * 몇가지\t작업중  \r\n||<width=40%>몇시간뒤||아무도없다||", "  * 몇 가지\t작업 중  \r\n||<width=40%>몇 시간 뒤||아무도 없다||"],
    ["😊 [[몇가지|다음과같다]] ‘몇가지’ 역활.PNG 역활.jpg는 몇가지.", "😊 [[몇가지|다음과같다]] ‘몇가지’ 역활.PNG 역활.jpg는 몇 가지."],
    ["한번더 몇가지 안되요. [[파일:몇가지.jpg]]", "한번더 몇 가지 안 돼요. [[파일:몇가지.jpg]]"]
  ]) {
    const automatic = inspectSpelling(text).changes.filter(x => !x.review);
    const corrected = correctSpelling(text);
    assert.equal(corrected?.content, expected, text);
    assert.equal(corrected.count, automatic.length, text);
    assert.equal(applySpellingChanges(text, automatic).content, expected, text);
    assert.equal(correctSpelling(expected), null, expected);
  }
  for (const text of [
    "한게임에서 진행한 게임. 타겟, 돼지만, 깨끗이, 작업장, 물때, 초콜릿.",
    "원래 일이 안되다. 일이 잘 안된다. 사람 참 안됐다.",
    "한 가지, 첫 번째, 몇 년 전부터, 3시간 뒤, 2027년 1월 2일.",
    "이렇게 할게요. 할수록. 마을에서 만날 때마다. 보고 싶어요.",
    "아온위키:대문, 서울특별시, 한국철도공사, 설레임, 수도권 전철, 먹을거리",
    "며칠 전과 몇 년 전, 한 달 동안, 3일간, 수정 중입니다.",
    "할수있다.png 역활.JPG 몇가지.pdf 몇일.WEBP example.com/몇가지",
    "||[[파일:몇가지.PNG|width=100]]||[include(틀:몇가지,값=몇가지)]||",
    "== 몇가지 ==\n> 안되는게 있슴다.\n## 몇가지\n{{{#!syntax js\n몇가지\n}}}"
  ]) assert.equal(correctSpelling(text), null, text);
  const changedOnly = "몇가지\n몇시간전\n이런것도";
  assert.deepEqual(correctSpelling(changedOnly, "몇가지\n이런것도"), {
    content: "몇가지\n몇 시간 전\n이런것도", count:1
  });
  assert.equal(inspectSpelling("안되는데").changes[0].review, true);
  console.log("Korean spelling, spacing, protected examples, size limit and changed lines passed.");
})().catch(error => { console.error(error); process.exitCode = 1; });
