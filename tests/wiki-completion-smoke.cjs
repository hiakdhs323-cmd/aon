const assert = require('node:assert/strict');
const {completionContext: context, completionOptions: options, completionEdit: edit} = require('../src/wiki-completion.js');

function check(input, names, selected, expected) {
  const pos = input.indexOf('¦');
  assert.notEqual(pos, -1);
  const source = input.replace('¦','');
  const c = context(source,pos);
  assert.ok(c, input);
  const item = options(c,names).find(x=>x.value===selected);
  assert.ok(item, selected);
  const e = edit(source,c,item);
  const output = source.slice(0,e.start)+e.text+source.slice(e.end);
  assert.equal(output.slice(0,e.caret)+'¦'+output.slice(e.caret),expected);
}

const docs = ['서초구','서울특별시','서울','서울','[[불가]]','안내|기타','서울역','문단\n이름'];
assert.deepEqual(options(context('[[ㅅㅇ',4),docs).map(x=>x.value),['서울','사용자:','서울역','서울특별시']);
assert.equal(options(context('[[서 울',5),docs)[0].value,'서울');
assert.equal(options(context('[[',2),docs)[0].value,'서초구');
assert.equal(options(context('[[',2),docs).length,7);
check('😀 [[ㅅㅇ¦',docs,'서울','😀 [[서울]]¦');
check("앞 [[서¦울특별시|'''서울''']] 뒤",docs,'서울',"앞 [[서울¦|'''서울''']] 뒤");
check('[* 설명 [[서¦]]] 뒤',docs,'서울역','[* 설명 [[서울역]]¦] 뒤');
check('[[서¦울#역사]]',docs,'서울역','[[서울역¦#역사]]');
check('[[서¦ 뒤의 표 ||',docs,'서울','[[서울]]¦ 뒤의 표 ||');
check('[[분¦]]',[],'분류:','[[분류:¦]]');
check('[[분류:서¦]]',docs,'서울역','[[분류:서울역]]¦');
check('[[파일:로¦고|width=80]]',['로고.png'],'로고.png','[[파일:로고.png¦|width=80]]');
check('[[#제¦]]',['제목'],'제목','[[#제목]]¦');
check('[목¦]',[],'목차','[목차]¦');
check('[in¦]',[],'include(틀:)','[include(틀:¦)]');
check('[include(틀:소¦,문서=[[서울]])]',['틀:소개'],'틀:소개','[include(틀:소개¦,문서=[[서울]])]');
check('[include(소¦)]',['틀:소개'],'틀:소개','[include(틀:소개)]¦');
for (const text of ['문서','[[서|표시','[[서]]','[[https://a','[include(틀:항목, x=','## [[문서','\\[[주석','[[제목#문단','[[서울\n중간']) {
  assert.equal(context(text,text.length), null, text);
}
assert.equal(context('[[문서',4,()=>true),null);
console.log('Wiki completion targets, Korean initials, delimiters and cursor positions passed');
