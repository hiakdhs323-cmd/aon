
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const app = fs.readFileSync("app.js", "utf8");
const css = fs.readFileSync("style.css", "utf8").replace(/\r\n/g, "\n");
const start = app.indexOf("function escapeHighlightText(");
const end = app.indexOf("function handleNamuSquareBracketKeydown(", start);
assert.ok(start >= 0 && end > start, "production highlighter source must be extractable");

const context = {};
vm.runInNewContext(
  app.slice(start, end) +
    "\nglobalThis.__aonHighlighter = { highlightNamuInline, highlightNamuLine, highlightNamuColorValue, renderEditorHighlightLines, findNamuColorSourceOffset, editorInsideCode, editorInLiteral };",
  context,
  { filename: "app.js#namumark-highlighter" }
);
const h = context.__aonHighlighter;

const cases = [
  ["document links", h.highlightNamuInline("[[문서#문단|표시]]"), ["mk-link-target", "mk-anchor-target"]],
  ["categories", h.highlightNamuInline("[[분류:유저]]"), ["mk-category-label"]],
  ["files and file options", h.highlightNamuInline("[[파일:로고.webp|width=200]]"), ["mk-file-label", "mk-attribute-name"]],
  ["include", h.highlightNamuInline("[include(틀:AonWiki 개발자)]"), ["mk-include-target"]],
  ["anchors", h.highlightNamuInline("[anchor(문단)]"), ["mk-anchor-target"]],
  ["footnotes with spaces", h.highlightNamuInline("[* 각주 ]"), ["mk-footnote-token"]],
  ["external links", h.highlightNamuInline("[https://example.com 표시]"), ["mk-external-url"]],
  ["inline formatting", h.highlightNamuInline("'''굵게''' ''기울임'' __밑줄__ ~~취소선~~ ^^위첨자^^ ,,아래첨자,,"), ["mk-bold-text", "mk-italic-text", "mk-underline-text", "mk-strike-text", "mk-script-text"]],
  ["directives", h.highlightNamuInline("[br] [youtube(id)] [ruby(漢字,かんじ)] [math(x^2)]"), ["mk-magic", "mk-directive"]],
  ["table options and colours", h.highlightNamuLine("||<tablewidth=100%><bgcolor=#aabfdd>셀||", false), ["mk-table-line", "mk-table-delimiter", "mk-attribute-name", "mk-color-value-has-picker"]],
  ["wiki style custom properties", h.highlightNamuInline('{{{#!wiki style="--accent-color: #aabfdd; -webkit-text-fill-color: #ffffff;"'), ["mk-macro-name", "mk-css-variable", "mk-css-property-color", "mk-color-value-has-picker"]],
  ["colour macros", h.highlightNamuInline("{{{#aabfdd,#ffffff 색상}}}"), ["mk-color-value-has-picker"]],
  ["headings", h.highlightNamuLine("== 이름 ==", false), ["mk-heading-line", "mk-heading-text"]],
  ["lists", h.highlightNamuLine("* 목록", false), ["mk-list-marker"]],
  ["quotes", h.highlightNamuLine("> 인용", false), ["mk-quote-marker"]],
  ["redirects", h.highlightNamuLine("#redirect 문서", false), ["mk-redirect"]],
  ["horizontal rules", h.highlightNamuLine("----", false), ["mk-horizontal-rule"]],
  ["comments", h.highlightNamuLine("## 주석 ##", false), ["mk-comment"]],
  ["inline code", h.highlightNamuInline("{{{코드}}}"), ["mk-inline-code"]]
];

for (const [name, output, expectedClasses] of cases) {
  for (const className of expectedClasses) {
    assert.ok(output.includes(className), name + ": expected " + className);
  }
}
assert.match(h.highlightNamuLine("== 이름 ==", false), /mk-heading-line/);
assert.match(h.highlightNamuColorValue("#aabfdd"), /mk-color-value-has-picker/);
assert.match(h.highlightNamuColorValue("#aabfdd"), /data-source-color="#aabfdd"/);
assert.match(h.highlightNamuColorValue("#abc"), /data-source-color="#abc"/);
assert.doesNotMatch(h.highlightNamuColorValue("#aabbccdd"), /mk-color-picker-inline/, "alpha hex values must not lose alpha when edited");
assert.doesNotMatch(h.highlightNamuLine("color: #aabfdd", true), /mk-color-picker-inline/, "literal code blocks must not become interactive");
assert.doesNotMatch(h.highlightNamuInline("<script>alert(1)</script>"), /<script>/, "unrecognized HTML must stay escaped");

assert.match(css, /#editor-highlight code \.mk-heading-line::before[\s\S]*?border-top:1px solid var\(--wiki-border-strong\)/, "heading separator must use a full-width theme border");
assert.match(css, /#editor-highlight\{position:absolute;inset:0;z-index:0;/, "highlight plane must stay below the textarea so scrollbars remain accessible");
assert.match(app, /function bindNamuInlineColorPickers\(/, "colour changes must be mapped back into the source textarea");
assert.match(app, /const NAMU_COLOR_PICKER_BINDINGS = new WeakMap\(\)/, "color picker controls must be maintained outside the syntax overlay");

assert.match(app, /wrap\.append\(layer\)/, "colour controls must stay inside the editor source pane");
assert.match(app, /findNamuColorSourceOffset\(source,sourceColor,sourceCursor\)/, "colour edits must resolve source offsets from the raw document string");
assert.doesNotMatch(app, /range\.setEndBefore\(token\)/, "colour source offsets must not depend on rendered DOM text lengths");

const colourSource = "첫 줄 #aabbcc\n== 제목 ==\n{{{#!wiki style=\"color: #ffffff\"}}}\n마지막 #aabbcc";
const firstColourOffset = h.findNamuColorSourceOffset(colourSource, "#aabbcc", 0);
const secondColourOffset = h.findNamuColorSourceOffset(colourSource, "#ffffff", firstColourOffset + 7);
const repeatedColourOffset = h.findNamuColorSourceOffset(colourSource, "#aabbcc", secondColourOffset + 7);
assert.equal(colourSource.slice(firstColourOffset, firstColourOffset + 7), "#aabbcc", "first repeated colour must map to the first raw-source occurrence");
assert.equal(colourSource.slice(secondColourOffset, secondColourOffset + 7), "#ffffff", "colour after a block heading must map to its raw-source position");
assert.equal(colourSource.slice(repeatedColourOffset, repeatedColourOffset + 7), "#aabbcc", "duplicate colour values must map in source order");
assert.equal(h.findNamuColorSourceOffset(colourSource, "not-a-colour", 0), -1, "invalid colour values must not create an editable source range");

assert.match(app, /wrap\.append\(layer\)/, "colour controls must stay inside the editor source pane");
assert.match(app, /const extraGutter=maxPerLine\*16/, "source text must reserve gutter space for every colour swatch on a line");
assert.match(app, /field\.style\.setProperty\("padding-left",inputPadding\+"px","important"\)/, "textarea must reserve the same non-text gutter as its highlight layer");
assert.match(app, /pre\.style\.setProperty\("padding-left",highlightPadding\+"px","important"\)/, "highlight and textarea must keep identical left text positions");
assert.match(css, /\.namu-color-picker-layer\{[^}]*position:absolute;[^}]*pointer-events:none/s, "colour picker layer must stay inside the editor without blocking normal typing");
assert.match(css, /\.namu-color-picker-layer \.mk-color-picker-inline\{[^}]*position:absolute;[^}]*pointer-events:auto/s, "only the small in-gutter color controls must be clickable");
assert.doesNotMatch(css, /\.namu-color-picker-toolbar/, "the colour toolbar above the editor must not return");



console.log("Editor highlighter smoke test passed: " + cases.length + " syntax families.");

assert.match(app, /function renderEditorHighlightLines\(/, "the overlay renderer must account for block heading lines");
assert.match(app, /code\.innerHTML = renderEditorHighlightLines\(value\)/, "the input and syntax overlay must share one line-layout algorithm");
assert.doesNotMatch(app, /resizeEditorSourcePane|editorSourceResizeFrame|field\.scrollHeight/, "source height must be determined by natural text flow, not a stale JavaScript measurement");
assert.match(css, /body\.editor-active #editor-highlight\s*\{[^}]*position:relative!important;[\s\S]*?height:auto!important;[\s\S]*?overflow:visible!important/s, "highlighted text must determine the complete editor height in normal flow");
assert.match(css, /body\.editor-active #editor-content\s*\{[^}]*position:absolute!important;[\s\S]*?inset:0!important;[\s\S]*?height:100%!important/s, "the textarea must overlay the complete intrinsic-height source");
assert.match(css, /body\.editor-active #editor-highlight code,\s*body\.editor-active #editor-highlight code \*\s*\{[^}]*font:inherit!important;[^}]*font-weight:400!important;[^}]*font-style:normal!important;[^}]*line-height:inherit!important;/s, "all syntax tokens must inherit the input's exact font and line metrics");
const editorCss = fs.readFileSync("next-editor/editor.css", "utf8");
// Legacy emphasis rules have an ID and two classes. A lower-specificity reset
// passes a text-only test but still lets bold glyphs wrap earlier on screen.
const tokenRule = editorCss.match(/#editor-view #editor-highlight-code \*\s*\{([^}]+)\}/)?.[1] || "";
for (const metric of ["font","font-kerning","font-variant-ligatures","white-space","overflow-wrap","word-break"]) {
  assert.ok(tokenRule.includes(metric + ": inherit !important"), metric + " must match the input in every token");
}
assert.doesNotMatch(editorCss, /\.is-composing[^{]*\{[^}]*?(?:visibility:\s*hidden|-webkit-text-fill-color:\s*currentColor)/,
  "IME must not replace the highlighted source with a plain-text copy");
assert.match(editorCss, /\.is-composing:not\(\.raw-mode\) #editor-highlight\s*\{[^}]*z-index:\s*3\s*!important;[^}]*pointer-events:\s*none\s*!important;/,
  "the live syntax must stay visible above native IME backgrounds without intercepting input");
assert.match(app, /if \(event\.isComposing \|\| event\.keyCode === 229 \|\| composingSource\) return;/,
  "shortcuts must not intercept the IME");
assert.match(app, /sourceInput\.addEventListener\("compositionend", finishEditorComposition\)/);
assert.match(app, /field\.scrollTo\(0, 0\)/, "only the surrounding pane should keep a scroll offset");
for (const marker of ["\x27\x27\x27", "\x27\x27", "~~", "__", "^^", ",,"]) {
  const body = "한글과 English 12345 ".repeat(20);
  for (const closer of ["",marker]) {
    const sample = marker + body + closer;
    assert.equal(h.renderEditorHighlightLines(sample).replace(/<[^>]*>/g,"").replace(/&#(?:39|x27);/gi,"'"),sample);
  }
}
assert.match(editorCss, /#editor-view #editor-highlight \.mk-heading-line\s*\{[^}]*min-height:\s*0;/,
  "a nested heading must not grow taller than the textarea line");
assert.match(editorCss, /#editor-view #editor-highlight \.mk-script-text\s*\{[^}]*display:\s*inline\s*!important;/,
  "super/subscripts must wrap at the same characters as the textarea");
assert.match(css, /#editor-highlight code \.mk-heading-line::before[\s\S]*?position:absolute;[\s\S]*?border-top:1px solid/s, "the heading separator must be painted without affecting text layout");

const lines = value => [...h.renderEditorHighlightLines(value).matchAll(/<span class="editor-source-line" data-line="(\d+)">/g)].map(m => Number(m[1]));
const headingRendered = h.renderEditorHighlightLines("위 문장\n== 이름 ==\n아래 문장");
assert.equal((headingRendered.match(/mk-heading-line/g) || []).length, 1, "each heading must create one heading block");
assert.ok(headingRendered.includes('data-line="2"><span class="mk-heading-line">'), "numbers must belong to the same block as their source");
assert.deepEqual(lines("위 문장\n== 이름 ==\n아래 문장"), [1, 2, 3], "a block heading must not add an extra line");
assert.deepEqual(lines("첫 줄\n둘째 줄"), [1, 2]);
assert.deepEqual(lines("== 이름 ==\n\n"), [1, 2, 3], "keep trailing empty lines");
assert.deepEqual(lines(""), [1], "an empty document starts on line one");
assert.deepEqual(lines("한글".repeat(250) + "\n다음 줄"), [1, 2], "wrapped text must retain its source line number");

assert.match(css, /html:has\(body\.editor-active\)\{[^}]*overflow-y:visible!important/s, "the viewport must own vertical scrolling while the editor is active");
assert.match(css, /body\.editor-active \.editor-card\{[^}]*overflow:visible!important/s, "the editor card must not clip the form bottom");
assert.match(css, /body\.editor-active \.editor-fields,[\s\S]*?overflow:visible!important/s, "editor form ancestors must retain their full content height");
assert.match(app, /requestAnimationFrame\(\(\)\s*=>\s*\{\s*window\.scrollTo\(\{top:0,left:0,behavior:"auto"\}\)/, "opening the editor must start at the top of its complete page");


const expandedCases = [
  ["datetime and time magic", h.highlightNamuInline("[datetime] [time] [date] [pagecount] [clearfix]"), ["mk-magic"]],
  ["unfinished document link", h.highlightNamuInline("[[문서명"), ["mk-link-target"]],
  ["unfinished category", h.highlightNamuInline("[[분류:유저"), ["mk-category-label"]],
  ["unfinished include", h.highlightNamuInline("[include(틀:AonWiki 개발자"), ["mk-include-target"]],
  ["unfinished bold", h.highlightNamuInline("'''입력 중"), ["mk-bold-text"]],
  ["unfinished underline", h.highlightNamuInline("__입력 중"), ["mk-underline-text"]],
  ["unfinished text size", h.highlightNamuInline("{{{+2 큰 글씨"), ["mk-size-value"]],
  ["unfinished colour macro", h.highlightNamuInline("{{{#aabfdd 색상"), ["mk-color-value"]],
  ["level six heading", h.highlightNamuLine("====== 최상위 제목 ======", false), ["mk-heading-line", "mk-heading-text"]],
  ["unfinished heading", h.highlightNamuLine("== 제목 입력 중", false), ["mk-heading-line", "mk-heading-text"]],
  ["table spans", h.highlightNamuInline("||<^|2><-3>셀"), ["mk-table-option"]],
  ["inline HTML attributes", h.highlightNamuInline("<span class=wide style=\"color:#aabfdd\">텍스트</span>"), ["mk-tag-name", "mk-attribute-name", "mk-css-property-color"]]
];
for (const [name, output, expectedClasses] of expandedCases) {
  for (const className of expectedClasses) {
    assert.ok(output.includes(className), name + ": expected " + className);
  }
}
assert.match(css, /#editor-highlight code \.mk-heading-line::before[\s\S]*?border-top:1px solid var\(--wiki-border-strong\)/, "heading line must draw a full-width separator above the heading");
assert.match(css, /html:has\(body\.editor-active\)\{[^}]*overflow-y:visible!important/s, "the html viewport must own vertical editor scrolling");
assert.match(css, /body\.editor-active\{[^}]*overflow:visible!important/s, "body must not create a nested scroll container while editing");

assert.match(css, /body\.editor-active #editor-highlight\s*\{[^}]*position:relative!important;[\s\S]*?height:auto!important;[\s\S]*?overflow:visible!important/s, "highlight must be the normal-flow height source");
assert.match(css, /body\.editor-active #editor-content\s*\{[^}]*position:absolute!important;[\s\S]*?inset:0!important;[\s\S]*?height:100%!important/s, "textarea must cover the measured source layer");
assert.match(css, /body\.editor-active #editor-highlight code \.mk-bold-text[\s\S]*?font-weight:400!important|body\.editor-active #editor-highlight code \*\s*\{[^}]*font-weight:400!important/s, "bold tokens must not change character advance");
assert.match(css, /body\.editor-active #editor-highlight code \.mk-italic-text[\s\S]*?font-style:normal!important|body\.editor-active #editor-highlight code \*\s*\{[^}]*font-style:normal!important/s, "italic tokens must not change character advance");
assert.doesNotMatch(app, /resizeEditorSourcePane|editorSourceResizeFrame/, "JS must not force a potentially incorrect editor height");

// The transparent textarea places the caret using the original text, even mid-token.
function highlightedText(source, insideCode = false) {
  const entities = {amp:"&", lt:"<", gt:">", quot:'"', "#39":"'"};
  return h.highlightNamuLine(source, insideCode).replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39);/g, (_, key) => entities[key]);
}
const typingExamples = [
  ...["''", "'''", "__", "~~", "--", "^^", ",,"].map(marker => marker + "한글" + marker),
  "\t   }}}  ", "[https://example.org|]", "[HTTPS://example.org   이름 \t ]",
  "[https://example.org\t표시 |  ]", "[https://example.org|   표시  ]",
  "{{{#F0B}}}", "{{{#aBC123,#Def 색상}}}", "{{{#}}}", "{{{#red}}}",
  "[InClUdE(틀:문서,값=예시)]", "[ANCHOR(한글)]", "[[문서|__링크__]]",
  '{{{#!wiki style="color: #ABC !IMPORTANT;"', "{{{#!wiki class='한글'",
  '<span title="a & b">글</span>', "[[파일:A|width='20px']]", "&amp; < > ' \""
];
for (const example of typingExamples) {
  for (let i = 1; i <= example.length; i++) {
    const source = example.slice(0, i);
    assert.equal(highlightedText(source), source, "the overlay must preserve " + JSON.stringify(source));
  }
}
assert.equal(highlightedText("  }}}\t", true), "  }}}\t");
assert.match(h.highlightNamuInline("[INCLUDE(문서)]"), /mk-syntax-link/);
assert.match(h.highlightNamuInline("[Anchor(문단)]"), /mk-syntax-link/);
assert.match(h.highlightNamuLine("  }}}  ", false), /mk-syntax-macro/);

// Nesting must leave outer tokens in place. Check every unfinished prefix too:
// the textarea and paint layer must never disagree, even by one character.
const nestedSamples = [
  ["'''굵게 [[서울|''수도'']] ~~취소~~ 끝'''", ["mk-bold-text","mk-link-target","mk-italic-text","mk-strike-text"]],
  ["[[링크|{{{#f23 '''색''' [[파일:A|width=20]]}}} 뒤]]", ["mk-link-target","mk-color-value-has-picker","mk-bold-text","mk-file-label","mk-attribute-name"]],
  ["[* [[각주|'''각주 내용''']] 마무리]", ["mk-footnote-token","mk-link-target","mk-bold-text"]],
  ["[include(틀:테스트,값=[[서울|'''서울''']])]", ["mk-include-target","mk-link-target","mk-bold-text"]],
  ["{{{+2 {{{#ff3 [[표시|__여기__]]}}} 끝}}}", ["mk-size-value","mk-color-value","mk-link-target","mk-underline-text"]],
  ["||<bgcolor=#123>'''''[[서울]]'''''||[* [[파일:A]] ]||", ["mk-table-line","mk-attribute-name","mk-bold-text","mk-italic-text","mk-link-target","mk-footnote-token","mk-file-label"]],
  ["__처음 ~~겹침__ 나머지~~ [[다음]]", ["mk-underline-text","mk-strike-text","mk-link-target"]],
  ["== {{{#fff 문단 [[링크|[* [[각주]] ]]]}}} ==", ["mk-heading-text","mk-link-target","mk-footnote-token"]]
];
for (const [sample, classes] of nestedSamples) {
  const result = h.highlightNamuLine(sample, false);
  for (const cls of classes) assert.ok(result.includes(cls),sample + ": " + cls);
  for (let i=0;i<=sample.length;i++) {
    const prefix = sample.slice(0,i);
    const html = h.highlightNamuLine(prefix, false);
    assert.equal(highlightedText(prefix),prefix);
    assert.equal((html.match(/<span\b/g)||[]).length,(html.match(/<\/span>/g)||[]).length);
  }
}
assert.match(h.highlightNamuInline("'''[[링크]] 끝'''"), /mk-bold-text[^]*mk-link-target[^]*끝<\/span>/);
assert.match(h.highlightNamuInline("'''[[링크|''내용'']]'''"), /mk-bold-text[^]*mk-link-target[^]*mk-italic-text/);
assert.match(h.highlightNamuInline("[* [[서울]] 뒤]"), /mk-footnote-token[^]*mk-link-target[^]* 뒤\]<\/span>$/);
for (const protectedText of ["{{{[[문서]] '''굵게'''}}}", "\\[[문서]]", "\x60[[문서]]\x60", "{{{#!syntax test [[링크]]}}}"]) {
  assert.doesNotMatch(h.highlightNamuInline(protectedText),/mk-link-target|mk-bold-text/);
  assert.equal(highlightedText(protectedText),protectedText);
}
const block = ["{{{#!wiki","{{{#!syntax js","[[안쪽]]","}}}","[[표시]]","}}}"];
assert.equal((h.renderEditorHighlightLines(block).match(/mk-link-target/g)||[]).length,1);
assert.equal(h.editorInsideCode(block,2),true);
assert.equal(h.editorInsideCode(block,4),false);
assert.equal(h.editorInsideCode(["{{{#!syntax text}}}"],1), false);
assert.equal(h.editorInLiteral("'''[[문서|[* {{{#fff "),false);
assert.equal(h.editorInLiteral("{{{코드 "),true);
assert.equal(h.editorInLiteral("{{{코드}}} "),false);
assert.equal(h.editorInLiteral("\x60코드 "),true);
assert.equal(h.editorInLiteral("\\{{{코드 "),false);
const deep = "[[a|".repeat(25000)+"원문"+"]]".repeat(25000);
assert.equal(highlightedText(deep),deep);
console.log("Editor nested syntax, partial typing, literal regions and depth limit passed.");
