// Local WASM only. Use the same parser and image metadata shapes as both render paths.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const {initSync, RendererOptions, parse_with_callbacks_and_options:parse} =
    await import("../Namu_test-main/namumark.js");
  const {renderPictures, imageFileHash} = await import("../worker/src/picture-article.js");
  initSync({module:fs.readFileSync(path.join(__dirname, "../Namu_test-main/namumark_bg.wasm"))});
  const options = new RendererOptions();
  options.document_url_prefix = options.document_query_prefix = "/w/";
  const id = "a9148ce5-be8f-47c5-af64-8684ace387f7";
  const media = key => "/media/" + key + "?aonwiki_image=" + key;
  const names = ["그림.png", "old.png", "kid's.png", "A & B.png"];
  const map = new Map(names.map(name => ["name:" + name.toLowerCase(), id]));
  const callbacks = {
    documentExists: name => !name.includes("missing"),
    getDocumentContent: () => "",
    getPagecount: () => 0
  };
  function render(source) {
    const parsed = parse(source, callbacks, options);
    try {
      const worker = renderPictures(parsed.html, source, map, media);
      assert.equal(worker, renderPictures(parsed.html, source, Object.fromEntries(map), media));
      return worker;
    } finally { parsed.free(); }
  }
  function oneLink(html, destination) {
    assert.equal((html.match(/<a\b/g) || []).length, 1, html);
    assert.match(html, /<a\b[^>]*>[\s\S]*<img\b[^>]*>[\s\S]*<\/a>/);
    assert.ok(html.includes('href="' + destination + '"'), html);
    assert.ok(html.includes('src="' + media(id) + '"'), html);
  }
  try {
    for (const ns of ["파일", "File", "file"]) {
      const table = render("||[[" + ns + ":그림.png|width=65.5%&height=96px&align=center&alt=첫 그림]]||");
      oneLink(table, media(id));
      assert.match(table, /text-align:center/);
      assert.match(table, /width:65\.5%;height:96px/);
      assert.match(table, /alt="첫 그림"/);
      const external = render("[[https://example.test|[[" + ns + ":old.png|width=20]]]]");
      oneLink(external, "https://example.test");
      assert.match(external, /width:20px/);
      oneLink(render("[[문서|[[" + ns + ":그림.png|width=40%]]]]"), "/w/" + encodeURIComponent("문서"));
    }
    const linked = render("[[파일:그림.png|width=310|height=120|align=right|링크=문서#항목]]");
    oneLink(linked, "/w/" + encodeURIComponent("문서") + "#" + encodeURIComponent("항목"));
    assert.match(linked, /width:310px;height:120px/);
    assert.match(linked, /text-align:right/);
    oneLink(render("[[파일:Kid's.png|link=https://example.test/a?b=c&d=e]]"), "https://example.test/a?b=c&amp;d=e");
    oneLink(render("[[파일:A & B.png|alt=이름]]"), media(id));
    const repeated = render("{{{[[파일:그림.png|alt=예시]]}}} [[파일:그림.png|alt=첫째]] [[파일:그림.png|alt=둘째]]");
    assert.match(repeated, /<img [^>]+alt="첫째".*<img [^>]+alt="둘째"/);
    assert.doesNotMatch(render("[[:파일:그림.png|문서로]]"), /<img\b/);
    assert.match(render("[[파일:missing.png]]"), /not-exist/);
    const escaped = render('[[파일:그림.png|alt=제목 "<표시>"&link=javascript:void(0)]]');
    assert.match(escaped, /alt="제목 &quot;&lt;표시&gt;&quot;"/);
    assert.doesNotMatch(escaped, /href="javascript:/);
    const hash = imageFileHash("그림") + ".png";
    const legacy = new Map([[hash,id]]);
    for (const src of ["/files/" + encodeURIComponent("그림.png"), "/image/" + hash + ".cache_v1"]) {
      const html = renderPictures('<img src="' + src + '" alt="그림.png">', "", legacy, media);
      assert.ok(html.includes('src="' + media(id) + '"'));
    }
    console.log("PASS article images, options, document and external links, aliases and cache URLs");
  } finally { options.free(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
