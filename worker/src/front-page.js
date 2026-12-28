export const FRONT_PAGE = "아온위키:대문";

// NamuMark links to these special pages lead to existing wiki actions.
export const wikiShortcuts = new Map([
  ["특수:검색", "/Search"],
  ["특수:분류", "/#/categories"],
  ["특수:최근 변경", "/#/recent"],
  ["특수:최근 토론", "/#/discussions"],
  ["특수:임의 문서", "/#/random"],
  ["특수:새 문서", "/#/new"],
  ["특수:작성에 필요한 문서", "/#/special/missing"],
  ["특수:고립된 문서", "/#/special/orphan"]
]);

// Used once when the named page is absent. Every visible line is ordinary
// NamuMark, so moving, replacing or removing a section needs no code change.
export function initialFrontPage(legacy = {}) {
  const tagline = legacy.home_tagline || "함께 읽고, 기록하고, 연결하는 지식 백과사전";
  const introduction = legacy.home_content || "아온위키는 이용자가 직접 문서를 쓰고 다듬는 지식 백과사전입니다.";
  const notice = legacy.home_notice ? "\n\n" + legacy.home_notice : "";
  const guide = `[[분류:아온위키]]
----
{{{#!wiki style="text-align: center;"
${tagline}[br]{{{+3 '''[[AonWiki|아온위키]]에 오신 것을 환영합니다!'''}}}[br]누구나 아는 내용을 보태고, 다른 사람의 글을 다듬을 수 있습니다.[br]문서를 읽을 때는 출처와 최근 수정 내역도 함께 확인해 주세요.
}}}
----${notice}

||<tablewidth=100%><tablealign=center><tablebordercolor=#2668bb,#426fa6><tablebgcolor=transparent><colbgcolor=#2668bb,#2b5383><colcolor=#fff><width=88><:>'''{{{#fff 길잡이}}}'''||'''아온위키가 처음이라면'''[br][[AonWiki:편집지침|편집지침]]과 [[AonWiki:문법|문법 안내]]를 읽고 [[AonWiki:연습장|연습장]]에서 먼저 써 보세요.||
||<:>'''{{{#fff 둘러보기}}}'''||'''관심 있는 문서를 찾아보세요'''[br][[특수:검색|문서 검색]] · [[특수:분류|주제별 분류]] · [[특수:최근 변경|최근 변경]] · [[특수:임의 문서|임의 문서]]||
||<:>'''{{{#fff 기여하기}}}'''||'''함께 완성하는 문서'''[br][[특수:새 문서|새 문서 작성]] · [[특수:작성에 필요한 문서|작성에 필요한 문서]] · [[특수:고립된 문서|고립된 문서]]||
||<:>'''{{{#fff 토론}}}'''||'''다른 편집자와 의견을 나눠 보세요'''[br][[특수:최근 토론|최근 토론]]에서 진행 중인 이야기를 살펴보거나 각 문서의 토론 탭에서 새 주제를 열 수 있습니다.||

||<tablewidth=100%><tablebordercolor=#2668bb,#426fa6><tablebgcolor=transparent><bgcolor=#2668bb,#2b5383><:>'''{{{#fff 아온위키 소개}}}'''||
${introduction}`;
  // Leave unusually long legacy documents intact and editable within the page limit.
  return guide.length <= 200000 ? guide : introduction;
}

export async function createFrontPageIfMissing(env) {
  const db = env.DB;
  await db.prepare("CREATE TABLE IF NOT EXISTS wiki_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL, editor TEXT NOT NULL DEFAULT '')").run();
  const { results } = await db.prepare("SELECT key, value FROM wiki_settings WHERE key IN ('home_tagline','home_content','home_notice')").all();
  const source = initialFrontPage(Object.fromEntries(results.map(row => [row.key, row.value])));
  const now = new Date().toISOString();
  // Two concurrent first visits must never overwrite a page or duplicate its history.
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO pages (title, content, created_at, updated_at) VALUES (?, ?, ?, ?)")
      .bind(FRONT_PAGE, source, now, now),
    db.prepare(`INSERT INTO revisions (title, content, editor, created_at)
      SELECT title, content, '아온위키', created_at FROM pages
      WHERE title = ? AND created_at = ? AND NOT EXISTS (SELECT 1 FROM revisions WHERE title = ?)`)
      .bind(FRONT_PAGE, now, FRONT_PAGE)
  ]);
}
