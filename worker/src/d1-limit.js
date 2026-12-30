import { FRONT_PAGE } from "./front-page.js";

const day = 86400000;

// The binding may wrap the service message in D1_ERROR or in a cause.
// Never serve a copy on a permission denial, a write limit, or another failure.
export function isReadLimitError(error) {
  for (let cause = error, depth = 0; cause && depth < 5; cause = cause.cause, depth++) {
    if (/D1.{0,100}daily (?:row )?read limit/i.test(String(cause.message || cause))) return true;
  }
  return false;
}

function statusPage(when) {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>이용 안내 - 아온위키</title><link rel="icon" href="/aonwiki-mark.svg">
<style>
*{box-sizing:border-box}body{color-scheme:light dark;margin:0;background:#eee;color:#24272d;font:15px/1.65 system-ui,sans-serif;word-break:keep-all}
header{background:#1764d6;color:white}header a{display:flex;max-width:1100px;margin:auto;gap:8px;align-items:center;padding:10px 18px;color:inherit;text-decoration:none;font-size:21px;font-weight:700}
img{width:30px;filter:brightness(0) invert(1)}
main{max-width:560px;margin:clamp(24px,10vh,100px) auto;padding:0 14px}
section{padding:clamp(18px,5vw,32px);background:#fff;border:1px solid #d7dce4;border-radius:8px}
h1{font-size:22px;line-height:1.4;margin:0 0 14px}
p{margin:0 0 12px}strong{display:block;color:#1456b7;margin-top:4px}
nav{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
nav a{border-radius:5px;padding:8px 16px;text-decoration:none;color:inherit;border:1px solid #98a4b1}
nav a:first-child{color:white;background:#1764d6;border-color:#1764d6}
@media(prefers-color-scheme:dark){body{background:#222;color:#eee}header{background:#101010}section{background:#151515;border-color:#555}strong{color:#99bdff}}
</style></head><body><header><a href="/"><img src="/aonwiki-mark.svg" alt="">아온위키</a></header>
<main><section><h1>지금은 이 페이지를 열 수 없습니다</h1>
<p>오늘의 데이터베이스 읽기 한도를 모두 사용했습니다. 저장된 문서와 편집 기록은 그대로 유지됩니다.</p>
<p>다음 한도 초기화 시각<strong>${when}</strong></p>
<nav><a href="">다시 시도</a><a href="/">대문으로</a></nav>
</section></main></body></html>`;
}

function snapshotKey(url) {
  const path = url.pathname;
  if (path === "/offline-index") {
    // The browser normalizes dot path segments. 대문 is a special redirect.
    const name = url.searchParams.get("title");
    return [".","..","대문"].includes(name) ? "page:" + name : "index";
  }
  if (path === "/" || path === "/index.html") return "page:" + FRONT_PAGE;
  if (!path.startsWith("/w/")) return "";
  try {
    const title = decodeURIComponent(path.slice(3));
    if (!title || title.length > 120) return "";
    return "page:" + (title === "대문" ? FRONT_PAGE : title);
  } catch { return ""; }
}

export async function readLimitResponse(request, env, cors) {
  const now = Date.now();
  const next = (Math.floor(now / day) + 1) * day;
  const reset = new Date(next);
  const when = `${reset.getUTCMonth()+1}월 ${reset.getUTCDate()}일 오전 9시 (한국 시간)`;
  const head = request.method === "HEAD";
  const key = head || request.method === "GET" ? snapshotKey(new URL(request.url)) : "";
  const headers = {
    ...cors, "Cache-Control":"no-store", "X-Robots-Tag":"noindex",
    "Access-Control-Expose-Headers":"Retry-After", "Retry-After":String(Math.ceil((next - now) / 1000)),
    "Content-Type":key ? "text/html; charset=utf-8" : "application/json; charset=utf-8"
  };
  if (!key) {
    const data = {code:"D1_READ_LIMIT", retryAt:reset.toISOString(),
      error:`오늘의 데이터베이스 읽기 한도를 모두 사용했습니다. ${when} 이후 다시 시도해 주세요.`};
    return new Response(head ? null : JSON.stringify(data), {status:503, headers});
  }
  headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
  // Only public, self-contained copies from this outage are provisioned.
  // The reset timestamp in the key and KV expiration independently stop reuse.
  if (env.PUBLIC_SNAPSHOT) {
    try {
      const copy = await env.PUBLIC_SNAPSHOT.get(next + ":" + key);
      if (copy && Date.now() < next) {
        delete headers["Retry-After"];
        headers["X-AonWiki-Render"] = "read-only";
        if (key === "index") {
          headers["Content-Security-Policy"] = headers["Content-Security-Policy"].replace("form-action 'none'", "form-action 'self'");
          const query = new URL(request.url).searchParams.get("q")?.trim().slice(0,120);
          if (!head && query) {
            const compact = text => text.normalize("NFC").toLowerCase().replace(/\s+/g, "");
            const needle = compact(query);
            let count = 0;
            return new HTMLRewriter()
              .on("input[name=q]", {element(el) { el.setAttribute("value", query.replace(/["<>]/g, "")); }})
              .on("li[data-title]", {element(el) {
                if (compact(decodeURIComponent(el.getAttribute("data-title"))).includes(needle)) count++;
                else el.remove();
              }})
              .on("#results", {element(el) { el.setInnerContent(count ? `검색 결과 ${count}개` : "일치하는 문서가 없습니다."); }})
              .transform(new Response(copy, {headers}));
          }
        }
        return new Response(head ? null : copy, {status:200, headers});
      }
    } catch {
      console.warn("Temporary public page unavailable");
    }
  }
  return new Response(head ? null : statusPage(when), {status:503, headers});
}
