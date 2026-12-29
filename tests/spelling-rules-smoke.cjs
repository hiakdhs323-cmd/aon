const assert = require("node:assert/strict");

(async () => {
  const { correctSpelling } = await import("../worker/src/spelling-bot.js");
  function verify(before, after, count, previous) {
    assert.deepEqual(correctSpelling(before, previous), { content: after, count });
    assert.equal(correctSpelling(after), null, "the correction must not trigger another edit");
  }

  verify("몇일 뒤에 만날수있어요. 오랫만에 뵈요!", "며칠 뒤에 만날 수 있어요. 오랜만에 봬요!", 4);
  verify("수정이 됬습니다. 할수 있어요. 갈 수없어요.", "수정이 됐습니다. 할 수 있어요. 갈 수 없어요.", 3);
  verify("이렇게 하면 안되요. 그게 아니예요. 될거에요.", "이렇게 하면 안 돼요. 그게 아니에요. 될 거예요.", 3);
  verify("웬지 왠만하면 될 것 같아요. 정리할께요.", "왠지 웬만하면 될 것 같아요. 정리할게요.", 3);
  verify("||[[역활]]||'''역활'''|| 몇일 ||\r\n준비가 됬어요.",
    "||[[역활]]||'''역할'''|| 며칠 ||\r\n준비가 됐어요.", 3);
  verify("😊 몇일 [br] {{{몇일}}} 몇일", "😊 며칠 [br] {{{몇일}}} 며칠", 2);
  verify("듣고 쓸수있다. 볼 수있다. 읽을수 없다.", "듣고 쓸 수 있다. 볼 수 있다. 읽을 수 없다.", 3);
  verify("됄 수있다. 됄수없다. 됄 수 있다.", "될 수 있다. 될 수 없다. 될 수 있다.", 3);
  verify("삽입한 문장이에요.\n새 역활", "삽입한 문장이에요.\n새 역할", 1, "삽입한 문장이에요.\n기존 역할");
  const prior = "몇일 전\r\n[[몇일]] 이후에도 됬다.";
  const appended = prior.replaceAll("\r\n", "\n") + "\n몇일 뒤";
  assert.deepEqual(correctSpelling(appended, prior), {
    content: "몇일 전\n[[몇일]] 이후에도 됬다.\n며칠 뒤", count: 1
  });
  for (const keep of [
    "", "며칠 전에 할 수 있었습니다. 그만해도 돼요.",
    "기록의 일부로 남긴다. 구지면의 금새는 알려지지 않았다.",
    "반드시 반듯이 앉아야 한다. 설레임과 안되다",
    "== 몇일 ==\n> 몇일 뒤에\n## 준비가 됬어요.",
    "“역활을 맡았다.”\n'몇일'은 잘못된 표기입니다.",
    "https://example.com/몇일 [[역활|몇일]] [include(틀:몇일)]",
    "{{{#!syntax js\n몇일\n}}}\n[[몇일",
    "가".repeat(199994) + " 할수있다."
  ]) assert.equal(correctSpelling(keep), null);
  assert.equal(correctSpelling("몇일", "몇일"), null);
  assert.equal(correctSpelling("몇일 전\n친구", "친구\n몇일 전"), null);
  console.log("Korean spelling, spacing, protected examples, size limit and changed lines passed.");
})().catch(error => { console.error(error); process.exitCode = 1; });
