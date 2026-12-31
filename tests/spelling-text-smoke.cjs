const assert = require("node:assert/strict");

(async () => {
  const { mapPlainText } = await import("../worker/src/spelling-text.js");
  const fix = text => text.replaceAll("됬다", "되었다");
  const protectedRegions = [
    "{{{#!wiki\n됬다 {{{#!syntax js\n됬다\n}}}됬다}}}",
    "[[됬다|됬다 [[됬다]] {{{]}}}]]", "[[사용자:@됬다]]",
    "[include(틀:됬다,\n인자=[[됬다|표시]],다음=됬다)]", "[* 각주\n[[됬다]] [br] 됬다]",
    "@됬다=됬다@", "@이름 됬다@", "@이름=첫줄\n됬다@", "{{틀|됬다={{됬다}}}}",
    "https://example.com/됬다?x=됬다", "WWW.example.org/됬다", "됬다@example.org",
    "example.co.kr/됬다?x=됬다", "example.org:5000/문서/됬다",
    "도메인.한국/됬다", "도메인.한국/a'됬다/됬다", "https://example.org/a'됬다/됬다",
    "/w/됬다", "/image/됬다.png", "/files/됬다.svg", "/media/됬다", "됬다@도메인.한국",
    '"됬다"', "'됬다'", "“됬다”", "「됬다」", "‘됬다’", "『됬다』",
    "\x60됬다\x60", "\x60\x60\x60js\n됬다()\n\x60\x60\x60", "~~~js\n됬다\n~~~",
    '<code title="됬다 >">됬다 <code>됬다</code> 됬다</code>',
    '<syntaxhighlight lang="js">\n됬다\n</syntaxhighlight>', "<PRE>됬다</PRE>",
    "<!-- 됬다\n됬다 -->", "## 됬다\n", "#redirect 됬다\r\n", "#넘겨주기 됬다\n", "#리다이렉트 됬다\n"
  ];
  for (const region of protectedRegions) {
    assert.equal(mapPlainText("됬다 " + region + " 됬다", fix), "되었다 " + region + " 되었다", region);
  }
  for (const broken of ["[[됬다]", "[* 됬다", "{{{됬다}}", "<pre>됬다", "<!-- 됬다", "@됬다", "\x60됬다", "<bgcolor=됬다"]) {
    assert.equal(mapPlainText("됬다 " + broken + "\n됬다", fix), "되었다 " + broken + "\n됬다");
  }
  for (const prefix of ["1 < 2", "1<2", "1 <= 2", "x < y", "이름은 @닉네임 입니다.", "@됬다 @다른사람"]) {
    assert.equal(mapPlainText(prefix + " 됬다\r\n됬다", fix), prefix + " 되었다\r\n되었다");
  }
  assert.equal(mapPlainText("첫 줄\n@닉네임\n됬다", fix), "첫 줄\n@닉네임\n되었다");
  assert.equal(mapPlainText("@닉네임 됬다 @변수=됬다@ 됬다", fix), "@닉네임 되었다 @변수=됬다@ 되었다");
  const path = "/w/몇일 /image/역활.png https://example.org/a'몇일/역활 도메인.한국/몇일";
  assert.equal(mapPlainText(path + " 몇일 역활", s => s.replaceAll("몇일", "며칠").replaceAll("역활", "역할")),
    path + " 며칠 역할");
  const cells = '||<table width=100%><bgcolor="됬다">됬다||<|2>[[됬다]] 됬다||';
  assert.equal(mapPlainText(cells, fix), '||<table width=100%><bgcolor="됬다">되었다||<|2>[[됬다]] 되었다||');
  assert.equal(mapPlainText("== '''됬다''' ==\r\n> __됬다__", fix), "== '''되었다''' ==\r\n> __되었다__");
  const source = "🐦됬다\r\n[[됬다]]됬다\n됬다";
  const offsets = [];
  assert.equal(mapPlainText(source, (value, offset) => {
    assert.equal(value, source.slice(offset, offset + value.length));
    offsets.push(offset);
    return fix(value);
  }), "🐦되었다\r\n[[됬다]]되었다\n되었다");
  assert.deepEqual(offsets, [0, source.indexOf("]]") + 2, source.lastIndexOf("됬다")]);
  for (const large of ["a".repeat(200000), "<:>".repeat(65000), "[".repeat(100000) + "]".repeat(100000),
    "@사용자 1 < 2 ".repeat(16000), "도메인.한국/문서 ".repeat(19000)]) {
    assert.equal(mapPlainText(large, fix), large);
  }
  console.log("Spelling prose isolation passed.");
})().catch(error => { console.error(error); process.exitCode = 1; });
