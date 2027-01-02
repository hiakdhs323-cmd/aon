// Node 22+ standalone checks. Keep these fixtures public; no live requests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {buildSync} = require('esbuild');
const load = file => {
  const code = buildSync({entryPoints:[file],bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;
  const mod={exports:{}};
  new Function('module','exports',code)(mod,mod.exports);
  return mod.exports.onRequest;
};
const article=load('functions/w/[[title]].js');
const sitemap=load('functions/sitemap.xml.js');
const shell=fs.readFileSync('index.html','utf8');
const site='https://aonwiki.kro.kr';
const reader='https://aon.hiakdhs323.workers.dev';
const url=title=>'/w/'+encodeURIComponent(title);
const title="서울 & 안내/기록";
const doc=url(title);
const home=url('아온위키:대문');
const fields={name:title,description:'<요약> & "인용" $&',url:reader+doc,'@type':'WebPage'};
const content='<head><meta name="robots" content="index,follow,max-snippet:-1"><link rel="canonical" href="'+reader+doc+'">'+
  '<script type="application/ld+json" id="aonwiki-page-jsonld">'+JSON.stringify(fields).replaceAll('<','\\u003c')+'</script></head>'+
  '<article id="article" class="namumark-wasm-content"><p>공개 내용</p><img src="/media/photo"></article>'+
  '<script id="aonwiki-ssr-state">DO_NOT_COPY</script>';
const xml='<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  [home,url('대문'),'/w/?title='+encodeURIComponent('대문'),doc,doc,'/w/?title=.','/api/me'].map(p=>'<url><loc>'+reader+p+'</loc><lastmod>2027-01-01T01:00:00.000Z</lastmod></url>').join('')+'</urlset>';
const ctx=(path,method='GET')=>({
  request:new Request(site+path,{method,headers:{Cookie:'test=not-sent',Authorization:'Bearer test'}}),
  env:{ASSETS:{fetch:async req=>{assert.equal(new URL(req.url||req).href,site+'/');return new Response(shell);}}},
  next:()=>{throw Error('unexpected request');}
});
(async()=>{
  const original=global.fetch;
  try {
    let remote=()=>{throw Error('no remote for homepage or history');};
    const calls=[];
    global.fetch=async (path,init)=>{
      assert.equal(init.redirect,'manual');
      assert.equal(init.cache,'no-store');
      assert.equal(init.headers,undefined);
      calls.push(path);
      return remote();
    };
    for(const path of [home,url('대문'),'/w/','/w/?title='+encodeURIComponent('대문')]){
      assert.equal(await (await article(ctx(path))).text(),shell);
    }
    const history=await article(ctx(doc+'?uuid=123'));
    assert.equal(history.headers.get('X-Robots-Tag'),'noindex');
    assert.equal(calls.length,0);
    const headers={'X-AonWiki-Render':'full-document','Content-Type':'text/html'};
    remote=()=>new Response(content,{headers});
    const result=await article(ctx(doc+'?tracking=1'));
    assert.equal(calls[0],reader+doc);
    assert.equal(result.status,200);
    assert.equal(result.headers.has('X-Robots-Tag'),false);
    assert.match(result.headers.get('Cache-Control'),/no-store/);
    const html=await result.text();
    assert.equal(html.match(/rel="canonical"/g).length,1);
    assert(html.includes('rel="canonical" href="'+site+doc+'"'));
    assert(html.includes('서울 &amp; 안내/기록 - 아온위키'));
    assert(html.includes('&lt;요약&gt; &amp; &quot;인용&quot; $&'));
    assert(html.includes('공개 내용')&&html.includes(reader+'/media/photo'));
    assert(!html.includes('DO_NOT_COPY'));
    assert.equal((await article(ctx(doc,'HEAD'))).body,null);
    for(const status of [403,404,429,503,200]){
      remote=()=>new Response(content,{status,headers:{...headers,'X-Robots-Tag':'noindex'}});
      const res=await article(ctx(doc));
      assert.equal(res.status,status);
      assert.equal(res.headers.get('X-Robots-Tag'),'noindex');
      const text=await res.text();
      assert(!text.includes('공개 내용')&&!text.includes('aonwiki-page-jsonld')&&!text.includes('rel="canonical"'));
    }
    remote=()=>new Response(xml,{headers:{'Content-Type':'application/xml; charset=utf-8'}});
    const map=await (await sitemap(ctx('/sitemap.xml'))).text();
    assert.deepEqual([...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]),[site+'/',site+doc,site+'/w/?title=.']);
    assert(map.includes('<lastmod>2027-01-01T01:00:00.000Z</lastmod>'));
    assert.equal(calls.at(-1),reader+'/sitemap.xml');
    remote=()=>{throw Error('offline');};
    assert.equal((await sitemap(ctx('/sitemap.xml'))).status,503);
    assert.equal((await article(ctx(doc))).status,503);
    console.log('PASS Pages search, home, noindex, errors, canonical URL, ACL, dates, XML and anonymous fetch');
  } finally {global.fetch=original;}
})().catch(err=>{console.error(err.message.slice(0,220),err.stack.split('\n').at(-1));process.exitCode=1});
