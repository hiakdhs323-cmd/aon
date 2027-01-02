import {syncParserLab} from "./src/parser-lab.js";
import { createWikiCompletion } from "./src/wiki-completion.js";
import { mountProfile, updateAvatar } from "./src/profile.js";
import { assetNotices } from "./src/asset-notices.js";
import nbsLicense from "./src/nbs-license.txt";
import { extractNamuCategoryNames as extractClientNamuCategoryNames, isNamuRedirect } from "./worker/src/category-source.js";
import { prepareTableColors } from "./worker/src/table-colors.js";
import { imageLicense, imageLicenses } from "./worker/src/image-licenses.js";
import { fileAttribution, fileLicenseNotice } from "./worker/src/file-license-notice.js";
import { initialFileSource } from "./worker/src/file-source.js";
import { renderPictures } from "./worker/src/picture-article.js";
import { aclGroupLabels } from "./worker/src/acl-defaults.js";
import { FRONT_PAGE, wikiShortcuts } from "./worker/src/front-page.js";
import { applySpellingChanges, inspectSpelling } from "./worker/src/spelling-bot.js";
import hljs from "highlight.js";
window.hljs = hljs;
// This bundle URL now invalidates the former preview-footnote-root-scope-v2 module cache key.

const $=id=>document.getElementById(id);

const NAME_SETTING="aonwiki-username";
// Only the server knows which authenticated sessions are still switchable.
let switchAccounts = [];
let switchingAccount = false;
const identityChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel("aonwiki-identity") : null;
// Retire the old server override and credentials left by the settings form.
try {
  sessionStorage.removeItem("aonwiki-account-choices"); // obsolete name-only picker
  sessionStorage.removeItem("aonwiki-key");
  sessionStorage.removeItem("aonwiki-admin-token");
  localStorage.removeItem("aonwiki-api");
} catch {}
const DEFAULT_API_URL="https://aon.hiakdhs323.workers.dev";
const publicEntry = location.origin === "http://aonwiki.kro.kr";
if (!publicEntry) $("wiki-intro")?.remove();
const apiBase=()=> ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) ? location.origin : DEFAULT_API_URL;
const LICENSE_TITLE = "라이선스";
function aonWikiMediaUrl(id,version=id){
 const key=String(id||"").trim();
 if(!key)return "";
 const url=new URL("/media/"+encodeURIComponent(key),apiBase()+"/");
 url.searchParams.set("aonwiki_image",String(version||key));
 return url.href;
}
function aonWikiVersionedAssetUrl(raw,version=""){
 try{
  const url=new URL(String(raw||""),apiBase()+"/");
  if(["/media/","/files/","/image/"].some(prefix=>url.pathname.startsWith(prefix)))
   url.searchParams.set("aonwiki_image",String(version||url.pathname));
  return url.href;
 }catch{return String(raw||"")}
}
const initialSsrState=(()=>{const node=document.getElementById("aonwiki-ssr-state");if(!node)return null;try{return JSON.parse(node.textContent||"null")}catch(error){console.warn("AonWiki SSR state parsing failed",error);return null}})();
let currentTitle=initialSsrState?.title||"",currentContent=initialSsrState?.content||"",currentProtection=initialSsrState?.protection||{level:"none",reason:""},currentOfficial=Boolean(initialSsrState?.official),currentCanEdit=initialSsrState?.canEdit??null,loggedInName=sessionStorage.getItem(NAME_SETTING)||"";
let currentVisitorIp="",editorRequestMode=false;
let documentRights = initialSsrState || {};
let readDeniedTitle = "";
const currentDisplayName=()=>loggedInName||(currentVisitorIp?"IP "+currentVisitorIp:"IP 알 수 없음");
let currentDiscussionView=false;
let currentRevisionId = null;
function routeFor(title,anchor=""){
 const name=String(title||"").trim();
 if(!name||name==="대문")return "/w/"+encodeURIComponent(FRONT_PAGE);
 return "/w/"+encodeURIComponent(name)+(anchor?"#"+encodeURIComponent(anchor):"");
}
// Honor the database cooldown for automatic traffic. An explicit read or save
// can still succeed if the service recovers before the advertised deadline.
let d1ReadResumeAt = 0;
function pauseBackgroundReads() {
  return document.hidden || Date.now() < d1ReadResumeAt;
}
async function api(path,{background=false,...options}={}){
 const headers=new Headers(options.headers||{});
 const method=String(options.method||"GET").toUpperCase();
 if(method!=="GET"&&method!=="HEAD"&&method!=="OPTIONS")headers.set("X-AonWiki-Request","1");
 if(options.body&&!(options.body instanceof FormData))headers.set("Content-Type","application/json");
 const target=new URL(path,apiBase()+"/");
 if(target.origin!==new URL(apiBase()+"/").origin)throw new Error("허용되지 않은 API 주소입니다.");
 const readOnly=["GET","HEAD"].includes(method);
 const canRetry=readOnly&&!background;
 let lastError=null;
 for(let attempt=0;attempt<(canRetry?3:1);attempt++){
  try{
   const requestOptions={...options,headers,credentials:"include"};
   if(canRetry&&attempt>0)requestOptions.cache="no-store";
   const res=await fetch(target.href,requestOptions);
   const raw=await res.text();
   let data={};
   try{data=raw?JSON.parse(raw):{}}catch{
    if(res.ok&&canRetry&&attempt<2&&!pauseBackgroundReads()){await new Promise(resolve=>setTimeout(resolve,150*(attempt+1)));continue}
    if(res.ok)throw Object.assign(new Error("서버 응답을 읽을 수 없습니다."),{status:res.status});
   }
   if(!res.ok){
    const seconds=Number(res.headers.get("Retry-After"));
    if(res.status===503 && data?.code==="D1_READ_LIMIT"){
     const retryAfter=Number.isFinite(seconds)&&seconds>0?seconds:60;
     d1ReadResumeAt=Math.max(d1ReadResumeAt,Date.now()+retryAfter*1000);
     throw Object.assign(new Error(data.error||"일일 데이터베이스 읽기 한도를 초과했습니다."),{status:503,code:data.code,retryAfter});
    }
    const transient=[429,502,503,504].includes(res.status);
    const retryAfter=seconds>0?seconds*1000:0;
    if(transient&&canRetry&&attempt+1<3&&retryAfter<=2000&&!pauseBackgroundReads()){
     await new Promise(resolve=>setTimeout(resolve,retryAfter||200*(attempt+1)));
     continue;
    }
    if (data.code === "READ_DENIED") throw Object.assign(new Error(data.error), {code:data.code});
    if (data.code === "BLOCKED") {
      const expiry = data.expiresAt ? discussionDate(data.expiresAt) + "에 차단이 해제됩니다." : "차단 기간은 무기한입니다.";
      throw Object.assign(new Error(data.error + " " + expiry), {code:data.code, status:res.status});
    }
    const detail=[data.error,data.detail].filter(Boolean).join(" — ");
    throw Object.assign(new Error(detail||("요청 실패 ("+res.status+")")), {status:res.status, otpRequired:data.otpRequired === true});
   }
   if(!readOnly && target.pathname!=="/api/render") railNextReadAt=0;
   return data;
  }catch(error){
   if(options.signal?.aborted || error.code === "READ_DENIED" || error.status)throw error;
   lastError=error;
   if(canRetry&&attempt+1<3&&!pauseBackgroundReads()){
    await new Promise(resolve=>setTimeout(resolve,150*(attempt+1)));
    continue;
   }
   throw error;
  }
 }
 throw lastError||new Error("요청 실패");
}
let isWikiAdmin=false;
let currentRole="anonymous";
let contributionBlocked = false;
let identityResolved=false;
function createAonUiIcon(name,className=""){
 const icon=document.createElement("span");
 icon.className=className ? "aon-ui-icon "+className : "aon-ui-icon";
 icon.dataset.aonIcon=name;
 icon.setAttribute("aria-hidden","true");
 return icon;
}
function setAonIconLabel(element,iconName,label){
 if(!element)return;
 const icon=createAonUiIcon(iconName);
 const text=document.createElement("span");
 text.className="aon-icon-label";
 text.textContent=String(label||"");
 element.replaceChildren(icon,text);
 element.classList.add("aon-has-icon");
 if(element.tagName==="BUTTON")element.setAttribute("aria-label",String(label||""));
}
function setEditRequestAction(element){
 if(!element)return;
 setAonIconLabel(element,"doc-request","편집 요청");
 element.classList.add("edit-request-button");
}
function applyDocumentActionIcons(){
 const controls=[
  ["acl-tab","acl-shield","ACL"],
  ["page-protection","shield-lock","편집 보호"],
  ["official-document","badge-check",currentOfficial?"공식 문서 해제":"공식 문서 지정"],
  ["new-edit-request","doc-request","편집 요청"],
  ["edit-requests","clipboard-list","편집 요청 관리"],
  ["discussion-tab","doc-talk","토론"],
  ["history-tab","doc-book","역사"],
  ["backlinks-tab","doc-anchor","역링크"],
  ["document-raw","doc-raw","RAW"],
  ["document-blame","doc-blame","blame"],
  ["document-move","doc-move","이동"],
  ["upload","upload","파일 올리기"],
  ["file-manager","archive","파일 관리"],
  ["delete-page","doc-trash","삭제"]
 ];
 controls.forEach(([id,icon,label])=>setAonIconLabel($(id),icon,label));
 const official=$("official-status");
 if(official&&!official.hidden)setAonIconLabel(official,"badge-check","공식 문서");
 const template=$("template-status");
 if(template&&!template.hidden)setAonIconLabel(template,"badge-check","공식 틀 문서");
}
function decorateExternalLinks(root){
 if(!root)return;
 root.querySelectorAll('a.opennamu_link_out:not([data-aon-external-decorated])').forEach(link=>{
  let url;
  try{url=new URL(link.getAttribute("href")||"",location.href)}catch{return}
  if(!/^https?:$/.test(url.protocol))return;
  const linkedImage=link.classList.contains("wiki-link-external-image") ||
   Boolean(link.querySelector('img,picture,figure,.wiki-image,.wiki-file-image,a.wiki-link-internal[title^="파일:"],a.wiki-link-internal[title^="file:"]'));
  if(linkedImage)link.classList.add("wiki-external-image-link");
  if(!linkedImage){
   const namespace="http://www.w3.org/2000/svg";
   const icon=document.createElementNS(namespace,"svg");
   icon.setAttribute("class","wiki-external-link-icon");
   icon.setAttribute("viewBox","0 0 20 20");
   icon.setAttribute("width","14");
   icon.setAttribute("height","14");
   icon.setAttribute("aria-hidden","true");
   icon.setAttribute("focusable","false");
   const chain=document.createElementNS(namespace,"path");
   chain.setAttribute("fill","currentColor");
   chain.setAttribute("d","M7.1 13.9 5.7 15.3a3.3 3.3 0 0 1-4.7-4.7l3.1-3.1a3.3 3.3 0 0 1 4.7 0l.4.4-1.4 1.4-.4-.4a1.3 1.3 0 0 0-1.9 0l-3.1 3.1a1.3 1.3 0 0 0 1.9 1.9l1.4-1.4 1.4 1.4Zm5.8-7.8 1.4-1.4a3.3 3.3 0 0 1 4.7 4.7l-3.1 3.1a3.3 3.3 0 0 1-4.7 0l-.4-.4 1.4-1.4.4.4a1.3 1.3 0 0 0 1.9 0l3.1-3.1a1.3 1.3 0 0 0-1.9-1.9l-1.4 1.4-1.4-1.4Zm-6.2 3h6.6v2H6.7v-2Z");
   icon.append(chain);
   icon.setAttribute("title","외부 사이트로 이동");
   link.prepend(icon);
  }
  link.classList.add("wiki-external-link");
  link.dataset.aonExternalDecorated="true";
  link.setAttribute("target","_blank");
  link.setAttribute("rel","noopener noreferrer");
  if(!link.hasAttribute("aria-label")){
   const label=(link.textContent||"").trim();
   link.setAttribute("aria-label",(label||url.hostname)+" (외부 링크, 새 창에서 열림)");
  }
 });
}
function canDeleteDocument(title) {
  return Boolean(documentRights.canDelete !== false && title && title !== FRONT_PAGE && title !== "대문" && title !== LICENSE_TITLE && !currentRevisionId &&
    !contributionBlocked && (isWikiAdmin || currentRole === "user") &&
    (currentProtection.level !== "admin" || isWikiAdmin) && currentCanEdit !== false);
}
function syncDocumentEditControls(){
 if (currentTitle) $("history-tab").href = historyRoute(currentTitle);
 $("new-edit-request").hidden=true;
 $("document-raw").hidden=$("document-blame").hidden=$("document-move").hidden=true;
 applyDocumentActionIcons();
 $("acl-tab").hidden=!currentTitle || $("document-view").hidden;
 setAonIconLabel($("acl-tab"), "acl-shield", "ACL");
 if (readDeniedTitle && readDeniedTitle === currentTitle) {
   for (const id of ["edit","delete-page","discussion-tab","history-tab","backlinks-tab","upload"]) $(id).hidden = true;
   return;
 }
 if (currentRevisionId && !$("document-view").hidden) {
  for (const id of ["delete-page", "upload", "page-protection", "official-document"]) $(id).hidden = true;
  $("edit").onclick = () => editLatestDocument(currentTitle, $("edit"), $("message"));
  setAonIconLabel($("edit"), historyDeleted || historyCanEdit ? "doc-edit" : "doc-request",
    historyDeleted || historyCanEdit ? "편집" : "편집 요청");
  return;
 }
 const hasDocument=Boolean(currentTitle&&!$("document-view").hidden&&!$("backlinks-tab").hidden&&!$("message").querySelector(".missing-page-panel"));
 $("delete-page").hidden = !hasDocument || $("edit").disabled || !canDeleteDocument(currentTitle);
 const authenticated=Boolean(loggedInName||isWikiAdmin);
 let canEdit=false;
 if(currentTitle===FRONT_PAGE)canEdit=Boolean(isWikiAdmin);
 else if(currentTitle===LICENSE_TITLE)canEdit=Boolean(isWikiAdmin);
 else if(currentCanEdit===true)canEdit=true;
 else if(currentCanEdit===false)canEdit=false;
 else if(currentTitle==="대문")canEdit=Boolean(isWikiAdmin);
 else if(currentProtection.level==="admin")canEdit=Boolean(isWikiAdmin);
 else if(currentProtection.level==="registered")canEdit=authenticated;
 else canEdit=true;
 if(hasDocument){
  if (!$("edit").disabled) {
    $("document-raw").hidden = $("document-blame").hidden = false;
    $("document-move").hidden = !authenticated || !canEdit || contributionBlocked ||
      currentTitle === FRONT_PAGE || currentTitle === LICENSE_TITLE || documentRights.canMove === false;
  }
  $("new-edit-request").hidden=Boolean(documentRights.virtualImage) || !canEdit || documentRights.canRequest === false;
  const element=$("edit");
  element.hidden=false;
  if(canEdit){setAonIconLabel(element,"doc-edit","편집");element.classList.remove("edit-request-button");element.onclick=()=>editPage(currentTitle,currentContent);}
  else if (documentRights.canRequest === false) {
    setAonIconLabel(element, "lock-keyhole", "편집");
    element.onclick = () => showNoPermission(currentTitle);
  } else{setEditRequestAction(element);element.onclick=()=>startEditRequest();}
 }
 if (currentTitle === FRONT_PAGE && hasDocument) {
  $("page-protection").hidden = true;
  $("official-document").hidden = true;
 }
 if (currentTitle === LICENSE_TITLE) $("page-protection").hidden = true;
 const requestButton=$("edit-requests");if(requestButton)requestButton.hidden=!isWikiAdmin;
 for (const control of document.querySelectorAll("#discussion-view .discussion-admin-control")) control.hidden = !isWikiAdmin;
}
let identityRequest = 0;
async function refreshIdentity(fallbackUser){
 const requestId = ++identityRequest;
 const previousUser = loggedInName, previousRole = currentRole;
 try{
  const me=await api("/api/me");
  if (requestId !== identityRequest) return;
  currentVisitorIp=me.authenticated?"":String(me.ip||"");
  isWikiAdmin=Boolean(me.isAdmin);
  $("admin-roles").hidden = !me.canManageAdmins;
  $("change-password").hidden = !(me.hasAccount ?? me.authenticated);
  currentRole=me.role||"anonymous";
  contributionBlocked = me.blocked === true;
  loggedInName=me.authenticated?(me.username||""):"";
  switchAccounts = loggedInName && Array.isArray(me.switchAccounts)
    ? [...new Set(me.switchAccounts.filter(n => typeof n === "string" && n && n !== loggedInName))] : [];
  updateAvatar(loggedInName && me.avatar);
  if(loggedInName)sessionStorage.setItem(NAME_SETTING,loggedInName);
  else sessionStorage.removeItem(NAME_SETTING);
 }catch{
  if (requestId !== identityRequest) return;
  // Keep the browser session identity on transient API/network failures.
  // Clearing it here caused the edit button to disappear after refresh.
  isWikiAdmin=false;
  $("admin-roles").hidden = true;
  $("change-password").hidden = true;
  currentRole="anonymous";
  if (typeof fallbackUser === "string") {
    // A cookie change may have succeeded even if the subsequent /me read failed.
    loggedInName = fallbackUser;
    switchAccounts = [];
    updateAvatar("");
    if (fallbackUser) sessionStorage.setItem(NAME_SETTING, fallbackUser);
    else sessionStorage.removeItem(NAME_SETTING);
  } else if (!loggedInName) loggedInName=sessionStorage.getItem(NAME_SETTING)||"";
 }
 if (previousUser !== loggedInName || previousRole !== currentRole) {
  wikiCompletion.reset();
  invalidateNamuDatabaseCache();
  if(identityResolved) {
   currentCanEdit = null;
   documentRights = {};
   if (previousUser !== loggedInName && !$("editor-view").hidden) {
     $("editor-public-ack").checked = false;
     syncEditorSaveButton();
   }
  }
 }
 syncAccountButton();
  if (!isWikiAdmin || contributionBlocked || loggedInName!==parserOwner) {
   if (parserOwner) toggleParser(false);
  }
  syncParserLab(document.querySelector('#member-view[data-page="info"] .member-form'),api,isWikiAdmin&&!contributionBlocked?loggedInName:"",previewingParser(),toggleParser);
  setAonIconLabel($("labs"),"file-code","엔진 정보");
  setAonIconLabel($("change-password"),"lock-keyhole","비밀번호 변경");
 $("editor-linkcolor-help").hidden=!isWikiAdmin;
 $("editor-linkcolor-example").hidden=!isWikiAdmin;
 $("file-manager").hidden=!loggedInName;
 $("upload").hidden=false;
  const protectionButton=$("page-protection");
  const isArticleView=!$("document-view").hidden&&!$("backlinks-tab").hidden&&!$("message").querySelector(".missing-page-panel")&&!/^(?:분류|category):/i.test(currentTitle);
  $("official-document").hidden = !isWikiAdmin || currentTitle === FRONT_PAGE || !isArticleView || Boolean(documentRights.virtualImage);
  if(protectionButton)protectionButton.hidden=Boolean(documentRights.virtualImage)||!isWikiAdmin||!currentTitle||currentTitle===FRONT_PAGE||currentTitle===LICENSE_TITLE||!isArticleView;
  identityResolved=true;
  syncDocumentEditControls();
  for (const notice of document.querySelectorAll("#discussion-view .discussion-ip-notice")) updateDiscussionIdentity(notice);
  if (!$("editor-view").hidden) syncEditorIdentity();
}

function addText(parent,tag,text){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
const livePollInterval = 60000;
let liveCreatedAfter = new Date().toISOString();
let livePollAt = Date.now() + livePollInterval;
const liveSeenTitles=new Set();
let livePollBusy=false;
function showNewPageNotice(page){
 let host=$("live-notice-host");
 if(!host){host=document.createElement("div");host.id="live-notice-host";host.className="live-notice-host";host.setAttribute("aria-live","polite");document.body.append(host)}
 const card=document.createElement("div");card.className="live-notice";
 const info=document.createElement("div");info.className="live-notice-info";
 addText(info,"strong","새 문서 등록");
 addText(info,"span",page.title+" 문서가 새로 올라왔습니다.");
 const open=document.createElement("button");open.type="button";open.className="button button-primary";setAonIconLabel(open,"arrow-right","열기");
 open.addEventListener("click",()=>{card.remove();openPage(page.title)});
 const close=document.createElement("button");close.type="button";close.className="live-notice-close";close.append(createAonUiIcon("x"));close.setAttribute("aria-label","알림 닫기");
 close.addEventListener("click",()=>card.remove());
 card.append(info,open,close);host.prepend(card);
 while(host.children.length>5)host.lastElementChild.remove();
}
async function checkForNewPages(){
 if(livePollBusy||pauseBackgroundReads())return;
 livePollBusy=true;
 try{
  const data=await api("/api/pages?created_after="+encodeURIComponent(liveCreatedAfter),{background:true});
  const pages=data.pages||[];
  const fresh=pages.filter(page=>page.title&&!liveSeenTitles.has(page.title));
  for (const page of pages) {
    liveSeenTitles.add(page.title);
    if (page.created_at > liveCreatedAfter) liveCreatedAfter = page.created_at;
  }
  fresh.sort((a,b)=>String(a.created_at||"").localeCompare(String(b.created_at||"")));
  fresh.forEach(showNewPageNotice);
  if(fresh.length)invalidateNamuDatabaseCache();
  if (railDeferred || (fresh.length && currentTitle === FRONT_PAGE)) loadGlobalRail();
  if (starSyncDeferred) syncStarViews();
 }catch(error){
  if (error.code !== "D1_READ_LIMIT") console.warn("새 문서 실시간 확인 실패:",error);
 } finally {
  livePollBusy=false;
  livePollAt=Date.now()+livePollInterval;
 }
}
function startLivePageWatcher(){
 function schedule() {
  clearTimeout(window.aonWikiLiveTimer);
  if (document.hidden || livePollBusy) return;
  const delay = Math.min(2147483647, Math.max(0, Math.max(livePollAt, d1ReadResumeAt) - Date.now()));
  window.aonWikiLiveTimer = window.setTimeout(async () => {
    await checkForNewPages();
    schedule();
  }, delay);
 }
 document.addEventListener("visibilitychange", schedule);
 schedule();
}
let pageNavigationSequence = 0;
let breadcrumbTrail = [];
function ensureDocumentViewTargets(){
 const view=$("document-view");
 if(!view)throw new Error("문서 화면 컨테이너(#document-view)를 찾을 수 없습니다.");
 let title=$("title");
 if(!title){const bar=view.querySelector(".article-titlebar")||view;title=document.createElement("h1");title.id="title";title.className="article-title";bar.prepend(title)}
 let crumb=$("crumb");
 if(!crumb){let nav=view.querySelector(".breadcrumbs");if(!nav){nav=document.createElement("nav");nav.className="breadcrumbs";view.prepend(nav)}crumb=document.createElement("span");crumb.id="crumb";nav.append(crumb)}
 let message=$("message");
 if(!message){message=document.createElement("div");message.id="message";message.className="notice";message.setAttribute("role","status");view.append(message)}
 let article=$("article");
 if(!article){article=document.createElement("article");article.id="article";article.className="namumark-content-host";view.append(article)}
 return {title,crumb,message,article,protection:$("page-protection")};
}
function markArticleNamespace(host) {
 const text = host.textContent;
 const prefix = /^(아온위키|AonWiki|사용자|User|분류|Category|파일|File|틀|Template|도움말|Help)(?=:)/i.exec(text);
 if (!prefix) return;
 const name = document.createElement("span");
 name.className = "article-namespace";
 name.textContent = prefix[0];
 host.replaceChildren(name, text.slice(prefix[0].length));
}
function setArticleTitleLink(host,title,label){
 if(!host)return;
 const link=document.createElement("a");
 link.className="article-title-link";
 link.href=routeFor(title);
 link.textContent=String(label||title);
 markArticleNamespace(link);
 link.addEventListener("click",event=>{
  event.preventDefault();
  openPage(title);
 });
 host.replaceChildren(link);
}
function renderBreadcrumbTrail(){
 const host=document.querySelector("#document-view .breadcrumbs");
 if(!host)return;
 host.replaceChildren();
 const home=document.createElement("a");home.href="/";home.textContent="AonWiki";
 home.addEventListener("click",event=>{event.preventDefault();breadcrumbTrail=[];showHome(true)});
 host.append(home);
 breadcrumbTrail.forEach((title,index)=>{
  host.append(createAonUiIcon("chevron-right"));
  const isCurrent=index===breadcrumbTrail.length-1;
  const label=document.createElement("a");
  label.href=routeFor(title);
  label.textContent=title;
  if(isCurrent){label.id="crumb";label.setAttribute("aria-current","page");label.className="breadcrumb-current-link"}
  label.addEventListener("click",event=>{
   event.preventDefault();
   breadcrumbTrail=breadcrumbTrail.slice(0,index+1);
   openPage(title);
  });
  host.append(label);
 });
}
// Old browser bookmarks remain private until the member explicitly imports them.
const savedPagesKey = "aonwiki-saved-pages";
function savedPageTitles() {
  try {
    const titles = JSON.parse(localStorage.getItem(savedPagesKey) || "[]");
    return Array.isArray(titles) ? [...new Set(titles.filter(t => typeof t === "string" && t))] : [];
  } catch { return []; }
}
const starButton = $("save-page");
let starSequence = 0;
const pendingStars = new Set();
const starChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel("aonwiki-stars") : null;
function showStar(title, data) {
  if (title !== currentTitle) return;
  const count = Math.max(0, Number(data.starCount ?? data.count) || 0);
  const selected = data.starred === true;
  starButton.hidden = false;
  starButton.disabled = pendingStars.has(title);
  starButton.dataset.title = title;
  starButton.setAttribute("aria-pressed", String(selected));
  starButton.title = selected ? "내 문서함에서 제거" : "내 문서함에 추가";
  starButton.setAttribute("aria-label", starButton.title + " · 별표 " + count.toLocaleString("ko-KR") + "개");
  $("save-page-count").textContent = count > 1000
    ? count.toLocaleString("en", {notation:"compact",maximumSignificantDigits:3}).toLowerCase()
    : String(count);
}
async function refreshStar() {
  const title = currentTitle;
  if (!title || pendingStars.has(title) || readDeniedTitle || $("document-view").hidden ||
      starButton.dataset.title !== title) return;
  if (pauseBackgroundReads()) { starSyncDeferred = true; return; }
  const seq = ++starSequence;
  try {
    const data = await api("/api/star?" + new URLSearchParams({title}), {background:true});
    if (seq === starSequence) showStar(title, data);
  } catch (error) {
    if (seq === starSequence && error.code === "READ_DENIED") starButton.hidden = true;
  }
}
async function saveStar(title, starred) {
  if (pendingStars.has(title)) throw Error("이미 별표를 변경하고 있습니다.");
  pendingStars.add(title);
  const active = () => currentTitle === title && starButton.dataset.title === title;
  if (active()) {
    starSequence++;
    starButton.disabled = true;
  }
  try {
    const data = await api("/api/star", {method:"PUT",body:JSON.stringify({title,starred})});
    renderedDocumentCache.delete(title);
    renderedDocumentCache.delete(data.title);
    if (active()) showStar(title, data);
    starChannel?.postMessage("changed");
    return data;
  } finally {
    pendingStars.delete(title);
    if (active()) starButton.disabled = false;
  }
}
function starLogin(title) {
  openMemberPage("login", true, "", "로그인하면 ‘" + title + "’ 문서를 내 문서함에 추가합니다.");
  memberReturn.starTitle = title;
}
starButton.onclick = async () => {
  const title = currentTitle;
  if (!identityResolved) await initialIdentity;
  if (!title || title !== currentTitle || title !== starButton.dataset.title || starButton.disabled || starButton.hidden) return;
  if (!loggedInName) return starLogin(title);
  try {
    const result = await saveStar(title, starButton.getAttribute("aria-pressed") !== "true");
    if (title === currentTitle) historyToast(result.starred ? "내 문서함에 추가했습니다." : "내 문서함에서 제거했습니다.");
  } catch (error) {
    if (title !== currentTitle) return;
    if (error.status === 401) starLogin(title);
    else { historyToast(error.message); refreshStar(); }
  }
};
function syncReaderDetails(updatedAt, stars) {
  starSequence++;
  if (stars) showStar(currentTitle, stars);
  else {
    starButton.hidden = true;
    delete starButton.dataset.title;
    for (const id of ["document-raw","document-blame","document-move"]) $(id).hidden = true;
  }
  const label = $("document-updated");
  const date = new Date(updatedAt || "");
  label.hidden = !Number.isFinite(date.getTime());
  if (!label.hidden) {
    const time = label.querySelector("time");
    time.dateTime = date.toISOString();
    time.textContent = discussionDate(updatedAt);
  }
}
let starSyncDeferred = false;
let starSyncAt = Date.now();
function syncStarViews(changed = false) {
  if (changed) starSyncDeferred = true;
  if (pauseBackgroundReads() || (!starSyncDeferred && Date.now() - starSyncAt < 15000)) return;
  starSyncDeferred = false;
  starSyncAt = Date.now();
  const form = document.querySelector('#member-view[data-page="saved"] .member-form');
  if (form) {
    if (form.getAttribute("aria-busy") !== "true") openMemberPage("saved", false);
  } else if (!document.body.dataset.workspace) refreshStar();
}
starChannel?.addEventListener("message", () => syncStarViews(true));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    syncStarViews();
    if (railDeferred) loadGlobalRail();
  }
});
window.addEventListener("pageshow", e => { if (e.persisted) syncStarViews(); });

function syncAccountButton() {
  const toggle = $("account-toggle");
  const label = loggedInName ? loggedInName + " 계정 메뉴" : "계정 메뉴";
  toggle.title = label;
  toggle.setAttribute("aria-label", label);
  const member = Boolean(loggedInName);
  $("wiki-header").classList.toggle("member-signed-in", member);
  for (const id of ["my-profile", "my-document", "my-saved", "account-add", "notification-toggle", "account-avatar"]) {
    $(id).toggleAttribute("hidden", !member);
  }
  $("saved-pages").hidden = member;
  const role = $("role-label");
  role.textContent = !loggedInName ? "비회원" : isWikiAdmin ? "위키 관리자" : "회원";
  role.hidden = false;
  role.classList.toggle("admin", isWikiAdmin);
  // The account dropdown is often visible in screenshots. Mask guest addresses here.
  const guest = currentVisitorIp.includes(":") ? currentVisitorIp.split(":").slice(0, 2).join(":") + ":…"
    : currentVisitorIp.replace(/\.\d+$/, ".***");
  $("account-name").textContent = loggedInName || guest || "비로그인";
  $("my-contributions").disabled = !loggedInName && !currentVisitorIp;
  updateAccountChoices();
  const logoutLabel = switchAccounts.length ? "모든 계정 로그아웃" : "로그아웃";
  setAonIconLabel($("login"), member ? "log-out" : "log-in", member ? logoutLabel : "로그인");
  $("login").disabled = false;
  $("account-menu").removeAttribute("aria-busy");
}
// Regular documents use the original reader skin. Keep this in sync with the
// first HTML response and re-evaluate it when returning from the account page.
function applyWorkspaceTheme(name) {
  if (name) document.body.dataset.workspace = name;
  else delete document.body.dataset.workspace;
  document.documentElement.toggleAttribute("data-reader", !name && !!currentTitle);
  document.body.classList.toggle("editor-active", name === "editor");
}
function setWorkspace(name, currentNav = null) {
  activeThreadWatch?.pause();
  if (name !== "member") activeThreadWatch = null;
  if (!name || name === "directory") $("file-panel")?.remove();
  $("history-toast")?.remove();
  if (name && name !== "member") currentRevisionId = null;
  if (name !== "editor" && name !== "member" && !$("editor-view").hidden) {
    clearTimeout(editorPreviewTimer);
    $("editor-file-panel")?.remove();
    const preview = $("editor-preview");
    serverRenderVersions.set(preview, (serverRenderVersions.get(preview) || 0) + 1);
    preview.removeAttribute("aria-busy");
  }
  if (name !== "member") {
    $("revision-notice")?.remove();
    $("document-menu").querySelectorAll(".revision-tool").forEach(button => button.remove());
  }
  if (name !== "member" && memberReturn) clearMemberView();
  for (const link of document.querySelectorAll(".top-nav-link")) {
    if (link === currentNav) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  closeHeaderMenu();
  closePageSuggestions();
  closeNavSuggestions();
  applyWorkspaceTheme(name);
  if (name === "directory") {
    // The directory reuses the article slot, without the previous article's categories.
    $("wiki-categories").replaceChildren();
    $("wiki-categories").hidden = true;
    $("article").className = "namumark-content-host";
    $("article").removeAttribute("data-namumark-wasm");
    $("article").removeAttribute("data-render-engine");
  }
  updateMobileNavigation();
}
function showHome(push = true) {
  breadcrumbTrail = [];
  // A direct /w/ request to GitHub Pages returns 404. Keep its home URL stable.
  if (!push && location.hostname !== "aonwiki.kro.kr") history.replaceState(null, "", routeFor(FRONT_PAGE));
  return loadPage(FRONT_PAGE, push);
}
function openPage(title,anchor=""){title=String(title||"").trim();if(!title)return;if(title==="대문"){showHome(true);return}if(title===currentTitle&&!currentRevisionId&&!currentDiscussionView&&!document.body.dataset.workspace){if(anchor)scrollToAnchor(anchor);return}currentDiscussionView=false;loadPage(title,true,anchor)}
// Pages serves the same shell at /w/title and /w/title?uuid=… .
const robotsTag = document.querySelector('meta[name="robots"]');
const defaultRobots = robotsTag?.content;
function historyRobots(isHistory) {
  if (robotsTag) robotsTag.content = isHistory ? "noindex,follow" : defaultRobots;
}
function readRoute(){
 const hash=location.hash||"";
 if (hash.startsWith("#/member/")) {
  openMemberPage(hash.slice("#/member/".length), false);
  return;
 }
 if (memberReturn && memberReturn.url === location.href) {
  restoreMemberContext();
  return;
 }
 if (memberReturn) clearMemberView();
 if(location.pathname.toLowerCase()==="/search"&&!hash.startsWith("#/")){
  const params=new URLSearchParams(location.search);
  loadSearchPage(params.get("q")||"", params.get("target")||params.get("scope")||"all", false,
    params.get("namespace")||"", params.get("page"));return;
 }
 $("search-view").hidden=true;
 // Legacy hash-based URLs remain readable, but all new links use /w/<title>.
 if(hash.startsWith("#/")){
  if(hash==="#"||hash==="#/"||hash==="#/home"){showHome(false);return}
  if(hash==="#/new"){editPage("","");return}
  if(hash.startsWith("#/file/")){
   let name;
   try { name = decodeURIComponent(hash.slice(7)); } catch { name = ""; }
   if (!name) return loadSearchPage("", "title", false, "파일");
   history.replaceState(null,"",wikiFileRoute(name));
   return loadPage("파일:" + name, false);
  }
  if (hash === "#/edit" && location.pathname.startsWith("/w/")) {
    let title;
    try { title = decodeURIComponent(location.pathname.slice(3)); }
    catch { return showHome(false); }
    return editLatestDocument(title, $("edit"), $("message"));
  }
  if(hash==="#/random"){openRandomPage();return}
  if(hash==="#/categories"){loadCategoryIndex(false);return}
  if(hash==="#/recent" || hash.startsWith("#/recent?")){
   const params = new URLSearchParams(hash.split("?")[1]);
   loadRecentChanges(false, params.get("type"), params.get("editor"));return
  }
  if (hash.startsWith("#/history?")) {
    const params = new URLSearchParams(hash.slice("#/history?".length));
    const revision = key => {
      const n = Number(params.get(key));
      if (n === -1 && params.get("title")?.startsWith("파일:")) return n;
      return Number.isSafeInteger(n) && n > 0 ? n : null;
    };
    const display = params.get("display");
    openPageHistory(params.get("title"), revision("from"), revision("to"), false, ["render", "blame"].includes(display) ? display : "source");
    return;
  }
  if (hash === "#/files") { openFileManager(false); return; }
  if (hash.startsWith("#/new-edit-request?")) {
    const params = new URLSearchParams(hash.split("?")[1]);
    const title = params.get("title");
    if (title) editPage(title, "", {request:true, routed:true, redirected:params.has("redirected")});
    else showHome(true);
    return;
  }
  if (hash === "#/edit-requests") { loadEditRequests(false); return; }
  if(hash.startsWith("#/special/")){
   const [type, query] = hash.slice("#/special/".length).split("?");
   loadSpecialPage(type, false, new URLSearchParams(query));return
  }
  if(hash.startsWith("#/discussion-request/")){
   loadTalkRequest(Number(hash.slice("#/discussion-request/".length)));return
  }
  if(hash==="#/discussions"||hash.startsWith("#/discussions?")){
   const query=hash.includes("?")?hash.slice(hash.indexOf("?")+1):"";
   const params=new URLSearchParams(query);
   const pageTitle=params.get("title")||"";
   loadDiscussionList(false,pageTitle,{q:params.get("q")||"",status:params.get("status")||"open",author:params.get("author")||""});return
  }
  if(hash.startsWith("#/discussion/")){
   const [id, query] = hash.slice("#/discussion/".length).split("?");
   loadDiscussionDetail(Number(id), false, Number(new URLSearchParams(query).get("post")));return
  }
  if(hash.startsWith("#/backlinks/")){let target=hash.slice("#/backlinks/".length);try{target=decodeURIComponent(target)}catch{}loadBacklinks(target,false);return}
  let title="",anchor="";
  if(hash.startsWith("#/w/")){
   const parts=hash.slice(4).split("#");
   try{title=decodeURIComponent(parts[0]);anchor=parts[1]?decodeURIComponent(parts[1]):""}
   catch{title=parts[0];anchor=parts[1]||""}
  }else{
   try{title=decodeURIComponent(hash.slice(2))}
   catch{title=hash.slice(2)}
  }
  if(!title||title==="대문"){showHome(false);return}
  history.replaceState(null,"",routeFor(title,anchor));
  if(title===currentTitle&&!currentRevisionId&&!document.body.dataset.workspace){if(anchor)scrollToAnchor(anchor);return}
  loadPage(title,false,anchor);
  return;
 }
 const route = /^\/(history|w|raw|blame|diff|revert)\/(.*)$/.exec(location.pathname);
 const query = new URLSearchParams(location.search);
 if (route && (route[1] !== "w" || query.has("uuid"))) {
  let title;
  try { title = decodeURIComponent(route[2]) || query.get("title"); }
  catch { return showHome(false); }
  const kind = route[1];
  if (kind === "history") {
    const view = Object.fromEntries(query);
    return openPageHistory(title, null, null, false, "source", {
      type:view.type, rev:view.rev, number:view.from || view.number, until:view.until,
      offset:view.offset, limit:view.limit
    });
  }
  const display = kind === "w" ? "render" : kind === "raw" ? "source" :
    kind === "diff" ? (query.get("display") === "render" ? "render" : "source") : kind;
  return openPageHistory(title, null, null, false, display, {
    uuid:query.get("uuid") || "", diff:kind === "diff",
    olduuid:kind === "diff" ? query.get("olduuid") : null
  });
 }
 if(location.pathname.startsWith("/acl/")){
  let title;
  try { title = decodeURIComponent(location.pathname.slice(5)); } catch { return showHome(false); }
  const [scope, permission] = hash.slice(1).split(".");
  loadAclPage(title, scope, permission);
  return;
 }
 if(location.pathname==="/"||location.pathname==="/index.html"){showHome(false);return}
 if(location.pathname.startsWith("/w/")){
  let title="";
  try{title=decodeURIComponent(location.pathname.slice(3))}
  catch{title=location.pathname.slice(3)}
  title=title.trim();
  if(!title||title==="대문"){showHome(false);return}
  let anchor="";
  if(hash)try{anchor=decodeURIComponent(hash.slice(1))}catch{anchor=hash.slice(1)}
  if(title===currentTitle&&!currentRevisionId&&!document.body.dataset.workspace){if(anchor)scrollToAnchor(anchor);return}
  loadPage(title,false,anchor);
  return;
 }
 showHome(false);
}
function navigateInternal(target){
 const raw=String(target||"").trim();
 if(raw.startsWith("#")){scrollToAnchor(raw.slice(1));return}
 const split=raw.split("#");const title=split.shift().trim();const anchor=split.join("#");
 if(!title){scrollToAnchor(anchor);return}
 if(title===currentTitle&&!currentRevisionId&&!document.body.dataset.workspace){if(anchor)scrollToAnchor(anchor);return}
 openPage(title,anchor)
}
function scrollToAnchor(anchor, root = $("article")){
 let id=String(anchor||"").replace(/^#/,"");try{id=decodeURIComponent(id)}catch{}
 let el = id ? root.querySelector("#" + CSS.escape(id)) : null;
 if (!el && id === "toc") el = root.querySelector(".wiki-macro-toc");
 if(!el){
  const normalize=value=>String(value||"").replace(/^\s*\d+(?:\.\d+)*\.\s*/,"").replace(/\s+/g," ").trim();
  const wanted=normalize(id);
  if(wanted)el=[...root.querySelectorAll("h1,h2,h3,h4,h5,h6")].find(h=>normalize(h.textContent)===wanted);
 }
 if (!el) return;
 // A TOC link may point inside a collapsed parent section.
 for (let parent = el.parentElement; parent && parent !== root; parent = parent.parentElement) {
  if (parent.classList.contains("wiki-heading-content-folded")) {
   parent.classList.remove("wiki-heading-content-folded");
   const heading = parent.previousElementSibling;
   heading?.classList.remove("wiki-heading-folded");
   heading?.querySelector(".nm-section-toggle")?.setAttribute("aria-expanded", "true");
  }
 }
 el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block:"start"});
}
function cleanStyleValue(value){const v=String(value||"").trim();if(!v||/[;{}<>]|url\s*\(|expression|javascript/i.test(v))return "";return v}
function applyWikiStyles(element,raw){
 const entries=String(raw||"").split(";");for(const entry of entries){const at=entry.indexOf(":");if(at<1)continue;const key=entry.slice(0,at).trim().toLowerCase(),value=cleanStyleValue(entry.slice(at+1));if(!value)continue;
  const map={color:"color",background:"backgroundColor","background-color":"backgroundColor","text-align":"textAlign","font-size":"fontSize","font-weight":"fontWeight","width":"width","max-width":"maxWidth","min-width":"minWidth","margin":"margin","padding":"padding","border":"border","border-color":"borderColor","border-radius":"borderRadius","float":"float","display":"display"};
  if(map[key])element.style[map[key]]=value;
 }
}
const wikiFileLookupCache=new Map();
const wikiFileLookupPending=new Map();
const renderedDocumentCache=new Map();
const renderedDocumentPending=new Map();
async function ensureCurrentContentForEdit(){
 if(currentContent)return currentContent;
 if(!currentTitle)return "";
 const data=await api("/api/page?title="+encodeURIComponent(currentTitle));
 if(!data.page)throw new Error("문서를 찾을 수 없습니다.");
 currentContent=String(data.page.content||"");
 return currentContent;
}
// Intentionally memory-only. Another tab or sign-in never inherits this mode.
let parserOwner="";
function previewingParser(){
 return !!parserOwner && parserOwner===loggedInName && isWikiAdmin && !contributionBlocked;
}
function toggleParser(on) {
 parserOwner=on&&isWikiAdmin&&!contributionBlocked?loggedInName:"";
 $("aonix-reader-notice")?.remove();
 const toggle=$("aonix-reader-toggle");
 if(toggle)toggle.checked=previewingParser();
 if(memberReturn) memberReturn.refresh=true;
 else if(currentTitle && !document.body.dataset.workspace && !currentRevisionId && !currentDiscussionView)
   loadPage(currentTitle,false);
}
function showReaderNotice(data){
 $("aonix-reader-notice")?.remove();
 if(!previewingParser())return;
 const box=document.createElement("div");
 box.id="aonix-reader-notice";
 box.style.cssText="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:8px 0;font-size:.88rem;color:var(--wiki-muted)";
 box.textContent=data.engine==="aonix-test"?"Aonix 자체 파서 테스트 · 이 탭에서만 사용 중":"자체 파서 테스트 실패 · 기존 파서로 표시 중";
 const off=addText(box,"button","테스트 끄기");
 off.type="button";
 off.className="title-button";
 off.onclick=()=>toggleParser(false);
 $("article").before(box);
}
async function getRenderedDocument(title){
 const key=String(title||"").trim();
 if(!key)return null;
 if(previewingParser()){
  const owner=parserOwner;
  try {
   const data=await api("/api/render?title="+encodeURIComponent(key)+"&aonix=1",{cache:"no-store",background:true});
   if(previewingParser()&&owner===parserOwner&&data.engine==="aonix-test")return data;
  }catch(error){
   if(error.status===403&&owner===parserOwner){
    parserOwner="";
    $("aonix-lab")?.remove();
    $("aonix-reader-notice")?.remove();
   }
  }
  return api("/api/render?title="+encodeURIComponent(key),{cache:"no-store"});
 }
 const cached=renderedDocumentCache.get(key);
 if(cached&&cached.expiresAt>Date.now())return {...cached.value, refreshStar:true};
 if(cached)renderedDocumentCache.delete(key);
 if(renderedDocumentPending.has(key))return renderedDocumentPending.get(key);
 const pending=api("/api/render?title="+encodeURIComponent(key),{cache:"no-store"}).then(data=>{
  if (renderedDocumentPending.get(key) !== pending) return data;
  if (data.page && !data.page.aclRestricted) renderedDocumentCache.set(key,{value:data,expiresAt:Date.now()+45000});
  while(renderedDocumentCache.size>120){
   const oldest=renderedDocumentCache.keys().next().value;
   if(oldest)renderedDocumentCache.delete(oldest);else break;
  }
  return data;
 }).finally(()=>{if (renderedDocumentPending.get(key) === pending) renderedDocumentPending.delete(key);});
 renderedDocumentPending.set(key,pending);
 return pending;
}
function invalidateNamuDatabaseCache(){
 wikiFileLookupCache.clear();
 wikiFileLookupPending.clear();
 renderedDocumentCache.clear();
 renderedDocumentPending.clear();
}
async function resolveWikiFile(filename){
 const raw=String(filename||"").trim();
 const names=[...new Set([raw,raw.replace(/^(?:파일|file):/i,"").trim()])].filter(Boolean);
 const key=apiBase()+"|"+names.map(name=>name.toLocaleLowerCase()).join("|");
 const cached=wikiFileLookupCache.get(key);
 if(cached&&cached.expires>Date.now()){
  if(cached.url)return {url:cached.url};
  throw new Error("파일을 찾을 수 없습니다.");
 }
 if(wikiFileLookupPending.has(key))return wikiFileLookupPending.get(key);
 const pending=(async()=>{
  let lastError=null;
  for(const name of names){
   try{
    const data=await api("/api/file?name="+encodeURIComponent(name));
    if(!data.image||!data.image.url)continue;
    const mediaUrl=data.image.key
      ? aonWikiMediaUrl(data.image.key,data.image.key)
      : aonWikiVersionedAssetUrl(data.image.url,raw);
    wikiFileLookupCache.set(key,{url:mediaUrl,expires:Date.now()+5*60*1000});
    return {url:mediaUrl};
   }catch(error){lastError=error}
  }
  throw lastError||new Error("파일을 찾을 수 없습니다.");
 })().catch(error=>{
  wikiFileLookupCache.set(key,{url:"",expires:Date.now()+20*1000});
  throw error;
 }).finally(()=>wikiFileLookupPending.delete(key));
 wikiFileLookupPending.set(key,pending);
 return pending;
}
function createImage(parent,fileSpec,state,markdownAlt=""){
 const parts=String(fileSpec||"").split("|"),filename=parts.shift().trim(),params={};
 parts.join("|").split("&").forEach(pair=>{const at=pair.indexOf("=");if(at>0)params[pair.slice(0,at).trim().toLowerCase()]=pair.slice(at+1).trim();else if(pair.trim())params[pair.trim().toLowerCase()]="true"});
 const inTable=!!parent.closest("td,th");
 const align=(params.align||(inTable?"left":"center")).toLowerCase();
 const figure=document.createElement("figure");figure.className="wiki-image"+(align==="right"?" align-right":align==="left"?" align-left":"");
 if(inTable){figure.style.display="inline-block";figure.style.verticalAlign="top";figure.style.maxWidth="100%";figure.style.margin="0 4px 4px 0"}
 const img=document.createElement("img");img.alt=params.alt||markdownAlt||filename;img.loading="lazy";img.decoding="async";
 let width=params.width||params["width"];if(width){width=width.replace(/px$/i,"");if(/^\d+(\.\d+)?$/.test(width))width+="px";if(/^\d+(\.\d+)?(px|%)$/.test(width))figure.style.width=width}
 let height=params.height;if(height){height=height.replace(/px$/i,"");if(/^\d+(\.\d+)?$/.test(height))height+="px";if(/^\d+(\.\d+)?px$/.test(height))img.style.height=height}
 if(width)img.style.width=width;if(params.border==="true")img.style.border="1px solid #a2a9b1";
 const link=document.createElement("a");
 const imageLink=params.link||params["링크"]||"";
 link.append(img);
 if(imageLink){
  if(/^https?:\/\//i.test(imageLink)){
   link.href=imageLink;link.target="_blank";link.rel="noopener noreferrer";
  }else if(imageLink.startsWith("#")){
   link.href=imageLink;
  }else{
   link.href=routeFor(imageLink.split("#")[0],imageLink.includes("#")?imageLink.split("#").slice(1).join("#"):"");
   link.onclick=e=>{e.preventDefault();navigateInternal(imageLink)};
  }
 }else{
  link.href="#";
  link.setAttribute("aria-label",img.alt+" 원본 파일 열기");
  link.onclick=e=>{e.preventDefault();if(img.src)window.open(img.src,"_blank","noopener,noreferrer")};
 }
 figure.append(link);
 if(params.caption)addText(figure,"figcaption",params.caption);
 parent.append(figure);
 let imageFailed=false;
 const fail=()=>{if(imageFailed)return;imageFailed=true;const broken=document.createElement("span");broken.className="broken-image";broken.textContent="[이미지 파일을 불러오지 못함: "+filename+"]";figure.replaceWith(broken)};
 img.addEventListener("error",fail,{once:true});
 if(/^https?:\/\//i.test(filename))img.src=filename;else if(filename.startsWith("/media/"))img.src=aonWikiVersionedAssetUrl(filename);else if(filename.startsWith("/"))img.src=new URL(filename,apiBase()).href;else if(/^[a-f0-9-]{36}$/i.test(filename))img.src=aonWikiMediaUrl(filename);
 else resolveWikiFile(filename).then(file=>{if(!imageFailed)img.src=file.url}).catch(fail);
}

function safeWikiStyle(raw) {
  const allowed = new Set([
    "color","background","background-color","font-size","font-weight","font-style",
    "text-align","text-decoration","text-transform","line-height","letter-spacing",
    "word-spacing","width","max-width","min-width","height","max-height","min-height",
    "margin","margin-left","margin-right","margin-top","margin-bottom","padding",
    "border","border-top","border-right","border-bottom","border-left",
    "border-color","border-top-color","border-right-color","border-bottom-color","border-left-color",
    "border-width","border-top-width","border-right-width","border-bottom-width","border-left-width",
    "border-style","border-top-style","border-right-style","border-bottom-style","border-left-style","border-radius","border-collapse",
    "float","clear","display","vertical-align","white-space","list-style-type",
    "image-rendering","object-fit","overflow","overflow-wrap","box-shadow","opacity"
  ]);
  const themeVariable = /^--aonwiki-table-(?:(?:bg|fg|border)-(?:light|dark)|auto-fg-(?:light|dark))$/;
  const safeColor = /^(?:#[0-9a-f]{3,8}|[a-z]{1,24}|(?:rgba?|hsla?)\([\d.%+\-/ ,]+\))$/i;
  const output = [];
  String(raw || "").split(";").forEach(entry => {
    const at = entry.indexOf(":");
    if (at < 1) return;
    const key = entry.slice(0, at).trim().toLowerCase();
    const value = entry.slice(at + 1).trim();
    const isThemeVariable = themeVariable.test(key);
    if ((!allowed.has(key) && !isThemeVariable) || !value || /url\s*\(|expression|javascript|@import|[<>{}]/i.test(value)) return;
    if (isThemeVariable && !safeColor.test(value)) return;
    output.push(key + ":" + value);
  });
  return output.join(";");
}
function parseWikiRgbColor(value){
 const match=String(value||"").match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
 if(!match)return null;
 return [Number(match[1]),Number(match[2]),Number(match[3]),match[4]===undefined?1:Number(match[4])];
}
function blendWikiColor(foreground,background){
 const alpha=Math.max(0,Math.min(1,foreground[3]??1));
 return [
  foreground[0]*alpha+background[0]*(1-alpha),
  foreground[1]*alpha+background[1]*(1-alpha),
  foreground[2]*alpha+background[2]*(1-alpha),
  1
 ];
}
function wikiRelativeLuminance(rgb){
 const channel=value=>{
  const normalized=Math.max(0,Math.min(255,value))/255;
  return normalized<=0.04045?normalized/12.92:Math.pow((normalized+0.055)/1.055,2.4);
 };
 return 0.2126*channel(rgb[0])+0.7152*channel(rgb[1])+0.0722*channel(rgb[2]);
}
function wikiContrastRatio(a,b){
 const first=wikiRelativeLuminance(a),second=wikiRelativeLuminance(b);
 return (Math.max(first,second)+0.05)/(Math.min(first,second)+0.05);
}
function getWikiEffectiveBackground(element){
 const ancestry=[];
 for(let node=element;node&&node!==document.documentElement;node=node.parentElement)ancestry.push(node);
 ancestry.reverse();
 let background=parseWikiRgbColor(getComputedStyle(document.body).backgroundColor);
 if(!background)background=document.documentElement.dataset.theme==="dark"?[17,19,21,1]:[255,255,255,1];
 for(const node of ancestry){
  if(node===document.body)continue;
  const layer=parseWikiRgbColor(getComputedStyle(node).backgroundColor);
  if(layer&&layer[3]>0)background=blendWikiColor(layer,background);
 }
 return background;
}
function hasAuthoredWikiTableColor(cell, table, wasAutoColor) {
 for(let node=cell;node;node=node.parentElement){
  if(!(node===cell&&wasAutoColor)){
   const inlineColor=node.style?.getPropertyValue("color");
   if(inlineColor&&inlineColor.trim())return true;
  }
  if(node===table)break;
 }
 return false;
}
function refreshWikiTableContrast(){ /* Namu_test-main owns table colors. */ }

function sanitizeNamuStylesheet(raw) {
  const allowedSelectorPart = /^(?:\*|[a-z][a-z0-9-]*|[.#][a-z_][a-z0-9_-]*)(?::(?:hover|focus|active|visited|first-child|last-child|only-child|nth-child\(\d+(?:n[+-]\d+)?\)|nth-of-type\(\d+(?:n[+-]\d+)?\)))?$/i;
  const rules = String(raw || "").replace(/\/\*[\s\S]*?\*\//g, "").match(/[^{}]+\{[^{}]*\}/g) || [];
  const safeRules = [];
  for (const rule of rules) {
    const brace = rule.indexOf("{");
    const selectorText = rule.slice(0, brace).trim();
    const declarations = safeWikiStyle(rule.slice(brace + 1, rule.lastIndexOf("}")));
    if (!declarations) continue;
    const selectors = selectorText.split(",").map(value => value.trim());
    if (!selectors.length || selectors.length > 20) continue;
    const safeSelectors = selectors.filter(selector => {
      const parts = selector.split(/\s*>\s*|\s+/).filter(Boolean);
      return parts.length > 0 && parts.length <= 8 && parts.every((part,index) =>
        allowedSelectorPart.test(part)
      );
    });
    if (!safeSelectors.length) continue;
    safeRules.push(safeSelectors.map(selector => {
      const parts = selector.split(/\s*>\s*|\s+/).filter(Boolean);
      return ".wiki-content " + selector;
    }).join(",") + "{" + declarations + "}");
  }
  return safeRules.join("\n");
}
function sanitizeNamuOutput(root, docTitle) {
  const allowedTags = new Set(("A ABBR B BDI BDO BLOCKQUOTE BR CAPTION CENTER CODE COL COLGROUP DD DEL DETAILS DIV DL DT EM FIGCAPTION FIGURE FONT FOOTNOTE_TITLE H1 H2 H3 H4 H5 H6 HR I IFRAME IMG INS KBD LI MARK OL P PRE Q RUBY RT RP S SAMP SMALL SPAN STRIKE STRONG STYLE SUB SUMMARY SUP TABLE TBODY TD TFOOT TH THEAD TR TT U UL VAR VIDEO AUDIO SOURCE").split(" "));
  const allowedAttrs = new Set(("alt allow allowfullscreen class colspan data-language data-namumark-action fn_target frameborder height href id lang loading open referrerpolicy rel rowspan src style target title type width align valign controls loop muted poster start").split(" "));
  [...root.querySelectorAll("*")].forEach(node => {
    const tag = node.tagName;
    if (["SCRIPT","OBJECT","EMBED","FORM","INPUT","BUTTON","LINK","META"].includes(tag)) {
      node.remove();
      return;
    }
    if (!allowedTags.has(tag)) {
      node.replaceWith(...node.childNodes);
      return;
    }
    if (tag === "STYLE") {
      node.textContent = sanitizeNamuStylesheet(node.textContent || "");
      return;
    }
    const parserAction = node.getAttribute("data-namumark-action") || node.getAttribute("onclick") || "";
    [...node.attributes].forEach(attr => {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || !allowedAttrs.has(name)) {
        node.removeAttribute(attr.name);
        return;
      }
      if (name === "style") {
        const style = safeWikiStyle(attr.value);
        if (style) node.setAttribute("style", style);
        else node.removeAttribute("style");
      }
      if ((name === "href" || name === "src" || name === "poster") && /^\s*(javascript|data|vbscript):/i.test(attr.value)) {
        node.removeAttribute(attr.name);
      }
    });
    if (tag === "IFRAME") {
      const src = node.getAttribute("src") || "";
      const embedHosts = new Set(["www.youtube.com","youtube.com","www.instagram.com","www.facebook.com","www.tiktok.com","twitframe.com","tv.kakao.com","tv.naver.com","embed.nicovideo.jp","player.vimeo.com"]);
      try {
        const embedUrl = new URL(src, location.href);
        if (embedUrl.protocol !== "https:" || !embedHosts.has(embedUrl.hostname)) {
          node.remove();
          return;
        }
        node.setAttribute("src", embedUrl.href);
        node.setAttribute("loading", "lazy");
        node.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        node.setAttribute("allowfullscreen", "");
      } catch {
        node.remove();
        return;
      }
    }
    if (tag === "A") {
      const legacyHeadingFold = /^javascript:namumark_heading_folding\('[a-f0-9_]+', this\);?$/i.test(parserAction);
      if (parserAction === "heading-fold" || legacyHeadingFold) {
        const heading = node.closest("h1,h2,h3,h4,h5,h6");
        const section = heading ? heading.nextElementSibling : null;
        if (section && section.id && section.id.includes("namumark_heading_")) {
          node.removeAttribute("href");
          node.removeAttribute("data-namumark-action");
          node.setAttribute("role", "button");
          node.setAttribute("tabindex", "0");
          const toggleSection = event => {
            event.preventDefault();
            const collapsed = section.style.display === "none";
            section.style.display = collapsed ? "block" : "none";
            node.textContent = collapsed ? "⊖" : "⊕";
            node.setAttribute("aria-expanded", String(collapsed));
          };
          node.setAttribute("aria-expanded", String(section.style.display !== "none"));
          node.addEventListener("click", toggleSection);
          node.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") toggleSection(event);
          });
        } else {
          node.removeAttribute("data-namumark-action");
        }
      }
      const href = node.getAttribute("href") || "";
      // Footnote markers are UI popups, never ordinary hash-navigation links.
      const footnoteTarget = node.getAttribute("fn_target") ||
        (href.startsWith("#") ? (() => { try { return decodeURIComponent(href.slice(1)); } catch { return href.slice(1); } })() : "");
      const isFootnoteMarker = node.classList.contains("wiki-fn-content") ||
        Boolean(node.querySelector?.('[id^="rfn-"], [id^="rfn_"]'));
      if (isFootnoteMarker && footnoteTarget) {
        node.setAttribute("data-wiki-footnote-target", footnoteTarget);
        // Keep the engine's original #footnote href and class.
        return;
      }
      if (href.startsWith("/edit_section/")) {
        node.remove();
        return;
      }
      if (href.startsWith("#")) {
        let anchor = href.slice(1);
        try { anchor = decodeURIComponent(anchor); } catch {}
        node.setAttribute("href", routeFor(docTitle, anchor));
        node.addEventListener("click", event => {
          event.preventDefault();
          const host = node.closest(".namumark-wasm-content");
          if (host === $("article") && !currentRevisionId) history.replaceState(null, "", routeFor(docTitle, anchor));
          scrollToAnchor(anchor, host || $("article"));
        });
      } else if (href.startsWith("/w/") || href.startsWith("/wiki/")) {
        const path = href.slice(href.startsWith("/w/") ? 3 : 6).split("#");
        let page = path[0], anchor = path[1] || "";
        try { page = decodeURIComponent(page); anchor = decodeURIComponent(anchor); } catch {}
        const shortcut = wikiShortcuts.get(page);
        if (shortcut && node.classList.contains("not-exist")) {
          node.classList.remove("not-exist");
          node.removeAttribute("rel");
          node.style.removeProperty("color");
          node.style.removeProperty("text-decoration");
        }
        node.setAttribute("href", shortcut || routeFor(page, anchor));
        node.addEventListener("click", event => {
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (shortcut) {
            if (shortcut === "/#/new") return editPage("", "");
            if (shortcut === "/#/random") return openRandomPage();
            history.pushState(null, "", shortcut);
            readRoute();
            return;
          }
          navigateInternal(page + (anchor ? "#" + anchor : ""));
        });
      } else if (/^https?:\/\//i.test(href)) {
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noopener noreferrer");
      } else if (href.startsWith("/image/") || href.startsWith("/media/") || href.startsWith("/files/")) {
        node.setAttribute("href", apiBase() + href);
      }
    }
    if (tag === "IMG") {
      const src = node.getAttribute("src") || "";
      // Server-rendered media paths are relative to the Worker, while the wiki UI is hosted on GitHub Pages.
      if (src.startsWith("/image/") || src.startsWith("/media/") || src.startsWith("/files/")) node.setAttribute("src", new URL(src, apiBase() + "/").href);
      node.setAttribute("loading", "lazy");
      node.setAttribute("decoding", "async");
      node.addEventListener("error", () => {
        const label = document.createElement("span");
        label.className = "broken-image";
        label.textContent = "[이미지를 불러오지 못했습니다]";
        node.replaceWith(label);
      }, { once: true });
    }
  });
}
function enhanceFootnoteHover(root) {
  const closeOpenFootnotes = () => {
    document.querySelectorAll(".wiki-footnote-tooltip.visible").forEach(openTip => {
      openTip.classList.remove("visible", "mobile-fixed");
      openTip.style.left = "";
      openTip.style.top = "";
      openTip.style.bottom = "";
      openTip.closest(".wiki-footnote-trigger")?.classList.remove("tooltip-open");
    });
  };
  root.querySelectorAll('a[id*="rfn_"]').forEach(link => {
    if (link.classList.contains("wiki-footnote-trigger")) return;
    const targetId = link.getAttribute("data-wiki-footnote-target") || "";
    const noteElement = targetId
      ? [...root.querySelectorAll("[id]")].find(element => element.id === targetId + "_title")
      : null;
    const note = (link.getAttribute("title") || noteElement?.textContent || "").trim();
    if (!note) return;
    link.classList.add("wiki-footnote-trigger");
    const tooltipId = "wiki-footnote-tip-" + Math.random().toString(36).slice(2);
    link.setAttribute("aria-label", "각주 " + link.textContent.trim() + ": " + note);
    link.setAttribute("aria-describedby", tooltipId);
    link.setAttribute("role", "button");
    link.setAttribute("tabindex", "0");
    // Remove the fragment URL itself so mobile browsers cannot navigate to the footnote list.
    link.removeAttribute("href");
    const tooltip = document.createElement("span");
    tooltip.className = "wiki-footnote-tooltip";
    tooltip.id = tooltipId;
    tooltip.setAttribute("role", "tooltip");
    tooltip.textContent = note;
    link.append(tooltip);
    link.removeAttribute("title");
    const show = () => {
      closeOpenFootnotes();
      tooltip.classList.add("visible");
      link.classList.add("tooltip-open");
      if (window.matchMedia("(max-width: 560px)").matches) {
        tooltip.classList.add("mobile-fixed");
        const anchor = link.getBoundingClientRect();
        const tip = tooltip.getBoundingClientRect();
        const margin = 12;
        const left = Math.max(margin, Math.min(
          anchor.left + anchor.width / 2 - tip.width / 2,
          window.innerWidth - tip.width - margin
        ));
        let top = anchor.top - tip.height - 9;
        if (top < margin) top = anchor.bottom + 9;
        if (top + tip.height > window.innerHeight - margin) {
          top = Math.max(margin, (window.innerHeight - tip.height) / 2);
        }
        tooltip.style.left = Math.round(left) + "px";
        tooltip.style.top = Math.round(top) + "px";
        tooltip.style.bottom = "auto";
      }
    };
    const hide = () => {
      tooltip.classList.remove("visible", "mobile-fixed");
      tooltip.style.left = "";
      tooltip.style.top = "";
      tooltip.style.bottom = "";
      link.classList.remove("tooltip-open");
    };
    link.addEventListener("mouseenter", show);
    link.addEventListener("mouseleave", () => {
      if (document.activeElement !== link && !window.matchMedia("(max-width: 560px)").matches) hide();
    });
    link.addEventListener("focus", show);
    link.addEventListener("blur", hide);
    // On touch screens, handle the press before the browser can apply any anchor behavior.
    link.addEventListener("pointerdown", event => {
      if (event.pointerType !== "touch") return;
      event.preventDefault();
      event.stopPropagation();
      show();
      link.focus({ preventScroll: true });
    }, { passive: false });
    link.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      show();
    });
    link.addEventListener("keydown", event => {
      if (event.key === "Escape") hide();
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        link.click();
      }
    });
  });
  if (!window.aonWikiFootnoteDismissBound) {
    window.aonWikiFootnoteDismissBound = true;
    document.addEventListener("click", event => {
      if (event.target.closest?.(".wiki-footnote-trigger")) return;
      closeOpenFootnotes();
    });
  }
}

function getExplicitWikiTextColor(element, root) {
  for (let node = element; node && node !== root; node = node.parentElement) {
    // Worker marks cells only when a foreground color was explicitly authored.
    // Use the computed theme-specific color for those cells, not the automatic
    // contrast variable that is injected into every table cell.
    if (node.hasAttribute?.("data-aonwiki-authored-fg")) {
      const authoredColor = getComputedStyle(node).color;
      if (authoredColor) return authoredColor;
    }
    const inlineColor = node.style?.getPropertyValue("color")?.trim();
    if (inlineColor && !inlineColor.includes("--aonwiki-table-auto-fg-")) return inlineColor;
    if (node.tagName === "FONT" && node.hasAttribute("color")) {
      const fontColor = String(node.getAttribute("color") || "").trim();
      if (fontColor) return fontColor;
    }
  }
  return "";
}
function hasExplicitWikiTextColor(element, root) {
  return Boolean(getExplicitWikiTextColor(element, root));
}
function applyFinalWikiTypographyAndLinkColors(root){
  if(!root)return;
  root.querySelectorAll(".wiki-macro-toc").forEach(toc=>{
    const summary=toc.querySelector(":scope > summary");
    const contents=toc.querySelector(":scope > details");
    if(!summary)return;
    summary.setAttribute("aria-expanded",String(toc.open));
    if(contents){
      if(!contents.id)contents.id="toc-contents-"+Math.random().toString(36).slice(2,9);
      summary.setAttribute("aria-controls",contents.id);
    }
    const syncExpanded=()=>summary.setAttribute("aria-expanded",String(toc.open));
    if(!toc.dataset.aonTocToggleBound){
      toc.addEventListener("toggle",syncExpanded);
      toc.dataset.aonTocToggleBound="true";
    }
  });
  root.dataset.aonFinalPresentation="applied";
}
// On touch screens reveal one file control at a time. A tap elsewhere
// dismisses it without swallowing the user's next action.
function dismissPictureInfo(event) {
  const frame = document.querySelector(".aon-picture.is-revealed");
  if (frame && !frame.contains(event.target)) frame.classList.remove("is-revealed");
}
document.addEventListener("pointerdown", dismissPictureInfo, true);
document.addEventListener("focusin", dismissPictureInfo);
function addArticlePictureLinks(root, imageMap) {
  for (const image of root.querySelectorAll("img[src]")) {
    let url;
    try { url = new URL(image.src); } catch { continue; }
    if (url.origin !== apiBase()) continue;
    const path = url.pathname.match(/^\/(?:media\/([a-f0-9-]{36})|files\/([^/]+))$/i);
    if (!path || image.closest(".aon-picture")) continue;
    let key;
    try { key = path[1] || decodeURIComponent(path[2]); } catch { continue; }
    const link = image.closest("a");
    // Don't change the layout or hit target of inline text containing icons.
    if (link && (link.textContent.trim() || link.querySelectorAll("img").length !== 1)) continue;
    const frame = document.createElement("span");
    frame.className = "aon-picture";
    (link || image).before(frame);
    const primary = link || document.createElement("a");
    if (!link) {
      primary.href = url.href;
      primary.target = "_blank";
      primary.rel = "noopener noreferrer";
      primary.setAttribute("aria-label", (image.alt || "이미지") + " 원본 열기");
      primary.append(image);
    }
    primary.classList.add("aon-picture-link");
    // A percentage applies once, relative to the paragraph/table, not again
    // to the intrinsic width of an inline wrapper.
    const width = image.style.width || image.getAttribute("width") || "";
    if (/^\d+(?:\.\d+)?%$/.test(width)) {
      frame.style.width = width;
      image.style.width = "100%";
    }
    frame.append(primary);
    // Preserve links supplied by the author. Only the renderer's automatic
    // original-image link gets an independent link to the file document.
    if (link && (link.origin !== url.origin || link.pathname !== url.pathname)) continue;
    const filename = imageMap?.["filename:" + key] || key;
    const info = document.createElement("a");
    info.className = "wiki-image-info-btn aon-file-info";
    info.href = wikiFileRoute(filename);
    info.rel = "nofollow noopener";
    info.setAttribute("aria-label", (filename === key && path[1] ? image.alt || "이미지" : filename) + " 파일 문서 보기");
    info.hidden = !image.naturalWidth;
    image.addEventListener("load", () => { info.hidden = false; });
    image.addEventListener("error", () => { info.hidden = true; });
    frame.append(info);
    // Keep the original URL for a second tap, keyboard activation, and
    // browser commands such as opening or copying the original in a new tab.
    primary.addEventListener("click", event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey || info.hidden || frame.classList.contains("is-revealed")) return;
      if (event.pointerType !== "touch" && !(event.detail && matchMedia("(hover: none)").matches)) return;
      event.preventDefault();
      frame.classList.add("is-revealed");
    });
  }
}

function prepareServerRenderedMarkup(root,docTitle,imageMap){
  root.classList.add("namumark-wasm-content");
  sanitizeNamuOutput(root,docTitle);
  decorateExternalLinks(root);
  addArticlePictureLinks(root,imageMap);
  const tableScrollSelector=".table_safe,.wiki-table-scroll,.wiki-table,.wiki-table-wrap";
  root.querySelectorAll("table").forEach(table=>{
    if(table.closest("td,th"))return;
    let floatHost=(table.style.float==="left"||table.style.float==="right")?table:null;
    if(!floatHost){
      for(let parent=table.parentElement;parent&&parent!==root;parent=parent.parentElement){
        const direction=(parent.style.float||"").toLowerCase();
        if(direction==="left"||direction==="right"){floatHost=parent;break}
        if(parent.matches(tableScrollSelector))break;
      }
    }
    if(floatHost){
      floatHost.classList.add(floatHost===table?"wiki-float-table":"wiki-float-host");
      // Keep following content beside the floated infobox. The document's
      // explicit [clearfix] marker is responsible for clearing the float.
      return;
    }
    let wrapper=table.parentElement?.closest(tableScrollSelector)||null;
    if(!wrapper){wrapper=document.createElement("div");wrapper.className="wiki-table-wrap";table.before(wrapper);wrapper.append(table);}
    else wrapper.classList.add("wiki-table-wrap");
    // Preserve widths and display modes authored by <tablewidth> / <tablealign=center>.
    if (!wrapper.style.getPropertyValue("display").trim()) wrapper.style.setProperty("display","block");
    if (!wrapper.style.getPropertyValue("width").trim()) wrapper.style.setProperty("width","100%");
    wrapper.style.setProperty("max-width","100%");
    wrapper.style.setProperty("min-width","0");
    wrapper.style.setProperty("overflow-x","auto");
    wrapper.style.setProperty("overflow-y","hidden");
    for(let parent=wrapper.parentElement;parent&&parent!==root;parent=parent.parentElement){
      if(parent.matches(tableScrollSelector)){
        parent.style.setProperty("overflow-x","visible");parent.style.setProperty("overflow-y","visible");parent.style.setProperty("min-width","0");
      }
    }
  });
  root.querySelectorAll(".wiki-fold,.wiki-macro-toc,.wiki-fold-content").forEach(element=>{
    element.style.setProperty("max-width","100%");element.style.setProperty("min-width","0");
  });
  refreshWikiTableContrast(root);
  root.classList.add("namumark-rendered");
   // Footnote previews are part of the bundled wiki interaction runtime.
  applyFinalWikiTypographyAndLinkColors(root);
  if(window.katex){
    root.querySelectorAll('span[id*="opennamu_math_"]').forEach(element=>{
      try{window.katex.render(element.textContent||"",element,{throwOnError:false,strict:"ignore"})}
      catch(error){console.warn("KaTeX rendering skipped",error)}
    });
    root.querySelectorAll(".namu-latex-block").forEach(element=>{
      try{window.katex.render(element.textContent||"",element,{displayMode:true,throwOnError:false,strict:"ignore"})}
      catch(error){console.warn("LaTeX block rendering skipped",error)}
    });
  }
  if(window.hljs){
    root.querySelectorAll("pre code").forEach(code=>{
      const label=code.dataset.language || [...code.classList].find(c=>c!=="hljs") || "";
      const language=label.replace(/^language-/,"");
      if(language && !window.hljs.getLanguage(language))return;
      if(language)code.classList.add("language-"+language);
      window.hljs.highlightElement(code);
    });
  }
}
let aonNamuWasmPromise = null;

async function getAonNamuWasm() {
 if(!aonNamuWasmPromise){
  aonNamuWasmPromise = import("./namumark-wasm.js").then(async mod => {
   await mod.initWasm();
   return mod;
  }).catch(error => {
   aonNamuWasmPromise = null;
   throw error;
  });
 }
 return aonNamuWasmPromise;
}

let aonNamuInteractionModulePromise = null;
const aonNamuInteractionInstances = new WeakMap();
async function activateAonWikiInteractions(root) {
 if(!root || !(root instanceof Element)) return;
 if(!aonNamuInteractionModulePromise) {
  aonNamuInteractionModulePromise = import("./Namu_test-main/interactions.js")
   .catch(error => { aonNamuInteractionModulePromise = null; throw error; });
 }
 try {
  const mod = await aonNamuInteractionModulePromise;
  let instance = aonNamuInteractionInstances.get(root);
  if(!instance) {
   instance = mod.setupWikiInteractions(root);
   aonNamuInteractionInstances.set(root, instance);
  } else {
   instance.reset();
  }
  instance.refresh();
 } catch(error) {
  console.warn("AonWiki NamuMark interactions could not be initialized:", error);
 }
}

async function renderClientParsedDocument(clientRender, target, docTitle, categorySource = null) {
 const renderer = await getAonNamuWasm();
 const records = Array.isArray(clientRender?.records) ? clientRender.records : [];
 const lookup = new Map();
 const normalizedLookup = new Map();
 const normalizeLookupKey = name => {
  const raw=String(name||"").trim();
  if(/^(?:\uD30C\uC77C|file):/i.test(raw))return "file:"+raw.replace(/^(?:\uD30C\uC77C|file):/i,"").trim().toLocaleLowerCase();
  if(/^(?:\uBD84\uB958|category):/i.test(raw))return "category:"+raw.replace(/^(?:\uBD84\uB958|category):/i,"").trim().toLocaleLowerCase();
  return raw.toLocaleLowerCase();
 };
 for(const record of records){
  if(record && typeof record.title === "string" && record.title){
   const row={title:record.title,data:String(record.data||"")};
   lookup.set(record.title,row);
   normalizedLookup.set(normalizeLookupKey(record.title),row);
  }
 }
 const pageCount = Math.max(0,Math.min(100000,Number(clientRender?.pageCount)||0));
 const callbacks = {
  documentExists(name){
   const raw=String(name||"").trim();
   const key=raw.replace(/^(?:\uD30C\uC77C|file):/i,"");
   return lookup.has(raw) || lookup.has(key) || lookup.has("\uD30C\uC77C:"+key) || lookup.has("file:"+key) || lookup.has("category:"+key) || normalizedLookup.has(normalizeLookupKey(raw));
  },
  getDocumentContent(name){
   const raw=String(name||"").trim();
   const key=raw.replace(/^(?:\uD30C\uC77C|file):/i,"");
   const row=lookup.get(raw)||lookup.get(key)||lookup.get("\uD30C\uC77C:"+key)||lookup.get("file:"+key)||lookup.get("category:"+key)||normalizedLookup.get(normalizeLookupKey(raw));
   return row ? row.data : "";
  },
  getPagecount(){ return pageCount; }
 };
 const options = new renderer.RendererOptions();
 options.document_url_prefix = "/w/";
 options.document_query_prefix = "/w/";
 options.dark_class = "dark";
 const source=String(clientRender?.source||"");
 const sourceForCategories=categorySource == null ? source : String(categorySource);
 let html="";
 // Expanded [include] markup can contain another page's categories. Only
 // collect the owning document's categories from its original, unexpanded text.
 const categories=new Set(extractClientNamuCategoryNames(sourceForCategories));
 const backlinks=new Set();
 const parseResults=[];
 const consumeResult=result=>{
  parseResults.push(result);
  (result?.backlinks||[]).forEach(value=>{if(String(value||"").trim())backlinks.add(String(value).trim())});
  return result;
 };
 const prepared=prepareTableColors(source, callbacks);
 const result=consumeResult(renderer.renderWithMetadata(prepared.source,{options,callbacks:prepared.callbacks}));
 html=result?.html||"";
 appendSanitizedServerHtml(target, renderPictures(html, source, clientRender?.imageMap, aonWikiMediaUrl));
 rewriteClientNamuImageUrls(target, clientRender?.imageMap);
 prepareServerRenderedMarkup(target,docTitle,clientRender?.imageMap);
 // Rebuild the TOC only when the engine did not emit one and the source
 // explicitly asks for it.
 ensureClientDocumentToc(target, source);
 target.dataset.renderEngine="namumark-wasm";
 for(const result of parseResults) {
  try { result.free?.(); } catch {}
 }
 return { categories:[...categories], backlinks:[...backlinks] };
}

function ensureClientDocumentToc(root, source, forcePrepend=false){
 if(!root || !/\[\s*목차\s*\]/i.test(String(source||""))) return;
 if(root.querySelector(".wiki-macro-toc")) return;
 const headings=[...root.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(h=>h.textContent.trim());
 if(!headings.length) return;
 const toc=document.createElement("details");
 toc.className="wiki-macro-toc";
 toc.open=true;
 const summary=document.createElement("summary");
 summary.textContent="목차";
 const contents=document.createElement("div");
 contents.className="wiki-toc-contents";
 const list=document.createElement("ol");
 let previousLevel=0;
 headings.forEach((heading,index)=>{
  const level=Number(heading.tagName.slice(1));
  const id=heading.id || ("aon-toc-heading-"+index);
  heading.id=id;
  const item=document.createElement("li");
  item.className="wiki-toc-item wiki-toc-level-"+level;
  const link=document.createElement("a");
  link.href="#"+encodeURIComponent(id);
  link.textContent=heading.textContent.trim().replace(/^\s*\d+(?:\.\d+)*\.\s*/,"");
  link.addEventListener("click",event=>{event.preventDefault();heading.scrollIntoView({behavior:"smooth",block:"start"});});
  item.append(link);
  list.append(item);
  previousLevel=level;
 });
 contents.append(list);
 toc.append(summary,contents);
 // Place the generated TOC at the beginning of the article when needed.
 if(forcePrepend || !root.querySelector(".wiki-macro-toc")) root.prepend(toc);
 applyFinalWikiTypographyAndLinkColors(root);
}
function rewriteClientNamuImageUrls(root, imageMap) {
 // Existing HTML may still use a file alias instead of a resolved media ID.
 for (const image of root.querySelectorAll("img[src^='/files/']")) {
  let filename;
  try { filename = decodeURIComponent(image.getAttribute("src").slice(7).split(/[?#]/, 1)[0]); }
  catch { continue; }
  const id = imageMap?.["name:" + filename.toLocaleLowerCase()];
  if (id) image.src = aonWikiMediaUrl(id, filename);
  else resolveWikiFile(filename).then(file => {
   if (image.isConnected) image.src = file.url;
  }).catch(() => {});
 }
}
function appendSanitizedServerHtml(target,html){
 const parsed=new DOMParser().parseFromString(String(html||""),"text/html");
 const allowedTags=new Set(["A","ABBR","B","BDI","BDO","BLOCKQUOTE","BR","CAPTION","CENTER","CODE","COL","COLGROUP","DD","DEL","DETAILS","DIV","DL","DT","EM","FIGCAPTION","FIGURE","FONT","FOOTNOTE_TITLE","H1","H2","H3","H4","H5","H6","HR","I","IFRAME","IMG","INS","KBD","LI","MARK","OL","P","PRE","Q","RUBY","RT","RP","S","SAMP","SMALL","SPAN","STRIKE","STRONG","SUB","SUMMARY","SUP","TABLE","TBODY","TD","TFOOT","TH","THEAD","TR","TT","U","UL","VAR","VIDEO","AUDIO","SOURCE"]);
 const blockedTags=new Set(["SCRIPT","STYLE","OBJECT","EMBED","FORM","INPUT","BUTTON","LINK","META","BASE","SVG","MATH","APPLET"]);
 const allowedFrameHosts=new Set(["www.youtube.com","youtube.com","www.instagram.com","www.facebook.com","www.tiktok.com","twitframe.com","tv.kakao.com","tv.naver.com","embed.nicovideo.jp","player.vimeo.com"]);
 const urlAttrs=new Set(["href","src","poster"]);
 const safeUrl=(value,tag,name)=>{
  const raw=String(value||"").trim();
  if(!raw||/^(?:javascript|vbscript|data|file|blob):/i.test(raw))return false;
  try{
   const parsed=new URL(raw,location.href);
   if(name==="href"){
    return raw.startsWith("#")||["http:","https:","mailto:","tel:"].includes(parsed.protocol);
   }
   if(tag==="IFRAME")return parsed.protocol==="https:"&&allowedFrameHosts.has(parsed.hostname);
   return parsed.protocol==="http:"||parsed.protocol==="https:"||raw.startsWith("/");
  }catch{return false}
 };
 const walk=root=>{
  for(const node of [...root.children]){
   const tag=node.tagName;
   if(blockedTags.has(tag)){node.remove();continue}
   if(!allowedTags.has(tag)){node.replaceWith(...node.childNodes);continue}
   for(const attr of [...node.attributes]){
    const name=attr.name.toLowerCase(),value=attr.value;
    if(name.startsWith("on")||name==="srcdoc"||name==="formaction"||name==="action"||name==="xlink:href"||!["alt","allow","allowfullscreen","class","colspan","data-language","data-namumark-action","fn_target","frameborder","height","href","id","lang","loading","open","poster","referrerpolicy","rel","rowspan","src","style","tabindex","target","title","type","width","align","valign","controls","loop","muted"].includes(name)){node.removeAttribute(attr.name);continue}
    if(urlAttrs.has(name)&&!safeUrl(value,tag,name)){node.removeAttribute(attr.name);continue}
   }
   if(tag==="IFRAME"){
    const src=node.getAttribute("src")||"";
    if(!safeUrl(src,tag,"src")){node.remove();continue}
    node.setAttribute("loading","lazy");node.setAttribute("referrerpolicy","strict-origin-when-cross-origin");node.setAttribute("allowfullscreen","");
   }
   if(tag==="A"){
    const href=node.getAttribute("href")||"";
    if(/^https?:\/\//i.test(href)){node.setAttribute("target","_blank");node.setAttribute("rel","noopener noreferrer")}
   }
   if(node.hasAttribute("id")&&/^(?:__proto__|constructor|prototype|location|top|parent|frames|self|opener|name|length)$/i.test(node.getAttribute("id")||""))node.removeAttribute("id");
   if(node.hasAttribute("name"))node.removeAttribute("name");
   walk(node);
  }
 };
 walk(parsed.body);
 const fragment=document.createDocumentFragment();
 while(parsed.body.firstChild)fragment.appendChild(parsed.body.firstChild);
 target.replaceChildren(fragment);
}
const serverRenderVersions = new WeakMap();
// GET, unsaved edits and saved revisions share the same markup and interaction pipeline.
async function renderNamuMarkup(source, target, docTitle = currentTitle || "대문", loaded = null, isCurrent = () => true, live = false) {
  if (!target || !(target instanceof Element)) throw new TypeError("SSR 대상 요소가 필요합니다.");
  const version = (serverRenderVersions.get(target) || 0) + 1;
  serverRenderVersions.set(target, version);
  target.setAttribute("aria-busy", "true");
  try {
    const data = loaded || await api(live ? "/api/render?live=1" : "/api/render", {
      method: "POST",
      body: JSON.stringify({
        title: String(docTitle || "미리보기").slice(0, 120),
        content: String(source || "")
      })
    });
    const stale = () => serverRenderVersions.get(target) !== version || !isCurrent();
    if (stale()) return;
    let clientMetadata = null;
    const staging = document.createElement("article");
    if (data.clientRender) {
      clientMetadata = await renderClientParsedDocument(data.clientRender, staging, docTitle, source);
    } else {
      appendSanitizedServerHtml(staging, data.html);
      rewriteClientNamuImageUrls(staging, data.imageMap);
      prepareServerRenderedMarkup(staging, docTitle, data.imageMap);
    }
    if (stale()) return;
    target.replaceChildren(...staging.childNodes);
    target.classList.remove("namumark-content-host", "wiki-content");
    target.classList.add("namumark-wasm-content", "namumark-rendered");
    ensureClientDocumentToc(target, source, true);
    target.dataset.namumarkWasm = "true";
    await activateAonWikiInteractions(target);
    if (stale()) return;
    target.dataset.renderEngine = data.engine || (data.clientRender ? "namumark-client" : "namumark-worker");
    const serverMetadata = data.metadata || {};
    return {
      ...serverMetadata,
      categories: Array.isArray(serverMetadata.categories) && serverMetadata.categories.length
        ? serverMetadata.categories
        : (clientMetadata?.categories || []),
      backlinks: Array.isArray(serverMetadata.backlinks) && serverMetadata.backlinks.length
        ? serverMetadata.backlinks
        : (clientMetadata?.backlinks || [])
    };
  } catch (error) {
    if (serverRenderVersions.get(target) !== version || !isCurrent()) return;
    target.replaceChildren();
    const message = document.createElement("p");
    message.className = "wiki-engine-warning";
    message.textContent = "서버 문서 렌더링에 실패했습니다: " + String(error.message || error);
    target.append(message);
    throw error;
  } finally {
    if (serverRenderVersions.get(target) === version) target.removeAttribute("aria-busy");
  }
}
// The table and filter links are shared by both activity feeds.
function activityTabs(label, choices, selected, href, navigate) {
  const tabs = document.createElement("nav");
  tabs.className = "activity-tabs";
  tabs.setAttribute("aria-label", label);
  for (const [key, caption] of choices) {
    const link = addText(tabs, "a", caption);
    link.href = href(key);
    if (selected === key) link.setAttribute("aria-current", "page");
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (selected !== key) navigate(key);
    });
  }
  return tabs;
}
function activityTable(host, name, label, headings) {
  const table = document.createElement("table");
  table.className = "activity-table " + name;
  table.setAttribute("aria-label", label);
  const row = table.createTHead().insertRow();
  for (const [title, className] of headings) {
    const th = addText(row, "th", title);
    th.scope = "col";
    th.className = className;
  }
  host.append(table);
  return table.createTBody();
}
function appendActivityTime(row, value, relative = false) {
  const cell = row.insertCell();
  cell.className = "activity-time";
  const date = new Date(value || "");
  if (!Number.isFinite(date.getTime())) { cell.textContent = "시간 미상"; return; }
  const pair = n => String(n).padStart(2, "0");
  const day = [date.getFullYear(), pair(date.getMonth() + 1), pair(date.getDate())].join("-");
  const clock = [date.getHours(), date.getMinutes(), date.getSeconds()].map(pair).join(":");
  const time = addText(cell, "time", day + " " + clock);
  time.dateTime = date.toISOString();
  if (relative && Date.now() - date.getTime() < 30 * 86400000) {
    time.title = time.textContent;
    const age = Math.max(0, (Date.now() - date.getTime()) / 1000);
    const units = [[86400, "일"], [3600, "시간"], [60, "분"], [1, "초"]];
    const unit = units.find(([seconds]) => age >= seconds);
    time.textContent = unit ? Math.floor(age / unit[0]) + unit[1] + " 전" : "방금 전";
  }
}
const changeTypes = [["all", "전체"], ["new", "새 문서"], ["move", "이동"], ["delete", "삭제"], ["restore", "되돌림"], ["edit", "수정"], ["acl", "ACL 변경"]];
function recentRoute(type, editor) {
  const params = new URLSearchParams();
  if (type !== "all") params.set("type", type);
  if (editor) params.set("editor", editor);
  return "#/recent" + (params.size ? "?" + params : "");
}
function appendChange(list, change, type) {
  const row = list.insertRow();
  row.className = "recent-change-row";
  row.dataset.changeType = change.change_type;
  const main = row.insertCell();
  main.className = "activity-name";
  const line = document.createElement("div");
  line.className = "change-line";
  line.append(workspaceDocumentLink(change.title));
  if (Number.isFinite(change.delta)) {
    const amount = change.delta.toLocaleString("ko-KR", {signDisplay: "exceptZero", useGrouping: false});
    const delta = addText(line, "span", amount);
    delta.className = "change-delta " + (change.delta > 0 ? "increase" : change.delta < 0 ? "decrease" : "");
    delta.title = "글자 수 변화 " + amount + "자";
  }
  main.append(line);
  const summary = change.moved_to ? "" : change.title.startsWith("파일:") && change.summary === "이전 버전 #-1 복원"
    ? "r1으로 되돌림" : change.summary || "";
  const note = change.change_type === "acl" ? "" : change.moved_from ? revisionMoveText(change) :
    change.previous_id === null && !/^새 문서/.test(summary) ? "새 문서" : "";
  if (summary || note) {
    const detail = addText(main, "div", summary);
    detail.className = "change-summary";
    if (note) addText(detail, "span", (summary ? " " : "") + "(" + note + ")");
  }
  const tools = row.insertCell();
  tools.className = "activity-tools";
  const actions = document.createElement("div");
  actions.className = "change-actions";
  tools.append(actions);
  function action(key, icon, label, description, activate) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.changeAction = key;
    setAonIconLabel(button, icon, label);
    button.title = change.title + " " + description;
    button.setAttribute("aria-label", button.title);
    button.disabled = !activate;
    button.onclick = activate;
    actions.append(button);
  }
  action("history", "history", "역사", "문서 역사", () => openPageHistory(change.title));
  action("diff", "git-compare", "비교", change.previous_id ? "이전 버전과 비교" : "첫 판으로 비교할 이전 판이 없습니다.",
    change.previous_id ? () => openPageHistory(change.title, change.previous_id, change.id) : null);
  action("discuss", "messages-square", "토론", "문서 토론", () => loadDiscussionList(true, change.title));
  const author = row.insertCell();
  author.className = "activity-author";
  if (change.editor) {
    const byUser = addText(author, "a", change.editor);
    byUser.href = recentRoute(type, change.editor);
    byUser.title = change.editor + "의 최근 기여";
  } else author.textContent = "알 수 없음";
  appendActivityTime(row, change.created_at, true);
}
async function loadRecentChanges(pushRoute = true, type = "all", editor = "") {
  if (!changeTypes.some(([key]) => key === type)) type = "all";
  editor = String(editor || "").trim().slice(0, 120);
  const href = key => recentRoute(key, editor);
  setWorkspace("directory", $("recent-changes"));
  document.title = "최근 변경내역 - AonWiki";
  const requestId = ++pageNavigationSequence;
  if (pushRoute) history.pushState(null, "", href(type));
  window.scrollTo({top: 0, behavior: "instant"});
  currentTitle = "최근 변경내역";
  currentContent = "";
  $("document-view").hidden = false;
  $("search-view").hidden = $("discussion-view").hidden = $("editor-view").hidden = true;
  $("home").classList.remove("active");
  $("new").classList.remove("active");
  $("title").textContent = $("crumb").textContent = currentTitle;
  $("message").textContent = "";
  const article = $("article");
  const feed = document.createElement("section");
  feed.className = "recent-feed";
  feed.setAttribute("aria-label", "최근 변경내역");
  const tabs = activityTabs("변경 종류", changeTypes, type, href, key => loadRecentChanges(true, key, editor));
  feed.append(tabs);
  if (editor) {
    const filter = addText(feed, "div", editor + "의 최근 기여");
    filter.className = "recent-contributor";
    const clear = addText(filter, "a", "전체 수정자");
    clear.href = recentRoute(type);
    clear.prepend(createAonUiIcon("x"));
  }
  article.replaceChildren(feed);
  const status = addText(feed, "p", "변경 내역을 불러오는 중…");
  status.className = "empty-list";
  status.setAttribute("role", "status");
  try {
    const params = new URLSearchParams({details:"1"});
    if (type !== "all") params.set("type", type);
    if (editor) params.set("editor", editor);
    const data = await api("/api/recent?" + params);
    if (requestId !== pageNavigationSequence) return;
    const changes = data.changes || [];
    if (!changes.length) {
      status.textContent = type === "all" && !editor ? "아직 편집 기록이 없습니다." : "해당하는 변경 내역이 없습니다.";
      return;
    }
    status.remove();
    const list = activityTable(feed, "recent-change-list", "최근 변경 내역", [
      ["문서", "activity-name"], ["기능", "activity-tools"], ["수정자", "activity-author"], ["수정 시간", "activity-time"]
    ]);
    for (const change of changes) appendChange(list, change, type);
  } catch (error) {
    if (requestId !== pageNavigationSequence) return;
    status.textContent = error.message;
    const retry = document.createElement("button");
    retry.className = "recent-retry";
    retry.type = "button";
    setAonIconLabel(retry, "refresh-cw", "다시 시도");
    retry.onclick = () => loadRecentChanges(false, type, editor);
    feed.append(retry);
  }
}
async function loadBacklinks(title,pushRoute=true){
 const requestId=++pageNavigationSequence;
 title=String(title||"").trim();if(!title)return;
 setWorkspace("directory");
 document.title=title+" 역링크 - AonWiki";
 if(pushRoute){history.pushState(null,"","#/backlinks/"+encodeURIComponent(title));window.scrollTo({top:0,behavior:"instant"})}
 currentTitle=title;currentContent="";
 $("search-view").hidden=true; $("document-view").hidden=false; $("discussion-view").hidden=true;$("editor-view").hidden=true;
 $("home").classList.remove("active");$("new").classList.remove("active");
 $("edit").hidden=true;$("history-tab").hidden=true;$("upload").hidden=true;$("delete-page").hidden=true;$("backlinks-tab").hidden=true;
 $("title").textContent=title+" — 역링크";$("crumb").textContent=title+" — 역링크";$("message").textContent="";
 const article=$("article");article.replaceChildren();
 try{
  const data=await api("/api/backlinks?title="+encodeURIComponent(title));if(requestId!==pageNavigationSequence)return;const backlinks=data.backlinks||[];
  const info = document.createElement("p");
  info.className="backlink-intro";
  info.append(workspaceDocumentLink(title),document.createTextNode(" 문서를 가리키는 문서 목록입니다."));
  article.append(info);
  if(!backlinks.length){addText(article,"p","이 문서를 링크한 문서가 없습니다.").className="empty-list";return}
  const list=document.createElement("div");list.className="backlink-list";
  backlinks.forEach(page=>{const row=document.createElement("div");row.className="backlink-row";const link=document.createElement("a");link.href=routeFor(page.title);link.textContent=page.title;link.onclick=e=>{e.preventDefault();openPage(page.title)};const meta=addText(row,"span",page.count+"회 참조");row.append(link,meta);list.append(row)});article.append(list);
 }catch(error){if(requestId===pageNavigationSequence)addText(article,"p",error.message).className="empty-list"}
}

function discussionDate(value){
 const date=value?new Date(value):null;
 if (!date || Number.isNaN(date.getTime())) return "시간 정보 없음";
 const pair = n => String(n).padStart(2, "0");
 return [date.getFullYear(), pair(date.getMonth()+1), pair(date.getDate())].join("-") + " " +
  [date.getHours(), date.getMinutes(), date.getSeconds()].map(pair).join(":");
}
function linkDiscussionReferences(box) {
  const thread = box.closest('#discussion-view[data-talk="thread"]');
  if (!thread || !box.textContent.includes("#")) return;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.data.includes("#") && !node.parentElement.closest("a,button,code,pre,textarea,script,style")) nodes.push(node);
  }
  for (const node of nodes) {
    let start = 0;
    const result = document.createDocumentFragment();
    for (const match of node.data.matchAll(/(?:^|[\s(,[>])#([1-9]\d{0,7})(?![a-zA-Z0-9_])/g)) {
      const selector = "#post-" + match[1] + " .discussion-post-number";
      const target = thread.querySelector(selector);
      if (!target) continue;
      const offset = match.index + match[0].indexOf("#");
      result.append(node.data.slice(start, offset));
      const link = addText(result, "a", "#" + match[1]);
      link.href = target.getAttribute("href");
      link.onclick = event => {
        // A live edit or moderation action may have replaced the referenced card.
        const current = thread.querySelector(selector);
        if (!current || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || current.closest("[hidden]")) return;
        event.preventDefault();
        current.click();
      };
      start = offset + link.textContent.length;
    }
    if (start) {
      result.append(node.data.slice(start));
      node.replaceWith(result);
    }
  }
}
function discussionText(host,value,className="discussion-body",docTitle="토론",live=false){
 const box=document.createElement("div");
 box.className=className+" wiki-content discussion-wiki-content discussion-render-pending";
 box.setAttribute("aria-busy","true");
 const pending=document.createElement("span");
 pending.className="discussion-render-pending-label";
 pending.setAttribute("role","status");
 pending.textContent="토론 내용을 불러오는 중…";
 box.append(pending);
 host.append(box);
 const source=String(value||"");
 renderNamuMarkup(source,box,docTitle,null,() => box.isConnected,live).then(()=>{
  linkDiscussionReferences(box);
  box.classList.remove("discussion-render-pending");
 }).catch(error=>{
  box.classList.remove("discussion-render-pending");
  box.replaceChildren();
  const fallback=document.createElement("p");
  fallback.className="discussion-render-warning";
  fallback.textContent="토론 내용을 표시하지 못해 원문을 보여 드립니다.";
  box.append(fallback);
  addText(box,"div",source).className="discussion-raw";
 }).finally(()=>{
  box.removeAttribute("aria-busy");
 });
 return box;
}
function prepareDiscussionView(route,pushRoute, currentNav = route.startsWith("#/special/") ? $("special-menu-toggle") : document.querySelector('.top-nav a[href="#/discussions"]')){
 setWorkspace("discussion", currentNav);
 currentDiscussionView=true;
 const requestId=++pageNavigationSequence;
 if(pushRoute)history.pushState(null,"",route);
 breadcrumbTrail=[];
 $("document-view").hidden=true; $("editor-view").hidden=true;
 $("search-view").hidden=true;
 $("discussion-view").hidden=false;
 delete $("discussion-view").dataset.talk;
 $("home").classList.remove("active");
 $("new").classList.remove("active");
 $("discussion-view").replaceChildren();
 window.scrollTo({top:0,behavior:"auto"});
 loadGlobalRail(false);
 return requestId;
}
function makeDiscussionNotice(host,text){
 const notice=document.createElement("p");
 notice.className="discussion-empty";
 notice.textContent=text;
 host.append(notice);
 return notice;
}
function workspaceDocumentLink(title,label){
 const link=document.createElement("a");
 link.href=routeFor(title);link.textContent=label||title;
 link.addEventListener("click",event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();openPage(title)});
 return link;
}
function discussionHeading(pageTitle, title, suffix = "토론") {
  const head = document.createElement("div");
  head.className = "discussion-page-heading";
  const heading = addText(head, "h1", title);
  if (pageTitle) {
    const link = workspaceDocumentLink(pageTitle);
    const separator = pageTitle.indexOf(":");
    if (separator > 0) {
      link.replaceChildren();
      addText(link, "span", pageTitle.slice(0, separator)).className = "talk-namespace";
      link.append(pageTitle.slice(separator));
    }
    heading.replaceChildren(link);
    addText(heading, "small", " (" + suffix + ")");
    const actions = document.createElement("div");
    actions.className = "discussion-page-actions";
    const back = workspaceDocumentLink(pageTitle);
    setAonIconLabel(back, "talk-return", "문서로");
    actions.append(back);
    head.append(actions);
  }
  return head;
}
function updateDiscussionIdentity(notice) {
  notice.hidden = Boolean(loggedInName || isWikiAdmin);
  const address = currentVisitorIp ? "IP(" + currentVisitorIp + ")" : "IP";
  notice.textContent = notice.hidden ? "" : "비로그인 상태로 토론에 참여합니다. 토론 내역에 " + address + " 주소 전체가 영구히 기록됩니다.";
}
function discussionSubmit(form, editor, footer, label, title, disabled = false) {
  const {textarea, wrap} = editor;
  const submit = addText(footer, "button", label);
  submit.type = "submit";
  submit.className = "primary-button";
  submit.disabled = disabled;
  submit.title = label + " (Ctrl + Enter)";
  submit.setAttribute("aria-keyshortcuts", "Control+Enter Meta+Enter");
  const output = document.createElement("div");
  output.className = "discussion-body discussion-preview";
  output.setAttribute("aria-label", "토론 미리보기");
  output.setAttribute("aria-live", "polite");
  output.hidden = true;
  const tabs = document.createElement("div");
  tabs.className = "discussion-input-tabs";
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "토론 내용");
  const raw = addText(tabs, "button", "RAW 편집");
  const preview = addText(tabs, "button", "미리보기");
  raw.type = preview.type = "button";
  preview.disabled = disabled;
  wrap.before(tabs);
  wrap.after(output);
  function switchMode(show) {
    output.hidden = !show;
    wrap.hidden = show;
    raw.setAttribute("aria-pressed", String(!show));
    preview.setAttribute("aria-pressed", String(show));
  }
  switchMode(false);
  raw.onclick = () => { switchMode(false); textarea.focus(); };
  preview.onclick = async () => {
    if (!output.hidden) return;
    switchMode(true);
    const card = document.createElement("article");
    card.className = "discussion-post-card";
    const post = {author: loggedInName || currentVisitorIp || "비로그인", created_at: new Date().toISOString()};
    discussionPostHeader(card, post, Number(form.dataset.number || 1), null, false, true);
    const content = addText(card, "div", "");
    content.className = "discussion-body";
    output.replaceChildren(card);
    if (!textarea.value.trim()) return;
    content.textContent = "미리보기 불러오는 중…";
    try {
      await renderNamuMarkup(textarea.value, content, typeof title === "function" ? title() : title, null, () => content.isConnected && !output.hidden);
      linkDiscussionReferences(content);
    } catch { /* The renderer displays errors in the preview. */ }
  };
  textarea.addEventListener("input", () => switchMode(false));
  textarea.addEventListener("invalid", () => switchMode(false));
  textarea.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      if (!submit.disabled) form.requestSubmit(submit);
    }
  });
  if (!form.classList.contains("discussion-inline-edit-form")) {
    const notice = addText(form, "p", "");
    notice.className = "discussion-ip-notice";
    updateDiscussionIdentity(notice);
  } else setAonIconLabel(submit, "check", label);
  const status = document.createElement("p");
  status.className = "discussion-form-status";
  status.setAttribute("role", "status");
  form.append(footer, status);
  return {submit, status};
}
function buildDiscussionCreateForm(pageTitle=""){
 const form=document.createElement("form");
 form.className="discussion-create-form";
 form.hidden=!pageTitle;
 const heading=addText(form,"h2","새 주제 생성");
 heading.className="discussion-form-heading";
 if(pageTitle === FRONT_PAGE){
  const warning=addText(form,"div","");
  warning.className="discussion-page-warning";
  addText(warning,"strong","[경고!] ");
  warning.append("이 토론은 "+pageTitle+" 문서의 토론입니다. "+pageTitle+" 문서와 관련 없는 토론은 각 문서의 토론에서 진행해 주시기 바랍니다. "+pageTitle+" 문서와 관련 없는 토론은 삭제될 수 있습니다.");
 }
 const titleLabel=document.createElement("label");
 titleLabel.className="discussion-field";
 titleLabel.append(document.createTextNode("주제 :"));
 const titleInput=document.createElement("input");
 titleInput.type="text";titleInput.minLength=2;titleInput.maxLength=120;titleInput.required=true;
 titleInput.setAttribute("aria-label","토론 제목");
 titleLabel.append(titleInput);
 const pageLabel=document.createElement("label");
 pageLabel.className="discussion-field";
 pageLabel.append(document.createTextNode("연결할 문서 (선택)"));
 const pageInput=document.createElement("input");
 pageInput.type="text";pageInput.maxLength=120;pageInput.value=pageTitle;
 pageInput.placeholder="문서 제목";
 if(pageTitle){pageInput.readOnly=true;pageLabel.hidden=true}
 pageLabel.append(pageInput);
 const bodyLabel=document.createElement("div");
 bodyLabel.className="discussion-field";
 const bodyEditor=createDiscussionSyntaxEditor({required:true,maxLength:10000,rows:4});
 const bodyInput=bodyEditor.textarea;
 bodyInput.setAttribute("aria-label","토론 내용");
 bodyLabel.append(bodyEditor.wrap);
 const footer=document.createElement("div");footer.className="discussion-form-actions";
 if(!pageTitle){
  const cancel=document.createElement("button");cancel.type="button";cancel.className="title-button";
  setAonIconLabel(cancel,"x","취소");
  cancel.addEventListener("click",()=>{form.hidden=true;});
  footer.append(cancel);
 }
 form.append(titleLabel,pageLabel,bodyLabel);
 const {submit,status}=discussionSubmit(form,bodyEditor,footer,"전송","토론:"+(pageTitle||"새 토론"));
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  if (submit.disabled) return;
  const requestId=pageNavigationSequence;
  submit.disabled=true;status.textContent="토론을 생성하고 있습니다…";
  try{
   const result=await api("/api/discussions",{method:"POST",body:JSON.stringify({title:titleInput.value,pageTitle:pageInput.value,body:bodyInput.value})});
   if(requestId===pageNavigationSequence)await loadDiscussionDetail(result.id,true);
  }catch(error){status.textContent=error.message;submit.disabled=false}
 });
 return form;
}
const topicTabs = [["open", "열린 토론"], ["oldest", "오래된 토론"], ["paused", "중지된 토론"], ["closed", "닫힌 토론"],
  ["pending", "열린 편집 요청"], ["accepted", "승인된 편집 요청"], ["rejected", "닫힌 편집 요청"], ["oldRequests", "오래된 편집 요청"]];
const requestLabels = {pending:"열린 편집 요청", accepted:"승인된 편집 요청", rejected:"닫힌 편집 요청"};
let lastDiscussionListState = {pageTitle: "", q: "", status: "open"};
function discussionListUrl({pageTitle, q, status, author}) {
  const params = new URLSearchParams();
  if (pageTitle) params.set("title", pageTitle);
  if (q) params.set("q", q);
  if (author) params.set("author", author);
  if (status && status !== "open") params.set("status", status);
  return "#/discussions" + (params.size ? "?" + params : "");
}
function talkAuthorLink(host, name, admin) {
  if (!name) return addText(host, "span", "비공개");
  const wrap = document.createElement("span");
  wrap.className = "talk-dropdown talk-user";
  const author = addText(wrap, "button", name.replace(/^IP /, ""));
  author.className = name.startsWith("IP ") ? "discussion-author talk-ip" : "discussion-author";
  author.type = "button";
  author.setAttribute("aria-haspopup", "menu");
  author.setAttribute("aria-expanded", "false");
  if (admin) {
    const badge = createAonUiIcon("badge-check", "talk-admin");
    badge.title = "관리자";
    author.append(badge);
  }
  const menu = talkMenu(wrap, author);
  if (!name.startsWith("IP ")) talkMenuLink(menu, "사용자 문서", routeFor("사용자:" + name), "user");
  talkMenuLink(menu, "문서 기여 내역", recentRoute("all", name), "file-text");
  talkMenuLink(menu, "토론 기여 내역", discussionListUrl({author:name, status:"all"}), "messages-square");
  host.append(wrap);
  return author;
}
function talkMenu(wrap, toggle) {
  const menu = document.createElement("div");
  menu.className = "talk-menu";
  menu.hidden = true;
  menu.setAttribute("role", "menu");
  wrap.append(menu);
  initHeaderMenu(toggle, menu);
  toggle.addEventListener("click", () => {
    if (menu.hidden) return;
    menu.style.left = menu.style.right = "";
    const rect = menu.getBoundingClientRect();
    if (rect.left < 5) { menu.style.right = "auto"; menu.style.left = "0"; }
    if (rect.right > innerWidth - 5) { menu.style.left = "auto"; menu.style.right = "0"; }
  });
  return menu;
}
function talkMenuLink(menu, label, href, icon) {
  const link = addText(menu, "a", label);
  link.href = href;
  link.setAttribute("role", "menuitem");
  if (icon) setAonIconLabel(link, icon, label);
  return link;
}
function discussionLink(host, topic, label = topic.title) {
  const link = addText(host, "a", label);
  link.className = "discussion-topic-link";
  link.href = "#/discussion/" + topic.id;
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    loadDiscussionDetail(topic.id, true);
  });
  return link;
}
function appendTopic(list, topic, requests) {
  const row = list.insertRow();
  row.className = "discussion-list-item";
  const main = row.insertCell();
  main.className = "activity-name";
  if (requests) {
    const link = addText(main, "a", "편집 요청 #" + topic.id);
    link.href = "#/discussion-request/" + topic.id;
    link.className = "discussion-topic-link";
    main.append(" ");
    requestDelta(main, topic.delta);
  } else {
    const link = discussionLink(main, topic);
    link.title = "발제자 " + topic.author + " · 답글 " + Number(topic.reply_count || 0).toLocaleString("ko-KR") + "개";
  }
  if (topic.page_title) {
    const related = addText(main, "a", topic.page_title);
    related.className = "discussion-related";
    related.prepend(createAonUiIcon("talk-file"));
    related.href = discussionListUrl({pageTitle:topic.page_title});
    related.title = topic.page_title + " 문서의 토론 목록";
  }
  const author = row.insertCell();
  author.className = "activity-author";
  if (requests) requestActor(author, topic.requester);
  else talkAuthorLink(author, topic.last_author || topic.author, topic.last_is_admin);
  appendActivityTime(row, requests ? topic.reviewed_at || topic.edited_at || topic.created_at : topic.last_post_at, true);
}
function requestIndexLink(list, item) {
  const row = document.createElement("li");
  const link = addText(row, "a", "편집 요청 #" + item.id);
  link.href = "#/discussion-request/" + item.id;
  row.append(" ");
  requestDelta(row, item.delta);
  addText(row, "time", " · " + discussionDate(item.created_at)).dateTime = item.created_at;
  list.append(row);
}
const aclPermissions = {
  read:"읽기", edit:"편집", move:"이동", delete:"삭제", create_thread:"토론 생성",
  write_thread_comment:"토론 댓글", edit_request:"편집 요청", acl:"ACL"
};
const aclConditions = {
  everyone:"아무나", member:"로그인된 사용자", anonymous:"비로그인 사용자", admin:"관리자",
  self:"문서 제목과 사용자 이름이 일치", member15:"가입한 지 15일 지난 사용자",
  user:"사용자", ip:"IP", geoip:"geoip",
  ...Object.fromEntries(Object.entries(aclGroupLabels).map(([key, label]) => [key, "aclgroup:" + label]))
};
const aclActions = {allow:"허용", deny:"거부", namespace:"이름공간ACL 실행", document:"문서 ACL 실행"};
function aclRoute(title, scope = "document", permission = "") {
  return "/acl/" + encodeURIComponent(title) + "#" + scope + (permission ? "." + permission : "");
}
function aclLink(host, title, scope, permission, label) {
  const link = addText(host, "a", label);
  link.href = aclRoute(title, scope, permission);
  link.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    link.closest("dialog")?.close();
    if (location.href !== link.href) history.pushState(null, "", link.href);
    readRoute();
  };
  return link;
}
function aclConditionText(rule, canManage) {
  const value = rule.condition === "ip" && !canManage ? "비공개" : rule.value;
  return aclConditions[rule.condition] + (value ? ":" + value : "") + (rule.negated ? " (불일치)" : "");
}
function aclForm(panel, {scope, namespace}, managed, save) {
  const form = addText(panel, "form", "");
  form.className = "acl-form";
  const mode = addText(form, "strong", "");
  mode.className = "acl-mode";
  function control(text, name, options, type = "text") {
    const label = addText(form, "label", text);
    const el = addText(label, options ? "select" : "input", "");
    el.name = name;
    if (options) {
      for (const [key, value] of Object.entries(options)) el.add(new Option(value, key));
    } else el.type = type;
    return el;
  }
  const condition = control("조건", "condition", aclConditions);
  const value = control("대상", "value");
  const match = control("적용 대상", "match", {include:"조건 일치", exclude:"조건 불일치"});
  const actions = {allow:aclActions.allow, deny:aclActions.deny};
  if (scope === "document") actions.namespace = aclActions.namespace;
  else if (namespace !== "문서") actions.document = aclActions.document;
  const action = control("동작", "action", actions);
  const duration = control("만료", "duration", {0:"영구", 3600:"1시간", 86400:"1일", 259200:"3일", 604800:"7일", 2592000:"30일", custom:"직접 지정"});
  const end = control("만료 시각", "expiry", null, "datetime-local");
  end.step = "1";
  const position = control("순서", "position", null, "number");
  position.min = "1";
  const reason = control("변경 사유 (선택)", "reason");
  reason.maxLength = 150;
  reason.autocomplete = "off";
  reason.placeholder = "150자 이내";
  const visibility = scope === "document" ? "문서 역사에 공개됩니다." : "이름공간 ACL 변경 내역에 기록됩니다.";
  const hint = addText(reason.parentElement, "small", "순서 변경·삭제를 포함한 모든 변경 사유는 " + visibility + " 개인정보를 입력하지 마세요.");
  hint.id = "acl-reason-hint";
  reason.setAttribute("aria-describedby", hint.id);
  const submit = addText(form, "button", "");
  submit.type = "submit";
  submit.className = "button button-primary";
  const cancel = addText(form, "button", "취소");
  cancel.type = "button";
  function toggle(el, visible) {
    el.parentElement.hidden = !visible;
    el.required = visible;
    el.disabled = !visible;
  }
  condition.onchange = () => {
    value.value = "";
    value.placeholder = {user:"사용자 이름", ip:"IP 주소", geoip:"국가 코드 (KR)"}[condition.value] || "";
    value.maxLength = condition.value === "geoip" ? 2 : 64;
    toggle(value, !!value.placeholder);
  };
  duration.onchange = () => {
    end.setCustomValidity("");
    toggle(end, duration.value === "custom");
  };
  end.oninput = () => end.setCustomValidity("");
  let editing = -1, selectedRow;
  function select(index = -1, row) {
    selectedRow?.classList.remove("acl-editing");
    selectedRow = row;
    selectedRow?.classList.add("acl-editing");
    editing = index;
    const rule = managed[index];
    mode.textContent = rule ? row.rowIndex + "번 규칙 편집" : "규칙 추가";
    condition.value = rule?.condition || "everyone";
    condition.onchange();
    value.value = rule?.value || "";
    match.value = rule?.negated ? "exclude" : "include";
    action.value = rule?.action || "allow";
    duration.value = rule?.expiresAt ? "custom" : "0";
    end.value = rule?.expiresAt ? discussionDate(rule.expiresAt).replace(" ", "T") : "";
    duration.onchange();
    position.max = String(managed.length + (rule ? 0 : 1));
    position.value = rule ? String(index + 1) : position.max;
    toggle(position, Number(position.max) > 1);
    cancel.hidden = !rule;
    setAonIconLabel(submit, rule ? "save" : "plus", rule ? "저장" : "추가");
  }
  select();
  cancel.onclick = () => {
    const button = selectedRow?.querySelector("button");
    select();
    reason.value = "";
    button?.focus();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const expires = duration.value === "custom" ? new Date(end.value)
      : Number(duration.value) ? new Date(Date.now() + Number(duration.value) * 1000) : null;
    if (expires && !(expires.getTime() > Date.now())) {
      end.setCustomValidity("현재보다 나중인 만료 시각을 입력하세요.");
      end.reportValidity();
      return;
    }
    const old = managed[editing];
    const unchanged = old?.expiresAt && duration.value === "custom" && discussionDate(old.expiresAt) === discussionDate(expires);
    const expiresAt = unchanged ? old.expiresAt : expires?.toISOString() || null;
    const next = managed.slice();
    if (old) next.splice(editing, 1);
    next.splice(Number(position.value) - 1, 0, {condition:condition.value, value:value.value.trim(), action:action.value,
      expiresAt, ...(match.value === "exclude" ? {negated:true} : {})});
    save(next, old ? selectedRow.rowIndex + "번 규칙을 수정할까요?" : "규칙을 추가할까요?");
  };
  return {reason, edit(index, row) {
    select(index, row);
    condition.focus();
  }};
}
function aclChangeLog(panel, data) {
  if (!data.canManage || !data.log?.length) return;
  const {title, scope, permission} = data;
  const log = addText(panel, "details", "");
  log.className = "acl-log";
  addText(log, "summary", "ACL 변경 내역");
  const list = addText(log, "ul", "");
  const more = addText(log, "button", "더보기");
  more.type = "button";
  const status = addText(log, "p", "");
  status.className = "acl-status";
  status.setAttribute("role", "status");
  let before, remaining = [];
  function snapshot(host, label, rules) {
    addText(host, "strong", label);
    if (!rules.length) {
      addText(host, "div", scope === "document" ? "문서 규칙 없음" : "기본 규칙 적용");
      return;
    }
    const items = addText(host, "ol", "");
    for (const rule of rules) addText(items, "li", aclConditionText(rule, true) + " · " + aclActions[rule.action] +
      " · " + (rule.expiresAt ? discussionDate(rule.expiresAt) : "영구"));
  }
  function append(page) {
    // The final page can also include older records without pagination IDs.
    remaining = page.log.slice(30);
    for (const change of page.log.slice(0, 30)) {
      const item = addText(list, "li", "");
      const version = change.version != null ? " · v" + change.version : "";
      item.append(discussionDate(change.at) + " · " + change.user + version + " · " +
        (change.count ? "규칙 " + change.count + "개" : "기본값 복원"));
      if (change.summary) addText(item, "div", change.summary);
      if (change.reason) addText(item, "div", "사유 · " + change.reason);
      if (Array.isArray(change.before) && Array.isArray(change.after)) {
        const details = addText(item, "details", "");
        addText(details, "summary", "변경 전후 보기");
        details.addEventListener("toggle", () => {
          snapshot(details, "변경 전", change.before);
          snapshot(details, "변경 후", change.after);
        }, {once:true});
      }
    }
    before = page.hasMore ? page.log.at(-1)?.id : null;
    more.hidden = before == null && !remaining.length;
  }
  append(data);
  more.onclick = async () => {
    if (remaining.length) return append({log:remaining});
    more.disabled = true;
    status.textContent = "불러오는 중…";
    try {
      const page = await api("/api/acl?" + new URLSearchParams({title, scope, permission, before}));
      if (!log.isConnected) return;
      if (page.canManage === false) return log.remove();
      append(page);
      status.textContent = "";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      more.disabled = false;
    }
  };
}
function renderAclRules(article, data, notice = "") {
  const {title, scope, permission, version, canManage, rules} = data;
  const managed = rules.filter(rule => !rule.fixed);
  if (canManage) {
    const local = scope === "document";
    const hint = local ? "위에서부터 처음 일치하는 규칙을 적용합니다. 일치하지 않으면 거부하며, 규칙을 모두 지우면 이름공간 ACL을 따릅니다."
      : data.namespace + " 이름공간 전체에 적용됩니다. 첫 규칙을 추가하면 기본 규칙을 대체합니다.";
    addText(article, "p", hint + " 관리자의 접근 권한은 유지됩니다.").className = "acl-hint";
    if (local && permission === "edit" && data.fixedProtection !== "none") {
      const level = data.fixedProtection === "admin" ? "관리자" : "회원";
      addText(article, "p", "기존 " + level + " 편집 보호가 우선합니다." + (data.protectionReason ? " " + data.protectionReason : "")).className = "acl-hint";
    }
  }
  const wrap = addText(article, "div", "");
  wrap.className = "acl-table";
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", aclPermissions[permission] + " 권한 규칙");
  const table = addText(wrap, "table", "");
  const head = table.createTHead().insertRow();
  for (const name of ["No", "Condition", "Action", "Expiration", ...(canManage ? ["관리"] : [])]) {
    addText(head, "th", name).scope = "col";
  }
  const body = table.createTBody();
  if (!rules.length) {
    const empty = body.insertRow().insertCell();
    empty.colSpan = head.cells.length;
    empty.append("규칙이 존재하지 않습니다. ");
    aclLink(empty, title, "namespace", permission, "이름공간 ACL");
    empty.append("이 적용됩니다.");
  }
  const status = document.createElement("p");
  status.className = "acl-status";
  status.setAttribute("role", "status");
  status.textContent = notice;
  let saving = false;
  async function save(next, message) {
    if (saving || !canManage) return;
    const reason = editor.reason.value.trim();
    if (!confirm(title + " · " + (scope === "document" ? "문서" : data.namespace + " 이름공간") + " · " +
      aclPermissions[permission] + "\n" + message + (scope === "namespace" ? "\n이름공간 전체에 적용됩니다." : "") +
      (reason ? (scope === "document" ? "\n공개 사유 · " : "\n변경 사유 · ") + reason
        : "\n사유 없이 저장합니다. 사유를 남기려면 취소 후 변경 사유를 입력하세요."))) return;
    saving = true;
    status.textContent = "저장하는 중…";
    const active = [...article.querySelectorAll("button:enabled,select:enabled,input:enabled")];
    for (const el of active) el.disabled = true;
    try {
      const result = await api("/api/acl", {method:"PUT", body:JSON.stringify({title, scope, permission, version, rules:next, reason})});
      invalidateNamuDatabaseCache();
      if (status.isConnected) {
        loadGlobalRail();
        showAcl(article, result, result.version === version ? "변경된 내용이 없습니다." : "ACL을 변경했습니다.");
      }
    } catch (err) {
      status.textContent = err.message;
    } finally {
      saving = false;
      for (const el of active) el.disabled = false;
    }
  }
  rules.forEach((rule, index) => {
    const row = body.insertRow();
    row.insertCell().textContent = index + 1;
    row.insertCell().textContent = aclConditionText(rule, canManage);
    const action = row.insertCell();
    if (rule.action === "namespace") aclLink(action, title, "namespace", permission, aclActions.namespace);
    else if (rule.action === "document") {
      aclLink(action, "문서:document", "namespace", permission, "문서");
      action.append(" ACL 실행");
    } else action.textContent = aclActions[rule.action];
    const expiry = row.insertCell();
    if (rule.expiresAt) addText(expiry, "time", discussionDate(rule.expiresAt)).dateTime = rule.expiresAt;
    else expiry.textContent = "영구";
    if (!canManage) return;
    const tools = row.insertCell();
    tools.className = "acl-tools";
    if (rule.fixed) {
      if (scope === "document" && !data.main && title !== LICENSE_TITLE) {
        const change = addText(tools, "button", "");
        change.type = "button";
        setAonIconLabel(change, "shield-lock", "보호 설정");
        change.onclick = () => protectionDialog(title, {level:data.fixedProtection, reason:data.protectionReason}, true);
      } else tools.textContent = scope === "document" ? "고정" : "기본";
      return;
    }
    function tool(icon, text, disabled, run) {
      const button = addText(tools, "button", "");
      button.type = "button";
      button.title = (index + 1) + "번 규칙 " + text;
      button.setAttribute("aria-label", button.title);
      button.append(createAonUiIcon(icon));
      button.disabled = disabled;
      button.onclick = run;
    }
    const ruleIndex = managed.indexOf(rule);
    function move(delta) {
      const next = managed.slice();
      next.splice(ruleIndex + delta, 0, ...next.splice(ruleIndex, 1));
      save(next, "규칙 순서를 변경할까요?");
    }
    tool("pencil-line", "편집", false, () => editor.edit(ruleIndex, row));
    tool("arrow-up", "위로", ruleIndex === 0, () => move(-1));
    tool("arrow-down", "아래로", ruleIndex === managed.length - 1, () => move(1));
    tool("trash-2", "삭제", false, () => save(managed.filter((_, i) => i !== ruleIndex), (index + 1) + "번 규칙을 삭제할까요?"));
  });
  if (!canManage) return;
  const admin = addText(article, "div", "");
  admin.className = "acl-admin";
  const editor = aclForm(admin, data, managed, save);
  admin.append(status);
  aclChangeLog(admin, data);
}
function showAcl(article, data, notice = "") {
  const {title, scope, permission} = data;
  const heading = discussionHeading(title, title);
  heading.querySelector("small")?.remove();
  const actions = heading.querySelector(".discussion-page-actions");
  actions.replaceChildren();
  function tool(label, icon, href) {
    const link = addText(actions, "a", "");
    link.href = href;
    setAonIconLabel(link, icon, label);
    return link;
  }
  const edit = tool("편집", "acl-edit", routeFor(title));
  edit.onclick = event => {
    event.preventDefault();
    if (!data.canRead) return openPage(title);
    editLatestDocument(title, edit, article.querySelector(".acl-heading"));
  };
  tool("역사", "acl-history", historyRoute(title));
  tool("역링크", "anchor", "#/backlinks/" + encodeURIComponent(title));
  article.replaceChildren(heading);
  function tabRow(label) {
    const nav = addText(article, "nav", "");
    nav.className = "acl-tabs";
    nav.setAttribute("aria-label", label);
    return nav;
  }
  const scopes = tabRow("ACL 적용 범위");
  for (const [key, label] of [["document","문서 ACL"], ["namespace","이름공간 ACL"]]) {
    const link = aclLink(scopes, title, key, "", label);
    if (key === scope) link.setAttribute("aria-current", "page");
  }
  const permissions = tabRow("작업별 권한");
  for (const [key, label] of Object.entries(aclPermissions)) {
    const link = aclLink(permissions, title, scope, key, label);
    if (key === permission) link.setAttribute("aria-current", "page");
  }
  addText(article, "h2", aclPermissions[permission]).className = "acl-heading";
  renderAclRules(article, data, notice);
  requestAnimationFrame(() => {
    const active = permissions.querySelector("[aria-current=page]");
    if (!active) return;
    const delta = active.getBoundingClientRect().left - permissions.getBoundingClientRect().left;
    permissions.scrollLeft = Math.max(0, delta - (permissions.clientWidth - active.clientWidth) / 2);
  });
}
async function loadAclPage(title, scope = "document", permission = "") {
  if (!title) return showHome(false);
  if (!["document","namespace"].includes(scope)) scope = "document";
  if (!Object.hasOwn(aclPermissions, permission)) permission = scope === "document" ? "edit" : "read";
  const id = prepareDiscussionView(aclRoute(title, scope, permission), false, null);
  const article = $("discussion-view");
  article.dataset.talk = "acl";
  article.setAttribute("aria-label", title + " ACL");
  document.title = title + " (ACL) - AonWiki";
  const loading = makeDiscussionNotice(article, "ACL을 불러오는 중…");
  try {
    const data = await api("/api/acl?" + new URLSearchParams({title, scope, permission}));
    if (pageNavigationSequence === id) showAcl(article, data);
  } catch (error) { loading.textContent = error.message; }
}
$("acl-tab").onclick = () => {
  if (!currentTitle) return;
  history.pushState(null, "", aclRoute(currentTitle));
  loadAclPage(currentTitle);
};
function requestDelta(host, value) {
  if (!Number.isInteger(value)) return;
  const label = addText(host, "span", (value > 0 ? "+" : "") + value.toLocaleString("ko-KR"));
  label.className = "request-delta";
  label.dataset.sign = value > 0 ? "plus" : value < 0 ? "minus" : "zero";
}
function requestActor(host, name) {
  if (!name || name === "비로그인 사용자") return addText(host, "span", name || "비공개");
  return talkAuthorLink(host, name);
}
function requestHeaders(id) {
  const key = sessionStorage.getItem("aonwiki-request-" + id);
  return key ? {"X-AonWiki-Request-Key": key} : {};
}
function requestDialog(title, label, setup, confirmAction) {
  const dialog = document.createElement("dialog");
  dialog.className = "request-dialog";
  dialog.setAttribute("aria-label", title);
  const head = addText(dialog, "header", "");
  addText(head, "h2", title);
  const cross = addText(head, "button", "");
  cross.type = "button";
  cross.setAttribute("aria-label", "닫기");
  cross.append(createAonUiIcon("x"));
  const body = addText(dialog, "div", "");
  body.className = "request-dialog-body";
  setup(body);
  const error = addText(body, "p", "");
  error.setAttribute("role", "alert");
  const footer = addText(dialog, "footer", "");
  const ok = addText(footer, "button", label);
  ok.className = "request-confirm";
  const cancel = addText(footer, "button", title === "편집" ? "닫기" : "취소");
  cancel.className = "request-dismiss";
  ok.type = cancel.type = "button";
  cancel.onclick = cross.onclick = () => dialog.close();
  ok.onclick = async () => {
    ok.disabled = true;
    try {
      await confirmAction(body);
      dialog.close();
    } catch (err) {
      error.textContent = err.message;
      ok.disabled = false;
    }
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
function renderRequestTabs(article, item) {
  const tabs = addText(article, "div", "");
  tabs.className = "request-tabs";
  const compare = addText(tabs, "button", "비교");
  const preview = addText(tabs, "button", "미리보기");
  compare.type = preview.type = "button";
  const diff = addText(article, "div", "");
  diff.className = "request-diff";
  const content = addText(article, "div", "");
  content.className = "request-preview wiki-content namumark-content-host";
  content.hidden = true;
  const label = "편집 요청 #" + item.id;
  if (item.base_content == null) {
    addText(diff, "p", "기준 판을 찾을 수 없어 요청 원문을 표시합니다.");
    addText(diff, "pre", item.proposed_content).className = "talk-raw";
  } else {
    renderSourceDiff(diff, item.base_content, item.proposed_content, item.base ? revisionLabel(item.base) : "기준 판", label);
    const heading = diff.querySelector(".revision-diff-heading strong");
    if (heading) heading.textContent = label;
  }
  function show(showPreview) {
    compare.setAttribute("aria-pressed", String(!showPreview));
    preview.setAttribute("aria-pressed", String(showPreview));
    diff.hidden = showPreview;
    content.hidden = !showPreview;
  }
  compare.onclick = () => show(false);
  let loaded = false;
  preview.onclick = async () => {
    show(true);
    if (loaded || content.getAttribute("aria-busy") === "true") return;
    content.textContent = "미리보기를 불러오는 중…";
    try {
      await renderNamuMarkup(item.proposed_content, content, item.page_title, null, () => content.isConnected);
      loaded = true;
    } catch (error) { content.textContent = error.message; }
  };
  show(false);
}
function renderRequestActions(article, item) {
  const {id, status, version, page_title: title} = item;
  const block = addText(article, "section", "");
  block.className = "request-action-block";
  addText(block, "h3", {pending: "이 편집 요청을...", accepted: "편집 요청이 승인되었습니다.", rejected: "편집 요청이 닫혔습니다."}[status]);
  const note = addText(block, "div", "");
  note.className = "request-note";
  const actions = addText(block, "div", "");
  actions.className = "request-actions";
  const message = addText(block, "p", "");
  message.setAttribute("role", "status");
  message.className = "request-status";
  if (status === "pending") {
    note.append(discussionDate(item.edited_at || item.created_at) + "에 마지막으로 수정됨");
    if (item.stale) message.textContent = "이 편집 요청은 최신 판과 충돌합니다. 요청자가 최신 판과 비교한 뒤 수정해야 합니다.";
  } else {
    note.append(discussionDate(item.reviewed_at) + "에 ");
    requestActor(note, item.reviewed_by);
    if (status === "accepted") {
      actions.remove();
      const rev = item.accepted;
      if (!rev) { note.append("가 편집 요청을 승인했습니다."); return; }
      note.append("가 " + revisionLabel(rev) + " ");
      const links = addText(note, "span", "(");
      links.className = "history-action";
      const link = (text, options) => {
        addText(links, "a", text).href = historyRoute(title, {to:rev.id, ...options});
      };
      link("보기", {display:"render"});
      links.append(" | ");
      link("RAW", {display:"source"});
      if (item.base) {
        links.append(" | ");
        link("비교", {from:item.base.id, display:"source"});
      }
      links.append(")");
      note.append("으로 승인함.");
      return;
    }
    note.append("가 편집 요청을 닫았습니다.", document.createElement("br"), "사유: " + (item.close_reason || "없음"));
  }
  function control(action, label, allowed, hint, disabledHint) {
    const button = addText(actions, "button", label);
    button.type = "button";
    button.dataset.action = action;
    button.disabled = !allowed;
    button.title = allowed ? hint : disabledHint;
    button.onclick = () => {
      if (action === "edit") return editPage(title, item.proposed_content, {request:true, proposal:item});
      const prompts = {accept:"편집 요청 승인", reject:"편집 요청 닫기", reopen:"편집 요청 다시 열기"};
      requestDialog(prompts[action], label, body => {
        if (action === "reject") {
          addText(body, "label", "사유").htmlFor = "request-reason";
          const input = addText(body, "input", "");
          input.id = "request-reason";
          input.maxLength = 500;
          input.placeholder = "닫는 사유를 입력하세요.";
        } else addText(body, "p", action === "accept" ? "이 편집 요청을 문서에 반영할까요?" : "이 편집 요청을 다시 열까요?");
      }, async body => {
        if (!article.contains(block)) return;
        const data = await api("/api/edit-request", {method:"PATCH", headers:requestHeaders(id),
          body:JSON.stringify({id, action, version, reason:body.querySelector("input")?.value})});
        if (action === "accept") invalidateNamuDatabaseCache();
        if (block.isConnected) await loadTalkRequest(id, data.spellingBot ? spellingMessage(data.spellingBot) : "");
      });
    };
  }
  if (status === "pending") {
    control("accept", "Accept", item.canAccept, "이 편집 요청을 문서에 적용합니다.", item.stale ? "요청자가 충돌을 해결해야 합니다." : "관리자만 승인할 수 있습니다.");
    control("reject", "Close", item.canClose, "이 편집 요청을 닫습니다.", "요청자와 관리자만 닫을 수 있습니다.");
    control("edit", "Edit", item.canEdit, "이 편집 요청을 수정합니다.", "요청자 본인만 수정할 수 있습니다.");
  } else control("reopen", "Reopen", item.canReopen, "이 편집 요청을 다시 엽니다.", "이 편집 요청을 다시 열 권한이 없습니다.");
  renderRequestTabs(article, item);
}
async function loadTalkRequest(id, confirmation = "") {
  if (!Number.isSafeInteger(id) || id < 1) return loadDiscussionList(false);
  const requestId = prepareDiscussionView("#/discussion-request/" + id, false);
  const article = $("discussion-view");
  article.dataset.talk = "request";
  const loading = makeDiscussionNotice(article, "편집 요청을 불러오는 중…");
  try {
    const data = await api("/api/discussion-requests?id=" + id, {headers:requestHeaders(id)});
    if (requestId !== pageNavigationSequence) return;
    const item = data.requests[0];
    if (!item) throw new Error("편집 요청을 찾을 수 없습니다.");
    const title = item.page_title + " (편집 요청)";
    document.title = title + " - AonWiki";
    article.setAttribute("aria-label", title);
    const head = discussionHeading(item.page_title, title, "편집 요청");
    head.querySelector(".discussion-page-actions")?.remove();
    article.replaceChildren(head);
    const byline = addText(article, "h2", "");
    byline.className = "request-byline";
    requestActor(byline, item.requester);
    byline.append((item.requester ? "가 " : " · ") + discussionDate(item.created_at) + "에 요청");
    const field = (name, text) => {
      const row = addText(article, "div", "");
      row.className = "request-field";
      addText(row, "strong", name);
      row.append(" " + text);
      return row;
    };
    if (typeof item.proposed_content !== "string") {
      if (item.accepted) {
        renderRequestActions(article, item);
        return;
      }
      field("기준 판", "비공개");
      field("편집 요약", "비공개");
      const block = addText(article, "section", "");
      block.className = "request-action-block";
      addText(block, "h3", {pending:"검토 중인 편집 요청입니다.", accepted:"편집 요청이 승인되었습니다.", rejected:"편집 요청이 닫혔습니다."}[item.status]);
      if (item.reviewed_at) addText(block, "div", discussionDate(item.reviewed_at) + "에 처리됨").className = "request-note";
      addText(block, "div", "이 요청의 원문과 요약은 비공개입니다.").className = "request-note";
      addText(article, "a", "[토론 목록 보기]").href = discussionListUrl({pageTitle:item.page_title});
      return;
    }
    const base = field("기준 판", item.base ? revisionLabel(item.base) : discussionDate(item.base_updated_at));
    base.append(" ");
    requestDelta(base, item.delta);
    field("편집 요약", item.summary || "");
    renderRequestActions(article, item);
    if (confirmation) article.querySelector(".request-status").textContent = confirmation;
  } catch (error) {
    if (requestId === pageNavigationSequence) makeDiscussionNotice(article, error.message);
  } finally { loading.remove(); }
}
function talkIndex(parent) {
  const list = document.createElement("ul");
  list.className = "talk-index";
  list.hidden = true;
  parent.append(list);
  return list;
}
function appendTopicPreview(host, topic, index) {
  const section = document.createElement("section");
  section.id = "topic-" + topic.id;
  section.className = "talk-preview";
  const heading = addText(section, "h2", index + ". ");
  discussionLink(heading, topic);
  const excerpts = topic.posts || [];
  for (const post of [topic, ...excerpts]) {
    const number = post === topic ? 1 : post.number;
    if (post === excerpts[0] && number > 2) {
      const more = discussionLink(section, topic, "more...");
      more.className = "talk-more";
      more.setAttribute("aria-label", topic.title + " 전체 댓글 보기");
    }
    if (discussionEventType(post)) {
      section.append(discussionEventCard(post, number, topic.id, true));
      continue;
    }
    const card = document.createElement("article");
    card.className = "discussion-post-card";
    discussionPostHeader(card, post, number, topic.id, false, true);
    discussionText(card, post.body, "discussion-body", "토론:" + topic.title);
    section.append(card);
  }
  host.append(section);
  return section;
}
function talkFeed(host, params, requests, requestId, render, emptyText, limit = 40) {
  let offset = 0;
  const notice = makeDiscussionNotice(host, "불러오는 중…");
  notice.setAttribute("role","status");
  const more = addText(host, "button", "더 보기");
  more.type = "button";
  more.className = "discussion-load-more";
  more.hidden = true;
  async function load() {
    if (more.disabled) return;
    more.disabled = true;
    params.set("offset", offset);
    params.set("limit", limit);
    try {
      const data = await api((requests ? "/api/discussion-requests?" : "/api/discussions?") + params);
      if (requestId !== pageNavigationSequence) return;
      if (!requests && data.pageTitle && data.canCreate === false) {
        const form = $("discussion-create-form");
        if (form) {
          const warning = document.createElement("p");
          warning.append("이 문서에서 토론을 생성할 권한이 없습니다. ");
          aclLink(warning, data.pageTitle, "document", "create_thread", "ACL 확인");
          form.replaceWith(warning);
        }
      }
      const items = requests ? data.requests : data.discussions;
      notice.hidden = true;
      if (!offset && !items.length && emptyText) {
        notice.textContent = emptyText;
        notice.hidden = false;
      }
      for (const item of items) render(item, ++offset);
      more.hidden = !items.length || offset >= data.total;
      setAonIconLabel(more, "chevron-down", "더 보기");
    } catch (error) {
      if (requestId !== pageNavigationSequence) return;
      notice.hidden = more.hidden = false;
      notice.textContent = error.message;
      setAonIconLabel(more, "refresh-cw", "다시 시도");
    } finally { more.disabled = false; }
  }
  more.onclick = load;
  return load();
}
function discussionExtras(article, state, form) {
  const tools = document.createElement("div");
  tools.className = "talk-extra-tools";
  const toolbar = document.createElement("form");
  toolbar.className = "discussion-search-toolbar";
  toolbar.setAttribute("role", "search");
  toolbar.setAttribute("aria-label", "토론 검색");
  const search = document.createElement("input");
  search.type = "search";
  search.maxLength = 80;
  search.value = state.q;
  search.placeholder = "토론 제목 또는 본문";
  search.setAttribute("aria-label", "토론 검색어");
  const submit = addText(toolbar, "button", "검색");
  submit.type = "submit";
  submit.className = "discussion-search-submit";
  setAonIconLabel(submit, "search", "검색");
  toolbar.prepend(search);
  toolbar.id = "discussion-search";
  toolbar.hidden = !state.q;
  toolbar.onsubmit = event => {
    event.preventDefault();
    loadDiscussionList(true, state.pageTitle, {...state, q:search.value});
  };
  function tool(label, icon, target) {
    const toggle = addText(tools, "button", label);
    toggle.type = "button";
    toggle.className = "discussion-tool";
    setAonIconLabel(toggle, icon, label);
    toggle.setAttribute("aria-controls", target.id);
    toggle.setAttribute("aria-expanded", String(!target.hidden));
    toggle.onclick = () => {
      target.hidden = !target.hidden;
      toggle.setAttribute("aria-expanded", String(!target.hidden));
      if (!target.hidden) target.querySelector("input").focus();
    };
    return toggle;
  }
  tool("토론 검색", "search", toolbar);
  if (!state.pageTitle && form) {
    const create = tool("새 토론", "plus", form);
    form.querySelector(".discussion-form-actions .title-button").onclick = () => {
      create.setAttribute("aria-expanded", "false");
      create.focus();
    };
  }
  if (state.q || state.author) addText(tools, "a", "전체 목록").href = discussionListUrl({pageTitle:state.pageTitle});
  const admin = addText(tools, "a", "편집 요청 관리");
  admin.className = "discussion-admin-control";
  admin.href = "#/edit-requests";
  admin.hidden = !isWikiAdmin;
  article.append(tools, toolbar);
}
async function loadDiscussionList(pushRoute = true, pageTitle = "", filters = {}) {
  const q = String(filters.q || "").trim().slice(0, 80);
  const author = String(filters.author || "").trim().slice(0, 100);
  const status = filters.status === "all" || topicTabs.some(([key]) => key === filters.status) ? filters.status : "open";
  const state = {pageTitle, q, status, author};
  lastDiscussionListState = state;
  const requests = Object.hasOwn(requestLabels, status) || status === "oldRequests";
  const overview = pageTitle && status === "open" && !q && !author;
  const suffix = status === "closed" ? "닫힌 토론" : requests ? requestLabels[status] || "편집 요청" : "토론";
  const title = pageTitle ? pageTitle + " (" + suffix + ")" : author ? author + " (토론 기여 내역)" : "최근 토론";
  document.title = title + " - AonWiki";
  const requestId = prepareDiscussionView(discussionListUrl(state), pushRoute);
  const article = $("discussion-view");
  article.dataset.talk = pageTitle ? "page" : "recent";
  article.setAttribute("aria-label", title);
  article.append(discussionHeading(pageTitle, title, suffix));
  const params = new URLSearchParams({status: status === "oldest" ? "open" : status === "oldRequests" ? "pending" : status});
  if (status === "oldest" || status === "oldRequests") params.set("sort", "oldest");
  if (pageTitle) params.set("title", pageTitle);
  if (q) params.set("q", q);
  if (author) params.set("author", author);
  const section = document.createElement("section");
  section.className = "discussion-list-section";
  const list = document.createElement("div");
  list.className = "discussion-list";
  const pending = [];
  if (overview) {
    const edits = document.createElement("section");
    edits.className = "discussion-requests-section";
    addText(edits, "h2", "편집 요청");
    const entries = talkIndex(edits);
    pending.push(talkFeed(edits, new URLSearchParams({title:pageTitle, status:"pending"}), true, requestId,
      item => { entries.hidden = false; requestIndexLink(entries, item); }, ""));
    const closed = addText(edits, "a", "[닫힌 편집 요청 보기]");
    closed.href = discussionListUrl({pageTitle, status:"rejected"});
    closed.className = "discussion-switch";
    article.append(edits);
    addText(section, "h2", "토론");
  }
  if (!pageTitle && !author) {
    const tabs = activityTabs("토론 상태", topicTabs, status,
      key => discussionListUrl({status:key}), key => loadDiscussionList(true, "", {status:key}));
    section.append(tabs);
    requestAnimationFrame(() => {
      const selected = tabs.querySelector("[aria-current=page]");
      if (selected) tabs.scrollLeft = Math.max(0, selected.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - selected.offsetWidth) / 2);
    });
  }
  section.append(list);
  article.append(section);
  const empty = q ? "검색 결과가 없습니다." : requests ? "해당하는 편집 요청이 없습니다." : "해당하는 토론이 없습니다.";
  if (pageTitle) {
    const index = talkIndex(list);
    const previews = document.createElement("div");
    previews.className = "talk-previews";
    if (overview) {
      const closed = addText(section, "a", "[닫힌 토론 목록 보기]");
      closed.href = discussionListUrl({pageTitle, status:"closed"});
      closed.className = "discussion-switch";
      section.append(previews);
      params.set("preview","1");
    }
    pending.push(talkFeed(section, params, requests, requestId, (topic, position) => {
      index.hidden = false;
      if (requests) return requestIndexLink(index, topic);
      const row = document.createElement("li");
      index.append(row);
      if (overview) {
        const preview = appendTopicPreview(previews, topic, position);
        const jump = addText(row, "a", position + ". " + topic.title);
        jump.href = "#/discussion/" + topic.id;
        jump.onclick = event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          preview.scrollIntoView({block:"start"});
          preview.querySelector("h2 a").focus({preventScroll:true});
        };
      } else discussionLink(row, topic, position + ". " + topic.title);
    }, overview ? "" : empty, overview ? 10 : 40));
    if (!overview) {
      const back = addText(section, "a", "[토론 목록 보기]");
      back.href = discussionListUrl({pageTitle});
      back.className = "discussion-switch";
    }
  } else {
    let rows;
    pending.push(talkFeed(section, params, requests, requestId, item => {
      if (!rows) rows = activityTable(list, "topic-table", "토론 목록", [
        ["제목", "activity-name"], ["수정자", "activity-author"], ["시간", "activity-time"]
      ]);
      appendTopic(rows, item, requests);
    }, empty));
  }
  const form = overview || (!pageTitle && !requests) ? buildDiscussionCreateForm(pageTitle) : null;
  if (!requests && (form || q || author)) {
    if (form) form.id = "discussion-create-form";
    discussionExtras(article, state, form);
    if (form) article.append(form);
  }
  await Promise.all(pending);
}
function focusDiscussionPost(card) {
  if (!card) return;
  for (const selected of $("discussion-view").querySelectorAll(".discussion-selected")) selected.classList.remove("discussion-selected");
  card.classList.add("discussion-selected");
  card.scrollIntoView({block: "start"});
  card.querySelector(".discussion-post-number")?.focus({preventScroll: true});
}
function talkDropdown(host, label, icon) {
  const wrap = document.createElement("div");
  wrap.className = "talk-dropdown";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "talk-menu-toggle";
  toggle.append(createAonUiIcon(icon));
  toggle.title = label;
  toggle.setAttribute("aria-label", label);
  toggle.setAttribute("aria-expanded","false");
  toggle.setAttribute("aria-haspopup","menu");
  wrap.append(toggle);
  host.append(wrap);
  return talkMenu(wrap, toggle);
}
function discussionEventType(post) {
  return post.status_event || post.event_type || "";
}
function discussionEventCard(post, number, topicId, excerpt = false) {
  const card = document.createElement("article");
  card.className = "discussion-post-card discussion-status-event";
  card.dataset.statusEvent = discussionEventType(post);
  discussionPostHeader(card, post, number, topicId, false, excerpt);
  const body = addText(card, "div", "");
  body.className = "discussion-body";
  // Management entries never render user-supplied titles as wiki markup.
  if (post.status_event) {
    body.append("스레드 상태를 ");
    addText(body, "strong", post.status_event);
    body.append(post.status_event === "open" ? "으로 변경" : "로 변경");
  } else {
    body.textContent = post.body;
  }
  return card;
}
function pinnedDiscussionSummary(article, topic, posts) {
  const index = posts.findIndex(post => Number(post.is_pinned) && !Number(post.is_hidden) && !Number(post.is_deleted) && !discussionEventType(post));
  if (index < 0) return;
  const number = index + 2;
  const summary = document.createElement("aside");
  summary.className = "talk-pinned-summary";
  addText(summary, "strong", "고정 댓글");
  const link = addText(summary, "a", "#" + number + " " + posts[index].body);
  link.href = "#/discussion/" + topic.id + "?post=" + number;
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.replaceState(history.state, "", link.href);
    focusDiscussionPost($("post-" + number));
  };
  article.querySelector(".discussion-original").before(summary);
}
// Own writes already refresh and link to the result. Do not let an earlier
// watch response race that navigation. A failed or no-op write resumes here.
async function writeDiscussion(path, options) {
  const watcher = activeThreadWatch;
  watcher?.pause();
  try { return await api(path, options); }
  finally { watcher?.resume(); }
}
async function reloadThreadChange(topic, requestId, result, fallback = 0) {
  if (requestId !== pageNavigationSequence) return;
  const draft = $("discussion-reply-form")?.querySelector("textarea")?.value;
  const author = loggedInName;
  await loadDiscussionDetail(topic.id, false, fallback, result.eventId);
  const textarea = $("discussion-reply-form")?.querySelector("textarea");
  if (draft && author === loggedInName && textarea && !textarea.value &&
      location.hash.split("?")[0] === "#/discussion/" + topic.id) {
    textarea.value = draft;
    textarea.dispatchEvent(new Event("input", {bubbles:true}));
  }
}
function showThreadChange(article, topic, action, requestId) {
  const move = action === "move";
  const field = move ? "pageTitle" : "title";
  const form = document.createElement("form");
  form.className = "thread-change-form";
  const label = addText(form, "label", move ? "이동할 공개 문서 이름" : "새 토론 제목");
  label.htmlFor = "thread-change-input";
  const input = document.createElement("input");
  input.id = label.htmlFor;
  input.name = field;
  input.required = true;
  input.minLength = move ? 1 : 2;
  input.maxLength = 120;
  input.value = move ? topic.page_title || "" : topic.title;
  form.append(input);
  const submit = addText(form, "button", move ? "이동" : "변경");
  submit.id = "thread-change-submit";
  submit.type = "submit";
  const cancel = makeHistoryButton("취소", () => {
    form.remove();
    article.querySelector(".talk-thread-tools .talk-menu-toggle").focus();
  }, "x");
  form.append(cancel);
  const status = addText(form, "span", "");
  status.setAttribute("role", "status");
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const value = input.value.trim();
    if (value.length < input.minLength) {
      status.textContent = move ? "문서 이름을 입력하세요." : "토론 제목을 두 글자 이상 입력하세요.";
      input.focus();
      return;
    }
    submit.disabled = cancel.disabled = input.disabled = true;
    status.textContent = "변경 중…";
    try {
      const result = await writeDiscussion("/api/discussion", {method:"PATCH", body:JSON.stringify({id:topic.id, action, [field]:value})});
      if (!result.eventId) { form.remove(); return; }
      await reloadThreadChange(topic, requestId, result);
    } catch (error) {
      status.textContent = error.message;
      submit.disabled = cancel.disabled = input.disabled = false;
    }
  };
  article.querySelector(".thread-change-form")?.remove();
  article.querySelector(".talk-subhead").after(form);
  input.focus();
  input.select();
}
function addPostModeration(menu, post, number, topic, requestId) {
  function option(action, label, icon) {
    const button = makeHistoryButton(label, async () => {
      if (button.disabled) return;
      button.disabled = true;
      try {
        const result = await writeDiscussion("/api/discussion/post", {method:"PATCH", body:JSON.stringify({id:post.id, action})});
        await reloadThreadChange(topic, requestId, result, number);
      } catch (error) {
        button.disabled = false;
        alert(error.message);
      }
    }, icon);
    button.setAttribute("role", "menuitem");
    menu.append(button);
  }
  if (Number(post.is_hidden)) {
    option("restore", "숨김 해제", "eye");
    return;
  }
  option("hide", "숨기기", "eye-off");
  if (Number(post.is_pinned)) option("unpin", "고정 해제", "arrow-down-to-line");
  else option("pin", "고정", "arrow-up-to-line");
}
function discussionPostHeader(card, post, number, topicId, starter, excerpt = false) {
  const header = document.createElement("div");
  header.className = "discussion-post-header";
  const anchor = addText(header, topicId ? "a" : "span", "#" + number);
  anchor.className = "discussion-post-number";
  if (topicId) {
    anchor.href = "#/discussion/" + topicId + "?post=" + number;
    anchor.setAttribute("aria-label", number + (discussionEventType(post) ? "번 토론 변경 기록 바로가기" : "번 의견 바로가기"));
  }
  if (!excerpt && topicId) {
    card.id = "post-" + number;
    anchor.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.replaceState(history.state, "", anchor.href);
      focusDiscussionPost(card);
    };
  }
  if (topicId) talkAuthorLink(header, post.author, post.is_admin);
  else addText(header, "span", post.author).className = "discussion-author";
  if (starter) {
    card.classList.add("discussion-starter");
    header.title = "발제자";
  }
  const meta = document.createElement("span");
  meta.className = "talk-meta";
  header.append(meta);
  const time = addText(meta, "time", discussionDate(post.created_at));
  time.dateTime = post.created_at || "";
  if (post.edited_at) time.title = "수정됨 · " + discussionDate(post.edited_at);
  card.append(header);
  if (excerpt || Number(post.is_deleted) || !topicId || discussionEventType(post) || (Number(post.is_hidden) && !isWikiAdmin)) return;
  const menu = talkDropdown(meta, "#" + number + " 댓글 메뉴", "chevron-down");
  if (Number(post.is_hidden)) return menu;
  const source = addText(menu, "button", "원문 보기");
  source.type = "button";
  source.setAttribute("role", "menuitem");
  source.onclick = () => {
    const body = card.querySelector(":scope > .discussion-body:not(.talk-raw)");
    if (!body) return;
    const raw = card.querySelector(":scope > .talk-raw");
    body.hidden = !body.hidden;
    if (raw) raw.remove();
    else {
      const text = document.createElement("pre");
      text.className = "discussion-body talk-raw";
      text.textContent = post.body;
      body.after(text);
    }
    source.textContent = body.hidden ? "본문 보기" : "원문 보기";
  };
  return menu;
}
function talkThreadBar(article, topic, count, host) {
  const bar = document.createElement("div");
  bar.className = "talk-subhead";
  addText(bar, "h2", topic.title).className = "discussion-topic-heading";
  const tools = document.createElement("div");
  tools.className = "talk-thread-tools";
  const state = addText(tools, "span", {open:"열림", paused:"중지", closed:"닫힘"}[topic.status]);
  state.className = "discussion-state";
  state.dataset.status = topic.status;
  state.title = "댓글 " + count + "개";
  const statusIcon = {open: "talk-open", paused: "talk-paused", closed: "talk-closed"}[topic.status];
  state.prepend(createAonUiIcon(statusIcon));
  const menu = talkDropdown(tools, "토론 메뉴", "talk-menu");
  const label = document.createElement("label");
  const hidden = document.createElement("input");
  hidden.type = "checkbox";
  label.append(hidden, "숨겨진 댓글 보이지 않기");
  menu.append(label);
  const sync = () => {
    for (const post of article.querySelectorAll(".talk-deleted, .talk-hidden")) post.hidden = hidden.checked;
  };
  hidden.onchange = sync;
  const stateList = history.state?.discussionList;
  if (topic.page_title) talkMenuLink(menu, "토론 목록", discussionListUrl({pageTitle:topic.page_title}), "talk-list");
  talkMenuLink(menu, "최근 토론", discussionListUrl(stateList && !stateList.pageTitle ? stateList : {}), "messages-square");
  if (topic.page_title) talkMenuLink(menu, "역사", historyRoute(topic.page_title), "history");
  if (topic.status === "open" && topic.canReply !== false) {
    const reply = makeHistoryButton("댓글 달기", () => {
      $("discussion-reply-form")?.querySelector(".discussion-input-tabs button")?.click();
    }, "talk-reply");
    reply.setAttribute("role", "menuitem");
    menu.append(reply);
  }
  bar.append(tools);
  host.append(bar);
  return menu;
}
function discussionQuote(post, number) {
  const quote = document.createElement("button");
  quote.type = "button";
  quote.className = "text-action";
  setAonIconLabel(quote, "quote", "인용");
  quote.addEventListener("click", () => {
    const form = $("discussion-reply-form");
    const textarea = form?.querySelector("textarea");
    if (!textarea) return;
    const status = form.querySelector(".discussion-form-status");
    form.querySelector(".discussion-input-tabs button")?.click();
    const quoted = String(post.body || "").split(/\r?\n/).map(line => "> " + line).join("\n");
    const heading = "> #" + number + " " + String(post.author || "사용자") + "님의 의견\n";
    const prefix = textarea.selectionStart ? "\n\n" : "";
    const addition = prefix + heading + quoted + "\n\n";
    if (textarea.value.length + addition.length > textarea.maxLength) {
      status.textContent = "인용할 내용이 답글의 글자 수 제한을 초과합니다.";
    } else {
      status.textContent = "";
      textarea.setRangeText(addition, textarea.selectionStart, textarea.selectionStart, "end");
      textarea.dispatchEvent(new Event("input", {bubbles:true}));
    }
    textarea.focus();
    form.scrollIntoView({block:"nearest"});
  });
  return quote;
}
function threadBody(card, body, title, live, previous) {
  // Closing a busy thread changes actions, not its markup. Reuse the rendered
  // body instead of sending a render request for every unchanged comment.
  const rendered = previous?.querySelector(":scope > .discussion-wiki-content");
  if (rendered) {
    rendered.hidden = false;
    card.append(rendered);
  } else discussionText(card, body, "discussion-body", title, live);
}
function buildDiscussionPostCard(post,index,docTitle,topic,live=false,previous=null){
 if (discussionEventType(post)) return discussionEventCard(post, index + 2, topic.id);
 const requestId=pageNavigationSequence;
 const card=document.createElement("article");card.className="discussion-post-card";
 const actions = discussionPostHeader(card, post, index + 2, topic.id, topic.author === post.author);
 if(Number(post.is_deleted)){
  card.classList.add("talk-deleted");
  addText(card,"p","삭제된 답글입니다.").className="discussion-body is-deleted";
  return card;
 }
 if (isWikiAdmin) addPostModeration(actions, post, index + 2, topic, requestId);
 if (Number(post.is_hidden)) {
   card.classList.add("talk-hidden");
   const body = addText(card, "div", "숨겨진 댓글입니다.");
   body.className = "discussion-body is-deleted";
   if (isWikiAdmin) {
     const details = document.createElement("details");
     addText(details, "summary", "숨긴 원문 보기");
     addText(details, "div", post.body).className = "discussion-raw";
     body.append(details);
   }
   return card;
 }
 if (Number(post.is_pinned)) card.classList.add("talk-pinned");
 threadBody(card, post.body, docTitle, live, previous);
 if(topic.status==="open" && topic.canReply !== false)actions.append(discussionQuote(post,index+2));
 if(isWikiAdmin||(loggedInName && loggedInName===post.author && topic.canReply !== false)){
  const edit=document.createElement("button");edit.type="button";edit.className="text-action";
  setAonIconLabel(edit,"pencil-line","수정");
  const age = Date.now() - Date.parse(post.created_at);
  edit.hidden = !isWikiAdmin && !(age >= 0 && age <= 30*60*1000);
  edit.addEventListener("click",()=>{
   const existing=card.querySelector(".discussion-inline-edit-form");
   if(existing){existing.remove();return}
   const editorForm=buildDiscussionBodyEditForm({
    heading:"답글 수정",number:index+2,value:post.body,maxLength:6000,rows:5,
    onSave:async nextBody=>{
     await writeDiscussion("/api/discussion/post",{method:"PATCH",body:JSON.stringify({id:post.id,body:nextBody})});
     if(requestId===pageNavigationSequence)await reloadThreadChange(topic,requestId,{},index+2);
    }
   });
   card.append(editorForm);
   editorForm.querySelector("textarea")?.focus();
  });
  const remove=document.createElement("button");remove.type="button";remove.className="text-action danger-text";
  setAonIconLabel(remove,"trash-2","삭제");
  remove.addEventListener("click",async()=>{
    if(!confirm("이 답글을 삭제할까요?"))return;
    try{
      await writeDiscussion("/api/discussion/post?id="+post.id,{method:"DELETE"});
      if(requestId===pageNavigationSequence)await reloadThreadChange(topic,requestId,{},index+2);
    }catch(error){alert(error.message)}
  });
  actions.append(edit,remove);
 }
 for (const control of actions.children) control.setAttribute("role", "menuitem");
 return card;
}
// Reuse the initial snapshot's revision so a write between reading and
// subscribing also wakes this tab. Only the regular, ACL-checked read has text.
async function readDiscussion(id, requestId, signal) {
  const path = "/api/discussion?id=" + id + (signal ? "&live=1" : "");
  const options = signal ? {background:true, signal} : {};
  for (let attempt = 0; attempt < 3; attempt++) {
    const data = await api(path, options);
    const posts = data.posts;
    let next = data.nextOffset;
    while (next != null) {
      if (requestId !== pageNavigationSequence || signal?.aborted) return;
      if (!Number.isSafeInteger(next) || next <= 0 || next !== posts.length) throw new Error("댓글 순서를 확인할 수 없습니다.");
      const chunk = await api(path + "&offset=" + next, options);
      if (chunk.liveVersion !== data.liveVersion || chunk.discussion.updated_at !== data.discussion.updated_at) break;
      if (!chunk.posts?.length) throw new Error("댓글 순서를 확인할 수 없습니다.");
      posts.push(...chunk.posts);
      next = chunk.nextOffset;
    }
    if (next == null) return data;
  }
  throw new Error("토론이 변경되었습니다. 잠시 후 다시 시도해 주세요.");
}

let activeThreadWatch = null;
function watchDiscussion(view) {
  if (!view.data.liveVersion) return;
  const {id, requestId} = view;
  let timer, controller, failures = 0;
  function current() {
    return activeThreadWatch === watcher && requestId === pageNavigationSequence;
  }
  function pause() {
    clearTimeout(timer);
    controller?.abort();
    controller = null;
  }
  function resume() {
    if (!current() || controller || document.hidden || memberReturn || !navigator.onLine) return;
    clearTimeout(timer);
    timer = setTimeout(listen, Math.max(0, d1ReadResumeAt - Date.now()));
  }
  async function listen() {
    if (!current() || document.hidden || memberReturn || !navigator.onLine) return;
    if (pauseBackgroundReads()) return resume();
    const connection = controller = new AbortController();
    const {signal} = connection;
    const alive = () => current() && controller === connection;
    const deadline = setTimeout(() => connection.abort(), 35000);
    try {
      const path = "/api/discussion?id=" + id + "&watch=" + encodeURIComponent(view.data.liveVersion);
      const reply = await api(path, {background:true, signal});
      if (!alive()) return;
      if (typeof reply.changed !== "boolean") throw new Error("토론 갱신 응답 오류");
      if (reply.changed) {
        const data = await readDiscussion(id, requestId, signal);
        if (!alive() || !data) return;
        renderDiscussionThread(view, data);
      }
      failures = 0;
    } catch (error) {
      if (!alive()) return;
      if ([401, 403, 404].includes(error.status) || ["READ_DENIED", "BLOCKED"].includes(error.code)) {
        activeThreadWatch = null;
        showThreadError(view, error);
        return;
      }
      failures = Math.max(failures + 1, [429, 503].includes(error.status) ? 4 : 1);
    } finally {
      clearTimeout(deadline);
      if (alive()) {
        controller = null;
        const retry = failures ? Math.min(30000, 1000 * 2 ** (failures - 1)) : 0;
        timer = setTimeout(listen, Math.max(retry, d1ReadResumeAt - Date.now()));
      }
    }
  }
  const watcher = activeThreadWatch = {pause, resume};
  resume();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) activeThreadWatch?.pause();
  else activeThreadWatch?.resume();
});
for (const event of ["offline", "pagehide"]) window.addEventListener(event, () => activeThreadWatch?.pause());
for (const event of ["online", "pageshow"]) window.addEventListener(event, () => activeThreadWatch?.resume());

function showThreadError({article, id}, error, postNumber = 0) {
  article.replaceChildren();
  makeDiscussionNotice(article, error.message);
  const retry = addText(article, "button", "");
  retry.type = "button";
  retry.className = "discussion-load-more";
  setAonIconLabel(retry, "history", "다시 시도");
  retry.onclick = () => loadDiscussionDetail(id, false, postNumber);
  addText(article, "a", "최근 토론").href = "#/discussions";
}

async function loadDiscussionDetail(id,pushRoute=true,postNumber=0,newPostId=0){
 id=Number(id);if(!Number.isSafeInteger(id)||id<1){loadDiscussionList(pushRoute);return}
 const fromList = pushRoute && location.hash.startsWith("#/discussions");
 const requestId=prepareDiscussionView("#/discussion/"+id,pushRoute);
 if(fromList)history.replaceState({discussionList:lastDiscussionListState},"");
 document.title="토론 #"+id+" - AonWiki";
 const article=$("discussion-view");
 article.dataset.talk = "thread";
 const loading=addText(article,"p","토론 내용을 불러오는 중입니다…");loading.className="discussion-loading";loading.setAttribute("role","status");
 const view = {id, requestId, article};
 try {
  const [data] = await Promise.all([readDiscussion(id, requestId), !identityResolved ? initialIdentity : null]);
  if (requestId !== pageNavigationSequence || !data) return;
  renderDiscussionThread(view, data);
  watchDiscussion(view);
  const posts = data.posts;
  if(newPostId){
   const index=posts.findIndex(post=>post.id===newPostId);
   if(index>=0){
    postNumber=index+2;
    history.replaceState(history.state,"","#/discussion/"+id+"?post="+postNumber);
   }
  }
  if (Number.isSafeInteger(postNumber) && postNumber > 0) requestAnimationFrame(() => {
    if (requestId === pageNavigationSequence) focusDiscussionPost($("post-" + postNumber));
  });
 } catch (error) {
   if (requestId === pageNavigationSequence) showThreadError(view, error, postNumber);
 }
}

function renderThreadHeading(view, topic, docTitle, live) {
  const {article, id, requestId} = view;
  const header = document.createDocumentFragment();
  document.title = topic.title + " (토론) - AonWiki";
  article.setAttribute("aria-label", topic.title);
  const head = discussionHeading(topic.page_title, "토론");
  head.classList.add("thread-heading");
  header.append(head);
  const controls = talkThreadBar(article, topic, topic.reply_count, header);
  const original = document.createElement("section");
  original.className = "discussion-original";
  const originalMenu = discussionPostHeader(original, topic, 1, id, true);
  const prior = view.data?.discussion;
  const sameBody = prior?.title === topic.title && prior?.body === topic.body;
  threadBody(original, topic.body, docTitle, live, sameBody ? article.querySelector(".discussion-original") : null);
  header.append(original);
  if (topic.status === "open" && topic.canReply !== false) originalMenu.append(discussionQuote(topic, 1));
  if (isWikiAdmin || (loggedInName && loggedInName === topic.author && topic.status !== "paused" && topic.canManageThread !== false)) {
   const editTopic=document.createElement("button");editTopic.type="button";editTopic.className="title-button";
   setAonIconLabel(editTopic,"pencil-line","토론 수정");
   editTopic.hidden=!isWikiAdmin && topic.status!=="open";
   editTopic.addEventListener("click",()=>{
    const existing=article.querySelector(".discussion-inline-edit-form.topic-edit-form");
    if(existing){existing.remove();return}
    const editorForm=buildDiscussionBodyEditForm({
     heading:"토론 원문 수정",titleValue:topic.title,value:topic.body,maxLength:10000,rows:7,
     onSave:async(nextBody,nextTitle)=>{
      const result = await writeDiscussion("/api/discussion",{method:"PATCH",body:JSON.stringify({id:topic.id,action:"edit",title:nextTitle,body:nextBody})});
      await reloadThreadChange(topic, requestId, result);
     }
    });
    editorForm.classList.add("topic-edit-form");
    original.after(editorForm);
    editorForm.querySelector("textarea")?.focus();
   });
   originalMenu.append(editTopic);
   if (isWikiAdmin || topic.status === "open") {
     controls.append(makeHistoryButton("토론 제목 변경", () => showThreadChange(article, topic, "rename", requestId), "pencil-line"));
   }
   if (isWikiAdmin) controls.append(makeHistoryButton("토론 이동", () => showThreadChange(article, topic, "move", requestId), "doc-move"));
   function statusAction(action, label, icon) {
     const control = makeHistoryButton(label, async () => {
       if (control.disabled) return;
       control.disabled = true;
       try {
         const result = await writeDiscussion("/api/discussion", {method:"PATCH", body:JSON.stringify({id:topic.id,action})});
         await reloadThreadChange(topic, requestId, result);
       } catch (error) {
         control.disabled = false;
         alert(error.message);
       }
     }, icon);
     controls.append(control);
   }
   if (topic.status !== "open") statusAction("reopen", "토론 다시 열기", "talk-resume");
   if (isWikiAdmin && topic.status === "open") statusAction("pause", "토론 중지", "talk-paused");
   if (topic.status !== "closed") statusAction("close", "토론 종료", "talk-closed");
   if(isWikiAdmin||Number(topic.reply_count)===0){
    const remove=document.createElement("button");remove.type="button";remove.className="title-button danger-button";
    setAonIconLabel(remove,"trash-2","토론 삭제");
    remove.addEventListener("click",async()=>{
     if(!confirm("토론을 삭제할까요? 삭제한 토론은 목록에서 숨겨집니다."))return;
     try{await writeDiscussion("/api/discussions?id="+topic.id,{method:"DELETE"});if(requestId===pageNavigationSequence)loadDiscussionList(true,topic.page_title||"")}
     catch(error){alert(error.message)}
    });
    controls.append(remove);
   }
  }
  for (const menu of [originalMenu, controls]) {
    for (const control of menu.querySelectorAll("button")) control.setAttribute("role","menuitem");
  }
  const selected = article.querySelector(".discussion-original")?.classList.contains("discussion-selected");
  if (selected) original.classList.add("discussion-selected");
  for (const child of article.querySelectorAll(":scope > :is(.thread-heading, .talk-subhead, .discussion-original)")) child.remove();
  article.prepend(header);
}

function renderDiscussionThread(view, data) {
  const {article, id, data:previous} = view;
  const {discussion:topic, posts} = data;
  const prior = previous?.discussion;
  const docTitle = "토론:" + String(topic.title || topic.page_title || id);
  const live = Boolean(previous);
  const viewer = [loggedInName, isWikiAdmin].join(":");
  const contextChanged = viewer !== view.viewer || ["title", "status", "author", "canReply"].some(key => prior?.[key] !== topic[key]);
  const hideSelector = ".talk-thread-tools input[type=checkbox]";
  const hide = article.querySelector(hideSelector)?.checked || false;
  if (!live) {
    article.replaceChildren();
    const section = document.createElement("section");
    section.className = "discussion-replies";
    section.setAttribute("aria-label", "답글");
    view.list = document.createElement("div");
    view.list.className = "discussion-post-list";
    view.list.setAttribute("aria-live", "polite");
    section.append(view.list);
    article.append(section);
    view.syncReply = createThreadReply(view);
  }
  view.docTitle = docTitle;
  view.viewer = viewer;
  if (contextChanged || ["body", "page_title", "canManageThread", "is_admin"].some(key => prior?.[key] !== topic[key])
      || Boolean(prior?.reply_count) !== Boolean(topic.reply_count)) {
    renderThreadHeading(view, topic, docTitle, live);
    article.querySelector(hideSelector).checked = hide;
  }
  article.querySelector(".discussion-state").title = "댓글 " + topic.reply_count + "개";
  const pin = posts.find(post => Number(post.is_pinned));
  if (!live || JSON.stringify(pin) !== JSON.stringify(view.pin)) {
    article.querySelector(".talk-pinned-summary")?.remove();
    pinnedDiscussionSummary(article, topic, posts);
    view.pin = pin;
  } else if (pin) {
    const summary = article.querySelector(".talk-pinned-summary");
    const original = article.querySelector(".discussion-original");
    if (summary && summary.nextElementSibling !== original) original.before(summary);
  }
  // Retain untouched cards, open menus, selection, and the mounted IME/preview.
  const list = view.list;
  posts.forEach((post, i) => {
    const old = list.children[i];
    if (old && !contextChanged && JSON.stringify(previous.posts[i]) === JSON.stringify(post)) return;
    const prev = previous?.posts[i];
    const reuse = prev && prev.id === post.id && prev.body === post.body && prior.title === topic.title;
    const card = buildDiscussionPostCard(post, i, docTitle, topic, live, reuse ? old : null);
    if (hide && card.matches(".talk-deleted, .talk-hidden")) card.hidden = true;
    if (old) {
      if (old.classList.contains("discussion-selected")) card.classList.add("discussion-selected");
      old.replaceWith(card);
    } else list.append(card);
  });
  while (list.childElementCount > posts.length) list.lastElementChild.remove();
  view.syncReply(topic, posts.length + 2);
  view.data = data;
}

function createThreadReply(view) {
  const {article, id, requestId} = view;
  const form = document.createElement("form");
  form.className = "discussion-reply-form";
  form.id = "discussion-reply-form";
  addText(form, "h2", "댓글 달기").className = "discussion-form-heading";
  const editor = createDiscussionSyntaxEditor({required:true, maxLength:6000, rows:5});
  const {textarea} = editor;
  textarea.setAttribute("aria-label", "답글 내용");
  const footer = document.createElement("div");
  footer.className = "discussion-form-actions";
  form.append(editor.wrap);
  const {submit, status} = discussionSubmit(form, editor, footer, "전송", () => view.docTitle);
  let sending = false;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled || sending) return;
    sending = submit.disabled = true;
    status.textContent = "답글을 등록하고 있습니다…";
    try {
      const result = await writeDiscussion("/api/discussion/reply", {method:"POST", body:JSON.stringify({id, body:textarea.value})});
      if (requestId === pageNavigationSequence) await loadDiscussionDetail(id, false, 0, result.id);
    } catch (error) {
      status.textContent = error.message;
      sending = false;
      submit.disabled = textarea.disabled;
    }
  });
  article.append(form);
  return (topic, number) => {
    form.dataset.number = number;
    const previewNumber = form.querySelector(".discussion-preview .discussion-post-number");
    if (previewNumber) previewNumber.textContent = "#" + number;
    const reason = topic.status === "paused" ? "중지된 토론입니다." : topic.status === "closed" ? "닫힌 토론입니다."
      : topic.canReply === false ? "이 토론에 댓글을 작성할 권한이 없습니다." : "";
    if (reason || textarea.disabled) status.textContent = reason;
    textarea.disabled = Boolean(reason);
    submit.disabled = sending || textarea.disabled;
    form.querySelector(".discussion-input-tabs button:last-child").disabled = textarea.disabled;
    form.classList.toggle("is-closed", textarea.disabled);
  };
}
function appendRailTime(row, value) {
  const date = new Date(value || "");
  if (!Number.isFinite(date.getTime())) return;
  const formatted = discussionDate(value);
  const time = addText(row, "time", formatted.slice(11,16));
  time.dateTime = date.toISOString();
  time.title = formatted;
}
const railInterval = 5000;
const railSnapshots = new WeakMap();
let railNextReadAt = 0;
let railDeferred = false;
let railTimer = null;
let railController = null;
function scheduleRailRefresh() {
  clearTimeout(railTimer);
  if (document.hidden || railController) return;
  const delay = Math.min(2147483647, Math.max(0, Math.max(railNextReadAt, d1ReadResumeAt) - Date.now()));
  railTimer = setTimeout(() => loadGlobalRail(), delay);
}
document.addEventListener("visibilitychange", () => {
  // The existing visibility handler reloads deferred feeds on return.
  if (document.hidden && (railTimer !== null || railController)) {
    clearTimeout(railTimer);
    railDeferred = true;
    railController?.abort();
  }
});
async function loadGlobalRail(force = true) {
  if (!force && Date.now() < railNextReadAt) return;
  if (pauseBackgroundReads()) {
    railDeferred = true;
    scheduleRailRefresh();
    return;
  }
  if (railController) {
    // Coalesce writes during a pending read into one fresh request.
    railNextReadAt = 0;
    return;
  }
  clearTimeout(railTimer);
  railDeferred = false;
  railNextReadAt = Date.now() + railInterval;
  const controller = new AbortController();
  railController = controller;
  const timeout = setTimeout(() => controller.abort(), 15000);
  async function updateFeed(host, isTalk) {
    if (!host) return;
    const count = isTalk ? 6 : 15;
    try {
      const data = await api(isTalk ? "/api/discussions?limit=6&rail=1" : "/api/recent?rail=1", {background:true, signal:controller.signal});
      if (controller.signal.aborted || !railNextReadAt) return;
      const items = isTalk ? data.discussions : data.changes;
      const snapshot = JSON.stringify(items || []);
      if (railSnapshots.get(host) === snapshot) return;
      const rows = document.createDocumentFragment();
      const shown = new Set();
      for (const item of items || []) {
        const key = isTalk ? item.id : item.title;
        if (!key || !item.title || shown.has(key)) continue;
        shown.add(key);
        const li = document.createElement("li");
        const link = addText(li, "a", item.title);
        link.title = item.title;
        link.href = isTalk ? "#/discussion/" + item.id : routeFor(item.title);
        link.addEventListener("click", event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (isTalk) loadDiscussionDetail(item.id, true);
          else openPage(item.title);
        });
        appendRailTime(li, isTalk ? item.last_post_at || item.updated_at || item.created_at : item.created_at);
        rows.append(li);
        if (shown.size === count) break;
      }
      if (!shown.size) addText(rows, "li", isTalk ? "아직 토론이 없습니다." : "아직 변경 기록이 없습니다.").className = "rail-muted";
      host.replaceChildren(rows);
      railSnapshots.set(host, snapshot);
    } catch (error) {
      if (document.hidden || !railNextReadAt) return;
      if (error.code === "D1_READ_LIMIT") railDeferred = true;
      if (railSnapshots.has(host) && error.code !== "READ_DENIED" && ![401,403].includes(error.status)) return;
      railSnapshots.delete(host);
      host.replaceChildren();
      addText(host, "li", "목록을 불러오지 못했습니다.").className = "rail-muted";
    }
  }
  try {
    await Promise.all([updateFeed($("rail-recent-pages"), false), updateFeed($("rail-recent-discussions"), true)]);
  } finally {
    clearTimeout(timeout);
    railController = null;
    scheduleRailRefresh();
  }
}

const SPECIAL_PAGE_CONFIG = {
  missing: {title:"작성이 필요한 문서", description:"다른 문서에서 링크한 문서 중 아직 작성되지 않은 문서입니다.", filter:true},
  orphan: {title:"고립된 문서", filter:true},
  "orphan-categories": {title:"고립된 분류", description:"분류:분류에서 하위 분류를 따라갈 수 없는 분류입니다.", namespace:"분류"},
  uncategorized: {title:"분류가 되지 않은 문서", description:"분류가 없는 문서입니다. 편집할 때 본문에 [[분류:분류명]]을 추가하면 이 목록에서 빠집니다.", filter:true},
  old: {title:"편집된 지 오래된 문서"},
  short: {title:"내용이 짧은 문서"},
  long: {title:"내용이 긴 문서"},
  blocked: {title:"차단 내역"},
  random: {title:"RandomPage", filter:true},
  license: {title:"라이선스"},
  upload: {title:"파일 올리기"}
};
function specialPager(article, data, navigate) {
  const pager = document.createElement("nav");
  pager.className = "special-pager";
  pager.setAttribute("aria-label", "목록 페이지");
  for (const step of [-1, 1]) {
    const button = addText(pager, "button", step < 0 ? "이전" : "다음");
    button.type = "button";
    if (step < 0) button.prepend(createAonUiIcon("chevron-left"));
    else button.append(createAonUiIcon("chevron-right"));
    button.disabled = step < 0 ? data.page <= 1 : data.page * data.limit >= data.total;
    button.onclick = () => navigate(data.page + step);
  }
  article.append(pager);
}
function blockSelect(host, label, name, choices, selected) {
  const box = addText(host, "span", "");
  box.className = "block-select";
  const select = addText(box, "select", "");
  select.name = name;
  select.setAttribute("aria-label", label);
  for (const [value, caption] of choices) select.add(new Option(caption, value, value === selected, value === selected));
  box.append(createAonUiIcon("angle-down"));
  return select;
}
function blockDuration(seconds) {
  if (seconds === null) return "무기한";
  const units = [[31536000, "년"], [604800, "주"], [86400, "일"], [3600, "시간"], [60, "분"], [1, "초"]];
  const [size, unit] = units.find(([size]) => seconds % size === 0) || [1, "초"];
  return (seconds / size).toLocaleString("ko-KR") + unit;
}
function blockGroupName(group) {
  return group && group !== "blocked" ? aclGroupLabels[group] : "전체 차단";
}
function blockGroupRequiresIp(group) {
  return group === "loginRequired" || group === "warp";
}
function buildBlockForm(host, trigger, item, refresh) {
  const release = Boolean(item);
  const action = release ? blockGroupName(item.aclGroup) + " 해제" : "차단";
  const form = addText(host, "form", "");
  form.className = "block-admin";
  form.hidden = true;
  form.id = release ? "block-release-" + item.id : "block-create";
  form.setAttribute("aria-label", action);
  trigger.setAttribute("aria-controls", form.id);
  trigger.setAttribute("aria-expanded", "false");
  let aclGroup, type, target, amount, unit, updateGroup;
  const duration = () => unit.value ? amount.valueAsNumber * Number(unit.value) : null;
  if (release) {
    addText(form, "strong", item.target + " · " + action);
  } else {
    const groupRow = addText(form, "div", "");
    groupRow.className = "block-group";
    addText(groupRow, "label", "ACL 그룹").htmlFor = "block-acl-group";
    aclGroup = blockSelect(groupRow, "ACL 그룹", "aclGroup",
      Object.keys(aclGroupLabels).map(key => [key, blockGroupName(key)]), "blocked");
    aclGroup.id = "block-acl-group";
    const hint = addText(groupRow, "small", "");
    hint.id = "block-group-help";
    hint.setAttribute("aria-live", "polite");
    aclGroup.setAttribute("aria-describedby", hint.id);
    const descriptions = {
      blocked: "‘" + aclGroupLabels.blocked + "’ 그룹에 등록해 편집·토론·편집 요청 등 기여 전반을 제한합니다.",
      warning: "기본 ACL에서 편집, 토론 생성과 댓글, 편집 요청을 제한합니다.",
      loginRequired: "IP만 등록할 수 있습니다. 기본 ACL에서 편집과 토론에 로그인이 필요합니다.",
      warp: "IP만 등록할 수 있습니다. 기본 ACL에서 등록한 WARP 주소의 비로그인 편집과 토론을 제한합니다.",
      requestBlocked: "기본 ACL에서 편집 요청을 제한합니다."
    };
    const group = addText(form, "div", "");
    group.className = "block-fields";
    type = blockSelect(group, "대상 유형", "targetType", [["user", "사용자"], ["ip", "IP"]]);
    target = addText(group, "input", "");
    target.type = "text";
    target.name = "target";
    target.required = true;
    target.autocomplete = "off";
    target.setAttribute("aria-label", "차단 대상");
    function updateTarget() {
      target.placeholder = type.value === "ip" ? "IPv4 또는 IPv6 주소" : "사용자 이름";
      target.maxLength = type.value === "ip" ? 45 : 20;
      target.value = "";
    }
    type.onchange = () => {
      updateTarget();
      target.focus();
    };
    updateGroup = () => {
      hint.textContent = descriptions[aclGroup.value];
      submit.textContent = aclGroup.value === "blocked" ? "차단" : "등록";
      reason.placeholder = submit.textContent + " 사유 (최대 300자)";
      reason.setAttribute("aria-label", submit.textContent + " 사유");
      type.disabled = blockGroupRequiresIp(aclGroup.value);
      if (type.disabled && type.value !== "ip") {
        type.value = "ip";
        updateTarget();
      }
    };
    aclGroup.onchange = updateGroup;
    updateTarget();
    const period = addText(form, "div", "");
    period.className = "block-period";
    addText(period, "label", "차단 기간").htmlFor = "block-amount";
    amount = addText(period, "input", "");
    amount.id = "block-amount";
    amount.type = "number";
    amount.required = true;
    amount.min = "1";
    amount.defaultValue = "1";
    unit = blockSelect(period, "기간 단위", "unit", [
      ["60", "분"], ["3600", "시간"], ["86400", "일"], ["604800", "주"], ["31536000", "년"], ["", "무기한"]
    ], "86400");
    const expires = addText(period, "output", "");
    const updateExpiry = () => {
      amount.hidden = amount.disabled = !unit.value;
      if (unit.value) amount.max = String(Math.floor(315360000 / Number(unit.value)));
      expires.textContent = !unit.value ? "자동 만료되지 않습니다." : amount.validity.valid
        ? discussionDate(Date.now() + duration() * 1000) + " 만료 예정" : "1분부터 10년까지 입력하세요.";
    };
    unit.onchange = amount.oninput = updateExpiry;
    trigger.addEventListener("click", updateExpiry);
  }
  const reason = addText(form, "textarea", "");
  reason.name = "reason";
  reason.required = true;
  reason.maxLength = 300;
  reason.rows = 2;
  reason.placeholder = action + " 사유 (최대 300자)";
  reason.setAttribute("aria-label", action + " 사유");
  const warning = addText(form, "small", "사유는 공개됩니다. 개인정보를 입력하지 마세요.");
  warning.id = form.id + "-warning";
  reason.setAttribute("aria-describedby", warning.id);
  const actions = addText(form, "div", "");
  actions.className = "block-form-actions";
  const status = addText(actions, "span", "");
  status.setAttribute("role", "alert");
  const cancel = addText(actions, "button", "취소");
  cancel.type = "button";
  const submit = addText(actions, "button", action);
  submit.type = "submit";
  submit.className = release ? "block-primary" : "block-danger";
  if (!release) updateGroup();
  trigger.onclick = () => {
    form.hidden = !form.hidden;
    trigger.setAttribute("aria-expanded", String(!form.hidden));
    if (form.hidden) trigger.focus();
    else (target || reason).focus();
  };
  cancel.onclick = () => {
    form.reset();
    if (type) {
      updateGroup();
      type.onchange();
    }
    status.textContent = "";
    trigger.click();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled || form.hidden) return;
    const name = release ? item.target : target.value.trim();
    if (!name || !reason.value.trim()) {
      status.textContent = !name ? "차단 대상을 입력하세요." : "사유를 입력하세요.";
      (!name ? target : reason).focus();
      return;
    }
    if (!release && blockGroupRequiresIp(aclGroup.value) && type.value !== "ip") {
      status.textContent = "이 그룹에는 IP만 등록할 수 있습니다.";
      return;
    }
    const payload = release ? {id: item.id} : {aclGroup: aclGroup.value, targetType: type.value, target: name, durationSeconds: duration()};
    payload.reason = reason.value.trim();
    const groupName = blockGroupName(release ? item.aclGroup : payload.aclGroup);
    const description = release ? "그룹에서 해제" : "그룹에 등록";
    const period = release ? "" : "\n기간 · " + blockDuration(payload.durationSeconds);
    if (!window.confirm(groupName + " " + description + "하시겠습니까?\n대상 · " + name + period + "\n사유 · " + payload.reason)) return;
    submit.disabled = cancel.disabled = trigger.disabled = true;
    status.textContent = "처리 중…";
    try {
      const result = await api("/api/blocks", {method: release ? "DELETE" : "POST", body: JSON.stringify(payload)});
      if (!result.ok) throw new Error("처리 결과를 확인하지 못했습니다. 목록을 새로 고쳐 주세요.");
      refresh(groupName + (release ? " 그룹에서 해제했습니다." : " 그룹에 등록했습니다."));
    } catch (error) {
      submit.disabled = cancel.disabled = trigger.disabled = false;
      status.textContent = error.message;
    }
  };
}
function blockRecordText(item) {
  const target = item.publicTarget ?? (item.targetType === "ip" ? "IP" : item.target);
  const parts = ["차단 #" + item.id, blockGroupName(item.aclGroup), target, item.createdBy + " · " + discussionDate(item.createdAt),
    item.expiresAt ? discussionDate(item.expiresAt) + " 만료" : "무기한", item.publicReason];
  if (item.status === "unblocked") parts.push(item.unblockedBy + " · " + discussionDate(item.unblockedAt) + " 해제", item.publicUnblockReason);
  return parts.filter(Boolean).join(" | ");
}
function appendBlockRecord(list, item, admin, refresh, status) {
  const groupName = blockGroupName(item.aclGroup);
  const released = item.status === "unblocked";
  const active = item.status === "active";
  const row = addText(list, "li", "");
  row.className = "block-entry";
  row.dataset.state = item.status;
  row.append(createAonUiIcon(active ? "user-plus" : released ? "user-minus" : "clock"));
  const body = addText(row, "div", "");
  const line = addText(body, "div", "");
  const by = released ? item.unblockedBy : item.createdBy;
  const actor = addText(line, "a", by);
  actor.href = "#/special/blocked?" + new URLSearchParams({field:"actor", q:by});
  line.append(" 사용자가 ");
  const target = addText(line, "a", item.target);
  target.href = "#/special/blocked?" + new URLSearchParams({field:"target", q:item.publicTarget || item.target});
  line.append(item.targetType === "ip" ? " IP를 " : " 사용자를 ");
  const duration = item.expiresAt ? Math.round((Date.parse(item.expiresAt) - Date.parse(item.createdAt)) / 1000) : null;
  addText(line, "strong", groupName);
  line.append(released ? " 그룹에서 해제함 " : " 그룹에 등록함 (" + blockDuration(duration) + ") ");
  addText(line, "span", "#" + item.id).className = "block-number";
  const meta = addText(body, "div", "");
  meta.className = "block-meta";
  const date = released ? item.unblockedAt : item.createdAt;
  addText(meta, "time", discussionDate(date)).dateTime = date;
  meta.append(" (" + (released ? item.unblockReason : item.reason) + ")");
  if (released) {
    const details = addText(body, "details", "");
    addText(details, "summary", groupName + " 등록 기록 보기");
    addText(details, "div", item.createdBy + " · " + discussionDate(item.createdAt) + " · " + blockDuration(duration) + " (" + item.reason + ")");
  } else if (item.expiresAt) {
    meta.append(" · ");
    addText(meta, "time", discussionDate(item.expiresAt) + (active ? " 만료 예정" : " 만료됨")).dateTime = item.expiresAt;
  }
  const controls = addText(row, "div", "");
  controls.className = "block-controls";
  const copy = addText(controls, "button", "");
  copy.type = "button";
  copy.className = "block-copy";
  copy.append(createAonUiIcon("copy"));
  copy.title = groupName + " 내역 #" + item.id + " 형식화된 복사";
  copy.setAttribute("aria-label", copy.title);
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(blockRecordText(item));
      status.textContent = groupName + " 내역 #" + item.id + "을 복사했습니다.";
    } catch { status.textContent = "복사할 내역을 선택한 후 복사하세요."; }
  };
  if (admin && active) {
    const release = addText(controls, "button", "해제");
    release.type = "button";
    release.setAttribute("aria-label", item.target + " " + groupName + " 해제");
    buildBlockForm(row, release, item, refresh);
  }
}
let formatBlockCopy = false;
async function showBlockHistory(article, params, requestId, notice) {
  article.classList.add("block-page");
  const filter = addText(article, "form", "");
  filter.className = "block-filter";
  filter.setAttribute("role", "search");
  filter.setAttribute("aria-label", "차단 내역 검색");
  const field = blockSelect(filter, "검색 범위", "field", [
    ["all", "내용"], ["target", "대상"], ["actor", "처리자"], ["reason", "사유"]
  ], params.get("field"));
  const state = blockSelect(filter, "차단 상태", "status", [
    ["all", "전체"], ["active", "차단 중"], ["ended", "해제 및 만료"]
  ], params.get("status"));
  const input = addText(filter, "input", "");
  input.type = "search";
  input.name = "q";
  input.placeholder = "검색";
  input.maxLength = 100;
  input.setAttribute("aria-label", "검색어");
  input.value = (params.get("q") || "").trim().slice(0, 100);
  const submit = addText(filter, "button", "검색");
  submit.type = "submit";
  submit.className = "block-primary";
  const reset = addText(filter, "button", "초기화");
  reset.type = "button";
  reset.onclick = () => loadSpecialPage("blocked");
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const query = new URLSearchParams({field: field.value, status: state.value, q: input.value});
  const navigate = (number, next = new URLSearchParams(query)) => {
    if (number > 1) next.set("page", number);
    for (const key of ["field", "status"]) if (next.get(key) === "all") next.delete(key);
    if (!next.get("q")) next.delete("q");
    loadSpecialPage("blocked", true, next);
  };
  filter.onsubmit = event => {
    event.preventDefault();
    navigate(1, new URLSearchParams({field:field.value, status:state.value, q:input.value.trim()}));
  };
  const refresh = message => {
    if (requestId === pageNavigationSequence && !memberReturn) loadSpecialPage("blocked", false, params, message);
  };
  const status = addText(article, "p", notice || "차단 내역을 불러오는 중…");
  status.className = "block-status";
  status.setAttribute("role", "status");
  try {
    const data = await api("/api/special-pages?type=blocked&limit=50&page=" + page + "&" + query, {cache:"no-store"});
    if (requestId !== pageNavigationSequence) return;
    if (!data.available) { status.textContent = data.message || "차단 내역을 불러오지 못했습니다."; return; }
    if (page > 1 && !data.items.length) return navigate(Math.max(1, Math.ceil(data.total / data.limit)));
    status.textContent = notice || "";
    if (data.isAdmin === true) {
      const create = addText(filter, "button", "");
      create.className = "block-add";
      create.type = "button";
      setAonIconLabel(create, "user-slash", "차단");
      buildBlockForm(article, create, null, refresh);
    }
    const toolbar = addText(article, "div", "");
    toolbar.className = "block-toolbar";
    specialPager(toolbar, data, navigate);
    const label = addText(toolbar, "label", "");
    const format = addText(label, "input", "");
    format.type = "checkbox";
    format.checked = formatBlockCopy;
    format.onchange = () => { formatBlockCopy = format.checked; };
    label.append("형식화된 복사 사용");
    label.title = "선택한 기록을 공개용 형식으로 복사합니다.";
    if (!data.items.length) {
      addText(article, "p", input.value || state.value !== "all" ? "검색 결과가 없습니다." : "차단 내역이 없습니다.").className = "block-empty";
      return;
    }
    const list = addText(article, "ul", "");
    list.className = "block-log";
    for (const item of data.items) appendBlockRecord(list, item, data.isAdmin === true, refresh, status);
    list.oncopy = event => {
      if (!format.checked || !event.clipboardData || event.target.closest("textarea,input")) return;
      const selected = window.getSelection();
      if (!selected?.rangeCount || selected.isCollapsed || !list.contains(selected.anchorNode) || !list.contains(selected.focusNode)) return;
      const range = selected.getRangeAt(0);
      const records = data.items.filter((item, i) => range.intersectsNode(list.children[i]));
      if (!records.length) return;
      event.clipboardData.setData("text/plain", records.map(blockRecordText).join("\n"));
      event.preventDefault();
    };
    if (data.total > data.limit) specialPager(article, data, navigate);
  } catch (error) {
    if (requestId !== pageNavigationSequence) return;
    status.textContent = error.message;
    const retry = addText(status, "button", "다시 시도");
    retry.type = "button";
    retry.onclick = () => refresh();
  }
}
// Keep both notices out of user-editable text and revision snapshots.
let credits;
function siteNotices() {
  if (credits) return credits;
  const notice = document.createElement("section");
  notice.className = "nbs-notice";
  notice.dataset.nbsNotice = "";
  addText(notice, "h2", "NBS 스킨 저작권");
  const repo = "https://github.com/qwert1566/thetree-skin-nbs";
  const text = addText(notice, "p", "아온위키는 엔트리위키의 ");
  addText(text, "a", "NBS 스킨").href = repo;
  text.append("을 참고해 화면을 디자인했습니다. 이 스킨에는 ");
  addText(text, "a", "MIT 라이선스").href = repo + "/blob/f83b733d8cc59fa6efb3f14ca4bdae3b3cc95139/LICENSE";
  text.append("가 적용됩니다.");
  addText(notice, "p", "Copyright qwert1566 all rights reserved.").lang = "en";
  const details = addText(notice, "details", "");
  addText(details, "summary", "MIT 라이선스 전문");
  addText(details, "pre", nbsLicense).lang = "en";
  credits = document.createElement("div");
  credits.className = "site-notices";
  credits.append(notice, assetNotices());
  return credits;
}
async function loadSpecialPage(type, pushRoute = true, params = new URLSearchParams(), notice = "") {
  if (!Object.hasOwn(SPECIAL_PAGE_CONFIG, type)) return showHome(pushRoute);
  const config = SPECIAL_PAGE_CONFIG[type];
  const namespaces = ["문서","틀","분류","사용자","아온위키","도움말"];
  const namespace = config.filter && namespaces.includes(params.get("namespace")) ? params.get("namespace") : config.namespace || "문서";
  const query = (params.get("q") || "").trim().slice(0,100);
  const page = Math.max(1, parseInt(params.get("page"),10) || 1);
  const route = "#/special/" + type + (params.size ? "?" + params : "");
  const requestId = prepareDiscussionView(route, pushRoute);
  document.title = config.title + " - 아온위키";
  const view = $("discussion-view");
  view.setAttribute("aria-label", config.title);
  const article = document.createElement("section");
  article.className = "special-page";
  view.append(article);
  addText(article, "h1", config.title);
  if (type === "blocked") return showBlockHistory(article, params, requestId, notice);
  if (type === "upload") {
    if (!identityResolved) await initialIdentity;
    if (requestId !== pageNavigationSequence) return;
    if (loggedInName) {
      const manage = addText(article, "a", "파일 관리");
      manage.href = "#/files";
      manage.className = "upload-manage";
      article.prepend(manage);
    }
    mountImageUpload(article);
    return;
  }
  if (type === "license") {
    article.append(siteNotices());
    const live = () => requestId === pageNavigationSequence && article.isConnected;
    const status = addText(article, "p", "라이선스를 불러오고 있습니다.");
    status.setAttribute("role", "status");
    try {
      const [data] = await Promise.all([
        api("/api/render?title=" + encodeURIComponent(LICENSE_TITLE), {cache:"no-store"}),
        identityResolved ? refreshIdentity() : initialIdentity
      ]);
      if (!live()) return;
      const toolbar = addText(article, "div", "");
      toolbar.className = "license-actions";
      if (isWikiAdmin && data.page?.canEdit !== false) {
        const edit = addText(toolbar, "button", "");
        edit.type = "button";
        edit.id = "license-edit";
        setAonIconLabel(edit, "pencil-line", "라이선스 편집");
        edit.onclick = () => editPage(data.page ? LICENSE_TITLE : "", data.page?.content || "", {
          initialTitle: LICENSE_TITLE, licensePage: true
        });
      }
      if (data.page || data.deleted) {
        const link = addText(toolbar, "a", "역사");
        link.href = historyRoute(LICENSE_TITLE);
        link.prepend(createAonUiIcon("history"));
      }
      if (data.page) {
        const host = addText(article, "div", "");
        host.className = "namumark-content-host";
        await renderNamuMarkup(data.page.content, host, LICENSE_TITLE, data, live);
      } else {
        const panel = addText(article, "section", "");
        panel.className = "special-info-panel";
        addText(panel, "h3", "이용 전 확인 사항");
        addText(panel, "p", "아온위키의 공통 라이선스 안내가 아직 작성되지 않았습니다. 개별 문서에 저작권·라이선스 표시가 있다면 해당 표시를 먼저 확인하세요.");
        addText(panel, "p", "별도 허가나 라이선스가 확인되지 않은 자료는 재배포 및 2차 이용이 허용된다고 임의로 판단하지 마세요.");
        const repo = addText(panel, "a", "AonWiki 소스 코드 저장소");
        repo.href = "https://github.com/hiakdhs323-cmd/aon";
        repo.target = "_blank";
        repo.rel = "noopener noreferrer";
      }
      status.remove();
    } catch (error) {
      if (!live()) return;
      status.textContent = error.message;
      const retry = addText(status, "button", "다시 시도");
      retry.onclick = () => loadSpecialPage("license", false);
    }
    return;
  }

  const navigate = (target, ns = namespace, q = query) => {
    const next = new URLSearchParams();
    if (config.filter && ns !== "문서") next.set("namespace", ns);
    if (target > 1) next.set("page", target);
    if (q) next.set("q", q);
    loadSpecialPage(type, true, next);
  };
  if (config.filter) {
    const form = document.createElement("form");
    form.className = "special-filter";
    const label = addText(form, "label", "이름공간");
    label.htmlFor = "special-namespace";
    const select = document.createElement("select");
    select.id = "special-namespace";
    for (const name of namespaces) select.add(new Option(name,name,false,name === namespace));
    form.append(select);
    const submit = addText(form, "button", "제출");
    submit.type = "submit";
    form.onsubmit = event => {
      event.preventDefault();
      navigate(1, select.value);
    };
    article.append(form);
  }
  if (type === "orphan") {
    const note = addText(article,"p","대문인 ");
    note.append(workspaceDocumentLink(FRONT_PAGE), "에서 링크를 따라 도달할 수 없는 문서입니다. 서로만 연결된 문서도 포함합니다.");
  } else if (config.description) addText(article, "p", config.description);
  else if (["short","long","old"].includes(type)) addText(article,"p",config.title + " (문서 이름공간, 리다이렉트 제외)");
  const status = addText(article,"p","불러오는 중…");
  status.setAttribute("role", "status");
  try {
    const data = await api("/api/special-pages?" + new URLSearchParams({type, namespace, q:query, page, limit:100}));
    if (requestId !== pageNavigationSequence) return;
    if (!data.available) { status.textContent = data.message; return; }
    status.remove();
    if (type === "uncategorized") {
      addText(article, "p", (query ? "검색 결과 " : "전체 ") + data.total.toLocaleString("ko-KR") + "개 문서").setAttribute("role", "status");
    }
    if (type !== "random") specialPager(article, data, navigate);
    const list = document.createElement("ul");
    list.className = "special-results";
    for (const item of data.items) {
      const row = document.createElement("li");
      const link = workspaceDocumentLink(item.title);
      row.append(link);
      if (type === "short" || type === "long") row.append(" (" + item.characters + "글자)");
      if (type === "old") row.append(" (" + discussionDate(item.updated_at) + ")");
      if (type === "missing") {
        link.className = "missing-document";
        row.append(" (" + item.count + "개 문서에서 링크)");
      }
      if (["orphan","orphan-categories","missing"].includes(type)) {
        row.append("  ");
        const backlinks = addText(row,"a","[역링크]");
        backlinks.href = "#/backlinks/" + encodeURIComponent(item.title);
      }
      list.append(row);
    }
    if (data.items.length) article.append(list);
    else addText(article,"p",query ? "검색 결과가 없습니다." : "표시할 문서가 없습니다.");
    if (type !== "random") {
      if (data.items.length) specialPager(article, data, navigate);
      const details = document.createElement("details");
      details.className = "special-find";
      details.open = Boolean(query);
      addText(details,"summary","목록에서 검색");
      const search = document.createElement("form");
      search.className = "special-filter";
      const input = document.createElement("input");
      input.type = "search"; input.placeholder = "문서 제목"; input.maxLength = 100;
      input.setAttribute("aria-label","목록에서 검색"); input.value = query;
      search.append(input);
      const submit = addText(search,"button","");
      setAonIconLabel(submit, "search", "검색");
      search.onsubmit = event => { event.preventDefault(); navigate(1,namespace,input.value.trim()); };
      details.append(search);
      article.append(details);
    }
  } catch (error) {
    if (requestId === pageNavigationSequence) status.textContent = error.message;
  }
}
let activeHeaderMenu = null;
function closeHeaderMenu() {
  if (!activeHeaderMenu) return;
  const {menu, toggle} = activeHeaderMenu;
  menu.hidden = true;
  toggle.setAttribute("aria-expanded", "false");
  activeHeaderMenu = null;
}

function initHeaderMenu(toggle, menu) {
  const wrapper = toggle.parentElement;
  const items = () => [...menu.querySelectorAll('[role="menuitem"]:not(:disabled,[hidden])')];
  const show = () => {
    closeHeaderMenu();
    closeNavSuggestions();
    closePageSuggestions();
    activeHeaderMenu = {menu, toggle};
    menu.hidden = false;
    menu.scrollTop = 0;
    toggle.setAttribute("aria-expanded", "true");
  };
  toggle.addEventListener("click", event => {
    if (!menu.hidden) return closeHeaderMenu();
    show();
    if (!event.detail) items()[0]?.focus();
  });
  toggle.addEventListener("keydown", event => {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    show();
    const buttons = items();
    buttons[event.key === "ArrowUp" ? buttons.length - 1 : 0]?.focus();
  });
  menu.addEventListener("keydown", event => {
    const buttons = items();
    const index = buttons.indexOf(document.activeElement);
    let next;
    if (event.key === "ArrowDown") next = (index + 1) % buttons.length;
    else if (event.key === "ArrowUp") next = (index + buttons.length - 1) % buttons.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = buttons.length - 1;
    else return;
    event.preventDefault();
    buttons[next]?.focus();
  });
  wrapper.addEventListener("focusout", event => {
    if (!menu.hidden && event.relatedTarget && !wrapper.contains(event.relatedTarget)) closeHeaderMenu();
  });
  // Give dialogs a visible return target before their individual handlers run.
  menu.addEventListener("click", event => {
    if (!event.target.closest('[role="menuitem"]')) return;
    closeHeaderMenu();
    toggle.focus({preventScroll: true});
  }, true);
}

initHeaderMenu($("special-menu-toggle"), $("special-menu"));
initHeaderMenu($("account-toggle"), $("account-menu"));
initHeaderMenu($("document-menu-toggle"), $("document-menu"));
document.addEventListener("pointerdown", event => {
  if (activeHeaderMenu && !activeHeaderMenu.toggle.parentElement.contains(event.target)) closeHeaderMenu();
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]")) return;
  if (!activeHeaderMenu) {
    if (memberReturn && event.target !== $("query")) returnFromMember();
    else if (!memberReturn && !$("discussion-view").hidden && event.target !== $("query")) $("record-back")?.click();
    return;
  }
  const {toggle} = activeHeaderMenu;
  closeHeaderMenu();
  toggle.focus();
});
$("special-menu").addEventListener("click", event => {
  const button = event.target.closest("[data-special-action],[data-special-type]");
  if (!button) return;
  const {specialType: type, specialAction: action} = button.dataset;
  if (type) loadSpecialPage(type, true);
  else if (action === "board") openPage("아온위키:게시판");
  else if (action === "upload") loadSpecialPage("upload", true);
});

const CATEGORY_INITIALS = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
function categoryInitial(value) {
  const first = Array.from(String(value || "").trim())[0] || "#";
  const code = first.codePointAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return CATEGORY_INITIALS[Math.floor((code - 0xac00) / 588)] || "#";
  if (/[a-z]/i.test(first)) return first.toLocaleUpperCase("en");
  if (/[0-9]/.test(first)) return "0–9";
  return "#";
}
function compareCategoryInitial(a, b) {
  const rank = value => {
    const hangul = CATEGORY_INITIALS.indexOf(value);
    if (hangul >= 0) return hangul;
    if (/^[A-Z]$/.test(value)) return 100 + value.charCodeAt(0);
    if (value === "0–9") return 200;
    return 300;
  };
  return rank(a) - rank(b) || a.localeCompare(b, "ko");
}
function renderCategoryGroups(host, items, options = {}) {
  const { getName = item => item.name || item.title || "", getTitle = item => item.title || ("분류:" + getName(item)), getCount = item => item.count, emptyText = "표시할 항목이 없습니다." } = options;
  host.replaceChildren();
  if (!items.length) {
    addText(host, "p", emptyText).className = "empty-list";
    return;
  }
  const groups = new Map();
  for (const item of items) {
    const name = String(getName(item) || "").trim();
    if (!name) continue;
    const initial = categoryInitial(name);
    if (!groups.has(initial)) groups.set(initial, []);
    groups.get(initial).push(item);
  }
  const grid = document.createElement("div");
  grid.className = "category-groups";
  [...groups.entries()].sort((a, b) => compareCategoryInitial(a[0], b[0])).forEach(([initial, entries]) => {
    const section = document.createElement("section");
    section.className = "category-group";
    const heading = addText(section, "h3", initial);
    heading.className = "category-group-heading";
    const list = document.createElement("ul");
    list.className = "category-group-items";
    entries.sort((a, b) => String(getName(a)).localeCompare(String(getName(b)), "ko"));
    entries.forEach(item => {
      const row = document.createElement("li");
      row.className = "category-entry";
      const link = document.createElement("a");
      const title = String(getTitle(item));
      link.href = routeFor(title);
      link.textContent = getName(item);
      link.addEventListener("click", event => {
        event.preventDefault();
        openPage(title);
      });
      row.append(link);
      const count = getCount(item);
      if (count !== undefined && count !== null) {
        const countLabel = addText(row, "span", Number(count).toLocaleString("ko-KR") + "개");
        countLabel.className = "category-entry-count";
      }
      list.append(row);
    });
    section.append(list);
    grid.append(section);
  });
  host.append(grid);
}
async function loadCategoryIndex(pushRoute = true) {
  setWorkspace("directory");
  const requestId=++pageNavigationSequence;
  if (pushRoute) {
    history.pushState(null, "", "#/categories");
    window.scrollTo({top: 0, behavior: "instant"});
  }
  currentTitle = "분류 목록";
  document.title = "분류 목록 - AonWiki";
  currentContent = "";
  $("search-view").hidden = true;
  $("document-view").hidden = false;
  $("discussion-view").hidden = true;
  $("editor-view").hidden = true;
  $("home").classList.remove("active");
  $("new").classList.remove("active");
  $("edit").hidden = true;
  $("history-tab").hidden = true;
  $("upload").hidden = true;
  $("delete-page").hidden = true;
  $("backlinks-tab").hidden = true;
  $("title").textContent = "분류 목록";
  $("crumb").textContent = "분류 목록";
  $("message").textContent = "";
  const article = $("article");
  article.replaceChildren();
  try {
    const data = await api("/api/categories");
    if(requestId!==pageNavigationSequence)return;
    const categories = data.categories || [];
    const field = document.createElement("label");
    field.className = "category-filter";
    field.append(createAonUiIcon("search"));
    const input = document.createElement("input");
    input.type = "search";
    input.placeholder = "분류 이름으로 찾기";
    input.setAttribute("aria-label", "분류 이름으로 찾기");
    input.setAttribute("aria-controls", "category-directory-list");
    field.append(input);
    const summary = document.createElement("div");
    summary.className = "category-summary-line";
    const count = addText(summary, "strong", "");
    count.setAttribute("role", "status");
    addText(summary, "span", "이름순");
    const list = document.createElement("div");
    list.id = "category-directory-list";
    list.className = "category-index-list";
    article.append(field, summary, list);

    const fold = value => String(value || "").normalize("NFC").toLocaleLowerCase("ko-KR").replace(/\s+/g, "");
    function filterCategories() {
      const query = fold(input.value);
      const matches = query ? categories.filter(category => fold(category.name).includes(query)) : categories;
      const total = query ? matches.length : Number(data.total ?? categories.length);
      count.textContent = total.toLocaleString("ko-KR") + "개 분류";
      renderCategoryGroups(list, matches, {
        getName: category => category.name,
        getTitle: category => "분류:" + category.name,
        getCount: category => category.count,
        emptyText: query ? "일치하는 분류가 없습니다." : "아직 등록된 분류가 없습니다. 문서에 [[분류:분류명]]을 추가하면 여기에 나타납니다."
      });
    }
    input.addEventListener("input", filterCategories);
    filterCategories();
  } catch (error) {
    if(requestId===pageNavigationSequence)addText(article, "p", error.message).className = "empty-list";
  }
}
function openRandomPage() {
  const requestId = ++pageNavigationSequence;
  api("/api/pages").then(data => {
    if (requestId !== pageNavigationSequence) return;
    const pages = (data.pages || []).filter(page => page.title !== FRONT_PAGE && page.title !== "대문" && !/^(?:분류|category):/i.test(page.title));
    if (!pages.length) throw Error("이동할 문서가 없습니다.");
    openPage(pages[Math.floor(Math.random() * pages.length)].title);
  }).catch(error => {
    if (requestId !== pageNavigationSequence) return;
    $("message").textContent = error.message;
  });
}

async function renderCategoryPage(name, offset = 0, articleHost = $("article"), requestId = pageNavigationSequence) {
  const pageSize = 100;
  const data = await api("/api/category?name=" + encodeURIComponent(name) + "&limit=" + pageSize + "&offset=" + Math.max(0, Number(offset) || 0));
  if (requestId !== pageNavigationSequence) return;
  const article = articleHost;
  article.replaceChildren();

  const meta = document.createElement("div");
  meta.className = "category-page-meta";
  addText(meta, "span", "분류 문서").className = "category-eyebrow";
  if (data.categoryUpdatedAt) {
    const updated = addText(meta, "time", "최근 수정 " + new Date(data.categoryUpdatedAt).toLocaleDateString("ko-KR"));
    updated.dateTime = data.categoryUpdatedAt;
  }
  article.append(meta);

  const parents = Array.isArray(data.parentCategories) ? data.parentCategories : [];
  if (parents.length) {
    const parentBar = document.createElement("div");
    parentBar.className = "category-parent-line";
    addText(parentBar, "span", "상위 분류");
    const parentLinks = document.createElement("div");
    parentLinks.className = "category-parent-links";
    parents.forEach(parent => {
      const link = document.createElement("a");
      link.href = routeFor("분류:" + parent);
      link.textContent = parent;
      link.addEventListener("click", event => {
        event.preventDefault();
        openPage("분류:" + parent);
      });
      parentLinks.append(link);
    });
    parentBar.append(parentLinks);
    article.append(parentBar);
  }

  const description = String(data.description || "").trim();
  if (description) {
    const descriptionHost = document.createElement("div");
    descriptionHost.className = "category-description wiki-content";
    article.append(descriptionHost);
    await renderNamuMarkup(description, descriptionHost, "분류:" + name);
    if(requestId!==pageNavigationSequence)return;
  }

  const subcategories = Array.isArray(data.subcategories) ? data.subcategories : [];
  const subheading = document.createElement("div");
  subheading.className = "category-section-heading";
  addText(subheading, "h2", "하위 분류");
  addText(subheading, "span", subcategories.length.toLocaleString("ko-KR") + "개 분류");
  article.append(subheading);
  const subHost = document.createElement("div");
  subHost.className = "category-subcategories";
  article.append(subHost);
  renderCategoryGroups(subHost, subcategories, {
    getName: item => item.name,
    getTitle: item => item.title,
    emptyText: "하위 분류가 없습니다."
  });

  const pages = Array.isArray(data.pages) ? data.pages : [];
  const total = Number(data.total) || 0;
  const pageHeading = document.createElement("div");
  pageHeading.className = "category-section-heading category-document-heading";
  addText(pageHeading, "h2", "이 분류에 속하는 문서");
  addText(pageHeading, "span", total.toLocaleString("ko-KR") + "개 문서");
  article.append(pageHeading);

  if (!pages.length) {
    addText(article, "p", "이 분류에 등록된 문서가 없습니다.").className = "empty-list";
  } else {
    const pageHost = document.createElement("div");
    pageHost.className = "category-document-list";
    article.append(pageHost);
    renderCategoryGroups(pageHost, pages, {
      getName: item => item.title,
      getTitle: item => item.title,
      emptyText: "문서가 없습니다."
    });
  }

  if (total > pageSize) {
    const pagination = document.createElement("nav");
    pagination.className = "category-pagination";
    pagination.setAttribute("aria-label", "분류 문서 페이지");
    const previous = document.createElement("button");
    previous.type = "button";
    previous.className = "button";
    setAonIconLabel(previous, "arrow-left", "이전");
    previous.disabled = offset <= 0;
    previous.addEventListener("click", () => renderCategoryPage(name, Math.max(0, offset - pageSize))
      .catch(error => { $("message").textContent = error.message; }));
    const range = addText(pagination, "span", (offset + 1).toLocaleString("ko-KR") + "–" + Math.min(offset + pages.length, total).toLocaleString("ko-KR") + " / " + total.toLocaleString("ko-KR"));
    const next = document.createElement("button");
    next.type = "button";
    next.className = "button";
    setAonIconLabel(next, "arrow-right", "다음");
    next.disabled = offset + pages.length >= total;
    next.addEventListener("click", () => renderCategoryPage(name, offset + pageSize)
      .catch(error => { $("message").textContent = error.message; }));
    pagination.append(previous, range, next);
    article.append(pagination);
  }
}
function renderDocumentMetadata(article, metadata, docTitle, categorySource = null) {
 if (docTitle === LICENSE_TITLE && article === $("article") && !currentRevisionId) article.prepend(siteNotices());
 const normalizeCategoryName=value=>{
  let name=String(value||"").trim();
  while(/^(?:분류|category):/i.test(name))name=name.replace(/^(?:분류|category):/i,"").trim();
  return name;
 };
 const categoryValues=categorySource == null ? (metadata?.categories||[]) : extractClientNamuCategoryNames(categorySource);
 const categories=[...new Set(categoryValues.map(normalizeCategoryName).filter(Boolean))];
 const host = article === $("editor-preview") ? $("editor-preview-categories") :
   article === $("article") ? $("wiki-categories") : article.parentElement?.querySelector(".revision-categories");
 if(!host)return;
 host.replaceChildren();
 if (!categories.length) {
   host.hidden = true;
   const preview = article === $("editor-preview");
   const reader = article === $("article") && !currentRevisionId;
   if ((!reader && !preview) || !docTitle || docTitle === FRONT_PAGE || docTitle === LICENSE_TITLE ||
       /^(?:아온위키|AonWiki|사용자|User|분류|Category|파일|File|틀|Template|도움말|Help):/i.test(docTitle) ||
       isNamuRedirect(categorySource ?? (reader ? currentContent : ""))) return;
   const notice = document.createElement("div");
   notice.className = "uncategorized-notice";
   notice.setAttribute("role", "note");
   if (preview) {
     notice.append("이 문서는 분류가 되어 있지 않습니다. ");
   } else {
     const list = addText(notice, "a", "이 문서는 분류가 되어 있지 않습니다.");
     list.className = "uncategorized-status";
     list.href = "#/special/uncategorized";
     list.title = "분류가 되지 않은 문서 목록 보기";
     notice.append(" ");
   }
   const directory = addText(notice, "a", "분류 목록");
   directory.href = preview ? "/#/categories" : "#/categories";
   if (preview) {
     directory.target = "_blank";
     directory.rel = "noopener";
     directory.title = "분류 목록을 새 탭에서 열기";
     notice.append("에서 알맞은 분류를 찾아 본문에 [[분류:분류명]]을 추가해 주세요!");
   } else {
     notice.append("에서 알맞은 분류를 찾아 문서에 추가해 주세요!");
   }
   host.append(notice);
   host.hidden = false;
   return;
 }
 host.hidden=false;
 const footer=document.createElement("div");
 footer.className="wiki-categories";
 const label=document.createElement("span");
 label.className="wiki-categories-label";
 label.textContent="분류:";
 footer.append(label);
 categories.forEach((name,index)=>{
  if(index){
   const separator=document.createElement("span");
   separator.className="wiki-categories-separator";
   separator.textContent="|";
   separator.setAttribute("aria-hidden","true");
   footer.append(separator);
  }
  const link=document.createElement("a");
  link.href=routeFor("분류:"+name);
  link.textContent=name;
  link.addEventListener("click",event=>{event.preventDefault();openPage("분류:"+name)});
  footer.append(link);
 });
 host.append(footer);
}

async function loadPage(title,pushRoute=true,anchor="",revisionId=null){
 $("aonix-reader-notice")?.remove();
 currentRevisionId = revisionId;
 historyRobots(!!revisionId);
 currentDiscussionView=false;
 title=String(title||"").trim();if(!title||title==="대문"){showHome(pushRoute);return}
 // The site name is already the link to the front page in the trail.
 if (title === FRONT_PAGE || currentTitle === FRONT_PAGE) breadcrumbTrail = [];
 currentTitle = title;
 $("history-tab").href = historyRoute(title);
 readDeniedTitle = "";
 documentRights = {};
 $("acl-tab").hidden = false;
 setAonIconLabel($("acl-tab"), "acl-shield", "ACL");
 setWorkspace("");
 syncReaderDetails();
 $("edit").disabled=true;
 $("official-status").hidden=true;
 const requestId=++pageNavigationSequence;
 if(pushRoute){
  const existing=breadcrumbTrail.lastIndexOf(title);
  if(existing>=0)breadcrumbTrail=breadcrumbTrail.slice(0,existing+1);
  else breadcrumbTrail.push(title);
  history.pushState(null,"",routeFor(title,anchor));
 }else if(!breadcrumbTrail.length||breadcrumbTrail[breadcrumbTrail.length-1]!==title){
  const existing=breadcrumbTrail.lastIndexOf(title);
  if(existing>=0)breadcrumbTrail=breadcrumbTrail.slice(0,existing+1);
  else breadcrumbTrail=[title];
 }
 renderBreadcrumbTrail();
 $("search-view").hidden=true; $("document-view").hidden=false;$("discussion-view").hidden=true;$("editor-view").hidden=true;$("home").classList.remove("active");$("new").classList.remove("active");$("edit").hidden=false;$("history-tab").hidden=false;$("upload").hidden=false;$("delete-page").hidden=true;$("file-manager").hidden=!loggedInName;$("backlinks-tab").hidden=false;$("discussion-tab").hidden=true;
 const displayTitle=/^(?:category|분류):/i.test(title)?"분류:"+title.replace(/^(?:category|분류):/i,""):title;
 document.title=displayTitle+" - AonWiki";
 const targets=ensureDocumentViewTargets();
  targets.article.classList.remove("wiki-content","wiki","namumark-wasm-content","namumark-rendered");
  targets.article.classList.add("namumark-content-host");
 const templateStatus=$("template-status");
 if(templateStatus)templateStatus.hidden=true;
 setArticleTitleLink(targets.title,title,displayTitle);targets.crumb.textContent=displayTitle;targets.message.textContent="문서를 불러오는 중입니다…";targets.article.replaceChildren();const categoryHost=$("wiki-categories");if(categoryHost){categoryHost.replaceChildren();categoryHost.hidden=true;}
 if(targets.protection)targets.protection.hidden=true;
 window.scrollTo({top:0,behavior:"auto"});
 try{
  if (/^(?:category|분류):/i.test(title)) {
   const name=title.replace(/^(?:category|분류):/i,"");
   $("message").textContent="";
   const staging=document.createElement("article");
   await renderCategoryPage(name,0,staging,requestId);
   if(requestId!==pageNavigationSequence)return;
    $("article").replaceChildren(...staging.childNodes);
   $("edit").hidden=true;$("history-tab").hidden=true;$("upload").hidden=true;$("delete-page").hidden=true;$("page-protection").hidden=true;$("official-document").hidden=true;$("backlinks-tab").hidden=true;
   return;
  }
  if (revisionId) {
   const revision = await fetchHistoryRevision(revisionId);
   if (requestId !== pageNavigationSequence) return;
   await renderRevisionPage(revision, requestId);
   return;
  }
  let data=await getRenderedDocument(title);
  if(requestId!==pageNavigationSequence)return;
  $("edit").disabled=false;
  if(data.image && !data.page) {
   const canonical = "파일:" + data.image.filename;
   if (canonical !== title) {
    history.replaceState(null, "", routeFor(canonical,anchor));
    return loadPage(canonical,false,anchor);
   }
   currentContent = "";
   currentProtection = {level:"none",reason:""};
   currentOfficial = false;
   currentCanEdit = data.canCreate !== false;
   documentRights = {virtualImage:true, canMove:false, canRequest:false, canDelete:false};
   $("official-document").hidden = true;
   $("discussion-tab").hidden = false;
   $("message").replaceChildren();
   syncReaderDetails(data.image.created_at, data);
   syncDocumentEditControls();
   renderFilePanel(data.image);
   return;
  }
  if(!data.page){
   currentContent="";currentProtection={level:"none",reason:""};currentOfficial=false;currentCanEdit=null;
   $("page-protection").hidden=true;$("official-document").hidden=true;
   $("message").replaceChildren();
   await showMissingDocument(title, data.deleted === true, requestId, data.canCreate !== false);
   return;
  }
  if(data.page.title&&data.page.title!==title){history.replaceState(null,"",routeFor(data.page.title,anchor));return loadPage(data.page.title,false,anchor)}
  if(templateStatus)templateStatus.hidden=!/^(?:틀|template):/i.test(data.page.title||title);
  $("discussion-tab").hidden=false;
  syncReaderDetails(data.page.updated_at, data.page);
  if (data.refreshStar) refreshStar();
  currentContent=data.page.content||"";
  currentProtection={level:data.page.protectionLevel||"none",reason:data.page.protectionReason||""};
  documentRights = {canDelete:data.page.canDelete, canMove:data.image ? false : data.page.canMove, canRequest:data.page.canRequest};
  currentCanEdit=typeof data.page.canEdit==="boolean" ? data.page.canEdit : null;
  syncDocumentEditControls();
  currentOfficial=Boolean(data.page.official);
  currentCanEdit=data.page.canEdit;
  const templateStatusAfterLoad=$("template-status");
  if(templateStatusAfterLoad) templateStatusAfterLoad.hidden=!(currentOfficial&&/^(?:틀|template):/i.test(title));
  $("page-protection").hidden=!isWikiAdmin||currentTitle===FRONT_PAGE||currentTitle===LICENSE_TITLE;
  $("official-document").hidden=!isWikiAdmin||currentTitle===FRONT_PAGE;
  $("official-status").hidden=!currentOfficial;
  $("message").textContent="";
  const redirect=currentContent.match(/^\s*#redirect\s+(?:\[\[)?([^\]\n]+?)(?:\]\])?\s*$/im);
  if(redirect&&redirect[1].trim()!==title){loadPage(redirect[1].trim(),true);return}
  syncDocumentEditControls();
  const article=$("article");
  const paintArticle=()=>renderNamuMarkup(currentContent, article, data.page.title || title, data, ()=>requestId===pageNavigationSequence);
  let renderMetadata;
  try{renderMetadata=await paintArticle()}
  catch(error){
   if(data.engine!=="aonix-test"||requestId!==pageNavigationSequence)throw error;
   data=await api("/api/render?title="+encodeURIComponent(title),{cache:"no-store"});
   if(requestId!==pageNavigationSequence)return;
   renderMetadata=await paintArticle();
  }
  if(requestId===pageNavigationSequence)showReaderNotice(data);
  if(requestId!==pageNavigationSequence || !renderMetadata)return;
  renderDocumentMetadata(article, renderMetadata, data.page.title || title, data.page.content || null);
  if (data.image) renderFilePanel(data.image, renderMetadata.fileDetails);
  requestAnimationFrame(()=>{
   if(requestId!==pageNavigationSequence)return;
   if(anchor)scrollToAnchor(anchor);
   else window.scrollTo({top:0,behavior:"auto"});
  });
 }catch(error){
  if(requestId!==pageNavigationSequence)return;
  $("edit").hidden=true;
  $("message").textContent=error.message;$("article").replaceChildren()
  if (error.code === "D1_READ_LIMIT") {
    $("message").append(" ");
    const link = addText($("message"), "a", "임시 공개 문서 확인");
    link.href = new URL(revisionId ? "/offline-index" : routeFor(title,anchor), apiBase()).href;
    return;
  }
  if (error.code === "READ_DENIED") {
    readDeniedTitle = title;
    currentContent = "";
    currentCanEdit = false;
    $("message").append(" ");
    aclLink($("message"), title, "document", "read", "ACL 확인");
    syncDocumentEditControls();
  }
 }
}
$("cancel").addEventListener("click",()=>{if($("dialog").open)$("dialog").close()});
$("dialog").addEventListener("click",event=>{if(event.target===$("dialog"))$("dialog").close()});
function showDialog(title,fields,onSave,label="저장"){
 $("save").hidden=false;
 $("dialog-title").textContent=title;const body=$("dialog-body");body.replaceChildren();
 for(const field of fields){addText(body,"label",field.label).htmlFor=field.id;const input=document.createElement(field.multiline?"textarea":"input");input.id=field.id;input.value=field.value||"";if(field.type)input.type=field.type;if(field.placeholder)input.placeholder=field.placeholder;body.append(input)}
 $("dialog-status").textContent="";setAonIconLabel($("save"),label==="닫기"?"x":label==="업로드"?"upload":"check",label);$("dialog").showModal();$("save").onclick=async()=>{try{await onSave()}catch(error){$("dialog-status").textContent=error.message}}
}
// History, file management and edit requests use the same page column as special lists.
function openRecordView(title, route, push, documentName = "") {
  const returnUrl = push ? location.href : history.state?.recordOrigin;
  const requestId = prepareDiscussionView(route, false, null);
  if (push) history.pushState({recordOrigin: returnUrl}, "", route);
  document.title = title + " - AonWiki";
  const page = $("discussion-view");
  page.setAttribute("aria-label", title);
  const header = document.createElement("div");
  header.className = "discussion-page-heading record-heading";
  const heading = addText(header, "h1", title);
  heading.id = "record-heading";
  heading.tabIndex = -1;
  if (documentName) heading.replaceChildren(workspaceDocumentLink(documentName), " (역사)");
  const back = addText(header, "button", "돌아가기");
  back.className = "member-back";
  back.type = "button";
  back.id = "record-back";
  back.prepend(createAonUiIcon("chevron-right"));
  back.onclick = () => {
    if (returnUrl) history.back();
    else if (documentName) openPage(documentName);
    else showHome();
  };
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.id = "record-status";
  status.textContent = "불러오는 중…";
  const body = document.createElement("div");
  body.id = "record-body";
  page.append(header, status, body);
  heading.focus({preventScroll: true});
  return {status, body, requestId};
}
function openEditRequests() {
  if (isWikiAdmin) return loadEditRequests(true);
}
function loadEditRequests(push) {
  return loadDiscussionList(push, "", {status:"pending"});
}
$("edit-requests").addEventListener("click", openEditRequests);
// Account pages temporarily cover the current workspace. Keep the live editor and
// discussion forms mounted so returning never reconstructs or loses a draft.
let memberReturn = null;
const memberTitles = {
  profile: "내 정보", notifications: "알림", add: "계정 추가",
  saved: "내 문서함", login: "로그인", signup: "회원가입", password: "비밀번호 변경", admins: "관리자 권한", info: "엔진 정보"
};
function clearMemberView() {
  const previous = memberReturn;
  memberReturn = null;
  $("member-view").hidden = true;
  $("member-view").replaceChildren();
  return previous;
}
function returnFromMember() {
  if (!memberReturn) return;
  if (memberReturn.url) history.back();
  else {
    const previous = clearMemberView();
    // With no saved workspace, drop the member hash before returning home.
    // Otherwise the next account switch navigates back to this same form.
    if (location.hostname === "aonwiki.kro.kr") history.replaceState(null, "", "/");
    showHome(false);
    if (previous.accountMessage) historyToast(previous.accountMessage);
  }
}
function restoreMemberContext() {
  const previous = clearMemberView();
  applyWorkspaceTheme(previous.workspace);
  if (previous.nav) previous.nav.setAttribute("aria-current", "page");
  document.title = previous.title;
  if (previous.refresh && previous.workspace && previous.workspace !== "editor") {
    readRoute();
  } else if (previous.refresh && !previous.workspace && currentTitle) {
    loadPage(currentTitle, false, "", currentRevisionId).then(() => {
      if (previous.starMessage) historyToast(previous.starMessage);
    });
  } else {
    window.scrollTo({top: previous.scroll, behavior: "instant"});
    activeThreadWatch?.resume();
    if (previous.workspace === "editor") {
      syncEditorIdentity();
      updateEditorHighlight({immediate: true});
    }
  }
  if (previous.accountMessage) historyToast(previous.accountMessage);
  $("account-toggle").focus({preventScroll: true});
  updateMobileNavigation();
}
// The menu and account page use the same authenticated list and action.
function accountButton(parent, username, inMenu) {
  const button = addText(parent, "button", username);
  button.className = inMenu ? "account-switch" : "account-pick";
  button.type = "button";
  if (inMenu) button.setAttribute("role", "menuitem");
  button.dataset.username = username;
  button.setAttribute("aria-label", username + " 계정으로 전환");
  button.prepend(createAonUiIcon("circle-user-round"));
  const owner = loggedInName;
  button.onclick = () => changeAccount(username, owner);
}
function updateAccountChoices() {
  $("account-switches")?.remove();
  if (switchAccounts.length) {
    const group = document.createElement("div");
    group.id = "account-switches";
    group.setAttribute("role","group");
    group.setAttribute("aria-label","계정 전환");
    addText(group, "div", "계정 전환").setAttribute("aria-hidden","true");
    for (const username of switchAccounts) accountButton(group, username, true);
    $("account-preferences-open").before(group);
  }
  const panel = $("remembered-accounts");
  if (panel) renderAccountChoices(panel);
}
function renderAccountChoices(panel) {
  panel.replaceChildren();
  panel.hidden = !switchAccounts.length;
  if (panel.hidden) return;
  addText(panel, "div", "계정 전환").className = "account-recent-title";
  const list = addText(panel, "div", "");
  list.className = "account-recent-list";
  const owner = loggedInName;
  for (const username of switchAccounts) {
    const row = addText(list, "div", "");
    row.className = "account-recent";
    accountButton(row, username, false);
    const forget = addText(row, "button", "로그아웃");
    forget.className = "account-forget";
    forget.type = "button";
    forget.dataset.username = username;
    forget.setAttribute("aria-label", username + " 계정 로그아웃");
    forget.onclick = () => changeAccount(username, owner, true);
  }
}
function mountAccountPicker(form) {
  const current = addText(form, "div", "");
  current.className = "account-current";
  const avatar = $("account-avatar");
  const picture = avatar.cloneNode(true);
  picture.removeAttribute("id");
  picture.removeAttribute("hidden");
  if (avatar instanceof HTMLCanvasElement) picture.getContext("2d").drawImage(avatar, 0, 0);
  current.append(picture);
  addText(current, "strong", loggedInName);
  addText(current, "span", "현재 계정");
  form.prepend(current);
  const panel = document.createElement("div");
  panel.id = "remembered-accounts";
  current.after(panel);
  renderAccountChoices(panel);
  return panel;
}

// Re-read permission-sensitive views. The editor stays mounted so switching
// resets the public-edit confirmation without discarding unsaved text.
function identityChanged(message) {
  closeHeaderMenu();
  for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
  if (memberReturn) {
    memberReturn.refresh = true;
    memberReturn.accountMessage = message;
    returnFromMember();
    return;
  }
  if (!$("editor-view").hidden) syncEditorIdentity();
  else if (!document.body.dataset.workspace && currentTitle) loadPage(currentTitle, false, "", currentRevisionId);
  else readRoute();
  if (message) historyToast(message);
}
async function changeAccount(username, currentUsername, forget = false) {
  if (switchingAccount || $("member-submit")?.disabled || !switchAccounts.includes(username)) return;
  if (forget && !confirm(username + " 계정만 이 브라우저에서 로그아웃할까요?")) return;
  switchingAccount = true;
  $("account-toggle").disabled = true;
  $("remembered-accounts")?.setAttribute("inert","");
  const previous = loggedInName;
  try {
    const data = await api(forget ? "/api/account/forget" : "/api/account/switch", {
      method:"POST", body:JSON.stringify({username, currentUsername})
    });
    identityChannel?.postMessage("changed");
    await refreshIdentity(forget ? previous : data.username);
    if (previous !== loggedInName) {
      identityChanged(loggedInName ? loggedInName + " 계정으로 전환했습니다." : "로그인이 만료되었습니다.");
    } else if (forget) {
      historyToast(username + " 계정에서 로그아웃했습니다.");
      $("auth-username")?.focus();
    } else {
      historyToast("계정을 전환하지 못했습니다. 로그인 상태를 확인해 주세요.");
    }
  } catch (error) {
    // Another tab may have switched or a saved sign-in may have expired.
    await refreshIdentity(error.status === 401 ? "" : undefined);
    if (previous !== loggedInName) identityChanged(error.message);
    else historyToast(error.message);
  } finally {
    switchingAccount = false;
    $("account-toggle").disabled = false;
    $("remembered-accounts")?.removeAttribute("inert");
  }
}
function memberField(form, id, label, options = {}) {
  const group = document.createElement("div");
  group.className = "member-field";
  addText(group, "label", label).htmlFor = id;
  const input = document.createElement("input");
  input.id = id;
  input.name = options.name || id;
  input.type = options.type || "text";
  input.autocomplete = options.autocomplete || "off";
  input.autocapitalize = "none";
  input.spellcheck = false;
  input.required = !options.optional;
  input.value = options.value || "";
  if (options.limit) input.maxLength = options.limit;
  if (options.min) input.minLength = options.min;
  if (input.type === "password" && !options.visibilityControl) {
    const wrap = document.createElement("div");
    wrap.className = "member-secret";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.setAttribute("aria-controls", id);
    const update = () => {
      const visible = input.type === "text";
      toggle.title = label + (visible ? " 숨기기" : " 표시");
      toggle.setAttribute("aria-label", toggle.title);
      toggle.setAttribute("aria-pressed", String(visible));
      toggle.replaceChildren(createAonUiIcon(visible ? "eye-off" : "eye"));
    };
    toggle.onclick = () => {
      input.type = input.type === "password" ? "text" : "password";
      update();
    };
    update();
    wrap.append(input, toggle);
    group.append(wrap);
  } else group.append(input);
  if (options.help) {
    const help = addText(group, "small", options.help);
    help.id = id + "-help";
    input.setAttribute("aria-describedby", help.id);
  }
  form.append(group);
  return input;
}
async function showSavedPages(form, status) {
  form.onsubmit = event => event.preventDefault();
  form.setAttribute("aria-busy", "true");
  status.textContent = "문서함을 불러오고 있습니다.";
  form.append(status);
  let items;
  try {
    ({items} = await api("/api/stars"));
  } catch (error) {
    if (!form.isConnected) return;
    if (error.status !== 401) {
      form.removeAttribute("aria-busy");
      status.textContent = error.message;
      const retry = addText(form, "button", "다시 시도");
      retry.type = "button";
      retry.onclick = () => openMemberPage("saved", false);
      return;
    }
  }
  if (!form.isConnected) return;
  form.removeAttribute("aria-busy");
  form.replaceChildren();
  status.textContent = "";
  const local = savedPageTitles();
  if (!items) {
    addText(form, "p", "로그인하면 별표를 누른 문서를 다른 기기에서도 볼 수 있습니다.");
    const login = addText(form, "button", "");
    login.type = "button";
    setAonIconLabel(login, "log-in", "로그인");
    login.onclick = () => { openMemberPage("login"); memberReturn.openSaved = true; };
  } else {
    const title = addText(form, "h2", "저장한 문서 " + items.length + "개");
    title.className = "saved-heading";
    addText(title, "small", "최근 수정 순");
    if (!items.length) addText(form, "p", "문서 제목 옆 별표를 누르면 이곳에 추가됩니다.");
  }
  form.append(status);
  function list(entries, legacy) {
    if (!entries?.length) return;
    const ul = addText(form, "ul", "");
    ul.className = "saved-page-list";
    for (const item of entries) {
      const row = addText(ul, "li", "");
      const info = addText(row, "div", "");
      info.append(workspaceDocumentLink(item.title));
      if (item.deleted) addText(info, "span", "삭제됨").className = "saved-deleted";
      if (item.updatedAt) {
        const meta = addText(info, "small", "");
        addText(meta, "time", discussionDate(item.updatedAt)).dateTime = item.updatedAt;
        meta.append(createAonUiIcon("doc-star"), item.count.toLocaleString("ko-KR"));
      }
      if (legacy) {
        const remove = addText(row, "button", "");
        remove.type = "button";
        remove.title = "브라우저 목록에서 제거";
        remove.setAttribute("aria-label", item.title + " 브라우저 목록에서 제거");
        remove.append(createAonUiIcon("x"));
        remove.onclick = () => {
          if (form.hasAttribute("aria-busy")) return;
          try {
            localStorage.setItem(savedPagesKey, JSON.stringify(savedPageTitles().filter(t => t !== item.title)));
            showSavedPages(form, status);
          } catch { status.textContent = "브라우저 목록을 수정할 수 없습니다."; }
        };
      }
      if (!items) continue;
      const action = addText(row, "button", "");
      action.type = "button";
      const label = legacy ? "계정에 저장" : "제거";
      setAonIconLabel(action, legacy ? "doc-star" : "x", label);
      action.setAttribute("aria-label", item.title + " " + label);
      if (legacy) row.insertBefore(action, row.querySelector("button"));
      action.onclick = async () => {
        if (form.hasAttribute("aria-busy")) return;
        form.setAttribute("aria-busy", "true");
        action.disabled = true;
        status.textContent = "";
        try {
          await saveStar(item.title, legacy);
          if (legacy) localStorage.setItem(savedPagesKey, JSON.stringify(savedPageTitles().filter(t => t !== item.title)));
          if (!form.isConnected) return;
          await showSavedPages(form, status);
          if (form.isConnected) historyToast(legacy ? "계정 문서함에 저장했습니다." : "내 문서함에서 제거했습니다.");
        } catch (error) {
          status.textContent = error.message;
          action.disabled = false;
          form.removeAttribute("aria-busy");
        }
      };
    }
  }
  list(items, false);
  if (local.length) {
    addText(form, "h2", "이 브라우저에 저장한 문서");
    addText(form, "p", "이전 문서함의 목록입니다. 원하는 문서만 로그인한 계정으로 옮길 수 있습니다.");
    list(local.map(title => ({title})), true);
  }
}

function showMyProfile(form, status) {
  const account = loggedInName;
  mountProfile(form, status, {
    api, account, role: isWikiAdmin ? "위키 관리자" : "member",
    field: memberField, decode: decodeImageFile, open: openMemberPage, apiOrigin: apiBase(),
    retry: async () => { await refreshIdentity(); if (form.isConnected) openMemberPage("profile", false); },
    refresh: async (action, name) => {
      if (action === "rename") {
        sessionStorage.setItem(NAME_SETTING, name);
      }
      if (action === "delete") {
        sessionStorage.removeItem(NAME_SETTING);
        switchAccounts = [];
        loggedInName = "";
        updateAvatar("");
      }
      if (memberReturn) memberReturn.refresh = true;
      identityChannel?.postMessage("changed");
      if (action === "avatar") return;
      await refreshIdentity();
      if (!form.isConnected) return;
      if (action === "delete") openMemberPage("login", true, "", "계정을 삭제했습니다.");
      else openMemberPage("profile", true, "", "사용자 이름을 변경했습니다.");
    }
  });
}

async function showMemberNotifications(form, status) {
  const account = loggedInName;
  addText(form, "h2", "내 문서함 변경 소식");
  status.textContent = "알림을 불러오는 중…";
  form.append(status);
  try {
    const {items} = await api("/api/stars");
    if (!form.isConnected || loggedInName !== account) return;
    const changed = items.filter(item => Date.parse(item.updatedAt) > Date.parse(item.starredAt));
    status.remove();
    if (!changed.length) {
      addText(form, "p", items.length ? "문서함에 담은 뒤 변경된 문서가 없습니다." : "문서 제목 옆 별표를 누르면 이곳에서 변경 소식을 볼 수 있습니다.");
    } else {
      const list = addText(form, "ul", "");
      list.className = "saved-page-list member-updates";
      for (const item of changed) {
        const row = addText(list, "li", "");
        row.append(workspaceDocumentLink(item.title), item.deleted ? " 문서가 삭제되었습니다." : " 문서가 수정되었습니다.");
        addText(row, "time", discussionDate(item.updatedAt)).dateTime = item.updatedAt;
      }
    }
    const saved = addText(form, "button", "내 문서함");
    saved.type = "button";
    saved.onclick = () => openMemberPage("saved");
  } catch (error) {
    if (!form.isConnected || loggedInName !== account) return;
    status.textContent = error.message;
    const retry = addText(form, "button", "다시 시도");
    retry.type = "button";
    retry.onclick = () => openMemberPage("notifications", false);
  }
}

function openMemberPage(mode, push = true, username = "", message = "") {
  if (["profile", "notifications", "add"].includes(mode)) {
    if (!identityResolved) {
      const target = location.href;
      return initialIdentity.then(() => {
        if (identityResolved && location.href === target) openMemberPage(mode, push, username, message);
      });
    }
    if (!loggedInName) mode = "login";
  }
  if (!Object.hasOwn(memberTitles, mode)) mode = "login";
  if (mode === "password" && !loggedInName && identityResolved) mode = "login";
  const view = $("member-view");
  const route = "#/member/" + mode;
  if (!memberReturn) {
    memberReturn = {
      url: push ? location.href : "", title: document.title, scroll: window.scrollY,
      workspace: document.body.dataset.workspace, nav: document.querySelector('.top-nav-link[aria-current="page"]')
    };
    if (push) history.pushState(null, "", route);
  } else if (push) history.replaceState(null, "", route);
  setWorkspace("member");
  window.scrollTo({top: 0, behavior: "instant"});
  view.hidden = false;
  view.replaceChildren();
  view.dataset.page = mode;
  const title = memberTitles[mode];
  document.title = title + " - AonWiki";
  const header = document.createElement("div");
  header.className = "member-heading";
  const heading = addText(header, "h1", title);
  heading.id = "member-heading";
  heading.tabIndex = -1;
  const back = addText(header, "button", "돌아가기");
  back.type = "button";
  back.className = "member-back";
  back.prepend(createAonUiIcon("chevron-right"));
  back.onclick = returnFromMember;
  view.append(header);
  const form = document.createElement("form");
  form.className = "member-form";
  form.method = "post";
  form.setAttribute("aria-labelledby", "member-heading");
  view.append(form);
  const actions = document.createElement("div");
  actions.className = "member-actions";
  const status = document.createElement("p");
  status.id = "member-status";
  status.setAttribute("role", "status");
  if (message) {
    status.className = "member-success";
    status.textContent = message;
  }
  function switchLink(next) {
    const link = addText(actions, "a", next === "signup" ? "계정 만들기" : memberTitles[next]);
    link.href = "#/member/" + next;
    link.className = "auth-switch";
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      openMemberPage(next, true, $("auth-username").value.trim());
    });
  }
  let save, label, focus, otp;
  const passwordAccount = loggedInName;
  if (mode === "profile" || mode === "notifications") {
    if (mode === "profile") showMyProfile(form, status);
    else showMemberNotifications(form, status);
    heading.focus({preventScroll:true});
    return;
  }
  if (mode === "login" || mode === "signup" || mode === "add") {
    const signup = mode === "signup";
    const adding = mode === "add";
    const name = memberField(form, "auth-username", "아이디", {
      name: "username", autocomplete: "username", value: username, min: signup ? 2 : 0, limit: signup ? 20 : 40,
      help: signup ? "한글, 영문, 숫자, 밑줄(_), 붙임표(-)를 사용해 2~20자로 입력하세요." : ""
    });
    const password = memberField(form, "auth-password", "비밀번호", {
      type: "password", name: "password", autocomplete: signup ? "new-password" : "current-password", visibilityControl: !signup && !adding,
      min: signup ? 8 : 0, limit: signup ? 200 : 0, help: signup ? "8~200자로 입력하세요." : ""
    });
    const recent = adding && mountAccountPicker(form);
    const confirm = signup && memberField(form, "auth-confirm", "비밀번호 확인", {
      type: "password", autocomplete: "new-password", min: 8, limit: 200
    });
    if (!signup) {
      const help = document.createElement("details");
      help.className = "member-password-help";
      addText(help, "summary", "비밀번호를 잊으셨나요?");
      addText(help, "p", "브라우저의 비밀번호 관리자에서 아온위키에 저장한 비밀번호를 확인해 보세요. 현재 아온위키에서는 이메일로 비밀번호를 재설정할 수 없습니다.");
      form.append(help);
    }
    if (mode === "login") {
      const reveal = document.createElement("label");
      reveal.className = "member-reveal";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.setAttribute("aria-controls", password.id);
      checkbox.onchange = () => { password.type = checkbox.checked ? "text" : "password"; };
      reveal.append(checkbox, "비밀번호 표시");
      actions.append(reveal);
    }
    focus = name.value ? password : adding && recent.hidden ? name : heading;
    label = adding ? "로그인 후 추가" : title;
    switchLink(signup ? (loggedInName ? "add" : "login") : "signup");
    save = async () => {
      const username = name.value.trim();
      if (!username) { name.focus(); throw Error("아이디를 입력하세요."); }
      if (adding && username.toLowerCase() === loggedInName.toLowerCase()) {
        name.focus();
        throw Error("이미 로그인한 계정입니다. 다른 아이디를 입력하세요.");
      }
      if (signup && confirm.value !== password.value) {
        confirm.focus();
        throw Error("비밀번호가 서로 일치하지 않습니다.");
      }
      const data = await api(signup ? "/api/register" : "/api/login", {
        method: "POST", body: JSON.stringify({
          username, password: password.value, otp:otp?.value.trim(),
          ...(adding ? {addAccount:true, currentUsername:passwordAccount} : {})
        })
      });
      if (signup) {
        if (form.isConnected) openMemberPage(loggedInName ? "add" : "login", true, username, data.message || "회원가입이 완료되었습니다. 로그인해 주세요.");
        return;
      }
      password.value = "";
      identityChannel?.postMessage("changed");
      await refreshIdentity();
      if (!loggedInName || loggedInName !== data.username) throw Error("로그인 상태를 확인할 수 없습니다. 쿠키 설정을 확인해 주세요.");
      if (!form.isConnected) return;
      if (adding) memberReturn.accountMessage = loggedInName + " 계정을 추가했습니다. 프로필에서 바로 전환할 수 있습니다.";
      if (memberReturn.openSaved) {
        memberReturn.refresh = true;
        delete memberReturn.openSaved;
        openMemberPage("saved");
      } else if (memberReturn.starTitle) {
        const target = memberReturn.starTitle;
        delete memberReturn.starTitle;
        try {
          await saveStar(target, true);
          if (memberReturn) memberReturn.starMessage = "내 문서함에 추가했습니다.";
        } catch (error) {
          if (memberReturn) memberReturn.starMessage = error.message;
        }
      }
    };
  } else if (mode === "password") {
    const current = memberField(form, "password-current", "현재 비밀번호", {type: "password", autocomplete: "current-password"});
    const next = memberField(form, "password-new", "새 비밀번호", {
      type: "password", autocomplete: "new-password", min: 8, limit: 200, help: "8~200자로 입력하세요."
    });
    const confirm = memberField(form, "password-confirm", "새 비밀번호 확인", {type: "password", autocomplete: "new-password", min: 8, limit: 200});
    label = title;
    focus = current;
    save = async () => {
      if (next.value !== confirm.value) { confirm.focus(); throw Error("새 비밀번호가 서로 일치하지 않습니다."); }
      const result = await api("/api/account/password", {
        method: "POST", body: JSON.stringify({username:passwordAccount, currentPassword: current.value, newPassword: next.value, otp:otp?.value.trim()})
      });
      sessionStorage.setItem(NAME_SETTING, result.username);
      await refreshIdentity();
      identityChannel?.postMessage("changed");
      if (form.isConnected) alert(result.message || "비밀번호가 변경되었습니다.");
    };
  } else if (mode === "saved") {
    showSavedPages(form, status);
    heading.focus({preventScroll: true});
    return;
  } else if (mode === "admins") {
    showAdminRoles(form, status);
    heading.focus({preventScroll: true});
    return;
  } else {
    form.onsubmit=event=>event.preventDefault();
    addText(form, "h2", "Aonix (아오닉스)");
    addText(form, "p", "지식을 연결하는 위키 엔진");
    const details = document.createElement("dl");
    for (const [term, description] of [
      ["엔진 버전", "Aonix 1.0.0"], ["지원 문법", "나무마크"]
    ]) {
      addText(details, "dt", term);
      addText(details, "dd", description);
    }
    form.append(details);
    addText(form, "p", "편집기 미리보기와 저장한 문서에 같은 나무마크 문법이 적용됩니다.");
    syncParserLab(form,api,isWikiAdmin&&!contributionBlocked?loggedInName:"",previewingParser(),toggleParser);
    heading.focus({preventScroll: true});
    return;
  }
  const submit = addText(actions, "button", label);
  submit.id = "member-submit";
  setAonIconLabel(submit, ({login: "log-in", add: "user-plus", signup: "user-plus", password: "lock-keyhole"})[mode] || "save", label);
  submit.type = "submit";
  form.append(status, actions);
  if (mode === "add") {
    addText(form, "p", "개인 기기에서만 계정을 추가하세요. 로그인 중에는 프로필에서 비밀번호 없이 바로 전환할 수 있습니다. 이 브라우저의 모든 탭에 함께 적용됩니다.").className = "account-scope";
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled || switchingAccount) return;
    submit.disabled = true;
    status.className = "";
    status.textContent = "";
    try {
      await save();
      if (form.isConnected) {
        memberReturn.refresh = true;
        returnFromMember();
      }
    } catch (error) {
      if (!form.isConnected) return;
      if (mode === "add" && !error.otpRequired && [401,409].includes(error.status)) {
        await refreshIdentity();
        if (!form.isConnected) return;
        if (loggedInName !== passwordAccount) return identityChanged(error.message);
      }
      if (error.otpRequired) {
        if (!otp) {
          otp = memberField(form, "auth-otp", "인증 앱 코드 또는 복구 코드", {
            autocomplete:"one-time-code", limit:24,
            help:"인증 앱의 새 6자리 코드 또는 사용하지 않은 복구 코드를 입력하세요."
          });
          form.insertBefore(otp.closest(".member-field"), status);
          $("auth-username")?.addEventListener("input", () => {
            otp?.closest(".member-field").remove();
            otp = null;
            status.textContent = "";
          }, {once:true});
        }
        otp.value = "";
        otp.focus();
      }
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
  (focus || heading).focus({preventScroll: true});
}
function openLogin() { openMemberPage("login"); }
$("login").onclick = async () => {
  if (!loggedInName) return openLogin();
  try { await api("/api/logout", {method: "POST"}); }
  catch (error) { alert(error.message); return; }
  sessionStorage.removeItem(NAME_SETTING);
  switchAccounts = [];
  invalidateNamuDatabaseCache();
  loggedInName = "";
  isWikiAdmin = false;
  currentRole = "anonymous";
  if (!$("editor-view").hidden) {
    $("editor-public-ack").checked = false;
    syncEditorSaveButton();
  }
  await refreshIdentity();
  identityChannel?.postMessage("changed");
  identityChanged();
};
$("change-password").onclick = () => openMemberPage("password");
$("my-profile").onclick = () => openMemberPage("profile");
$("my-document").onclick = () => { if (loggedInName) openPage("사용자:" + loggedInName); };
$("my-saved").onclick = $("saved-pages").onclick = () => openMemberPage("saved");
$("account-add").onclick = () => openMemberPage("add");
$("notification-toggle").onclick = () => {
  closeHeaderMenu();
  openMemberPage("notifications");
};
// Cookies are shared between tabs. Notify peers without sending account data.
async function syncBrowserIdentity() {
  const before = loggedInName, role = currentRole;
  await refreshIdentity();
  if (before === loggedInName && role === currentRole) return;
  identityChanged(loggedInName ? loggedInName + " 계정으로 변경되었습니다." : "로그아웃되었습니다.");
}
identityChannel?.addEventListener("message", syncBrowserIdentity);
window.addEventListener("pageshow", event => { if (event.persisted) syncBrowserIdentity(); });
$("admin-roles").onclick = () => openMemberPage("admins");
$("labs").onclick = () => openMemberPage("info");
async function showAdminRoles(form, status) {
  const endpoint = "/api/admin/roles";
  let pending = false;
  form.append(status);
  status.textContent = "관리자 목록을 불러오고 있습니다.";
  function render({admins, history}, message) {
    form.replaceChildren();
    const field = memberField(form, "admin-username", "회원 아이디", {min:2, limit:20});
    field.placeholder = "관리자로 임명할 회원의 아이디";
    const entry = field.parentElement;
    const grant = addText(entry, "button", "");
    grant.type = "submit";
    grant.id = "admin-grant";
    setAonIconLabel(grant, "user-plus", "권한 부여");
    addText(form, "p", "관리자는 문서 보호, 편집 요청 처리, 사용자 차단을 할 수 있습니다. 관리자 임명과 해제는 소유자만 할 수 있습니다.").className = "role-help";
    status.textContent = message;
    status.className = message ? "member-success" : "";
    form.append(status);
    form.onsubmit = event => {
      event.preventDefault();
      if (!field.value.trim()) { field.focus(); return; }
      confirmChange("grant", field.value.trim());
    };
    const heading = addText(form, "h2", "현재 관리자");
    addText(heading, "span", String(admins.length));
    const list = addText(form, "ul", "");
    list.className = "role-list";
    for (const admin of admins) {
      const row = addText(list, "li", "");
      const info = addText(row, "div", "");
      addText(info, "strong", admin.username);
      if (!admin.canRevoke) {
        addText(row, "span", "소유자").className = "role-owner";
        continue;
      }
      addText(info, "small", discussionDate(admin.grantedAt) + " · " + admin.grantedBy + "님이 부여");
      const revoke = addText(row, "button", "");
      revoke.type = "button";
      revoke.className = "role-revoke";
      setAonIconLabel(revoke, "user-minus", "권한 회수");
      revoke.setAttribute("aria-label", admin.username + "님 관리자 권한 회수");
      revoke.onclick = () => confirmChange("revoke", admin.username);
    }
    addText(form, "h2", "최근 권한 변경");
    if (!history.length) {
      addText(form, "p", "아직 변경 기록이 없습니다.");
      return;
    }
    const log = addText(form, "ol", "");
    log.className = "role-list role-log";
    for (const item of history) {
      const row = addText(log, "li", "");
      const info = addText(row, "div", "");
      addText(info, "strong", item.username);
      addText(info, "small", discussionDate(item.createdAt) + " · " + item.actor);
      addText(row, "span", item.action === "grant" ? "부여" : "회수").className = "role-" + item.action;
    }
  }
  async function refresh(message = "") {
    try {
      const data = await api(endpoint);
      if (form.isConnected) render(data, message);
    } catch (error) {
      form.replaceChildren(status);
      status.className = "";
      status.textContent = [message, error.message].filter(Boolean).join(" ");
      if (error.status !== 403) {
        const retry = addText(form, "button", "다시 시도");
        retry.type = "button";
        retry.onclick = () => refresh(message);
      }
    }
  }
  function confirmChange(action, username) {
    if (pending) return;
    const grant = action === "grant";
    const label = grant ? "권한 부여" : "권한 회수";
    requestDialog("관리자 " + label, label, body => {
      const question = addText(body, "p", "");
      addText(question, "strong", username);
      question.append(grant ? "님에게 관리자 권한을 부여할까요?" : "님의 관리자 권한을 회수할까요?");
      addText(body, "p", grant ? "이 회원은 보호된 문서를 편집하고 사용자를 차단할 수 있습니다." : "바로 일반 회원으로 돌아가며 기존 기여 내역은 유지됩니다.");
    }, async () => {
      if (pending || !form.isConnected) return;
      pending = true;
      try {
        const result = await api(endpoint, {method:"POST", body:JSON.stringify({username, action})});
        if (form.isConnected) await refresh(result.username + "님의 관리자 권한을 " + (grant ? "부여했습니다." : "회수했습니다."));
      } finally { pending = false; }
    });
  }
  await refresh();
}

$("page-protection").onclick=()=>protectionDialog(currentTitle, currentProtection);
function protectionDialog(title, protection, fromAcl = false) {
 if(!isWikiAdmin||!title)return;
 showDialog("문서 편집 보호",[
  {id:"protection-level",label:"편집 보호 수준",value:protection.level||"none"},
  {id:"protection-reason",label:"보호 사유 (선택)",value:protection.reason||"",placeholder:"예: 반복적인 문서 훼손"}
 ],async()=>{
  const level=$("protection-level").value;
  const result=await api("/api/page/protection",{method:"PUT",body:JSON.stringify({title,level,reason:$("protection-reason").value})});
  invalidateNamuDatabaseCache();
  $("dialog").close();
  loadGlobalRail();
  if (fromAcl) return loadAclPage(title);
  currentProtection={level:result.protection.level,reason:result.protection.reason||""};
  await loadPage(title,false);
 },"적용");
 const select=document.createElement("select");select.id="protection-level";
 [["none","보호 안 함"],["registered","로그인 회원만 편집"],["admin","관리자만 편집"]].forEach(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;select.append(option)});
 select.value=protection.level||"none";
 const label=[...$("dialog-body").querySelectorAll("label")].find(node=>node.textContent==="편집 보호 수준");
 const oldInput=$("protection-level");if(oldInput)oldInput.replaceWith(select);else if(label)label.after(select);
};
$("official-document").onclick=async()=>{
 if(!isWikiAdmin||!currentTitle)return;
 const next=!currentOfficial;
 try{
  const result=await api("/api/page/official",{method:"PUT",body:JSON.stringify({title:currentTitle,official:next})});
  currentOfficial=Boolean(result.official);
  $("official-status").hidden=!currentOfficial;
  if(currentOfficial)setAonIconLabel($("official-status"),"badge-check","공식 문서");
  applyDocumentActionIcons();
 }catch(error){alert(error.message)}
};
$("delete-page").onclick=async()=>{
 const fromEditor = !$("editor-view").hidden;
 const title = fromEditor ? editorOriginalTitle : currentTitle;
 if (!canDeleteDocument(title) || (fromEditor ? editorIsNew || editorRequestMode : $("delete-page").hidden)) return;
 const deletingDescription = title.startsWith("파일:") && (fromEditor ? editorImage : $("file-panel"));
 const reason = window.prompt((deletingDescription ? "‘"+title+"’의 설명을 삭제할까요? 원본 이미지와 업로드 정보, 이전 판은 남습니다." :
   "‘"+title+"’ 문서를 삭제할까요? 문서 역사와 이전 판은 남습니다.") +
   (fromEditor ? "\n저장하지 않은 편집 내용은 사라집니다." : "") +
   "\n삭제 사유 (선택, 최대 200자) · 문서 역사에 공개됩니다.", "");
 if (reason === null) return;
 if (reason.trim().length > 200) {
  window.alert("삭제 사유는 200자 이하로 작성해 주세요.");
  return;
 }
 const requestId = pageNavigationSequence;
 try {
  await api("/api/page?title="+encodeURIComponent(title),{method:"DELETE",body:JSON.stringify({reason})});
  invalidateNamuDatabaseCache();
  if(requestId !== pageNavigationSequence) return;
  if (fromEditor) {
   clearTimeout(editorDraftTimer);
   sessionStorage.removeItem("aonwiki-draft");
  }
  history.replaceState(null, "", routeFor(title));
  await loadPage(title, false);
  loadGlobalRail();
 } catch(error) {
  if (requestId === pageNavigationSequence) $(fromEditor ? "editor-status" : "message").textContent=error.message;
 }
};

let editorOriginalTitle = "";
let editingLicensePage = false;
let editorOriginalSource = "";
let editorReturnTitle = "";
let editorIsNew = false;
let creatingFileDescription = false;
let editorImage = null;
let editorDraftTimer = 0;
let editorSavePending = false;
const EDITOR_CONSENT_REQUIRED = "저장하려면 CC0 기여 조건에 동의해 주세요.";

function focusAonWikiEditor() {
  $("editor-content")?.focus();
}

function syncEditorIdentity() {
  const anonymousEditing = !loggedInName && !isWikiAdmin;
  const isHome = editorOriginalTitle === FRONT_PAGE || editorOriginalTitle === "대문";
  const license = editingLicensePage || editorOriginalTitle === LICENSE_TITLE;
  const deleteButton = $("editor-delete-action");
  deleteButton.disabled = editorIsNew || editorRequestMode || !canDeleteDocument(editorOriginalTitle);
  deleteButton.title = license ? "라이선스는 삭제할 수 없습니다." : isHome ? "대문은 삭제할 수 없습니다." :
    anonymousEditing ? "로그인 후 삭제할 수 있습니다." :
    contributionBlocked ? "차단 중에는 삭제할 수 없습니다." :
    deleteButton.disabled ? "편집 권한이 있어야 삭제할 수 있습니다." : "문서 삭제";
  $("editor-title").readOnly = isHome || license || editorRequestMode || (!editorIsNew && (anonymousEditing || documentRights.canMove === false));
  const mayRename = editorImage?.canRename && !editorRequestMode && !anonymousEditing && !contributionBlocked;
  $("editor-move-action").disabled = editorIsNew || (!mayRename && $("editor-title").readOnly);
  $("editor-move-action").title = license ? "라이선스는 이동할 수 없습니다." : isHome ? "대문은 이동할 수 없습니다." :
    editorRequestMode ? "편집 요청으로 문서를 이동할 수 없습니다." : anonymousEditing ? "로그인 후 이동할 수 있습니다." : "문서 이동";
  if (editorImage && !editorRequestMode) {
    $("editor-move-action").title = mayRename ? "파일 이름 변경" : "파일 이름을 변경할 권한이 없습니다.";
    deleteButton.title = creatingFileDescription ? "아직 삭제할 파일 설명이 없습니다." : "파일 설명 삭제";
  }
  editorMenu.hidden = editorIsNew;
  const stale = editorProposal && editorProposal.base_updated_at !== editorBaseUpdatedAt;
  $("editor-request-notice").hidden = !editorRequestMode || (!requestRedirected && !stale);
  $("editor-request-notice").querySelector("strong").nextSibling.textContent = stale
    ? " 이 편집 요청의 기준 판이 변경되었습니다." : " 이 문서를 직접 편집할 권한이 없어 편집 요청으로 이동했습니다.";
  const reason = $("editor-request-reason");
  reason.replaceChildren();
  if (stale) reason.textContent = "비교 탭에서 최신 판의 변경 내용을 확인한 뒤 요청을 수정해 주세요.";
  else if (requestRedirected) appendAclNotice(reason, editorOriginalTitle);
  $("editor-ip-warning").hidden = !anonymousEditing;
  $("editor-login-note").hidden = anonymousEditing;
  $("editor-ip-warning").textContent = editorRequestMode
    ? "로그인하지 않고 편집 요청을 제출하면 요청 기록에 본인이 사용하는 IP(" + (currentVisitorIp||"확인할 수 없음") + ") 주소 전체가 기록됩니다."
    : "로그인하지 않고 저장하면 편집 역사에 본인이 사용하는 IP(" + (currentVisitorIp||"확인할 수 없음") + ") 주소 전체가 영구히 기록됩니다.";
  if (!anonymousEditing) $("editor-login-note").textContent = "로그인 계정이 편집 기록에 표시됩니다.";
  $("editor-public-ack").setAttribute("aria-describedby", "editor-terms " + (anonymousEditing ? "editor-ip-warning" : "editor-login-note"));
}

function syncEditorSaveButton() {
  const accepted = $("editor-public-ack").checked;
  $("editor-save").disabled = !accepted || editorSavePending;
  const label = editorIsNew ? "문서 등록" : "저장";
  const pendingLabel = editorRequestMode ? "요청 제출 중…" : "저장 중…";
  $("editor-save").textContent = editorSavePending ? pendingLabel : label;
  $("editor-save-note").hidden = accepted;
  if (accepted) $("editor-save").removeAttribute("aria-describedby");
  else $("editor-save").setAttribute("aria-describedby", "editor-save-note");
}
$("editor-public-ack").addEventListener("change", () => {
  syncEditorSaveButton();
  if ($("editor-status").textContent === EDITOR_CONSENT_REQUIRED) $("editor-status").textContent = "";
});
let editorProposal = null;
let editorBaseUpdatedAt = "";
let requestRedirected = false;
function appendAclNotice(parent, title) {
  const adminOnly = title === FRONT_PAGE || title === "대문" || title === LICENSE_TITLE || currentProtection.level === "admin";
  const requirement = adminOnly ? "관리자" : "로그인한 회원";
  parent.append("편집 권한이 부족합니다. " + (adminOnly || currentProtection.level === "registered" ? requirement + "만 직접 편집할 수 있습니다. " : "") + "해당 문서의 ");
  aclLink(parent, title, "document", "edit", "ACL 탭");
  parent.append("을 확인하시기 바랍니다.");
}
function showNoPermission(title, missing = false) {
  requestDialog("편집", "ACL 확인", body => addText(body, "p", missing ?
    "이 문서를 만들 권한이 없습니다." : "이 문서는 편집 및 편집 요청 권한이 제한되어 있습니다."), () => {
    history.pushState(null, "", aclRoute(title));
    return loadAclPage(title);
  });
}
function startEditRequest(title = currentTitle) {
  if (!title) return;
  requestDialog("편집", "편집 요청", body => appendAclNotice(addText(body,"p",""), title),
    () => editPage(title, currentContent, {request:true, redirected:true}));
}
$("new-edit-request").onclick = () => editPage(currentTitle, currentContent, {request:true});

async function editPage(title = currentTitle, content = currentContent, options = {}) {
  editingLicensePage = Boolean(options.licensePage);
  editorRequestMode=Boolean(options.request);
  editorProposal = options.proposal || null;
  editorBaseUpdatedAt = "";
  requestRedirected = Boolean(options.redirected);
  const navigationId = ++pageNavigationSequence;
  editorOriginalTitle = String(title || "");
  creatingFileDescription = false;
  editorImage = null;
  let revisionNumber = null;
  // Refresh the source even when arriving from server-rendered or deferred markup.
  if (editorOriginalTitle) {
    try {
      const latest = await api("/api/page?title=" + encodeURIComponent(editorOriginalTitle) + "&revision=1");
      if (navigationId !== pageNavigationSequence) return;
      if (!latest.page && latest.canCreate === false) return showNoPermission(title, true);
      if (latest.image) editorImage = {...latest.image, canRename:latest.canRenameImage === true};
      if (latest.image && !latest.page) {
        editorOriginalTitle = currentTitle = "파일:" + latest.image.filename;
        documentRights = {canMove:false, canDelete:false, canRequest:false, virtualImage:true};
        creatingFileDescription = true;
        revisionNumber = latest.revisionNumber || 1;
        content = "";
      }
      if (latest.page && typeof latest.page.content === "string") {
        editorBaseUpdatedAt = latest.page.updated_at || "";
        revisionNumber = latest.page.revisionNumber;
        content = latest.page.content;
        currentContent = latest.page.content;
        currentTitle = latest.page.title || editorOriginalTitle;
        editorOriginalTitle = currentTitle;
        currentProtection = {level: latest.page.protectionLevel || "none", reason: latest.page.protectionReason || ""};
        currentCanEdit = latest.page.canEdit;
        documentRights = {canDelete:latest.page.canDelete, canMove:latest.image ? false : latest.page.canMove, canRequest:latest.page.canRequest};
        if ((editorRequestMode && latest.page.canRequest === false) || (!editorRequestMode && latest.page.canEdit === false)) {
          if (editorRequestMode && options.routed) { history.replaceState(null, "", aclRoute(title, "document", "edit_request")); readRoute(); }
          else if (documentRights.canRequest === false) showNoPermission(title);
          else startEditRequest(title);
          return;
        }
      }
    } catch (error) {
      if (error.code === "READ_DENIED") { loadPage(editorOriginalTitle, false); return; }
      if (/^(?:파일|file):/i.test(editorOriginalTitle)) {
        // Never fall back to an empty draft if the first description was
        // created by another editor while the file was open.
        const target = editorOriginalTitle;
        history.replaceState(null, "", routeFor(target));
        await loadPage(target, false);
        if (currentTitle === target && !$("document-view").hidden && !$("message").textContent)
          $("message").textContent = "최신 파일 설명을 확인하지 못했습니다. 편집을 다시 눌러 주세요.";
        return;
      }
      console.warn("편집 원문 새로 불러오기 실패:", error);
    }
  }
  if (navigationId !== pageNavigationSequence) return;
  if (editorRequestMode && !editorBaseUpdatedAt) {
    alert("편집 요청의 기준 판을 불러오지 못했습니다. 대상 문서를 다시 확인해 주세요.");
    if (options.routed) { history.replaceState(null, "", routeFor(editorOriginalTitle)); loadPage(editorOriginalTitle, false); }
    return;
  }
  editorReturnTitle = String(currentTitle || editorOriginalTitle || "");
  editorIsNew = !editorOriginalTitle;
  if (!identityResolved) await initialIdentity;
  else if (!loggedInName && !isWikiAdmin && !currentVisitorIp && !pauseBackgroundReads()) {
    try { currentVisitorIp = String((await api("/api/me", {background:true})).ip || ""); } catch {}
  }
  if (navigationId !== pageNavigationSequence) return;
  // A direct edit must survive refresh and let Back return to the article.
  if (!editorRequestMode && editorOriginalTitle && !editingLicensePage) {
    const editUrl = routeFor(editorOriginalTitle) + "#/edit";
    if (location.pathname + location.search + location.hash !== editUrl) history.pushState(null, "", editUrl);
  }
  if (editorRequestMode && !options.routed && !editorProposal) {
    const params = new URLSearchParams({title:editorOriginalTitle});
    if (requestRedirected) params.set("redirected", "1");
    history.pushState(null, "", "#/new-edit-request?" + params);
  }
  $("editor-view").toggleAttribute("data-request", editorRequestMode);
  $("editor-move-action").querySelector("[data-aon-icon]").dataset.aonIcon = "doc-move";
  $("request-sharing").hidden = !editorRequestMode;
  $("request-publish").checked = Boolean(editorProposal?.published);
  $("request-publish").disabled = Boolean(editorProposal);
  $("request-sharing").querySelector("span").textContent = editorProposal
    ? (editorProposal.published ? "공개 요청입니다. 수정한 내용도 공개됩니다." : "승인 전에는 요청자와 관리자만 내용을 볼 수 있습니다.")
    : "승인 전에도 요청 내용과 요약, 계정명을 공개합니다. 비로그인 IP는 관리자만 볼 수 있습니다.";
  document.title = (editorIsNew ? "새 문서 작성" : editorOriginalTitle + (editorRequestMode ? " 편집 요청" : " (편집)")) + " - AonWiki";
  $("search-view").hidden = true;
  $("document-view").hidden = true;
  $("discussion-view").hidden = true;
  $("editor-view").hidden = false;
  setWorkspace("editor");
  $("home").classList.remove("active");
  $("new").classList.add("active");
  if (editorIsNew) $("editor-heading").textContent = editingLicensePage ? "라이선스 작성" : "새 문서 작성";
  else setEditorDocumentHeading();
  $("editor-breadcrumb").textContent = editorRequestMode ? "(편집 요청)" : revisionNumber ? "(r" + revisionNumber + " 편집)" : "(편집)";
  $("editor-breadcrumb").hidden = editorIsNew;
  $("editor-publish-title").textContent = editorRequestMode ? "편집 요청" : editorIsNew ? "문서 등록" : "변경 사항 저장";
  setAonIconLabel($("editor-jump"), "arrow-down-to-line", editorRequestMode ? "제출로 이동" : editorIsNew ? "등록으로 이동" : "저장으로 이동");
  $("editor-save-note").textContent = editorRequestMode ? "편집 요청을 제출하려면 기여 조건에 동의해 주세요." : "저장하려면 기여 조건에 동의해 주세요.";
  $("editor-title-wrap").hidden = false;
  $("editor-title-wrap").querySelector("label").textContent = "문서 제목";
  const titleFieldRow=$("editor-title-wrap").closest(".editor-title-field");
  if(titleFieldRow)titleFieldRow.hidden=!editorIsNew;
  $("editor-title-help").hidden = true;
  $("editor-title").value = editorIsNew ? String(options.initialTitle || "") : editorOriginalTitle;
  $("editor-backlinks-action").hidden = editorIsNew;
  $("editor-title").disabled = false;
  $("editor-public-ack").checked = false;
  syncEditorIdentity();
  // Keep the fetched revision as the comparison baseline, even when a draft is restored.
  editorOriginalSource = String(content || "").replace(/\r\n?/g, "\n");
  // Keep the original source as the diff baseline. Opening an edit or
  // cancelling it must not create a page or change the upload revision.
  const starter = editorImage && !editorOriginalSource ? initialFileSource(editorImage) : editorOriginalSource;
  let editorText = editorProposal?.proposed_content ?? starter;
  try {
    const draft = JSON.parse(sessionStorage.getItem("aonwiki-draft") || "null");
    const draftHasChanges = draft && draft.originalTitle === editorOriginalTitle &&
      (!editingLicensePage || draft.title === LICENSE_TITLE) &&
      Boolean(draft.request) === editorRequestMode && (draft.proposalId || 0) === (editorProposal?.id || 0) &&
      ((typeof draft.content === "string" && draft.content !== editorText) ||
       (typeof draft.title === "string" && draft.title !== $("editor-title").value));
    if (draftHasChanges && confirm("저장되지 않은 편집 초안이 있습니다. 복구할까요?")) {
      if (typeof draft.content === "string") editorText = draft.content;
      if (!$("editor-title").readOnly && typeof draft.title === "string") $("editor-title").value = draft.title;
    }
  } catch {}
  if (options.appendMarkup) editorText += (editorText ? "\n\n" : "") + options.appendMarkup;
  $("editor-content").value = editorText;
  $("editor-content").setSelectionRange(0, 0);
  $("editor-tools").open = false;
  const spellingNote = $("editor-spelling-note");
  if (spellingNote) {
    spellingNote.replaceChildren();
    const check = addText(spellingNote, "button", "맞춤법 검사");
    check.type = "button";
    check.id = "editor-check-spelling";
    check.onclick = runEditorCorrectionBot;
    spellingNote.append(editingLicensePage ? "라이선스는 자동 교정하지 않습니다." :
      (editorRequestMode ? "승인할 때" : "저장할 때") + " 수정한 줄에서 명확한 오류를 찾으면 봇이 원문과 교정판을 따로 남깁니다.");
  }
  $("editor-spelling-result")?.remove();
  // setEditorMode below paints the complete source once the editor is visible.
  $("editor-counter").textContent = editorText.length.toLocaleString("ko-KR") + " / 200,000자";
  $("editor-summary").value = editorProposal?.summary || "";
  $("editor-status").textContent = "";
  $("editor-file-panel")?.remove();
  $("editor-view").toggleAttribute("data-file-edit", Boolean(editorImage));
  $("editor-preview").replaceChildren();
  $("editor-comparison").replaceChildren();
  setEditorMode("write", { render: false });
  $("editor-code-pane").scrollTop = 0;
  $("editor-draft-indicator").textContent = "초안 자동 저장";
  if (options.appendMarkup) scheduleEditorDraftSave();
  if ($("editor-help").open) $("editor-help").close();
  $("editor-help-toggle").setAttribute("aria-expanded", "false");
  syncEditorSaveButton();
  requestAnimationFrame(() => {
    window.scrollTo({top:0,left:0,behavior:"auto"});
  });
}

function cancelEditor(event) {
  event.preventDefault();
  event.stopPropagation();
  if (typeof editorPreviewTimer !== "undefined") clearTimeout(editorPreviewTimer);
  if (editorDraftTimer) clearTimeout(editorDraftTimer);
  editorDraftTimer = 0;
  sessionStorage.removeItem("aonwiki-draft");
  document.body.classList.remove("editor-active");
  if (editorProposal) {
    loadTalkRequest(editorProposal.id);
    return;
  }
  if (editingLicensePage) return loadSpecialPage("license", false);
  const destination = editorReturnTitle || editorOriginalTitle;
  editorReturnTitle = "";
  if (destination) {
    history.replaceState(null, "", routeFor(destination));
    loadPage(destination, false);
  } else {
    showHome(true);
  }
}
$("editor-cancel").addEventListener("click", cancelEditor);
$("editor-backlinks-action").onclick = () => {
  if (!editorIsNew) loadBacklinks(editorOriginalTitle, true);
};
function setEditorDocumentHeading() {
  const link = workspaceDocumentLink(editorOriginalTitle);
  const colon = editorOriginalTitle.indexOf(":");
  if (colon > 0) {
    link.replaceChildren();
    addText(link, "span", editorOriginalTitle.slice(0, colon)).className = "request-namespace";
    link.append(editorOriginalTitle.slice(colon));
  }
  $("editor-heading").replaceChildren(link);
}
$("editor-move-action").onclick = () => {
  if ($("editor-move-action").disabled) return;
  if (editorImage) {
    if (!editorImage.canRename || editorRequestMode) return;
    const file = editorImage, sequence = pageNavigationSequence;
    return renameFile(file.key, file.filename, async result => {
      if (sequence !== pageNavigationSequence || file !== editorImage || $("editor-view").hidden) return;
      // Renaming and saving a description are separate actions. Preserve
      // the in-progress text, caret and summary even when the title changes.
      file.filename = result.filename;
      currentTitle = editorOriginalTitle = editorReturnTitle = "파일:" + result.filename;
      $("editor-title").value = currentTitle;
      setEditorDocumentHeading();
      document.title = currentTitle + " (편집) - AonWiki";
      history.replaceState(null, "", routeFor(currentTitle) + "#/edit");
      clearTimeout(editorDraftTimer);
      editorDraftTimer = 0;
      saveEditorDraft();
      if (!$("editor-preview-pane").hidden) renderEditorPreview();
      $("editor-breadcrumb").textContent = "(편집)";
      try {
        const latest = await api("/api/page?" + new URLSearchParams({title:currentTitle, revision:1}));
        const number = latest.page?.revisionNumber || latest.revisionNumber;
        if (sequence === pageNavigationSequence && number) $("editor-breadcrumb").textContent = "(r" + number + " 편집)";
      } catch { /* The rename is committed even if the label could not be refreshed. */ }
    });
  }
  const titleField = $("editor-title");
  if (!titleField || titleField.readOnly) return;
  const titleFieldRow=titleField.closest(".editor-title-field");
  if(titleFieldRow)titleFieldRow.hidden=false;
  $("editor-title-help").hidden = false;
  titleField.focus();
  titleField.select();
};
$("editor-delete-action").onclick = () => {
  if ($("editor-delete-action").disabled) return;
  $("delete-page").click();
};
const editorMenu = document.querySelector(".editor-context-actions");
$("editor-help-toggle").onclick = () => {
  $("editor-help").showModal();
  $("editor-help-toggle").setAttribute("aria-expanded", "true");
};
$("editor-help-close").onclick = () => $("editor-help").close();
$("editor-help").addEventListener("close", () => $("editor-help-toggle").setAttribute("aria-expanded", "false"));
function focusPublishPanel() {
  $("editor-publish").scrollIntoView({block: "nearest"});
  $("editor-summary").focus();
}
$("editor-jump").onclick = focusPublishPanel;
const editorTabs = [...document.querySelectorAll("#editor-view .editor-tabs [role=tab], #editor-tab-compare")];
editorTabs.forEach((tab, i) => tab.addEventListener("keydown", event => {
  const last = editorTabs.length - 1;
  const next = {Home: 0, End: last, ArrowLeft: i ? i - 1 : last, ArrowRight: i === last ? 0 : i + 1}[event.key];
  if (typeof next !== "number") return;
  event.preventDefault();
  if (editorTabs[next].id === "editor-tab-compare") $("editor-tools").open = true;
  editorTabs[next].focus();
  editorTabs[next].click();
}));
function setEditorMode(mode, { render = true } = {}) {
  wikiCompletion.close();
  const nextMode = ["write", "raw", "preview", "compare"].includes(mode) ? mode : "write";
  const codePane = $("editor-code-pane");
  const previewPane = $("editor-preview-pane");
  const comparePane = $("editor-compare-pane");
  const workspace = $("editor-workspace");
  const codeWrap = $("editor-code-wrap");
  if (!codePane || !previewPane || !workspace || !codeWrap) return;
  clearTimeout(editorPreviewTimer);
  if (nextMode !== "preview" && !previewPane.hidden) {
    const preview = $("editor-preview");
    // A slow preview must not repopulate the next document's preview or status.
    serverRenderVersions.set(preview, (serverRenderVersions.get(preview) || 0) + 1);
    preview.removeAttribute("aria-busy");
    preview.replaceChildren();
    $("editor-file-panel")?.remove();
    $("editor-preview-categories").hidden = true;
  }
  workspace.dataset.mode = nextMode;
  if (workspace.getBoundingClientRect().top < 0) {
    $("editor-view").querySelector(".editor-toolbar-line").scrollIntoView({block:"start"});
  }
  codePane.hidden = nextMode === "preview" || nextMode === "compare";
  previewPane.hidden = nextMode !== "preview";
  comparePane.hidden = nextMode !== "compare";
  $("editor-preview").hidden = nextMode !== "preview";
  codeWrap.classList.toggle("raw-mode", nextMode === "raw");
  [
    ["editor-tab-write", "write"],
    ["editor-tab-raw", "raw"],
    ["editor-tab-preview", "preview"],
    ["editor-tab-compare", "compare"]
  ].forEach(([id, value]) => {
    const active = value === nextMode;
    const button = $(id);
    button.classList.toggle("active", active);
    button.tabIndex = active ? 0 : -1;
    button.setAttribute("aria-selected", active ? "true" : "false");
  });
  if (!codePane.hidden) updateEditorHighlight({ immediate: true });
  if (render && nextMode === "preview") {
    previewPane.querySelector(".editor-preview-page").scrollTop = 0;
    renderEditorPreview();
  }
  if (nextMode === "compare") {
    $("editor-tools").open = true;
    renderSourceDiff($("editor-comparison"), editorOriginalSource, $("editor-content").value, "원문", "편집 중");
  }
}
let editorPreviewTimer = null;
async function renderEditorPreview() {
  const preview = $("editor-preview");
  const status = $("editor-preview-status");
  if (!preview || $("editor-preview-pane").hidden) return;
  clearTimeout(editorPreviewTimer);
  const title = $("editor-title").value.trim() || editorOriginalTitle || "미리보기";
  const source = $("editor-content").value;
  $("editor-preview-title").textContent = title;
  $("editor-preview-title").hidden = !editorIsNew && title === editorOriginalTitle;
  $("editor-preview-categories").hidden = true;
  $("editor-file-panel")?.remove();
  if (status) status.textContent = "미리보기를 불러오는 중…";
  try {
    const current = () => !$("editor-preview-pane").hidden && source === $("editor-content").value &&
      title === ($("editor-title").value.trim() || editorOriginalTitle || "미리보기");
    const metadata = await renderNamuMarkup(source, preview, title, null, current);
    if (!metadata || !current()) return;
    renderDocumentMetadata(preview, metadata, title, $("editor-content").value);
    if (editorImage) renderFilePanel(editorImage, metadata.fileDetails, preview);
    if (status) status.textContent = editorImage || source.trim() ? "" : "작성한 내용이 없습니다.";
  } catch (error) {
    if (status) status.textContent = "미리보기를 불러오지 못했습니다: " + String(error?.message || error);
    console.warn("Worker SSR preview failed", error);
  }
}
function scheduleServerEditorPreview() {
  clearTimeout(editorPreviewTimer);
  editorPreviewTimer = setTimeout(() => {
    if ($("editor-preview-pane").hidden) return;
    renderEditorPreview();
  }, 650);
}
$("editor-tab-write").onclick = () => setEditorMode("write", { render: false });
$("editor-tab-raw").onclick = () => setEditorMode("raw", { render: false });
$("editor-tab-preview").onclick = () => setEditorMode("preview");
$("editor-tab-compare").onclick = () => setEditorMode("compare");
$("editor-preview-refresh").onclick = () => renderEditorPreview();
const sourceInput = $("editor-content");
const wikiCompletion = createWikiCompletion({
  api, icon:createAonUiIcon, bracket:handleNamuSquareBracketKeydown,
  identity:()=>JSON.stringify([loggedInName,currentRole]),
  literal:(value,lineStart,before)=>{
    if (editorInLiteral(before)) return true;
    if (!lineStart) return false;
    const lines=value.slice(0,lineStart-1).split("\n");
    return editorInsideCode(lines,lines.length);
  }
});
wikiCompletion.bind(sourceInput,$("editor-highlight-code"),
  ()=>$("editor-workspace").dataset.mode==="write"&&!$("editor-view").hidden&&!editorSavePending);

let composingSource = false;
sourceInput.addEventListener("compositionstart", () => {
  composingSource = true;
  sourceInput.closest(".editor-code-wrap").classList.add("is-composing");
});
sourceInput.addEventListener("keydown", event => {
  const field = event.currentTarget;
  if (event.defaultPrevented) return;
  if (event.isComposing || event.keyCode === 229 || composingSource) return;
  if ($("editor-workspace").dataset.mode === "write" && handleNamuSquareBracketKeydown(field,event)) return;
  if (event.key === "Escape") {
    event.preventDefault();
    focusPublishPanel();
    return;
  }
  if (event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    field.setRangeText("    ", field.selectionStart, field.selectionEnd, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (event.ctrlKey || event.metaKey) {
    const key = (event.key || "").toLowerCase();
    if (key === "s") {
      event.preventDefault();
      $("editor-form").requestSubmit();
    } else if (key === "b" || key === "i" || key === "k") {
      event.preventDefault();
      insertEditorMarkup(key === "b" ? "bold" : key === "i" ? "italic" : "link");
      if (key === "k") wikiCompletion.refresh(field);
    }
  }
});
function spellingMessage({ count }) {
  return "맞춤법 봇이 " + count.toLocaleString("ko-KR") + "곳을 교정했습니다.";
}
function showSpellingResult(title, correction) {
  const message = $("message");
  if (!correction || currentTitle !== title || currentRevisionId || $("document-view").hidden || message.hasChildNodes()) return;
  const { originalId, revisionId } = correction;
  message.append(spellingMessage(correction) + " ");
  const original = addText(message, "a", "원문 보기");
  original.href = historyRoute(title, {to: originalId, display: "render"});
  message.append(" · ");
  const diff = addText(message, "a", "교정 내역 비교");
  diff.href = historyRoute(title, {from: originalId, to: revisionId, display: "source"});
}

$("editor-form").onsubmit = async event => {
  event.preventDefault();
  if (editorSavePending) return;
  const title = $("editor-title").value.trim();
  const content = $("editor-content").value;
  const summary = $("editor-summary").value.trim();
  const status = $("editor-status");
  status.textContent = "";
  if (!$("editor-public-ack").checked) {
    status.textContent = EDITOR_CONSENT_REQUIRED;
    $("editor-public-ack").focus();
    return;
  }
  if (!title) { status.textContent = "문서 제목을 입력하세요."; $("editor-title").focus(); return; }
  if ((title === FRONT_PAGE || title === "대문") && !isWikiAdmin && !editorRequestMode) { status.textContent = "대문은 위키 관리자만 편집할 수 있습니다."; return; }
  if (title === LICENSE_TITLE && !isWikiAdmin && !editorRequestMode) { status.textContent = "라이선스는 위키 관리자만 편집할 수 있습니다."; return; }
  if (content.length > 200000) { status.textContent = "문서는 200,000자 이하로 작성해 주세요."; return; }
  editorSavePending = true;
  syncEditorSaveButton();
  try {
    if (editorRequestMode) {
      if (!editorBaseUpdatedAt) { status.textContent = "문서의 기준 판을 확인할 수 없습니다. 다시 열어 주세요."; return; }
      if (content === editorOriginalSource) { status.textContent = "변경된 내용이 없습니다."; return; }
      if (editorProposal && editorProposal.base_updated_at !== editorBaseUpdatedAt &&
          !confirm("기준 판이 변경되었습니다. 최신 판과 비교하고 변경 내용을 모두 확인했습니까?")) {
        setEditorMode("compare");
        return;
      }
      const editing = editorProposal;
      const requestId = pageNavigationSequence;
      const requestResult = await api("/api/edit-request", {
        method: editing ? "PATCH" : "POST", headers: editing ? requestHeaders(editing.id) : {},
        body:JSON.stringify({title:editorOriginalTitle, content, summary, consent:true,
          baseUpdatedAt:editorBaseUpdatedAt, publish:$("request-publish").checked,
          ...(editing ? {id:editing.id, version:editing.version, action:"edit"} : {})})
      });
      if (requestResult.key) sessionStorage.setItem("aonwiki-request-" + requestResult.id, requestResult.key);
      if (pageNavigationSequence !== requestId || $("editor-view").hidden) return;
      clearTimeout(editorDraftTimer);
      editorDraftTimer = 0;
      sessionStorage.removeItem("aonwiki-draft");
      document.body.classList.remove("editor-active");
      history.replaceState(null,"","#/discussion-request/" + requestResult.id);
      await loadTalkRequest(requestResult.id);
      return;
    }
    const saveNavigationId = pageNavigationSequence;
    const saved = await api("/api/page", {
      method: "PUT",
      body: JSON.stringify({ title, originalTitle: editorIsNew || creatingFileDescription ? "" : editorOriginalTitle, content, summary, createOnly: editorIsNew || creatingFileDescription, consent: true })
    });
    invalidateNamuDatabaseCache();
    if (saveNavigationId !== pageNavigationSequence || $("editor-view").hidden) return;
    clearTimeout(editorDraftTimer);
    editorDraftTimer = 0;
    sessionStorage.removeItem("aonwiki-draft");
    document.body.classList.remove("editor-active");
    if (editingLicensePage) {
      await loadSpecialPage("license", false);
      return;
    }
    history.replaceState(null, "", routeFor(title));
    const loading = loadPage(title, false);
    const requestId = pageNavigationSequence;
    await loading;
    if (requestId === pageNavigationSequence) showSpellingResult(title, saved.spellingBot);
    loadGlobalRail();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    editorSavePending = false;
    syncEditorSaveButton();
  }
};
function saveEditorDraft() {
  sessionStorage.setItem("aonwiki-draft", JSON.stringify({
    originalTitle: editorOriginalTitle,
    request: editorRequestMode, proposalId: editorProposal?.id || 0,
    title: $("editor-title").value,
    content: $("editor-content").value
  }));
  $("editor-draft-indicator").textContent = "브라우저에 초안 저장됨";
}
window.addEventListener("pagehide", () => {
  if (!editorDraftTimer || $("editor-view").hidden) return;
  clearTimeout(editorDraftTimer);
  editorDraftTimer = 0;
  saveEditorDraft();
});
function scheduleEditorDraftSave() {
  clearTimeout(editorDraftTimer);
  $("editor-draft-indicator").textContent = "초안 저장 중…";
  editorDraftTimer = setTimeout(() => {
    editorDraftTimer = 0;
    saveEditorDraft();
  }, 240);
}
$("editor-title").addEventListener("input", () => {
  if(!editorIsNew)$("editor-heading").textContent=$("editor-title").value.trim() || editorOriginalTitle;
  scheduleEditorDraftSave();
  if (!$("editor-preview-pane").hidden) scheduleServerEditorPreview();
});
$("editor-content").addEventListener("input", () => {
  $("editor-spelling-result")?.remove();
  const content=$("editor-content").value;
  // A file upload can finish while the comparison is visible.
  if (!$("editor-compare-pane").hidden) setEditorMode("write", { render: false });
  $("editor-counter").textContent=content.length.toLocaleString("ko-KR")+" / 200,000자";
  $("editor-status").textContent=content.length>200000?"문서가 200,000자를 초과했습니다.":"";
  scheduleEditorDraftSave();
  updateEditorHighlight();
  if (!$("editor-preview-pane").hidden) scheduleServerEditorPreview();
});

function runEditorCorrectionBot() {
  const field = $("editor-content");
  if (!field || field.readOnly || field.disabled || editorSavePending) return;
  const source = field.value;
  const {selectionStart, selectionEnd, selectionDirection} = field;
  const requestId = pageNavigationSequence;
  const {changes, hasText} = inspectSpelling(source);
  const selected = changes.map(change => !change.review);
  const dialog = $("dialog"), save = $("save");
  const current = () => requestId === pageNavigationSequence && !$("editor-view").hidden &&
    !editorSavePending && !field.readOnly && !field.disabled;

  function replaceDraft(content, start, end) {
    const pane = $("editor-code-pane");
    const scroll = pane.scrollTop;
    field.setRangeText(content, 0, field.value.length, "end");
    field.setSelectionRange(start, end, selectionDirection);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.focus({preventScroll: true});
    pane.scrollTop = scroll;
  }

  function apply() {
    const chosen = changes.filter((change, i) => selected[i]);
    if (!chosen.length) return dialog.close();
    if (!current() || field.value !== source) {
      throw new Error("검사한 뒤 본문이 변경되었습니다. 창을 닫고 다시 검사해 주세요.");
    }
    const result = applySpellingChanges(source, chosen, selectionStart, selectionEnd);
    if (!result) throw new Error("교정 후 문서가 200,000자를 넘습니다. 일부 항목을 해제해 주세요.");
    dialog.close();
    replaceDraft(result.content, result.start, result.end);
    const report = document.createElement("div");
    report.id = "editor-spelling-result";
    report.setAttribute("role", "status");
    report.append(createAonUiIcon("check"), chosen.length.toLocaleString("ko-KR") + "곳을 편집기에 반영했습니다.");
    const revert = addText(report, "button", "되돌리기");
    revert.type = "button";
    revert.prepend(createAonUiIcon("rotate-ccw"));
    revert.onclick = () => {
      if (!current() || field.value !== result.content) return;
      replaceDraft(source, selectionStart, selectionEnd);
    };
    $("editor-spelling-note").after(report);
    report.scrollIntoView({block:"nearest"});
  }

  showDialog("맞춤법과 띄어쓰기", [], apply, "닫기");
  $("dialog-title").prepend(createAonUiIcon("spell-check"), " ");
  const body = $("dialog-body");
  const panel = document.createElement("div");
  panel.id = "editor-spelling-review";
  body.append(panel);
  if (!changes.length) {
    const message = !source.trim() ? "본문을 입력한 뒤 다시 검사해 주세요." :
      hasText ? "검사한 본문에서 교정할 표현을 찾지 못했습니다." : "검사할 한국어 본문이 없습니다.";
    addText(panel, "strong", message);
    if (source.trim()) addText(panel, "p", "자주 틀리는 표현과 띄어쓰기를 검사합니다. 문단 제목, 인용문, 링크와 코드는 그대로 둡니다.").className = "dialog-help";
    return;
  }

  const summary = document.createElement("div");
  summary.className = "spelling-summary";
  panel.append(summary);
  addText(summary, "strong", "교정 후보 " + changes.length.toLocaleString("ko-KR") + "곳");
  const toggle = addText(summary, "button", "");
  toggle.type = "button";
  toggle.className = "button";
  const list = document.createElement("div");
  panel.append(list);
  const more = addText(panel, "button", "더 보기");
  more.type = "button";
  more.className = "button";
  more.prepend(createAonUiIcon("chevron-down"));
  addText(panel, "p", (changes.some(change => change.review) ? "‘문맥 확인’ 항목은 뜻에 맞을 때만 선택하세요. " : "") +
    "선택한 항목은 초안에 반영됩니다. 저장하면 봇이 수정한 줄의 명확한 오류를 다시 확인합니다.").className = "dialog-help";

  let shown = 0, count = selected.filter(Boolean).length;
  function update() {
    const all = count === changes.length;
    setAonIconLabel(toggle, all ? "x" : "check", all ? "전체 해제" : "전체 선택");
    setAonIconLabel(save, count ? "check" : "x", count ? count.toLocaleString("ko-KR") + "곳 적용" : "닫기");
  }
  function showMore() {
    const end = Math.min(shown + 40, changes.length);
    for (; shown < end; shown++) {
      const index = shown, {start, before, after, line, review} = changes[index];
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = selected[index];
      input.onchange = () => {
        selected[index] = input.checked;
        count += input.checked ? 1 : -1;
        update();
      };
      label.append(input);
      const text = document.createElement("span");
      label.append(text);
      addText(text, "small", line + "행" + (review ? " · 문맥 확인" : ""));
      // Include adjacent syllables so a changed stem or space reads naturally.
      const left = source.slice(Math.max(0, start - 8), start).match(/[가-힣]+$/)?.[0] || "";
      const right = source.slice(start + before.length, start + before.length + 8).match(/^[가-힣]+/)?.[0] || "";
      addText(text, "del", left + before + right);
      text.append(" ", createAonUiIcon("arrow-right"), " ");
      addText(text, "ins", left + after + right);
      list.append(label);
    }
    more.hidden = shown === changes.length;
  }
  toggle.onclick = () => {
    const checked = count !== changes.length;
    selected.fill(checked);
    count = checked ? changes.length : 0;
    for (const input of list.querySelectorAll("input")) input.checked = checked;
    update();
  };
  more.onclick = showMore;
  showMore();
  update();
}
$("editor-autocorrect")?.addEventListener("click", runEditorCorrectionBot);

function escapeHighlightText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}
const NAMU_HIGHLIGHT_COLOR_NAMES = new Set((
 "aliceblue antiquewhite aqua aquamarine azure beige bisque black blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgrey darkgreen darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray grey green greenyellow honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgrey lightgreen lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen transparent currentcolor"
).split(/\s+/));

function highlightNamuColorValue(value,interactivePicker=true) {
 const raw=String(value??""),lower=raw.toLowerCase();
 const validHex=/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw);
 const validFunction=/^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\([\d.%\s,+\/-]+\)$/i.test(raw);
 if(!validHex&&!validFunction&&!NAMU_HIGHLIGHT_COLOR_NAMES.has(lower))return escapeHighlightText(raw);
 const pickerMatch=interactivePicker?raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i):null;
 return '<span class="mk-color-value'+(pickerMatch?' mk-color-value-has-picker':'')+'"'+(pickerMatch?' data-source-color="'+escapeHighlightText(raw)+'"':'')+' style="--mk-color-preview:'+escapeHighlightText(lower)+'" title="색상 미리보기: '+escapeHighlightText(raw)+'">'+escapeHighlightText(raw)+'</span>';
}

function highlightNamuCssPropertyClass(property) {
 const name=String(property||"").toLowerCase();
 if(/^(?:color|fill|stroke|outline-color|text-decoration-color|accent-color|caret-color|column-rule-color|-webkit-text-fill-color|-webkit-text-stroke-color)$/.test(name))return "mk-css-property-color";
 if(/^(?:background|background-color|background-image)$/.test(name))return "mk-css-property-background";
 if(/^(?:border|border-.+|outline|outline-.+|box-shadow)$/.test(name))return "mk-css-property-border";
 if(/^(?:font-.+|text-.+|line-height|letter-spacing|word-spacing|white-space)$/.test(name))return "mk-css-property-text";
 if(/^(?:width|height|min-.+|max-.+|margin.*|padding.*|display|position|top|right|bottom|left|flex.*|grid.*|gap|overflow.*|vertical-align)$/.test(name))return "mk-css-property-layout";
 if(name.startsWith("--"))return "mk-css-variable";
 return "mk-css-property";
}
function highlightNamuSyntaxToken(value) {
 const token=String(value);
 let kind="punctuation";
 if(token.startsWith("{{{")||token.startsWith("}}}"))kind="macro";
 else if(token==="[["||token==="]]"||/^\[(?:include|anchor)\(/i.test(token))kind="link";
 else if(token==="[*"||token==="[^")kind="footnote";
 else if(token==="||"||token==="|")kind="table";
 else if(token==="''"||token==="'''"||token==="__"||token==="~~"||token==="--"||token==="^^"||token===",," )kind="format";
 else if(token.startsWith("<")||token===">"||token==="=")kind="attribute";
 else if(token.startsWith("[")||token==="]"||token===")")kind="directive";
 return '<span class="mk-syntax mk-syntax-'+kind+'">'+escapeHighlightText(token)+'</span>';
}

function highlightNamuPlainText(value,cssMode=false,interactivePicker=true) {
 const text=String(value??"");
 const alternatives=[
  '#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})\\b',
  '(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\\([\\d.%\\s,+/-]+\\)',
  '(?:color|background|background-color|border|border-color|border-top-color|border-bottom-color|outline-color|text-decoration-color|fill|stroke|opacity|font-size|line-height|margin|padding|width|height|display|position|text-align|vertical-align|border-radius|box-shadow|transform|transition)(?=\\s*:)',
  '(?<![\\d.])-?\\d+(?:\\.\\d+)?(?:px|rem|em|vh|vw|vmin|vmax|%|deg|ms|s)\\b',
  '!important',
  '(?:linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient|var|calc|min|max|clamp|url)\\([^()]*\\)'
 ];
 if(cssMode){
  const names=[...NAMU_HIGHLIGHT_COLOR_NAMES].sort((a,b)=>b.length-a.length);
  alternatives.push('\\b(?:'+names.join("|") + ')\\b');
  alternatives.push('\\b(?:solid|dashed|dotted|double|groove|ridge|inset|outset|none|auto|inherit|initial|unset|revert|center|left|right|top|bottom|cover|contain|repeat|no-repeat|bold|bolder|lighter|normal|italic|pointer|flex|grid|block|inline|inline-block|absolute|relative|fixed|sticky|hidden|visible|nowrap|wrap|start|end|space-between|space-around|space-evenly)\\b');
 }
 const pattern=new RegExp("("+alternatives.join("|")+")","gi");
 let output="",last=0,match;
 while((match=pattern.exec(text))){
  output+=escapeHighlightText(text.slice(last,match.index));
  const token=match[0],lower=token.toLowerCase();
  if(token.startsWith("#")||/^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\(/i.test(token)||NAMU_HIGHLIGHT_COLOR_NAMES.has(lower)){
   output+=highlightNamuColorValue(token,interactivePicker);
  }else if(lower==="!important"){
   output+='<span class="mk-css-important">'+escapeHighlightText(token)+'</span>';
  }else if(/^-?\d/.test(token)){
   output+='<span class="mk-number">'+escapeHighlightText(token)+'</span>';
  }else if(/^(?:linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient|var|calc|min|max|clamp|url)\(/i.test(token)){
   output+='<span class="mk-css-function">'+escapeHighlightText(token)+'</span>';
  }else if(/^(?:solid|dashed|dotted|double|groove|ridge|inset|outset|none|auto|inherit|initial|unset|revert|center|left|right|top|bottom|cover|contain|repeat|no-repeat|bold|bolder|lighter|normal|italic|pointer|flex|grid|block|inline|inline-block|absolute|relative|fixed|sticky|hidden|visible|nowrap|wrap|start|end|space-between|space-around|space-evenly)$/i.test(token)){
   output+='<span class="mk-css-keyword">'+escapeHighlightText(token)+'</span>';
  }else{
   output+='<span class="'+highlightNamuCssPropertyClass(token)+'">'+escapeHighlightText(token)+'</span>';
  }
  last=pattern.lastIndex;
 }
 output+=escapeHighlightText(text.slice(last));
 return output;
}

function highlightNamuCssFragment(value) {
 const text=String(value||""),propertyPattern=/(?<![\w-])(-{0,2}[a-z_][a-z0-9_-]*)(\s*:\s*)/gi;
 let output="",last=0,match;
 while((match=propertyPattern.exec(text))){
  output+=highlightNamuPlainText(text.slice(last,match.index),true);
  output+='<span class="'+highlightNamuCssPropertyClass(match[1])+'">'+escapeHighlightText(match[1])+'</span>'+escapeHighlightText(match[2]);
  last=propertyPattern.lastIndex;
 }
 output+=highlightNamuPlainText(text.slice(last),true);
 return output;
}
function syntaxQuote(value){return '<span class="mk-string-quote">'+escapeHighlightText(value)+'</span>';}

function highlightNamuAttributeText(value) {
 const text=String(value||""),pattern=/([a-z][a-z0-9_-]*)(\s*=\s*)("(?:[^"]*)"|'(?:[^']*)'|[^\s>]+)|([^\s]+)/gi;
 let output="",last=0,match;
 while((match=pattern.exec(text))){
  output+=highlightNamuPlainText(text.slice(last,match.index));
  if(match[1]){
   const name=match[1],rawValue=match[3],quote=(rawValue[0]==='"'||rawValue[0]==="'")?rawValue[0]:"";
   const closed=quote&&rawValue.length>1&&rawValue.endsWith(quote);
   const inner=quote?rawValue.slice(1,closed?-1:undefined):rawValue;
   const attributeKind=/^(?:bgcolor|color|bordercolor)$/i.test(name)?"mk-attribute-color":/^(?:width|height|align|textalign|tablewidth|tableheight|tablealign|rowheight)$/i.test(name)?"mk-attribute-layout":name.toLowerCase()==="style"?"mk-attribute-style":/^(?:class|id)$/i.test(name)?"mk-attribute-identity":"mk-attribute-name";
   output+='<span class="mk-attribute-name '+attributeKind+'">'+escapeHighlightText(name)+'</span>'+escapeHighlightText(match[2]);
   if(quote)output+=syntaxQuote(quote);
   output+=name.toLowerCase()==="style"?highlightNamuCssFragment(inner):highlightNamuPlainText(inner,/^(?:color|bgcolor|background|bordercolor)$/i.test(name));
   if(closed)output+=syntaxQuote(quote);
  }else{
   output+='<span class="mk-attribute-value">'+highlightNamuPlainText(match[4]||"")+'</span>';
  }
  last=pattern.lastIndex;
 }
 output+=highlightNamuPlainText(text.slice(last));
 return output;
}

function highlightNamuTagToken(token,syntax) {
 const option=String(token).match(/^<(table(?:width|height|align|textalign|bgcolor|color|bordercolor)|row(?:bgcolor|color|textalign|height)|col(?:bgcolor|color|textalign)|width|height|align|textalign|bgcolor|color|bordercolor|class|style|id)=([^>]*)>$/i);
 if(option){
  const isColor=/(?:bgcolor|color|bordercolor)$/i.test(option[1]);
  return syntax("<")+'<span class="mk-attribute-name">'+escapeHighlightText(option[1])+'</span>'+syntax("=")+highlightNamuPlainText(option[2],isColor)+syntax(">");
 }
 const match=String(token).match(/^<([a-z][a-z0-9_-]*)([\s\S]*)>$/i);
 if(!match)return '<span class="mk-table-option">'+syntax(token)+'</span>';
 return syntax("<")+'<span class="mk-tag-name">'+escapeHighlightText(match[1])+'</span>'+
   highlightNamuAttributeText(match[2])+syntax(">");
}

// Scan each source run once. A parent remains open while its children are
// painted. Only generated tags are balanced at a line break, never user text.
const editorFormats = new Map([
  ["'''", "mk-bold-text"], ["''", "mk-italic-text"], ["__", "mk-underline-text"],
  ["~~", "mk-strike-text"], ["--", "mk-strike-text"], ["^^", "mk-script-text"], [",,", "mk-script-text"]
]);
const editorFormatTag = { "mk-bold-text":"strong", "mk-italic-text":"em", "mk-strike-text":"del" };
const editorLiteralDirectives = new Set(["syntax", "html", "style", "latex"]);
function editorInlineLiteralEnd(text, offset, closer) {
  let end = text.indexOf(closer, offset);
  while (end >= 0) {
    let slash = end;
    while (slash > offset && text[slash-1] === "\\") slash--;
    if ((end - slash) % 2 === 0) break;
    end = text.indexOf(closer, end + 1);
  }
  return end;
}
function editorInLiteral(prefix) {
  const tokens = /\\[\s\S]|\x60|\{\{\{(?:#!([\w-]+)|#[^{}\s,]+|[+-][1-6])?/g;
  let part;
  while ((part = tokens.exec(prefix))) {
    if (part[0][0] === "\\") continue;
    const code = part[1] && editorLiteralDirectives.has(part[1].toLowerCase());
    if (part[0] !== "{{{" && !code && part[0] !== "\x60") continue;
    const closer = part[0] === "\x60" ? "\x60" : "}}}";
    const end = editorInlineLiteralEnd(prefix, tokens.lastIndex, closer);
    if (end < 0) return true;
    tokens.lastIndex = end + closer.length;
  }
  return false;
}

function highlightNamuInline(line) {
  const text = String(line);
  const syntax = highlightNamuSyntaxToken;
  const span = (name, value) => '<span class="' + name + '">' + escapeHighlightText(value) + '</span>';
  const frames = [];
  const top = () => frames[frames.length - 1];
  let output = "", cursor = 0;
  function flush(end) {
    if (end <= cursor) return;
    const value = text.slice(cursor, end);
    const mode = top()?.mode;
    output += mode === "attr" ? highlightNamuAttributeText(value) :
      mode === "target" || mode === "anchor" || mode === "include" ? escapeHighlightText(value) :
      highlightNamuPlainText(value);
  }
  function push(end, mode, css) {
    const tag = end === "^^" ? "sup" : end === ",," ? "sub" : editorFormatTag[css] || "span";
    frames.push({end, mode, css, tag});
    if (css) output += '<' + tag + ' class="' + css + '">';
    if (mode === "format") output += '<span class="mk-content">';
  }
  function pop() {
    const frame = frames.pop();
    if (frame.mode === "format") output += "</span>";
    if (frame.css) output += "</" + frame.tag + ">";
  }
  function changePart(marker, mode, css) {
    const end = top().end;
    pop();
    output += syntax(marker);
    push(end, mode, css);
  }
  // A delimiter belongs to the nearest surrounding link, note or macro.
  // A half-typed emphasis inside it must not swallow its closing marker.
  function container() {
    let i = frames.length - 1;
    while (i >= 0 && frames[i].mode === "format") i--;
    return i;
  }
  function format(marker) {
    let index = frames.length - 1;
    while (index >= 0 && frames[index].mode === "format" && frames[index].end !== marker) index--;
    if (index < 0 || frames[index].end !== marker) {
      output += syntax(marker);
      push(marker, "format", editorFormats.get(marker));
      return;
    }
    // Crossing emphasis ranges are siblings after the first range ends.
    const resume = frames.slice(index + 1);
    while (frames.length > index) pop();
    output += syntax(marker);
    for (const frame of resume) push(frame.end, frame.mode, frame.css);
  }
  const tokens = /\\[\s\S]|\x60|\{\{\{(?:#![\w-]+|#[^,{}\s]+(?:,[^,{}\s]+)?|[+-][1-6])?|\}\}\}|\[\[(?:(?:분류|category|파일|file):)?|\[[*^]|\[https?:\/\/[^\s|\]]*|\[(?:include|anchor|youtube|nicovideo|navertv|kakaotv|vimeo|instagram|twitter|tiktok|facebook|ruby|age|dday|math|pagecount)\(|\[(?:목차|각주|br|datetime|date|time|clearfix|pagecount|toc)\]?|\[\/?(?:table|tr|th|td)(?:\([^\]\n]*\)|=\d+)?\]|<(?:\/?[a-z][a-z0-9_-]*(?:=[^<>\n]*|\s[^<>\n]*)?|[():]|(?:\^|v)?\|[0-9]+|-?[0-9]+)>|'{2,5}|__|~~|--|\^\^|,,|\]\]|\|\||https?:\/\/[^\s<>\]}'|]+|[\]|#,]|\)(?=\]|$)/gi;
  let match, count = 0;
  while ((match = tokens.exec(text))) {
    // Bound the DOM generated by pathological input while keeping its text.
    if (++count > 4096 || frames.length > 64) {
      output += escapeHighlightText(text.slice(cursor));
      cursor = text.length;
      break;
    }
    let token = match[0];
    const pos = match.index;
    const frame = top();
    if (token[0] === "\\" || (token === "--" && frame?.mode === "attr")) continue;
    if (token === "]" || token === "]]" || token === "}}}" || token === ")") {
      const index = container(), parent = frames[index];
      if (token === "]]" && parent?.end === "]") {
        token = "]";
        tokens.lastIndex--;
      }
      if (token === ")" && parent?.end === "]" && parent.mode !== "note" && parent.mode !== "label") {
        flush(pos);
        output += syntax(token);
      } else if (parent?.end === token) {
        flush(pos);
        while (frames.length > index + 1) pop();
        if (parent.mode === "note") output += escapeHighlightText(token);
        pop();
        if (parent.mode !== "note") output += syntax(token);
      } else continue;
    } else if (token === "#" && frame?.mode === "target") {
      flush(pos);
      changePart(token, "anchor", "mk-anchor-target");
    } else if (token === "," && frame?.mode === "include") {
      flush(pos);
      changePart(token, "attr", "");
    } else if (token[0] === "|" && frame?.end === "]]" && frame.mode !== "label") {
      if (token === "||") tokens.lastIndex--;
      flush(pos);
      changePart("|", frame.mode === "file" ? "attr" : "label", "");
    } else if (frame && ["target", "anchor", "include", "file"].includes(frame.mode)) {
      continue;
    } else if (token === "#" || token === "," || token === "|") {
      continue;
    } else if (editorFormats.has(token) || token.startsWith("''")) {
      flush(pos);
      if (token.length === 5) {
        const first = frame?.end === "''" ? "''" : "'''";
        format(first);
        format(token.slice(first.length));
      } else if (token.length === 4) {
        format("''");
        format("''");
      } else format(token);
    } else if (token.startsWith("[[")) {
      flush(pos);
      output += syntax("[[");
      const label = token.slice(2);
      if (label) {
        const file = /^(파일|file):/i.test(label);
        output += span(file ? "mk-file-label" : "mk-category-label", label);
        push("]]", file ? "file" : "target", file ? "mk-file-name" : "mk-category-name");
      } else {
        const external = /^https?:\/\//i.test(text.slice(tokens.lastIndex, tokens.lastIndex + 8));
        push("]]", "target", external ? "mk-external-url" : "mk-link-target");
      }
    } else if (token === "[*" || token === "[^") {
      flush(pos);
      push("]", "note", "mk-footnote-token");
      output += syntax(token);
    } else if (/^\[https?:/i.test(token)) {
      flush(pos);
      output += syntax("[") + span("mk-external-url", token.slice(1));
      push("]", "label", "");
    } else if (token[0] === "[" && token.endsWith("(")) {
      flush(pos);
      const name = token.slice(1, -1).toLowerCase();
      if (name === "include" || name === "anchor") {
        output += syntax(token);
        push("]", name, "mk-" + name + "-target");
      } else {
        output += syntax("[") + span("mk-directive", token.slice(1, -1)) + syntax("(");
        push("]", "attr", "");
      }
    } else if (token.startsWith("{{{") || token === "\x60") {
      flush(pos);
      const directive = token.startsWith("{{{#!") ? token.slice(5) : "";
      if (directive) output += syntax("{{{#!") + span("mk-macro-name", directive);
      else output += syntax(token.slice(0,3));
      if (token === "{{{" || token === "\x60" || editorLiteralDirectives.has(directive.toLowerCase())) {
        const close = token === "\x60" ? token : "}}}";
        const end = editorInlineLiteralEnd(text, tokens.lastIndex, close);
        output += span("mk-inline-code", text.slice(tokens.lastIndex, end < 0 ? undefined : end));
        if (end >= 0) output += syntax(close);
        tokens.lastIndex = end < 0 ? text.length : end + close.length;
      } else if (directive) {
        push("}}}", "attr", "");
      } else {
        if (token[3] === "#") {
          output += token.slice(3).split(",").map(color => {
            if (color.startsWith("#") && NAMU_HIGHLIGHT_COLOR_NAMES.has(color.slice(1).toLowerCase())) {
              return syntax("#") + highlightNamuColorValue(color.slice(1));
            }
            return highlightNamuColorValue(color);
          }).join(syntax(","));
        }
        else output += span("mk-size-value", token.slice(3));
        push("}}}", "content", "mk-content");
      }
    } else {
      flush(pos);
      if (token[0] === "<") output += highlightNamuTagToken(token, syntax);
      else if (token === "||") output += '<span class="mk-table-delimiter">' + syntax(token) + '</span>';
      else if (/^\[\/?(?:table|tr|th|td)/i.test(token)) output += '<span class="mk-table-option">' + syntax(token) + '</span>';
      else if (token[0] === "[") {
        const closed = token.endsWith("]");
        output += syntax("[") + span("mk-magic", token.slice(1, closed ? -1 : undefined)) + (closed ? syntax("]") : "");
      } else output += span("mk-external-url", token);
    }
    cursor = tokens.lastIndex;
  }
  flush(text.length);
  while (frames.length) pop();
  return output;
}
function highlightNamuLine(line,insideCode) {
 const text=String(line||"");
 const syntax=highlightNamuSyntaxToken;
 const closing=text.match(/^(\s*)\}\}\}(\s*)$/);
 if(closing)return escapeHighlightText(closing[1])+syntax("}}}")+escapeHighlightText(closing[2]);
 if(insideCode)return '<span class="mk-code-line">'+highlightNamuPlainText(text,true,false)+'</span>';
 const heading=text.match(/^(\s*)(={2,6})(?!\=)([\s\S]*)$/);
 if(heading){
  const marker=heading[2],body=heading[3];
  const closePattern=new RegExp("(?<![=])"+marker+"(?![=])(\\s*)$");
  const close=closePattern.exec(body);
  const headingText=close?body.slice(0,close.index):body;
  const trailing=close?close[1]:"";
  return '<span class="mk-heading-line">'+escapeHighlightText(heading[1])+syntax(marker)+'<span class="mk-heading-text">'+highlightNamuInline(headingText)+'</span>'+(close?syntax(marker):"")+escapeHighlightText(trailing)+'</span>';
 }
 if(/^\s*\|\|/.test(text))return '<span class="mk-table-line">'+highlightNamuInline(text)+'</span>';
 if(/^\s*(?:\*+|\d+\.)\s/.test(text)){
  const match=text.match(/^(\s*)(\*+|\d+\.)(\s+)(.*)$/);
  if(match)return escapeHighlightText(match[1])+'<span class="mk-list-marker">'+escapeHighlightText(match[2])+'</span>'+escapeHighlightText(match[3])+highlightNamuInline(match[4]);
 }
 if(/^\s*>\s?/.test(text)){
  const match=text.match(/^(\s*)(>+)(\s?)(.*)$/);
  if(match)return escapeHighlightText(match[1])+'<span class="mk-quote-marker">'+escapeHighlightText(match[2])+'</span>'+escapeHighlightText(match[3])+highlightNamuInline(match[4]);
 }
 const redirect=text.match(/^(\s*)(#redirect)(\s+)([\s\S]*)$/i);
 if(redirect)return escapeHighlightText(redirect[1])+'<span class="mk-redirect">'+escapeHighlightText(redirect[2])+'</span>'+escapeHighlightText(redirect[3])+highlightNamuInline(redirect[4]);
 if(/^\s*(?:-{4,}|={4,})\s*$/.test(text))return '<span class="mk-horizontal-rule">'+syntax(text)+'</span>';
 if(/^\s*##[\s\S]*##\s*$/.test(text))return '<span class="mk-comment">'+escapeHighlightText(text)+'</span>';
 return highlightNamuInline(text);
}
function findNamuColorSourceOffset(source,color,fromIndex=0) {
 const sourceText=String(source??"");
 const sourceColor=String(color??"");
 if(!/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(sourceColor))return -1;
 const offset=Math.max(0,Math.floor(Number(fromIndex)||0));
 return sourceText.indexOf(sourceColor,offset);
}

// Only a fence changes how subsequent lines are parsed.
function editorFence(line) {
  const opening = line.match(/^\s*\{\{\{#!([a-z0-9_-]+)/i);
  if (opening && editorLiteralDirectives.has(opening[1].toLowerCase()) && !line.includes("}}}")) return true;
  if (/^\s*\{\{\{\s*$/.test(line)) return true;
  if (/^\s*\}\}\}\s*$/.test(line)) return false;
  return null;
}

function editorInsideCode(lines, boundary) {
  for (let i = boundary - 1; i >= 0; i--) {
    const state = editorFence(lines[i]);
    if (state !== null) return state;
  }
  return false;
}

function renderEditorHighlightLines(value, start=0, end, insideCode=false) {
  const lines = Array.isArray(value) ? value : String(value ?? "").split("\n");
  let output = "";
  for (let index = start; index < (end ?? lines.length); index++) {
    const line = lines[index];
    const fence = editorFence(line);
    const rendered = fence && line.trim() === "{{{"
      ? '<span class="mk-code-fence">' + escapeHighlightText(line) + '</span>'
      : highlightNamuLine(line, fence === null && insideCode);
    insideCode = fence ?? insideCode;

    // A source line owns its number. CSS wraps it as a unit, including headings
    // and empty lines, so a resize cannot detach the gutter from the text.
    output += '<span class="editor-source-line" data-line="' + (index + 1) + '">' + rendered + '</span>';
  }
  return output;
}

function patchEditorLines(code, previous, value) {
  const before = previous.split("\n"), after = value.split("\n");
  if (code.childElementCount !== before.length) {
    code.innerHTML = renderEditorHighlightLines(value);
    return;
  }
  let start = 0, oldEnd = before.length, end = after.length;
  while (start < oldEnd && start < end && before[start] === after[start]) start++;
  while (oldEnd > start && end > start && before[oldEnd-1] === after[end-1]) {
    oldEnd--; end--;
  }
  if (editorInsideCode(before, oldEnd) !== editorInsideCode(after, end)) {
    while (end < after.length && editorFence(after[end]) === null) { end++; oldEnd++; }
  }
  const html = renderEditorHighlightLines(after, start, end, editorInsideCode(after, start));
  const range = document.createRange();
  range.setStart(code, start);
  range.setEnd(code, oldEnd);
  range.deleteContents();
  if (html) range.insertNode(range.createContextualFragment(html));
  if (before.length !== after.length) {
    let number = end;
    for (let row=code.children[end]; row; row=row.nextElementSibling) row.dataset.line = String(++number);
  }
}

function handleNamuSquareBracketKeydown(field,event,key=event.key) {
 if(!field||field.disabled||field.readOnly||event.defaultPrevented||event.isComposing||event.ctrlKey||event.metaKey||event.altKey)return false;
 if(!["[","[[","]","{","}","Backspace"].includes(key))return false;
 const start=field.selectionStart??0,end=field.selectionEnd??start;
 const value=field.value;
 const pair=key==="["||key==="[[", curly=key==="{"&&start===end&&value.slice(start-2,start)==="{{";
 if(pair||curly){
  if((value.slice(0,start-(curly?2:0)).match(/\\+$/)?.[0].length||0)%2)return false;
  const selected=value.slice(start,end);
  if(field.maxLength>=0&&value.length+(pair?key.length*2:4)>field.maxLength)return false;
  event.preventDefault();
  const insertion=pair?key+selected+"]".repeat(key.length):"{}}}";
  if(!document.execCommand?.("insertText",false,insertion)){
   if(key==="[")field.setRangeText("["+selected+"]",start,end,"end");
   else field.setRangeText(insertion,start,end,"end");
   field.dispatchEvent(new Event("input",{bubbles:true}));
  }
  field.setSelectionRange(start+key.length,start+key.length+selected.length);
  wikiCompletion.refresh(field);
  return true;
 }
 if(start!==end)return false;
 if((key==="]"||key==="}")&&value[start]===key){
  event.preventDefault();
  field.setSelectionRange(start+1,start+1);
  wikiCompletion.close();
  return true;
 }
 if(key==="Backspace"&&((value[start-1]==="["&&value[start]==="]")||
    (value.slice(start-3,start+3)==="{{{}}}"))){
  event.preventDefault();
  const right=value[start]==="]"?1:3;
  field.setSelectionRange(start-1,start+right);
  if(!document.execCommand?.("delete")){
   field.setRangeText("",start-1,start+right,"end");
   field.dispatchEvent(new Event("input",{bubbles:true}));
  }
  return true;
 }
 return false;
}

function createDiscussionSyntaxEditor(options={}){
 const wrap=document.createElement("div");
 wrap.className="discussion-code-wrap";
 const pre=document.createElement("pre");
 pre.className="discussion-code-highlight";
 pre.setAttribute("aria-hidden","true");
 const code=document.createElement("code");
 code.className="discussion-code-highlight-content";
 pre.append(code);
 const textarea=document.createElement("textarea");
 textarea.className="discussion-markup-input";
 textarea.value=String(options.value??"");
 textarea.rows=Number(options.rows||5);
 if(options.maxLength)textarea.maxLength=Number(options.maxLength);
 if(options.required)textarea.required=true;
 textarea.placeholder=String(options.placeholder||"");
 textarea.spellcheck=false;
 const renderColorPickers=bindNamuInlineColorPickers(code,textarea);
 const update=()=>{
  code.innerHTML=renderEditorHighlightLines(textarea.value);
  pre.scrollTop=textarea.scrollTop;
  pre.scrollLeft=textarea.scrollLeft;
  renderColorPickers();
 };
 wikiCompletion.bind(textarea,code,()=>true);
 textarea.addEventListener("keydown",event=>handleNamuSquareBracketKeydown(textarea,event));
  textarea.addEventListener("input",update);
 textarea.addEventListener("keyup",update);
 textarea.addEventListener("click",update);
 textarea.addEventListener("scroll",()=>{
  pre.scrollTop=textarea.scrollTop;
  pre.scrollLeft=textarea.scrollLeft;
 });
 textarea.addEventListener("compositionupdate",update);
 textarea.addEventListener("compositionend",update);
 wrap.append(pre,textarea);
 update();
 return {wrap,textarea,update};
}
function buildDiscussionBodyEditForm(options={}){
 const form=document.createElement("form");
 form.className="discussion-inline-edit-form";
 form.dataset.number = options.number || 1;
 const heading=addText(form,"h3",options.heading||"내용 수정");
 heading.className="discussion-form-heading";
 if(options.titleValue!==undefined){
  const titleLabel=document.createElement("label");
  titleLabel.className="discussion-field";
  titleLabel.append(document.createTextNode("토론 제목"));
  const titleInput=document.createElement("input");
  titleInput.type="text";
  titleInput.required=true;
  titleInput.minLength=2;
  titleInput.maxLength=120;
  titleInput.value=String(options.titleValue||"");
  titleLabel.append(titleInput);
  form.append(titleLabel);
  form._discussionTitleInput=titleInput;
 }
 const bodyLabel=document.createElement("label");
 bodyLabel.className="discussion-field";
 bodyLabel.append(document.createTextNode("토론 내용"));
 const editor=createDiscussionSyntaxEditor({
  value:options.value||"",maxLength:options.maxLength||6000,rows:options.rows||5,required:true,
  placeholder:"나무마크 문법을 사용해 내용을 작성하세요."
 });
 bodyLabel.append(editor.wrap);
 form.append(bodyLabel);
 const footer=document.createElement("div");
 footer.className="discussion-form-actions";
 const cancel=document.createElement("button");
 cancel.type="button";cancel.className="title-button";
 setAonIconLabel(cancel,"x","취소");
 cancel.addEventListener("click",()=>form.remove());
 footer.append(cancel);
 const {submit,status}=discussionSubmit(form,editor,footer,"수정 저장","토론:"+(options.titleValue||"답글"));
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  if(submit.disabled||!form.reportValidity())return;
  submit.disabled=true;status.textContent="수정 내용을 저장하고 있습니다…";
  try{
   await options.onSave(editor.textarea.value,form._discussionTitleInput?.value);
  }catch(error){
   status.textContent=String(error?.message||error);
   submit.disabled=false;
  }
 });
 return form;
}

const NAMU_COLOR_PICKER_BINDINGS = new WeakMap();
function bindNamuInlineColorPickers(code,field) {
 if(!code||!field)return ()=>{};
 let state=NAMU_COLOR_PICKER_BINDINGS.get(code);
 if(!state){
  const wrap=code.closest(".editor-code-wrap");
  const lineNumbers=wrap?.querySelector("#editor-line-numbers");
  const extraTools=$("editor-tools");
  const pre=wrap?.querySelector("#editor-highlight");
  if(!wrap||!lineNumbers||!pre)return ()=>{};

  const layer=document.createElement("div");
  layer.className="namu-color-picker-layer";
  layer.setAttribute("role","group");
  layer.setAttribute("aria-label","문서 안 색상 편집");
  wrap.append(layer);
  state={
   wrap,layer,field,pre,lineNumbers,render:null,
   basePaddingLeft:parseFloat(getComputedStyle(field).paddingLeft)||61,
   baseHighlightPaddingLeft:parseFloat(getComputedStyle(pre).paddingLeft)||61
  };

  const updateSource=(picker)=>{
   const sourceColor=String(picker.dataset.sourceColor||"").trim();
   const sourceStart=Number(picker.dataset.sourceStart);
   if(!Number.isInteger(sourceStart)||!/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(sourceColor))return;
   if(field.value.slice(sourceStart,sourceStart+sourceColor.length)!==sourceColor)return;
   const nextColor=String(picker.value||"").toLowerCase();
   if(!/^#[0-9a-f]{6}$/i.test(nextColor))return;
   field.setRangeText(nextColor,sourceStart,sourceStart+sourceColor.length,"end");
   field.dispatchEvent(new Event("input",{bubbles:true}));
   const caret=sourceStart+nextColor.length;
   field.focus({preventScroll:true});
   field.setSelectionRange(caret,caret);
  };

  layer.addEventListener("input",event=>{
   const picker=event.target?.closest?.("input.mk-color-picker-inline");
   if(!picker||!layer.contains(picker))return;
   const token=code.querySelectorAll(".mk-color-value-has-picker")[Number(picker.dataset.tokenIndex)];
   if(token)token.style.setProperty("--mk-color-preview",picker.value);
  });
  layer.addEventListener("change",event=>{
   const picker=event.target?.closest?.("input.mk-color-picker-inline");
   if(picker&&layer.contains(picker))updateSource(picker);
  });

  state.render=()=>{
   if(!wrap.isConnected||!code.isConnected)return;

   // Let responsive CSS restore its native padding before calculating the
   // reserved swatch gutter. The same offset is then applied to both text
   // layers, so the caret and highlighted source remain aligned.
   field.style.removeProperty("padding-left");
   pre.style.removeProperty("padding-left");
   layer.replaceChildren();
   // Reserve space for color controls only while the extra tools are in use.
   if(!extraTools.open || wrap.classList.contains("raw-mode") || !wrap.clientWidth){
    layer.hidden=true;
    return;
   }
   state.basePaddingLeft=parseFloat(getComputedStyle(field).paddingLeft)||61;
   state.baseHighlightPaddingLeft=parseFloat(getComputedStyle(pre).paddingLeft)||state.basePaddingLeft;

   const source=field.value;
   const tokens=[...code.querySelectorAll(".mk-color-value-has-picker[data-source-color]")];
   if(!tokens.length){
    layer.hidden=true;
    return;
   }

   let sourceCursor=0;
   const entries=[];
   for(let index=0;index<tokens.length;index++){
    const token=tokens[index];
    const sourceColor=String(token.dataset.sourceColor||"").trim();
    if(!/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(sourceColor))continue;
    const sourceStart=findNamuColorSourceOffset(source,sourceColor,sourceCursor);
    if(sourceStart<0)continue;
    sourceCursor=sourceStart+sourceColor.length;
    entries.push({token,sourceColor,sourceStart,index});
   }

   if(!entries.length){
    layer.hidden=true;
    return;
   }

   // Count swatches on each visible row. A single long table row can wrap
   // many times on a phone and must not reserve all its colors side by side.
   const gutterWidth=lineNumbers.getBoundingClientRect().width;
   const lineHeight=parseFloat(getComputedStyle(pre).lineHeight)||24;
   let maxPerLine=1;
   while(true){
    const extraGutter=maxPerLine*16;
    const inputPadding=state.basePaddingLeft+extraGutter;
    const highlightPadding=state.baseHighlightPaddingLeft+extraGutter;
    field.style.setProperty("padding-left",inputPadding+"px","important");
    pre.style.setProperty("padding-left",highlightPadding+"px","important");

    // A wider gutter can itself change line breaks. Only grow it if a
    // physical row still has more swatches than the available slots.
    const top=wrap.getBoundingClientRect().top;
    let previousY=-Infinity, count=0, required=1;
    for(const entry of entries){
     const rect=entry.token.getClientRects()[0] || entry.token.getBoundingClientRect();
     const y=rect.top-top+rect.height/2;
     if(Math.abs(y-previousY)>lineHeight/2) count=0;
     entry.ordinal=count++;
     entry.y=y;
     previousY=y;
     required=Math.max(required,count);
    }
    if(required<=maxPerLine)break;
    maxPerLine=required;
   }
   for(const entry of entries){
    const picker=document.createElement("input");
    picker.type="color";
    picker.className="mk-color-picker-inline";
    const hex=entry.sourceColor.slice(1);
    picker.value=hex.length===3
     ?"#"+hex.split("").map(char=>char+char).join("").toLowerCase()
     :entry.sourceColor.toLowerCase();
    picker.dataset.sourceColor=entry.sourceColor;
    picker.dataset.sourceStart=String(entry.sourceStart);
    picker.dataset.tokenIndex=String(entry.index);
    picker.setAttribute("aria-label",entry.sourceColor+" 색상 수정");
    picker.title=entry.sourceColor+" 색상 코드 수정";
    picker.style.left=(gutterWidth+3+entry.ordinal*16)+"px";
    picker.style.top=(entry.y-6.5)+"px";
    layer.append(picker);
   }
   layer.hidden=false;
  };
  extraTools.addEventListener("toggle",state.render);
  window.addEventListener("resize",state.render,{passive:true});
  NAMU_COLOR_PICKER_BINDINGS.set(code,state);
 }
 return state.render;
}
// The same source lines drive the gutter, wrapping and current-line marker.
function markEditorLine() {
  const field = $("editor-content");
  const lines = $("editor-highlight-code");
  const caret = field.selectionDirection === "backward" ? field.selectionStart : field.selectionEnd;
  const value = field.value;
  let line = 0;
  for (let i = 0; i < caret; i++) if (value.charCodeAt(i) === 10) line++;
  const previous = lines.querySelector(".current-line");
  const current = lines.children[line];
  if (previous === current) return;
  previous?.classList.remove("current-line");
  current?.classList.add("current-line");
}
$("editor-content").addEventListener("selectionchange", markEditorLine);
let editorHighlightFrame = 0;
let editorHighlightSource = null;
function resetEditorHighlightState() {
  if (editorHighlightFrame) cancelAnimationFrame(editorHighlightFrame);
  editorHighlightFrame = 0;
  editorHighlightSource = null;
}
function updateEditorHighlight({immediate=false}={}) {
  const field = $("editor-content"), code = $("editor-highlight-code"), pre = $("editor-highlight");
  if (!field || !code || !pre) return;
  const swatches = bindNamuInlineColorPickers(code,field);
  const paint = () => {
    // The browser scrolls the textarea to the caret before the highlighted
    // lines grow. Keep that offset in the outer pane when the field resizes.
    const overflow = !immediate && document.activeElement === field ? field.scrollTop : 0;
    const value = field.value;
    if (editorHighlightSource === null) code.innerHTML = renderEditorHighlightLines(value);
    else patchEditorLines(code, editorHighlightSource, value);
    markEditorLine();
    editorHighlightSource = value;
    const wrap = field.closest(".editor-code-wrap");
    if (wrap) {
      const digits = String(Math.max(2, String(code.childElementCount).length));
      if (wrap.style.getPropertyValue("--digits") !== digits) wrap.style.setProperty("--digits", digits);
      wrap.classList.add("highlight-active");
      if (!composingSource) wrap.classList.remove("is-composing");
    }
    if (immediate || $("editor-tools").open) swatches();
    // Scrolling belongs to the outer pane. The native caret must never
    // retain an independent scroll offset after a paste or a line wrap.
    if (field.scrollTop || field.scrollLeft) field.scrollTo(0, 0);
    if (overflow > 0) $("editor-code-pane").scrollTop += overflow;
  };
  if (!immediate) {
    if (editorHighlightSource === field.value) return;
    if (editorHighlightFrame) return;
    editorHighlightFrame = requestAnimationFrame(() => {
      editorHighlightFrame = 0;
      if (field.isConnected) paint();
    });
    return;
  }
  resetEditorHighlightState();
  paint();
}
function finishEditorComposition() {
  if (!composingSource) return;
  composingSource = false;
  if (sourceInput.value === editorHighlightSource) sourceInput.closest(".editor-code-wrap").classList.remove("is-composing");
  else updateEditorHighlight();
}
sourceInput.addEventListener("compositionend", finishEditorComposition);
sourceInput.addEventListener("blur", finishEditorComposition);

function insertEditorMarkup(kind){
 const field=$("editor-content");
 if(!field || field.disabled || field.readOnly || editorSavePending || $("editor-code-pane").hidden)return;
 const start=field.selectionStart,end=field.selectionEnd;
 const selected=field.value.slice(start,end);
 const direction=field.selectionDirection;
 const templates={
  bold:["'''","'''",""],
  italic:["''","''",""],
  underline:["__","__","밑줄"],
  strike:["~~","~~",""],
  sup:["^^","^^","위첨자"],
  sub:[",,",",,","아래첨자"],
  link:["[[","]]",""],
  footnote:["[* ","]",""],
  category:["[[분류:","]]","분류명"],
  external:["[https://example.com|","]","표시문구"],
  file:["[[파일:","]]",""],
  template:["[include(",")]",""]
 };
 const insert=(value,selectFrom=null,selectTo=null)=>{
  // Use a native edit so one Undo restores the exact selection and text.
  field.focus({preventScroll:true});
  field.setSelectionRange(start,end,direction);
  if (!document.execCommand?.("insertText",false,value)) {
   field.setRangeText(value,start,end,"end");
   field.dispatchEvent(new Event("input",{bubbles:true}));
  }
  if(selectFrom!==null)field.setSelectionRange(start+selectFrom,start+(selectTo??selectFrom),direction);
 };
 // Block markup must start on its own line. Keep selected source when adding a table or TOC.
 if (["heading", "list", "toc", "hr", "table", "code"].includes(kind)) {
  const leading = start && field.value[start - 1] !== "\n" ? "\n" : "";
  const trailing = field.value[end] === "\n" ? "" : "\n";
  const block = (text, placeholder = "") => {
   const from = !selected && placeholder ? leading.length + text.indexOf(placeholder) : null;
   insert(leading + text + trailing, from, from === null ? null : from + placeholder.length);
  };
  if (kind === "toc") block("[목차]" + (selected ? "\n" + selected : ""));
  if (kind === "hr") block("----");
  if (kind === "heading") block("== " + (selected || "문단 제목").replace(/\n/g, " ") + " ==", "문단 제목");
  if (kind === "list") block((selected || "목록 항목").replace(/^/gm, " * "), "목록 항목");
  if (kind === "table") {
   const rows = selected
    ? selected.split("\n").map(line => "||" + line.replace(/\t/g, "||") + "||").join("\n")
    : "||항목 1||항목 2||\n||내용||내용||";
   block(rows, "항목 1");
  }
  if (kind === "code") block("{{{\n" + (selected || "코드를 입력하세요") + "\n}}}", "코드를 입력하세요");
  return;
 }
 if(kind==="folding"){
  const before="{{{#!folding 제목\n",placeholder="접을 내용을 입력하세요";
  const titleStart="{{{#!folding ".length;
  insert(before+(selected||placeholder)+"\n}}}",titleStart,titleStart+2);
  return;
 }
 const item=templates[kind];if(!item)return;
 const value=item[0]+(selected||item[2])+item[1];
 insert(value,item[0].length,item[0].length+(selected||item[2]).length);
}
document.querySelectorAll("[data-markup]").forEach(button=>{
 button.addEventListener("click",()=>{
  insertEditorMarkup(button.dataset.markup);
  if (["link","file","template"].includes(button.dataset.markup)) wikiCompletion.refresh(sourceInput);
 });
});
$("home").onclick = event => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  showHome(true);
};
$("discussion-tab").onclick=()=>loadDiscussionList(true,currentTitle);
$("recent-changes").onclick=()=>loadRecentChanges(true);
$("categories").onclick=()=>loadCategoryIndex(true);
$("account-preferences-open").onclick = () => $("account-preferences").showModal();
$("account-preferences-close").onclick = () => $("account-preferences").close();
// Close the modal before a shortcut changes the view or restores editor focus.
$("account-preferences").addEventListener("click", event => {
  if (event.target.closest(".preferences-links button")) $("account-preferences").close();
}, true);
$("my-contributions").onclick = () => loadRecentChanges(true, "all", currentDisplayName());
$("random-page").onclick=()=>openRandomPage();
$("new").onclick=()=>editPage("","");
$("edit").onclick=()=>editPage(initialSsrState&&!initialSsrState.exists?"":currentTitle,initialSsrState&&!initialSsrState.exists?"":currentContent);

function searchPageUrl(query,scope="all",namespace="",page=1){
 const params = new URLSearchParams({target:scope==="all"?"title_content":scope, q:String(query||"").trim(), namespace});
 if (page > 1) params.set("page",String(page));
 return "/Search?"+params;
}
function showSearchView(query){
 setWorkspace("search");
 document.title = (query ? query + " (검색)" : "검색") + " - AonWiki";
 breadcrumbTrail=[];pageNavigationSequence++;
 currentTitle="";currentContent="";currentDiscussionView=false;
 $("document-view").hidden=true;$("discussion-view").hidden=true;$("editor-view").hidden=true;$("search-view").hidden=false;
 $("home").classList.remove("active");$("new").classList.remove("active");
 $("edit").hidden=true;$("history-tab").hidden=true;
 $("upload").hidden=true;$("file-manager").hidden=true;$("delete-page").hidden=true;
 $("page-protection").hidden=true;$("official-document").hidden=true;
}
function appendSearchHighlighted(target, text, query) {
  const value = String(text || "").normalize("NFC");
  const words = String(query || "").normalize("NFC").trim().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) { target.textContent = value; return; }
  const terms = [...new Set([words.join(""), ...words])].sort((a, b) => b.length - a.length);
  const patterns = terms.map(term => Array.from(term, char => char.replace(/[|\\{}()[\]^$+*?.]/g, "\\$&")).join(" *"));
  const matches = value.matchAll(new RegExp(patterns.join("|"), "giu"));
  let offset = 0;
  for (const match of matches) {
    target.append(value.slice(offset, match.index));
    addText(target, "mark", match[0]).className = "search-match";
    offset = match.index + match[0].length;
  }
  target.append(value.slice(offset));
}
const searchDateFormat = new Intl.DateTimeFormat("ko-KR", {year: "numeric", month: "short", day: "numeric"});
function appendSearchDate(meta, value) {
  if (!value) return;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return;
  const time = addText(meta, "time", searchDateFormat.format(date));
  time.dateTime = date.toISOString();
  time.title = date.toLocaleString("ko-KR");
}
// All entry points, including the old hash links and inline UUIDs, resolve
// through the normal reader. Canonicalization uses the stored file name.
function wikiFileRoute(name) {
  return routeFor("파일:" + name);
}
function fileKind(type) {
  return ({"image/png":"PNG", "image/jpeg":"JPG", "image/webp":"WebP", "image/gif":"GIF", "image/svg+xml":"SVG"})[type] || "이미지";
}
function fileLicenseText(image) {
  return image.license ? "등록된 라이선스는 " + image.license + "입니다." : "이 파일에는 라이선스가 등록되지 않았습니다.";
}
function renderFilePanel(image, details = null, target = $("article")) {
  const editing = target === $("editor-preview");
  const reading = target === $("article");
  // Only the upload (or a restore to that state) uses upload-time fields.
  // An empty field in authored markup is an intentional removal.
  if (details) image = {...image, categoryTitle:"", license:details.license, source:details.source};
  const label = "파일:" + image.filename;
  const url = aonWikiMediaUrl(image.key);
  const article = document.createElement("section");
  if (reading) article.id = "file-panel";
  else if (editing) article.id = "editor-file-panel";
  article.className = "media-detail";
  article.setAttribute("aria-label", "파일 정보");
  const host = reading ? $("wiki-categories") : editing ? $("editor-preview-categories")
    : target.parentElement.querySelector(".revision-categories");
  let category = host.querySelector(".wiki-categories");
  if (!category) {
    host.hidden = false;
    category = document.createElement("div");
    category.className = "wiki-categories";
    addText(category, "span", "분류:").className = "wiki-categories-label";
    host.replaceChildren(category);
  }
  if (image.categoryTitle && !Array.from(category.querySelectorAll("a")).some(a => a.textContent === image.categoryTitle)) {
    if (category.querySelector("a")) addText(category, "span", "|").className = "wiki-categories-separator";
    const title = "분류:" + image.categoryTitle;
    searchResultLink(category, image.categoryTitle, routeFor(title), () => openPage(title)).className = "media-category";
  } else if (!category.querySelector("a")) {
    addText(category, "span", "미지정");
  }
  const picture = document.createElement("a");
  picture.className = "media-full-image";
  picture.href = url;
  picture.target = "_blank";
  picture.rel = "noopener noreferrer";
  picture.setAttribute("aria-label", label + " 원본 보기");
  const preview = document.createElement("img");
  preview.alt = label;
  preview.decoding = "async";
  preview.onerror = () => { picture.textContent = "미리보기를 불러오지 못했습니다. 원본 보기"; };
  preview.src = url;
  picture.append(preview);
  article.append(picture);
  // The shared renderer escapes free-form upload labels and uses local artwork.
  article.insertAdjacentHTML("beforeend", fileLicenseNotice(image.license));
  {
    const sourceLine = addText(article, "p", "");
    sourceLine.className = "media-source";
    sourceLine.append("출처: ");
    const source = fileAttribution(image.source, image.license);
    if (/^https?:\/\/[^\s]+$/i.test(source)) {
      const link = addText(sourceLine, "a", source);
      link.href = source;
      link.rel = "noopener noreferrer nofollow ugc";
      link.target = "_blank";
    } else sourceLine.append(source);
  }
  if (!reading) {
    if (editing) $("editor-file-panel")?.remove();
    if (!editing) {
      picture.classList.add("revision-picture");
      const revision = target.parentElement.querySelector("h3 a");
      if (revision) {
        picture.href = revision.href;
        picture.removeAttribute("target");
        picture.setAttribute("aria-label", revision.textContent + " 보기");
      }
    }
    target.before(article);
    return;
  }
  if (image.summary) addText(article, "p", "업로드 요약　" + image.summary).className = "media-source";
  const more = document.createElement("details");
  more.className = "media-extra";
  addText(more,"summary","파일 정보 및 문서 삽입");
  const facts = addText(more, "p", "");
  facts.className = "media-facts";
  addText(facts, "span", fileKind(image.content_type));
  if (image.size > 0) addText(facts, "span", image.size.toLocaleString("ko-KR") + " 바이트");
  preview.onload = () => {
    if (image.content_type !== "image/svg+xml" && preview.naturalWidth) {
      addText(facts, "span", preview.naturalWidth + " × " + preview.naturalHeight + " px");
    }
  };
  const controls = document.createElement("div");
  controls.className = "media-actions";
  const original = addText(controls, "a", "원본 보기");
  original.href = url;
  original.target = "_blank";
  original.rel = "noopener noreferrer";
  original.prepend(createAonUiIcon("file-image"));
  const upload = addText(controls, "a", "파일 올리기");
  upload.href = "#/special/upload";
  upload.prepend(createAonUiIcon("upload"));
  searchResultLink(controls, "파일 목록", searchPageUrl("", "all", "파일"),
    () => loadSearchPage("", "all", true, "파일")).className = "media-all-files";
  more.append(controls);
  const markup = addText(more, "div", "");
  markup.className = "media-markup";
  const syntax = document.createElement("input");
  syntax.value = "[[" + label + "]]";
  syntax.readOnly = true;
  syntax.setAttribute("aria-label", "문서에 넣을 파일 문법");
  syntax.onclick = () => syntax.select();
  const copy = makeHistoryButton("문법 복사", async () => {
    try {
      await navigator.clipboard.writeText(syntax.value);
      setAonIconLabel(copy, "check", "복사 완료");
    } catch {
      syntax.focus();
      syntax.select();
      setAonIconLabel(copy, "copy", "선택 완료");
    }
  }, "copy");
  markup.append(syntax,copy);
  article.append(more);
  target.before(article);
}

function searchImage(row, id, title, openFile, name = id) {
  const preview = document.createElement(openFile ? "a" : "span");
  preview.className = "search-file-preview";
  if (openFile) {
    preview.href = wikiFileRoute(name);
    preview.setAttribute("aria-label", title + " 파일 정보");
  } else preview.setAttribute("aria-hidden", "true");
  const image = document.createElement("img");
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  image.onerror = () => {
    if (openFile) preview.remove();
    else preview.replaceChildren(createAonUiIcon("file-image"));
  };
  image.src = aonWikiMediaUrl(id);
  preview.append(image);
  row.append(preview);
  return preview;
}
function orderedHits(data) {
  return [...(data.pages || []), ...(data.files || [])]
    .sort((a,b) => (a.search_position ?? 0) - (b.search_position ?? 0));
}

function makeSearchResultRow(item, query, scope, fileSearch) {
  const file = Boolean(item.filename);
  const title = file ? item.document_title || "파일:" + item.filename : item.title;
  const row = document.createElement("article");
  row.className = "search-result-row" + (file ? " search-file-row" : "");
  // A normal search is a text list. Only explicit file searches fetch previews.
  if (fileSearch && file) searchImage(row, item.id, title, true, item.filename);
  const body = document.createElement("div");
  body.className = "search-result-main";
  const heading = document.createElement("h3");
  const link = searchResultLink(heading, title, routeFor(title), () => openPage(title));
  link.className = "search-result-title";
  link.prepend(createAonUiIcon("file"));
  body.append(heading);
  const description = file ? [
    item.snippet, item.summary, item.source, item.category && "분류 " + item.category,
    item.license || (!item.snippet && !item.source && !item.summary ? fileLicenseText(item) : "")
  ].filter(Boolean).join(" · ") : item.snippet;
  if (description) {
    const snippet = addText(body, "p", "");
    snippet.className = "search-result-snippet";
    if (scope === "raw") snippet.classList.add("search-raw");
    const lead = description.slice(0, 150);
    const match = description.toLowerCase().indexOf(query.toLowerCase());
    const from = match > 125 ? Math.max(0, match - 55) : 0;
    const excerpt = from ? "…" + description.slice(from, from + 150) : lead;
    appendSearchHighlighted(snippet, excerpt + (description.length > from + 150 ? "…" : ""), query);
  }
  if (fileSearch && file) {
    const meta = addText(body, "div", "");
    meta.className = "search-result-meta";
    addText(meta, "span", fileKind(item.content_type) + " 파일");
    appendSearchDate(meta, item.created_at);
    const raw = addText(meta, "a", "원본 보기");
    raw.href = aonWikiMediaUrl(item.id);
    raw.rel = "noopener noreferrer";
    raw.target = "_blank";
    if (item.aliases) {
      const alias = addText(body, "span", "이전 이름: ");
      alias.className = "search-result-meta search-file-aliases";
      appendSearchHighlighted(alias, item.aliases, query);
    }
  }
  row.append(body);
  return row;
}

function renderSearchState(host,title,description,action){
 const state=$("search-state-template").content.cloneNode(true);
 state.querySelector("h3").textContent=title;
 state.querySelector("p").textContent=description;
 if(action){
  const button=addText(state.querySelector(".search-state-actions"),"button","다시 시도");
  button.type="button";button.className="search-retry";button.prepend(createAonUiIcon("refresh-cw"));button.onclick=action;
 }
 host.replaceChildren(state);
}
const searchPageForm=$("search-page-form");
const searchPageInput=$("search-page-query");
const searchNamespace=$("search-namespace");
const searchLimit = 20;
let activeSearchRequest;

function searchResultLink(host, label, href, action) {
  const link = addText(host, "a", label);
  link.href = href;
  link.addEventListener("click", event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    action();
  });
  return link;
}

function showDirectSearchResult(query, namespace, title) {
  if (namespace === "파일" && !title) {
    const direct = $("search-direct").parentElement;
    direct.hidden = false;
    $("search-direct-text").textContent = "찾는 파일이 없나요? 새 파일을 올릴 수 있습니다.";
    searchResultLink(direct, "파일 올리기", "#/special/upload", () => loadSpecialPage("upload"));
    return;
  }
  if (query === "대문" && !namespace) title = FRONT_PAGE;
  const shortcut = !namespace && wikiShortcuts.get(query);
  const direct = $("search-direct").parentElement;
  direct.hidden = false;
  const prompt = $("search-direct-text");
  const candidate = !namespace || namespace === "문서" || query.startsWith(namespace + ":") ? query : namespace + ":" + query;
  if (title || shortcut) {
    prompt.textContent = "찾는 문서가 없나요? 문서로 바로 갈 수 있습니다.";
    searchResultLink(direct, "‘" + (title || query) + "’ 문서로 가기", shortcut || routeFor(title), () => {
      if (!shortcut) return openPage(title);
      history.pushState(null, "", shortcut);
      readRoute();
    });
    return;
  }
  prompt.textContent = "찾는 문서가 없나요? 새 문서를 작성할 수 있습니다.";
  const create = $("search-create-page");
  create.hidden = false;
  setAonIconLabel(create, "file-pen-line", "‘" + candidate + "’ 문서 만들기");
  create.onclick = () => editLatestDocument(candidate, create, prompt);
}

function renderSearchPages(query, scope, namespace, current, total) {
  const nav = $("search-pagination");
  const last = Math.min(5000, Math.ceil(total / searchLimit));
  if (last < 2) return;
  const windowSize = window.matchMedia("(max-width: 640px)").matches ? 5 : 10;
  const start = Math.max(1, Math.min(current - Math.floor(windowSize / 2), last - windowSize + 1));
  const add = (page, label, icon) => {
    const link = searchResultLink(nav, label, searchPageUrl(query, scope, namespace, page), () => {
      if (page === current) return;
      loadSearchPage(query, scope, true, namespace, page);
      $("search-heading").focus({preventScroll: true});
    });
    if (page === current) link.setAttribute("aria-current", "page");
    if (icon === "arrow-left") link.prepend(createAonUiIcon(icon));
    else if (icon) link.append(createAonUiIcon(icon));
    else link.setAttribute("aria-label", label + "페이지");
  };
  if (current > 1) add(current - 1, "이전", "arrow-left");
  for (let page = start; page <= Math.min(start + windowSize - 1, last); page++) add(page, String(page));
  if (current < last) add(current + 1, "다음", "arrow-right");
  nav.hidden = false;
}

async function loadSearchPage(query, scope="all", push=false, namespace="", page=1) {
  const q = String(query || "").normalize("NFC").trim().slice(0, 100);
  const term = /^"(.+)"$/.exec(q)?.[1]?.trim() || q;
  // Legacy scope=files bookmarks use the same media search as the file namespace.
  const fileQuery = !namespace && !["content","raw"].includes(scope) && /^(?:파일|file):/i.test(term);
  if (scope === "files" || fileQuery || /^file$/i.test(namespace)) namespace = "파일";
  searchNamespace.value = namespace;
  namespace = searchNamespace.value;
  const files = namespace === "파일";
  const selectedScope = ["title","content","raw"].includes(scope) ? scope : "all";
  const pageNumber = Math.min(5000, Math.max(1, Number.parseInt(page, 10) || 1));
  const url = searchPageUrl(q, selectedScope, namespace, pageNumber);
  if (push && location.pathname + location.search !== url) history.pushState(null, "", url);
  activeSearchRequest?.abort();
  const request = new AbortController();
  activeSearchRequest = request;
  showSearchView(q);
  $("query").value = "";
  searchPageInput.value = q;
  searchPageForm.elements.scope.value = selectedScope;
  $("search-clear").hidden = !q;
  const canSearch = files || Boolean(q);
  $("search-results").hidden = !canSearch;
  $("search-start").hidden = canSearch;
  $("search-create-page").hidden = true;
  const direct = $("search-direct").parentElement;
  direct.hidden = true;
  direct.querySelector("a")?.remove();
  $("search-only-images")?.remove();
  $("search-pagination").hidden = true;
  $("search-pagination").replaceChildren();
  const host = $("search-result-groups"), count = $("search-result-count");
  host.replaceChildren();
  host.setAttribute("aria-busy", String(canSearch));
  count.textContent = canSearch ? "검색 중…" : "";
  count.removeAttribute("aria-label");
  if (push) window.scrollTo({top:0, behavior:"instant"});
  if (!canSearch) return;
  try {
    const params = new URLSearchParams({
      q, scope:selectedScope, namespace, page:String(pageNumber), limit:String(searchLimit), snippets:"1", thumbnails:"0", resolve:"1"
    });
    const started = performance.now();
    const data = await api("/api/pages?" + params, {signal:request.signal});
    const elapsed = ((performance.now() - started) / 1000).toFixed(3);
    if (request.signal.aborted || $("search-view").hidden) return;
    const pageTotal = Number(data.page_total ?? data.pages?.length ?? 0);
    const fileTotal = Number(data.file_total ?? data.files?.length ?? 0);
    const total = pageTotal + fileTotal;
    if (pageNumber > 1 && total <= (pageNumber - 1) * searchLimit) {
      history.replaceState(null, "", searchPageUrl(q, selectedScope, namespace));
      return loadSearchPage(q, selectedScope, false, namespace);
    }
    const counts = [];
    if (!files || pageTotal) counts.push("문서 "+pageTotal.toLocaleString("ko-KR")+"건");
    if (files || fileTotal) counts.push("파일 "+fileTotal.toLocaleString("ko-KR")+"개");
    count.textContent = "전체 " + total.toLocaleString("ko-KR") + "건 / 처리 시간 " + elapsed + "초";
    count.setAttribute("aria-label", count.textContent + " (" + counts.join(" · ") + ")");
    showDirectSearchResult(term, namespace, data.direct_title || (data.direct_file && "파일:" + data.direct_file));
    if (!files && fileTotal) {
      const only = searchResultLink(count, "파일 " + fileTotal.toLocaleString("ko-KR") + "개 보기",
        searchPageUrl(q, selectedScope, "파일"), () => loadSearchPage(q, selectedScope, true, "파일"));
      only.id = "search-only-images";
    }
    if (!total) {
      renderSearchState(host, "검색 결과가 없습니다.", "검색어나 검색 범위를 변경해 보세요.");
      return;
    }
    const hits = orderedHits(data);
    for (const item of hits) host.append(makeSearchResultRow(item, term, selectedScope, files));
    renderSearchPages(q, selectedScope, namespace, pageNumber, total);
  } catch {
    if (request.signal.aborted) return;
    count.textContent = "검색 실패";
    renderSearchState(host, "검색 결과를 불러오지 못했습니다.", "잠시 후 다시 시도해 주세요.",
      () => loadSearchPage(q, selectedScope, false, namespace, pageNumber));
  } finally {
    if (!request.signal.aborted) host.setAttribute("aria-busy", "false");
  }
}
function attachSearchSuggestions(form, input, host, getScope) {
  const list = document.createElement("div");
  list.id = form.id === "search" ? "search-suggestions" : input.id + "-suggestions";
  list.className = "search-suggestions";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "검색어 추천");
  list.hidden = true;
  host.append(list);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-controls", list.id);
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");

  let timer = 0;
  let pending = null;
  let selected = -1;
  let composing = false;
  const isHeader = form.id === "search";
  const getNamespace = () => isHeader ? "" : searchNamespace.value;

  function close() {
    clearTimeout(timer);
    timer = 0;
    pending?.controller.abort();
    pending = null;
    selected = -1;
    list.hidden = true;
    list.replaceChildren();
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  function addOption(query, label, icon, href, action, more = false, imageId = "") {
    const item = document.createElement(href ? "a" : "button");
    if (item.tagName === "A") item.href = href;
    else item.type = "button";
    item.className = more ? "search-suggestion-more" : "search-suggestion-item";
    item.id = list.id + "-" + list.childElementCount;
    item.tabIndex = -1;
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", "false");
    if (imageId) searchImage(item, imageId, label, false);
    else item.append(createAonUiIcon(icon));
    const title = addText(item, "span", "");
    title.className = "search-suggestion-title";
    appendSearchHighlighted(title, label, query);
    if (!action && href) { item.target = "_blank"; item.rel = "noopener noreferrer"; }
    item.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (action) { event.preventDefault(); close(); action(); }
      else setTimeout(close, 0);
    });
    list.append(item);
  }
  // Reuse the in-flight or completed title lookup when Enter follows typing.
  function lookup(query, scope) {
    const namespace = getNamespace();
    if (pending?.query === query && pending.scope === scope && pending.namespace === namespace) return pending;
    pending?.controller.abort();
    const controller = new AbortController();
    const params = new URLSearchParams({q:query, scope:"title", namespace, page:"1", limit:isHeader ? "10" : "6"});
    if (isHeader) params.set("resolve", "1");
    const result = api("/api/pages?" + params, {signal: controller.signal});
    pending = {query, scope, controller, result, namespace};
    return pending;
  }
  function schedule() {
    close();
    const query = input.value.normalize("NFC").trim().slice(0, 100);
    if (!query || composing) return;
    const scope = getScope();
    timer = setTimeout(async () => {
      timer = 0;
      if (pauseBackgroundReads() || document.activeElement !== input) return;
      const request = lookup(query, scope);
      try {
        const data = await request.result;
        if (pending !== request || request.navigating || document.activeElement !== input) return;
        for (const item of orderedHits(data)) {
          const title = item.filename ? item.document_title || "파일:" + item.filename : item.title;
          const fileSearch = request.namespace === "파일" || /^(?:파일|file):/i.test(query);
          addOption(query, title, "file-text", routeFor(title), () => openPage(title), false, fileSearch ? item.id : "");
        }
        addOption(query, "‘" + query + "’ 검색", "search", searchPageUrl(query, scope, request.namespace),
          () => submitQuery(query, scope, request.namespace), true);
        list.hidden = false;
        input.setAttribute("aria-expanded","true");
      } catch {
        if (pending === request && !request.navigating) close();
      }
    }, 160);
  }
  async function openMatchOrSearch(forceGo = false) {
    const query = input.value.normalize("NFC").trim();
    if (!query) return;
    clearTimeout(timer);
    timer = 0;
    if (query === "대문") {
      close();
      return showHome(true);
    }
    if (wikiShortcuts.has(query)) {
      close();
      history.pushState(null, "", wikiShortcuts.get(query));
      return readRoute();
    }
    if (!forceGo && /^".+"$/.test(query)) {
      close();
      return submitQuery(query, "all");
    }
    const request = lookup(query.slice(0, 100), "all");
    if (request.navigating) return;
    request.navigating = true;
    const data = await request.result.catch(() => null);
    if (pending !== request) return;
    close();
    const key = value => value.normalize("NFC").replace(/\s+/g, "").toLocaleLowerCase("ko-KR");
    const pages = data?.pages || [];
    const match = pages.find(page => page.title === query) || pages.find(page => key(page.title) === key(query));
    if (!match && !data?.direct_title && data?.direct_file) return openPage("파일:" + data.direct_file);
    if (!match && !data?.direct_title && /^(?:파일|file):/i.test(query)) {
      const exact = data?.files?.find(file => key(file.filename) === key(query.slice(query.indexOf(":") + 1)));
      if (exact) return openPage("파일:" + exact.filename);
      return submitQuery(query, "title", "파일");
    }
    if (data?.direct_title || match || forceGo) openPage(data?.direct_title || match?.title || query);
    else submitQuery(query, "all");
  }
  input.addEventListener("compositionstart", () => { composing = true; close(); });
  input.addEventListener("compositionend", () => { composing = false; schedule(); });
  input.addEventListener("input", schedule);
  input.addEventListener("keydown", event => {
    if (composing || event.isComposing || event.keyCode === 229) return;
    if (event.key==="Escape") {
      if (!list.hidden || pending || timer) { event.preventDefault(); close(); }
      return;
    }
    const options = list.children;
    if (event.key==="Enter" && (selected >= 0 || isHeader)) {
      event.preventDefault();
      if (selected >= 0) options[selected].click();
      else openMatchOrSearch();
      return;
    }
    if (list.hidden) return;
    if (event.key==="ArrowDown" || event.key==="ArrowUp") {
      event.preventDefault();
      if (selected >= 0) options[selected].setAttribute("aria-selected", "false");
      const delta = event.key==="ArrowDown" ? 1 : -1;
      selected = selected < 0 && delta < 0 ? options.length - 1 : (selected + delta + options.length) % options.length;
      const option = options[selected];
      option.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({block: "nearest"});
    }
  });
  // Keep input focus through a mouse click. Touch scrolling uses the native list.
  list.addEventListener("mousedown", event => event.preventDefault());
  form.addEventListener("focusout", event => {
    if (!form.contains(event.relatedTarget) || event.relatedTarget?.matches("button")) close();
  });
  document.addEventListener("pointerdown", event => { if (!form.contains(event.target)) close(); });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (composing) return;
    close();
    const query = input.value.trim();
    if (query || getNamespace() === "파일") submitQuery(query, getScope(), getNamespace());
    else if (isHeader) {
      loadSearchPage("", "all", true);
      searchPageInput.focus();
    } else input.focus();
  });
  if (isHeader) $("search-go").addEventListener("click", () => {
    if (!input.value.trim()) return input.focus();
    openMatchOrSearch(true);
  });
  return close;
}
function submitQuery(query, scope, namespace="") {
  loadSearchPage(query, scope, true, namespace);
  $("search-heading").focus({preventScroll: true});
}
const headerSearchForm = $("search");
headerSearchForm.classList.add("has-search-suggestions");
const closeNavSuggestions = attachSearchSuggestions(headerSearchForm, $("query"), headerSearchForm, () => "all");
const closePageSuggestions = attachSearchSuggestions(searchPageForm, searchPageInput, searchPageForm.querySelector(".search-input-row"), () => searchPageForm.elements.scope.value);
document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (!["/", "c", "d"].includes(key) || event.defaultPrevented || event.isComposing || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (document.querySelector("dialog[open]")) return;
  const target = event.target;
  if (target.isContentEditable || target.closest?.("input,textarea,select,[role=textbox]")) return;
  if (key !== "/") {
    if (memberReturn || document.body.classList.contains("editor-active") || activeHeaderMenu) return;
    event.preventDefault();
    if (key === "c") loadRecentChanges();
    else loadDiscussionList();
    return;
  }
  event.preventDefault();
  closeHeaderMenu();
  const input = document.body.dataset.workspace === "search" ? searchPageInput : $("query");
  input.focus();
  input.select();
});
function updateMobileNavigation() {
  const viewport = window.visualViewport;
  const field = document.activeElement;
  const editing = field?.matches("input:not([type=button],[type=checkbox],[type=radio]),textarea") || field?.isContentEditable;
  const keyboardOpen = viewport && viewport.scale === 1 && window.innerHeight - viewport.height > 120;
  document.body.classList.toggle("workspace-typing", Boolean(document.body.dataset.workspace && editing && keyboardOpen));
}
window.visualViewport?.addEventListener("resize", updateMobileNavigation);
document.addEventListener("focusin", updateMobileNavigation);
document.addEventListener("focusout", () => requestAnimationFrame(updateMobileNavigation));
searchPageForm.addEventListener("change", event => {
  if (!["scope", "namespace"].includes(event.target.name)) return;
  closePageSuggestions();
});
searchPageInput.addEventListener("input", () => { $("search-clear").hidden = !searchPageInput.value; });
$("search-clear").onclick = () => {
  closePageSuggestions();
  loadSearchPage("", searchPageForm.elements.scope.value, true, searchNamespace.value);
  searchPageInput.focus();
};
// Bound the LCS matrix to the changed region, both for lines and inline edits.
function diffRevisionTokens(before, after, maxCells, alignLines = false) {
  let n = before.length, m = after.length, start = 0;
  while (start < n && start < m && before[start] === after[start]) start++;
  while (n > start && m > start && before[n - 1] === after[m - 1]) { n--; m--; }
  const width = m - start + 1, size = (n - start + 1) * width;
  const dp = size <= maxCells ? new Uint32Array(size) : null;
  const cell = (i, j) => (i - start) * width + j - start;
  if (dp) {
    for (let i = n - 1; i >= start; i--) for (let j = m - 1; j >= start; j--) {
      const at = cell(i, j);
      dp[at] = before[i] === after[j] ? 1 + dp[at + width + 1] : Math.max(dp[at + width], dp[at + 1]);
    }
  }
  const result = before.slice(0, start).map(text => ({ type: "same", text }));
  let i = start, j = start;
  while (i < n && j < m) {
    if (before[i] === after[j]) { result.push({ type: "same", text: before[i++] }); j++; }
    else if (!dp && alignLines) {
      // Keep distant edits in a large document separate without a quadratic matrix.
      const next = new Map();
      const endI = Math.min(n, i + 64), endJ = Math.min(m, j + 64);
      for (let k = endJ - 1; k >= j; k--) next.set(after[k], k);
      let anchorI = endI, anchorJ = endJ;
      for (let k = i; k < endI; k++) {
        const match = next.get(before[k]);
        if (match !== undefined && k + match < anchorI + anchorJ) { anchorI = k; anchorJ = match; }
      }
      while (i < anchorI) result.push({ type: "remove", text: before[i++] });
      while (j < anchorJ) result.push({ type: "add", text: after[j++] });
    }
    else if (!dp || dp[cell(i + 1, j)] >= dp[cell(i, j + 1)]) result.push({ type: "remove", text: before[i++] });
    else result.push({ type: "add", text: after[j++] });
  }
  while (i < n) result.push({ type: "remove", text: before[i++] });
  while (j < m) result.push({ type: "add", text: after[j++] });
  while (i < before.length) result.push({ type: "same", text: before[i++] });
  return result;
}
function diffRevisionLines(beforeText, afterText) {
  const split = text => text ? String(text).split(/\r?\n/) : [];
  const rows = diffRevisionTokens(split(beforeText), split(afterText), 1800000, true);
  let left = 0, right = 0;
  for (const row of rows) {
    if (row.type !== "add") row.left = ++left;
    if (row.type !== "remove") row.right = ++right;
  }
  return rows;
}

const revisionGraphemes = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("ko") : null;
function markRevisionEdits(removed, added) {
  // Keep combined Hangul, accented characters and emoji clusters intact.
  const split = text => revisionGraphemes && /[\p{M}\u1100-\u11ff\u200d\u{10000}-\u{10ffff}]/u.test(text)
    ? Array.from(revisionGraphemes.segment(text), item => item.segment) : Array.from(text);
  const edits = diffRevisionTokens(split(removed.text), split(added.text), 65536);
  // Unrelated lines should not be striped with incidental single-character matches.
  const unchanged = edits.reduce((sum, part) => sum + (part.type === "same" ? part.text.length : 0), 0);
  if (unchanged * 6 < removed.text.length + added.text.length) return;
  for (const row of [removed, added]) {
    const parts = [];
    for (const edit of edits) {
      if (edit.type !== "same" && edit.type !== row.type) continue;
      const last = parts[parts.length - 1];
      if (last && last.type === edit.type) last.text += edit.text;
      else parts.push({...edit});
    }
    row.parts = parts;
  }
}
function revisionDiffRow(line) {
  const row = document.createElement("tr");
  row.className = "revision-diff-line diff-" + line.type;
  addText(row, "td", line.left || "");
  addText(row, "td", line.right || "");
  const sign = line.type === "add" ? "+" : line.type === "remove" ? "−" : "";
  if (sign) row.setAttribute("aria-label", sign === "+" ? "추가" : "삭제");
  const code = document.createElement("code");
  if (line.parts) {
    for (const part of line.parts) {
      if (part.type === "same") code.append(part.text);
      else addText(code, part.type === "add" ? "ins" : "del", part.text);
    }
  } else code.textContent = line.text;
  const cell = row.insertCell();
  if (sign) addText(cell, "span", sign).className = "revision-diff-sign";
  cell.append(code);
  return row;
}

// Shared by saved revisions and the editor's unsaved changes view.
function renderSourceDiff(panel, beforeText, afterText, beforeLabel = "원본", afterLabel = "수정", showUnchanged = false) {
  panel.replaceChildren();
  const lines = diffRevisionLines(beforeText, afterText);
  const counts = document.createElement("span");
  counts.className = "revision-counts";
  counts.setAttribute("role", "status");
  let added = 0, removed = 0;
  const visible = [];
  for (let i = 0; i < lines.length;) {
    const start = i;
    if (lines[i].type === "same") {
      while (lines[i]?.type === "same") i++;
      const first = start === 0 ? start : start + 3;
      const last = i === lines.length ? i : i - 3;
      if (last - first > 2) {
        for (let k = start; k < first; k++) visible.push(lines[k]);
        visible.push({first, last});
        for (let k = last; k < i; k++) visible.push(lines[k]);
      } else for (let k = start; k < i; k++) visible.push(lines[k]);
      continue;
    }
    while (lines[i]?.type === "remove") i++;
    const middle = i;
    while (lines[i]?.type === "add") i++;
    removed += middle - start;
    added += i - middle;
    // Added blank lines must not shift every inline comparison below them.
    let left = start, right = middle;
    while (left < middle && right < i) {
      if (!lines[left].text.trim()) { left++; continue; }
      if (!lines[right].text.trim()) { right++; continue; }
      markRevisionEdits(lines[left++], lines[right++]);
    }
    for (let k = start; k < i; k++) visible.push(lines[k]);
  }
  if (!added && !removed) {
    counts.textContent = showUnchanged ? "본문이 동일합니다." : "변경된 내용이 없습니다.";
    if (!showUnchanged || !lines.length) {
      panel.append(counts);
      return;
    }
    if (lines.length <= 500) visible.splice(0, visible.length, ...lines);
  } else {
    addText(counts, "span", "추가 " + added + "줄").className = "revision-plus";
    addText(counts, "span", "삭제 " + removed + "줄").className = "revision-minus";
  }
  const table = document.createElement("table");
  table.className = "revision-diff";
  table.setAttribute("aria-label", beforeLabel + " → " + afterLabel + " 원문 비교");
  const columns = document.createElement("colgroup");
  for (const column of ["number", "number", "text"]) {
    const col = document.createElement("col");
    col.className = "diff-" + column + "-column";
    columns.append(col);
  }
  table.append(columns);
  const header = table.createTHead().insertRow();
  for (const label of [beforeLabel, afterLabel]) {
    const number = addText(header, "th", "");
    number.scope = "col";
    number.title = label + " 줄 번호";
    number.setAttribute("aria-label", number.title);
  }
  const heading = addText(header, "th", "");
  const title = document.createElement("div");
  title.className = "revision-diff-heading";
  addText(title, "strong", beforeLabel + " vs " + afterLabel);
  heading.append(title);
  const body = table.createTBody();
  // Avoid creating thousands of hidden DOM rows for long documents.
  function showContext(first, last) {
    const row = body.insertRow();
    row.className = "diff-fold";
    addText(row, "td", "…");
    addText(row, "td", "…");
    const cell = row.insertCell();
    let cursor = first, tail = row;
    const button = makeHistoryButton("", () => {
      if (cursor === last) {
        while (cursor > first) { row.nextElementSibling.remove(); cursor--; }
        tail = row;
      } else {
        const fragment = document.createDocumentFragment();
        const end = Math.min(cursor + 500, last);
        while (cursor < end) fragment.append(revisionDiffRow(lines[cursor++]));
        const lastRow = fragment.lastElementChild;
        tail.after(fragment);
        tail = lastRow;
      }
      update();
    }, "chevron-down");
    const update = () => {
      const open = cursor === last;
      button.setAttribute("aria-expanded", String(cursor > first));
      const label = open ? "변경 없는 " + (last - first) + "줄 접기" : "변경 없는 " + (last - cursor) + "줄 펼치기";
      setAonIconLabel(button, open ? "arrow-up" : "chevron-down", label);
      button.title = label;
    };
    update();
    cell.append(button);
  }
  let index = 0;
  function appendBatch() {
    const end = Math.min(index + 500, visible.length);
    while (index < end) {
      const line = visible[index++];
      if (line.type) body.append(revisionDiffRow(line));
      else showContext(line.first, line.last);
    }
    if (index < visible.length) {
      const more = body.insertRow();
      more.className = "diff-fold";
      const cell = more.insertCell();
      cell.colSpan = 3;
      cell.append(makeHistoryButton("다음 변경 내용 더 보기", () => { more.remove(); appendBatch(); }, "chevron-down"));
    }
  }
  appendBatch();
  panel.append(table, counts);
}
let historyItemsForCompare = [];
let historyDocumentTitle = "";
let revisionA = null, revisionB = null;
const historyTypes = {history: "문서 역사", activity: "문서 활동", title: "표제어 역사", acl: "ACL 변경"};
const historyPageSize = 30;
let historyView = {type: "history", offset: 0, rev: 0, total: 0};

function formatRevisionDate(value) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return String(value || "날짜 정보 없음");
  const pair = n => String(n).padStart(2, "0");
  return [date.getFullYear(), pair(date.getMonth() + 1), pair(date.getDate())].join("-") + " " +
    [date.getHours(), date.getMinutes(), date.getSeconds()].map(pair).join(":");
}
function makeHistoryButton(label, action, icon, extraClass = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = ("button " + extraClass).trim();
  if (icon) setAonIconLabel(button, icon, label);
  else button.textContent = label;
  button.addEventListener("click", action);
  return button;
}
let historyCanRestore = false;
let historyCanEdit = false;
let historyDeleted = false;

async function editLatestDocument(title, button, status) {
  // Viewing an older revision must never populate the editor with out-of-date text.
  const requestId = pageNavigationSequence;
  button.disabled = true;
  try {
    const {page, canCreate, image} = await api("/api/page?title=" + encodeURIComponent(title));
    if (requestId !== pageNavigationSequence) return;
    if (!page && image && canCreate !== false) return editPage("파일:" + image.filename, "");
    if (!page) return canCreate === false ? showNoPermission(title, true) : editPage("", "", {initialTitle:title});
    if (page.canEdit === false) {
      if (page.canRequest === false) return showNoPermission(title);
      currentProtection = {level:page.protectionLevel || "none", reason:page.protectionReason || ""};
      return startEditRequest(title);
    }
    await editPage(title, page.content);
  } catch (error) {
    if (requestId === pageNavigationSequence) status.textContent = error.message;
  } finally { button.disabled = false; }
}

async function showMissingDocument(title, deleted, requestId, canCreate) {
  if (title === LICENSE_TITLE) {
    history.replaceState(null, "", "#/special/license");
    return loadSpecialPage("license", false);
  }
  const create = () => editPage("", "", {initialTitle: title});
  const notice = document.createElement("div");
  notice.className = "missing-page-panel";
  if (deleted) {
    notice.classList.add("deleted-notice");
    addText(notice, "p", "해당 문서를 찾을 수 없습니다.");
    if (canCreate) notice.append(makeHistoryButton("[새 문서 만들기]", create, null, "missing-page-create"));
    setAonIconLabel($("edit"), "doc-edit", "편집");
  } else {
    addText(notice, "strong", "아직 작성되지 않은 문서입니다.");
    if (canCreate) {
      addText(notice, "p", "이 문서를 직접 만들 수 있습니다. 비로그인 편집은 IP로 기록됩니다.");
      notice.append(makeHistoryButton("새 문서 만들기", create, "plus", "primary-button missing-page-create"));
      setAonIconLabel($("edit"), "plus", "새 문서 만들기");
    }
  }
  if (!canCreate) {
    const hint = addText(notice, "p", "이 문서를 만들 권한이 없습니다. ");
    aclLink(hint, title, "document", "edit", "ACL 확인");
    setAonIconLabel($("edit"), "lock-keyhole", "편집");
  }
  $("message").replaceChildren(notice);
  $("edit").classList.remove("edit-request-button");
  $("edit").onclick = canCreate ? create : () => showNoPermission(title, true);
  $("upload").hidden = $("delete-page").hidden = true;
  $("backlinks-tab").hidden = $("history-tab").hidden = $("discussion-tab").hidden = !deleted;
  if (!deleted) return;
  const section = document.createElement("section");
  section.className = "deleted-history";
  addText(section, "h3", "이 문서의 역사");
  const list = document.createElement("ul");
  section.append(list);
  const more = addText(section, "a", "[더보기]");
  more.href = historyRoute(title);
  $("article").append(section);
  try {
    const data = await api("/api/history?" + new URLSearchParams({title, limit: 3}));
    if (requestId !== pageNavigationSequence) return;
    for (const item of data.revisions) {
      const row = document.createElement("li");
      addText(row, "time", formatRevisionDate(item.created_at)).dateTime = item.created_at;
      appendRevisionDetails(row, item, title, true);
      list.append(row);
    }
  } catch (error) {
    if (requestId === pageNavigationSequence) more.before(document.createTextNode(error.message));
  }
}

// Title paths use encoded segments, including slashes and literal #/?.
// Literal dot segments need a query because browsers normalize them away.
function historyRoute(title, options = {}) {
  const {to, from, display, uuid, olduuid, ...page} = options;
  const keys = to && title === historyDocumentTitle ? historyView.uuids : null;
  const key = uuid || keys?.get(to);
  const old = olduuid || keys?.get(from);
  const compare = Boolean(from || display === "diff");
  let kind = "history";
  const params = new URLSearchParams();
  if (to) {
    // Older API responses and embedded edit-request summaries only supply IDs.
    // The legacy link is upgraded once the history API resolves the selection.
    if (!key || (from && !old)) return "#/history?" + new URLSearchParams({title, ...options});
    kind = compare ? "diff" : ({render:"w", blame:"blame", revert:"revert"})[display] || "raw";
    params.set("uuid", key);
    if (from) params.set("olduuid", old);
    if (compare && (display === "render" || page.preview)) params.set("display", "render");
  } else {
    if (page.type && page.type !== "history") params.set("type", page.type);
    if (page.until) params.set("until", page.until);
    else if (page.number) params.set("from", page.number);
    else if (page.rev) params.set("rev", page.rev);
    else if (page.offset) params.set("offset", page.offset);
    if (page.limit && page.limit < historyPageSize) params.set("limit", page.limit);
  }
  let path = "/" + kind + "/";
  if (title === "." || title === "..") params.set("title", title);
  else path += encodeURIComponent(title);
  return path + (params.size ? "?" + params : "");
}

function historyLinkClick(event, action) {
  if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  return action();
}
function historyAuthorRoute(editor) {
  return editor.startsWith("IP ") ? recentRoute("all", editor) : routeFor("사용자:" + editor);
}
function revisionMoveText(item) {
  return item.moved_to ? item.moved_from + "에서 " + item.moved_to + "로 문서 이동" : item.moved_from + "에서 이동";
}
function revisionLabel(revision) {
  return "r" + (revision.rev_no ?? revision.id);
}
function historyToast(message) {
  $("history-toast")?.remove();
  const toast = document.createElement("div");
  toast.id = "history-toast";
  toast.setAttribute("role", "status");
  document.body.append(toast);
  toast.textContent = message;
  setTimeout(() => toast.remove(), 3000);
}
function historyPageParams() {
  const {type, number, rev, revMissing, offset, limit} = historyView;
  const params = {};
  if (type !== "history") params.type = type;
  if (historyView.until) params.until = historyView.until;
  else if (number) params.number = number;
  else if (rev && !revMissing) params.rev = rev;
  else if (offset) params.offset = offset;
  if (limit < historyPageSize) params.limit = limit;
  return params;
}
function syncHistoryRoute(options = {}, singleRevision = null) {
  if (memberReturn || $("discussion-view").hidden) return;
  const detail = options.from && historyView.adjacent === options.to
    ? {to:options.to, display:"diff", preview:options.display === "render"} : options;
  const route = historyRoute(historyDocumentTitle, options.to ? detail : historyPageParams());
  const openingDetail = options.to && location.pathname.startsWith("/history/") && !location.hash.startsWith("#/");
  if (openingDetail) history.pushState(history.state, "", route);
  else history.replaceState(history.state, "", route);
  const single = singleRevision || historyItemsForCompare.find(item => item.id === options.to);
  const suffix = options.from ? "비교" : options.display === "revert" ? "되돌리기" : options.display === "blame" ? (single ? revisionLabel(single) + " Blame" : "Blame") :
    options.to ? (single ? revisionLabel(single) + " RAW" : "RAW") : "역사";
  const title = historyDocumentTitle + " (" + suffix + ")";
  document.title = title + " - AonWiki";
  $("discussion-view").setAttribute("aria-label", title);
  const kind = document.createElement("span");
  kind.className = "history-kind";
  if (options.to) kind.textContent = " (" + suffix + ")";
  else {
    const label = historyView.type === "history" ? "역사" : historyTypes[historyView.type];
    const toggle = addText(kind, "button", "(" + label + ")");
    toggle.type = "button";
    toggle.title = "역사 종류";
    toggle.setAttribute("aria-label", "역사 종류 · " + label);
    toggle.setAttribute("aria-haspopup", "menu");
    toggle.setAttribute("aria-expanded", "false");
    const menu = document.createElement("span");
    menu.className = "history-types";
    menu.setAttribute("role", "menu");
    menu.hidden = true;
    for (const [type, text] of Object.entries(historyTypes)) {
      const item = addText(menu, "a", text);
      item.href = historyRoute(historyDocumentTitle, {type});
      item.setAttribute("role", "menuitem");
      if (type === historyView.type) item.setAttribute("aria-current", "page");
    }
    initHeaderMenu(toggle, menu);
    kind.append(menu);
  }
  const documentLink = workspaceDocumentLink(historyDocumentTitle);
  const separator = historyDocumentTitle.indexOf(":");
  if (separator > 0) {
    const ns = document.createElement("span");
    ns.className = "history-namespace";
    ns.textContent = historyDocumentTitle.slice(0, separator);
    documentLink.replaceChildren(ns, historyDocumentTitle.slice(separator));
  }
  $("record-heading").replaceChildren(documentLink, kind);
  const header = $("record-heading").parentElement;
  header.querySelector(".history-heading-actions")?.remove();
  if ($("record-back")) $("record-back").hidden = true;
  if (!options.to) {
    const actions = document.createElement("div");
    actions.className = "history-heading-actions";
    const edit = makeHistoryButton("편집",
      () => editLatestDocument(historyDocumentTitle, edit, $("record-status")), "file-pen-line");
    actions.append(edit, makeHistoryButton("역링크", () => loadBacklinks(historyDocumentTitle), "anchor"));
    header.append(actions);
  }
  $("record-status").textContent = "";
  window.scrollTo({top: 0, behavior: "instant"});
}
function historyItemDetails(item, previousId, compact = false, controls = null) {
  const info = document.createElement("div");
  info.className = "history-version-info";
  const version = revisionLabel(item);
  addText(info, "time", formatRevisionDate(item.created_at)).dateTime = item.created_at;
  if (!compact) {
    const actions = document.createElement("div");
    actions.className = "history-version-actions";
    const link = (label, display, action) => {
      const entry = addText(actions, "a", label);
      entry.href = historyRoute(historyDocumentTitle, {to:item.id, uuid:item.uuid, display});
      if (display !== "render") entry.rel = "nofollow";
      entry.setAttribute("aria-label", version + " " + label);
      entry.onclick = event => historyLinkClick(event, action);
      return entry;
    };
    link("보기", "render", () => showRevisionRendered(item.id));
    link("RAW", "source", () => showRevisionSource(item.id));
    link("Blame", "blame", () => showRevisionBlame(item.id));
    const label = "이 리비전으로 되돌리기";
    let restore;
    if (item.is_deleted) {
      restore = addText(actions, "span", label);
      restore.setAttribute("aria-disabled", "true");
      restore.title = "삭제 기록은 복원할 수 없습니다.";
    } else {
      restore = link(label, "revert", () => showRevertPage(item));
      if (!historyCanRestore) restore.title = "로그인과 편집 권한이 필요합니다.";
    }
    restore.classList.add("history-restore");
    restore.setAttribute("aria-label", version + " " + label);
    if (previousId) {
      const compare = link("비교", "diff", () => renderRevisionComparison(previousId, item.id, "source", true));
      compare.title = "이전 판 r" + (item.rev_no - 1) + "과 비교";
    }
    info.append(actions);
  }
  if (controls) info.append(controls);
  appendRevisionDetails(info, item, historyDocumentTitle);
  return info;
}

// The deleted article and the full list share revision data, in different reading orders.
function appendRevisionDetails(info, item, title, preview = false) {
  const restored = !item.is_deleted && item.restored_no;
  const acl = item.acl_change;
  const action = acl ? acl.description : item.moved_from ? revisionMoveText(item) : item.is_deleted ? "삭제" :
    restored ? "r" + restored + "으로 되돌림" : item.previous_id === null ? "새 문서" : "";
  const version = revisionLabel(item);
  const number = addText(info, "a", version);
  number.className = "history-number";
  number.href = historyRoute(title, {to:item.id, uuid:item.uuid, display:"render"});
  number.title = preview ? version + " 판 보기" : version + "의 UUID 복사";
  if (!preview) number.onclick = async event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    try {
      if (!item.uuid) throw new Error("리비전 식별자 없음");
      await navigator.clipboard.writeText(item.uuid);
      historyToast(version + "의 UUID가 복사되었습니다.");
    } catch {
      historyToast("UUID를 복사하지 못했습니다. 클립보드 권한을 확인하세요.");
    }
  };
  if (action) {
    const label = acl ? aclLink(info, title, acl.scope, acl.permission, "(" + action + ")") :
      addText(info, "em", "(" + action + ")");
    label.className = acl ? "history-action history-acl" :
      item.is_deleted || action === "새 문서" ? "history-action history-state" : "history-action";
    if (!preview) number.before(label);
  }
  if (Number.isFinite(item.delta)) {
    const amount = item.delta.toLocaleString("ko-KR", {signDisplay: "exceptZero", useGrouping: false});
    const delta = addText(info, "span", "(" + amount + ")");
    delta.className = "history-delta " + (item.delta > 0 ? "revision-plus" : item.delta < 0 ? "revision-minus" : "");
    delta.title = "글자 수 변화 " + amount + "자";
  }
  const request = !item.is_upload && /^편집 요청 #(\d+) 승인:\s*(.*)$/.exec(item.summary || "");
  if (request) {
    const tag = addText(info, "a", "(편집 요청)");
    tag.href = "#/discussion-request/" + request[1];
    tag.title = "편집 요청 #" + request[1];
    tag.className = "history-action";
  }
  if (item.is_anonymous) addText(info, "span", "비회원");
  else if (item.editor) {
    const author = addText(info, "a", item.editor);
    author.className = "history-author";
    author.href = historyAuthorRoute(item.editor);
    if (item.is_admin) {
      const badge = createAonUiIcon("badge-check", "history-admin");
      badge.title = "관리자";
      author.setAttribute("aria-label", item.editor + " (관리자)");
      author.append(badge);
    }
  } else addText(info, "span", "알 수 없음");
  const automatic = !item.is_upload && (item.is_deleted ? item.summary === "문서 삭제" : restored || item.moved_to || action === item.summary);
  const summary = acl ? acl.reason : automatic ? "" : request ? request[2] : item.summary || "";
  if (summary || (preview && !acl)) addText(info, "span", "(" + summary + ")").className = "change-summary";
}
function changeHistoryPage(view) {
  return openPageHistory(historyDocumentTitle, null, null, true, "source", {...view, keepSelection: true});
}
function historyPagination() {
  const {type, total, offset} = historyView;
  const nav = document.createElement("nav");
  nav.className = "history-pagination";
  nav.setAttribute("aria-label", "역사 페이지");
  const next = offset + historyItemsForCompare.length;
  for (const [label, icon, active, view] of [
    ["이전", "chevron-left", offset > 0, {type, offset: Math.max(0, offset - historyPageSize), limit: Math.min(offset, historyPageSize)}],
    ["다음", "chevron-right", next < total, {type, offset: next}]
  ]) {
    const button = document.createElement("a");
    button.className = "button";
    setAonIconLabel(button, icon, label);
    if (active) {
      if (type === "history" && historyItemsForCompare.length) {
        if (label === "이전") view.until = historyItemsForCompare[0].rev_no + 1;
        else view.number = historyItemsForCompare.at(-1).rev_no - 1;
        delete view.offset;
        delete view.limit;
      }
      button.href = historyRoute(historyDocumentTitle, view);
      button.onclick = event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        changeHistoryPage(view);
      };
    } else {
      button.setAttribute("aria-disabled", "true");
    }
    nav.append(button);
  }
  return nav;
}
function historyNavigation(body) {
  const {type, number, rev, revMissing} = historyView;
  const bar = document.createElement("div");
  bar.className = "history-navigation";
  const search = document.createElement("form");
  search.className = "history-search";
  search.setAttribute("role", "search");
  search.setAttribute("aria-label", "리비전 검색");
  const input = document.createElement("input");
  input.type = "number";
  input.name = "rev";
  input.min = "1";
  input.required = true;
  input.placeholder = "r";
  input.setAttribute("aria-label", "리비전 번호");
  input.inputMode = "numeric";
  if (number && !historyView.until) input.value = number;
  const clear = makeHistoryButton("×", () => {
    input.value = "";
    clear.hidden = true;
    input.focus();
  });
  clear.className = "history-clear";
  clear.replaceChildren(createAonUiIcon("circle-xmark"));
  clear.setAttribute("aria-label", "리비전 번호 지우기");
  clear.hidden = !input.value;
  input.oninput = () => { clear.hidden = !input.value; };
  const go = document.createElement("button");
  go.type = "submit";
  go.className = "button";
  go.setAttribute("aria-label", "리비전 검색");
  go.append(createAonUiIcon("share"));
  search.append(input, clear, go);
  search.onsubmit = event => {
    event.preventDefault();
    if (Number.isSafeInteger(input.valueAsNumber)) changeHistoryPage({type, number: input.valueAsNumber});
  };
  bar.append(historyPagination(), search);
  body.append(bar);
  if ((number || rev) && revMissing) $("record-status").textContent = "해당 리비전을 찾을 수 없습니다.";
}
function showHistoryList() {
  syncHistoryRoute();
  const body = $("record-body");
  body.replaceChildren();
  $("record-status").textContent = "";
  historyNavigation(body);
  if (!historyItemsForCompare.length) {
    addText(body, "p", "이 목록에 표시할 기록이 없습니다.").className = "empty-list";
    return;
  }
  const tools = document.createElement("div");
  tools.className = "history-compare-actions";
  const source = makeHistoryButton("선택 리비전 비교", () => {
    if (revisionA && revisionB && revisionA < revisionB) renderRevisionComparison(revisionA, revisionB);
  }, "git-compare", "button-primary");
  tools.append(source);
  body.append(tools);
  const list = document.createElement("ol");
  list.className = "history-version-list";
  body.append(list);
  const syncSelection = () => {
    for (const input of list.querySelectorAll("input[type=radio]")) {
      const id = Number(input.value);
      const invalid = input.name === "olduuid" ? revisionB && id >= revisionB : revisionA && id <= revisionA;
      input.disabled = Boolean(invalid);
      input.parentElement.style.visibility = invalid ? "hidden" : "";
    }
    source.setAttribute("aria-disabled", String(!revisionA || !revisionB || revisionA >= revisionB));
  };
  historyItemsForCompare.forEach((item, index) => {
    const row = document.createElement("li");
    row.className = "history-version-row";
    if (item.is_upload) row.classList.add("file-upload-record");
    const controls = document.createElement("div");
    controls.className = "history-select";
    for (const side of ["A", "B"]) {
      const choice = document.createElement("input");
      choice.type = "radio";
      choice.name = side === "A" ? "olduuid" : "uuid";
      choice.value = String(item.id);
      choice.checked = (side === "A" ? revisionA : revisionB) === item.id;
      choice.title = revisionLabel(item) + (side === "A" ? " 기준 버전" : " 비교 버전");
      choice.setAttribute("aria-label", choice.title);
      choice.onchange = () => {
        if (side === "A") revisionA = item.id;
        else revisionB = item.id;
        syncSelection();
      };
      const target = document.createElement("label");
      target.append(choice);
      controls.append(target);
    }
    const previousId = item.previous_id === undefined ? historyItemsForCompare[index + 1]?.id : item.previous_id;
    row.append(historyItemDetails(item, previousId, false, controls));
    if (item.id === historyView.rev || (!historyView.until && item.rev_no === historyView.number)) {
      row.classList.add("history-target");
      row.tabIndex = -1;
    }
    list.append(row);
  });
  syncSelection();
  body.append(historyPagination());
  const target = list.querySelector(".history-target");
  if (target) {
    target.focus({preventScroll: true});
    target.scrollIntoView({block: "nearest"});
  }
}
async function fetchHistoryRevision(id) {
  const title = historyDocumentTitle || currentTitle;
  if (!title) throw new Error("문서 제목을 확인할 수 없습니다.");
  const query = "?id=" + encodeURIComponent(id) + "&title=" + encodeURIComponent(title);
  const data = await api("/api/revision" + query);
  if (!data.revision || data.revision.title !== title) throw new Error("현재 문서에 속한 버전을 찾을 수 없습니다.");
  return data.revision;
}
function showRevertPage(item) {
  syncHistoryRoute({to:item.id, display:"revert"}, item);
  const body = $("record-body");
  body.replaceChildren();
  const intro = addText(body, "p", revisionLabel(item) + " 판 · " + formatRevisionDate(item.created_at));
  intro.className = "compare-intro";
  if (item.is_deleted) {
    addText(body, "p", "삭제 기록은 복원할 수 없습니다.");
  } else if (!historyCanRestore) {
    addText(body, "p", "되돌리려면 로그인과 문서 편집 권한이 필요합니다.");
    if (!loggedInName) addText(body, "a", "로그인").href = "#/member/login";
  } else {
    addText(body, "p", "현재 내용은 역사에 남습니다. 되돌리기를 누른 뒤 확인하면 이 판으로 복원합니다.");
    body.append(makeHistoryButton("되돌리기", () => restoreRevision(item.id), "rotate-ccw", "button-primary"));
  }
  body.append(makeHistoryButton("역사 목록", showHistoryList, "history", "history-back"));
}
async function restoreRevision(id) {
  const status = $("discussion-view").hidden ? $("message") : $("record-status");
  if (!historyCanRestore) {
    status.textContent = "이전 버전을 복원하려면 현재 문서의 편집 권한이 필요합니다.";
    return;
  }
  const item = historyItemsForCompare.find(value => Number(value.id) === Number(id));
  const title = historyDocumentTitle || currentTitle;
  const version = (item ? revisionLabel(item) : "선택한") + " 판" + (item ? " (" + formatRevisionDate(item.created_at) + "에 수정)" : "");
  const note = id === -1 ? "파일 설명이 비워집니다. 이미지 원본과 업로드 정보, 편집 이력, 권한은 유지됩니다."
    : title.startsWith("파일:") ? "파일 설명만 복원합니다. 파일명과 이미지 원본, 편집 이력, 권한은 유지됩니다."
    : "현재 문서 내용은 역사에 보존되며 ACL은 그대로 유지됩니다.";
  if (!window.confirm("'" + title + "' 문서를 " + version + "으로 되돌리시겠습니까?\n" + note)) return;
  try {
    await api("/api/revision/restore", { method: "POST", body: JSON.stringify({ id: Number(id), title }) });
    invalidateNamuDatabaseCache();
    await loadPage(title, true);
    $("message").textContent = (item ? revisionLabel(item) : "선택한") + " 판으로 복원했습니다. 이전 기록은 문서 역사에 남아 있습니다.";
    loadGlobalRail();
  } catch (error) {
    status.textContent = error.message;
  }
}
async function copyRevisionSource(text, status) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "원문을 클립보드에 복사했습니다.";
  } catch {
    const temporary = document.createElement("textarea");
    temporary.value = text;
    temporary.style.position = "fixed";
    temporary.style.opacity = "0";
    document.body.append(temporary);
    temporary.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {} finally { temporary.remove(); }
    status.textContent = copied ? "원문을 복사했습니다." : "원문을 직접 선택해 복사하세요.";
  }
}
function showRevisionSource(id) {
  return displayRevisions([id], "source");
}
function showRevisionRendered(id, push = true) {
  const route = historyRoute(historyDocumentTitle, {to:id, display:"render"});
  if (push) history.pushState(null, "", route);
  else history.replaceState(history.state, "", route);
  return loadPage(historyDocumentTitle, false, "", id);
}

async function renderRevisionPage(revision, requestId) {
  const {id, title, created_at, content, is_deleted} = revision;
  const current = () => requestId === pageNavigationSequence;
  const suffix = " (" + revisionLabel(revision) + " 판)";
  document.title = title + suffix + " - AonWiki";
  addText($("title"), "span", suffix).className = "history-kind";
  currentContent = "";
  currentProtection = {level: "none", reason: ""};
  currentOfficial = false;
  currentCanEdit = null;
  $("edit").disabled = false;
  $("edit").classList.toggle("edit-request-button", !historyDeleted && !historyCanEdit);
  $("discussion-tab").hidden = false;
  $("message").replaceChildren();
  if (!historyDeleted) {
    starButton.dataset.title = title;
    refreshStar();
  }
  syncDocumentEditControls();
  const notice = document.createElement("div");
  notice.id = "revision-notice";
  notice.setAttribute("role", "note");
  if (revision.acl_change) {
    addText(notice, "strong", "[ACL 변경] ");
    addText(notice, "time", formatRevisionDate(created_at)).dateTime = created_at;
    notice.append(is_deleted ? "에 삭제된 문서의 권한이 변경되었습니다. " : "에 권한이 변경된 당시의 문서입니다. ");
  } else {
    addText(notice, "strong", is_deleted ? "[문서 삭제 기록]" : "[주의!]");
    notice.append(is_deleted ? " " : " 문서의 이전 버전(");
    addText(notice, "time", formatRevisionDate(created_at)).dateTime = created_at;
    notice.append(is_deleted ? "에 문서가 삭제되었습니다. " : "에 수정)을 보고 있습니다. ");
  }
  notice.append(workspaceDocumentLink(title, "최신 버전으로 이동"));
  $("wiki-categories").before(notice);
  // Keep the reader notice short, with revision-only actions in its existing menu.
  function menuAction(label, icon, display) {
    const link = document.createElement("a");
    link.className = "button revision-tool";
    setAonIconLabel(link, icon, label);
    link.href = historyRoute(title, {to:id, uuid:revision.uuid, display});
    link.rel = "nofollow";
    link.setAttribute("role", "menuitem");
    $("document-menu").append(link);
  }
  menuAction("RAW", "doc-raw", "source");
  if (is_deleted) return;
  menuAction("blame", "doc-blame", "blame");
  if (historyCanRestore) menuAction("이 리비전으로 되돌리기", "rotate-ccw", "revert");
  const article = $("article");
  let metadata;
  if (!revision.image || content) {
    addText(article, "p", "문서를 불러오는 중…").setAttribute("role", "status");
    metadata = await renderNamuMarkup(content, article, title, null, current);
    if (current() && metadata) renderDocumentMetadata(article, metadata, title, content);
  }
  if (current() && revision.image) renderFilePanel(revision.image, metadata?.fileDetails);
}
// A file's binary and upload information are separate from its editable text.
function emptyFileSource(host, revision) {
  const message = addText(host, "p", "이 판에는 작성된 파일 설명이 없습니다. ");
  message.className = "file-empty-source";
  const link = addText(message, "a", "이미지와 파일 정보 보기");
  link.href = historyRoute(revision.title, {to: revision.id, display: "render"});
}
// Walk backwards only while a line from the selected revision is still unattributed.
// Keep line numbers across insertions and deletions; never retain entire older sources.
async function showRevisionBlame(id) {
  syncHistoryRoute({to: id, display: "blame"});
  const title = historyDocumentTitle;
  const body = $("record-body");
  const status = $("record-status");
  const root = document.createElement("div");
  const toolbar = document.createElement("div");
  toolbar.className = "revision-preview-actions";
  let selected = historyItemsForCompare.find(item => item.id === id);
  const view = makeHistoryButton(selected ? revisionLabel(selected) + " 보기" : "보기", () => showRevisionRendered(id), "eye");
  toolbar.append(view,
    makeHistoryButton("RAW", () => showRevisionSource(id), "file-code"),
    makeHistoryButton("역사 목록", showHistoryList, "history", "history-back"));
  body.replaceChildren(root, toolbar);
  let before = id, newer = null, pending = new Map(), lines = [], checked = 0;
  function assign(older) {
    if (older && older.content === newer.content) return;
    const next = new Map();
    const {id, editor, created_at, rev_no, is_admin, restored_no} = newer;
    const by = {id, editor, created_at, rev_no, is_admin, restored_no, uuid:newer.uuid, is_anonymous:newer.is_anonymous};
    for (const row of diffRevisionLines(older?.content, newer.content)) {
      const index = pending.get(row.right);
      if (index === undefined) continue;
      if (row.left) next.set(row.left, index);
      else lines[index].by = by;
    }
    pending = next;
  }
  function showLines() {
    const table = document.createElement("table");
    table.className = "revision-blame";
    const label = revisionLabel(selected);
    table.setAttribute("aria-label", label + " 줄별 마지막 편집자");
    const columns = document.createElement("colgroup");
    for (const name of ["author", "number", "text"]) {
      const column = document.createElement("col");
      column.className = "blame-" + name;
      columns.append(column);
    }
    table.append(columns);
    const header = addText(table.createTHead().insertRow(), "th", label);
    header.colSpan = 3;
    const rows = table.createTBody();
    root.replaceChildren(table);
    if (pending.size) toolbar.prepend(makeHistoryButton("이전 기여 계속 분석", scan, "history", "blame-more"));
    let index = 0;
    function showBatch() {
      const end = Math.min(lines.length, index + 500);
      let group, groupId;
      while (index < end) {
        const {by, text} = lines[index++];
        const row = rows.insertRow();
        if (group && groupId === by?.id) group.rowSpan++;
        else {
          group = row.insertCell();
          group.className = "blame-credit";
          groupId = by?.id;
          if (by) {
            const link = addText(group, "a", revisionLabel(by));
            link.href = historyRoute(title, {to:by.id, uuid:by.uuid, display:by.rev_no > 1 ? "diff" : "render"});
            link.title = formatRevisionDate(by.created_at);
            const named = !by.is_anonymous && by.editor;
            const author = addText(group, named ? "a" : "span", by.is_anonymous ? "비회원" : by.editor || "알 수 없음");
            if (named) author.href = historyAuthorRoute(by.editor);
            if (by.is_admin) author.append(createAonUiIcon("badge-check", "history-admin"));
            if (by.restored_no) addText(group, "em", "(r" + by.restored_no + "으로 되돌림)");
            group.style.setProperty("--blame-tone", (by.rev_no % 5 * 4 + 6) + "%");
          } else group.textContent = "…";
        }
        const line = row.insertCell();
        line.className = "blame-line";
        line.textContent = index;
        addText(row.insertCell(), "code", text);
      }
      if (index < lines.length) root.append(makeHistoryButton("더 보기", event => {
        event.currentTarget.remove();
        showBatch();
      }, "chevron-down"));
    }
    showBatch();
  }
  async function scan() {
    toolbar.querySelector(".blame-more")?.remove();
    try {
      for (let batch = 0; batch < 10; batch++) {
        status.textContent = (selected ? revisionLabel(selected) + "의 " : "") + "줄별 기여 분석 중… (" + checked + "개 리비전 확인)";
        const params = new URLSearchParams({title, before, include: "content", limit: 10});
        const data = await api("/api/history?" + params);
        if (!root.isConnected || $("discussion-view").hidden) return;
        const revisions = data.revisions || [];
        if (!revisions.length || (!newer && revisions[0].id !== id)) throw new Error("해당 리비전을 찾을 수 없습니다.");
        for (const revision of revisions) {
          if (revision.title !== title || revision.id > before || typeof revision.content !== "string") {
            throw new Error("리비전 원문을 불러올 수 없습니다.");
          }
          if (!newer) {
            selected = revision;
            setAonIconLabel(view, "eye", revisionLabel(selected) + " 보기");
            syncHistoryRoute({to: id, display: "blame"}, selected);
            lines = revision.content ? revision.content.split(/\r?\n/).map(text => ({text})) : [];
            lines.forEach((_, index) => pending.set(index + 1, index));
          } else assign(revision);
          newer = revision;
          before = revision.id - 1;
          checked++;
          if (!pending.size) break;
        }
        if (pending.size && revisions.length >= data.total) assign(null);
        if (!pending.size) break;
      }
      status.textContent = !lines.length ? "내용이 없는 리비전입니다." :
        pending.size ? "이전 기여를 더 확인해야 하는 줄이 " + pending.size + "개 있습니다." : "";
      if (lines.length) showLines();
      else if (title.startsWith("파일:")) {
        status.textContent = "";
        emptyFileSource(root, selected);
      }
    } catch (error) {
      if (root.isConnected) status.textContent = error.message;
    }
  }
  return scan();
}
function renderRevisionComparison(idA, idB, mode = "source", adjacent = false) {
  historyView.adjacent = adjacent ? idB : null;
  revisionA = idA;
  revisionB = idB;
  return displayRevisions([idA, idB], mode);
}
async function displayRevisions(ids, mode) {
  const comparing = ids.length === 2;
  const options = comparing ? {from: ids[0], to: ids[1]} : {to: ids[0]};
  syncHistoryRoute({...options, display: mode});
  const body = $("record-body");
  const status = $("record-status");
  const back = makeHistoryButton("역사 목록", showHistoryList, "history", "history-back");
  status.textContent = "";
  body.replaceChildren();
  const loading = addText(body, "p", "문서 이력을 불러오는 중…");
  loading.className = "compare-intro";
  loading.setAttribute("role", "status");
  body.append(back);
  let revisions;
  try {
    revisions = await Promise.all(ids.map(fetchHistoryRevision));
  } catch (error) {
    loading.textContent = error.message;
    return;
  }
  if (!loading.isConnected) return;
  body.replaceChildren();
  const metadata = document.createElement("div");
  metadata.className = "revision-metadata";
  for (const revision of revisions) {
    historyView.uuids.set(revision.id, revision.uuid);
    const item = historyItemsForCompare.find(value => value.id === revision.id);
    const meta = historyItemDetails({...item, ...revision}, null, !comparing);
    meta.classList.add("revision-meta");
    metadata.append(meta);
  }
  const toolbar = document.createElement("div");
  toolbar.className = comparing ? "revision-compare-toolbar" : "revision-preview-actions";
  const sourceButton = makeHistoryButton(comparing ? "원문 비교" : "원문", () => select("source"), comparing ? "git-compare" : "file-code");
  const renderButton = makeHistoryButton(comparing ? "미리보기 비교" : "미리보기", () => select("render"), "eye");
  toolbar.append(sourceButton, renderButton);
  const [a, b] = revisions;
  const copy = makeHistoryButton("원문 복사", () => copyRevisionSource(String(a.content || ""), status), "copy");
  if (!comparing && (!a.image || a.content)) toolbar.append(copy);
  if (!comparing && historyCanRestore && !a.is_deleted) toolbar.append(makeHistoryButton("이 리비전으로 되돌리기", () => restoreRevision(a.id), "rotate-ccw"));
  toolbar.append(back);
  const source = document.createElement("div");
  source.className = "revision-compare-panel";
  const rendered = document.createElement("div");
  if (comparing) rendered.className = "revision-render-grid";
  body.append(source, rendered, toolbar, metadata);
  function select(display) {
    if (display === "render" && !comparing) return showRevisionRendered(a.id);
    syncHistoryRoute({...options, display}, a);
    const preview = display === "render";
    copy.hidden = source.hidden = preview;
    rendered.hidden = !preview;
    for (const [button, active] of [[sourceButton, !preview], [renderButton, preview]]) {
      button.classList.toggle("button-primary", active);
      button.setAttribute("aria-pressed", String(active));
    }
    if (!preview && !source.childElementCount) {
      if (comparing) renderSourceDiff(source, a.content, b.content, revisionLabel(a), revisionLabel(b), Boolean(a.acl_change || b.acl_change || a.moved_to || b.moved_to));
      else if (a.image && !a.content) emptyFileSource(source, a);
      else {
        const code = addText(source, "pre", String(a.content || ""));
        code.className = "revision-source-code";
        code.tabIndex = 0;
      }
    }
    if (preview && !rendered.childElementCount) {
      const tasks = revisions.map(async revision => {
        const pane = document.createElement("section");
        pane.className = "revision-render-pane";
        const heading = document.createElement("h3");
        const link = addText(heading, "a", revisionLabel(revision) + " · " + formatRevisionDate(revision.created_at));
        link.href = historyRoute(revision.title, {to: revision.id, display: "render"});
        const categories = document.createElement("div");
        categories.className = "wiki-categories-host revision-categories";
        categories.hidden = true;
        const article = document.createElement("article");
        article.className = "namumark-content-host revision-rendered-content";
        pane.append(heading, categories, article);
        rendered.append(pane);
        if (revision.is_deleted) return addText(article, "p", revision.acl_change ? "삭제된 문서의 ACL을 변경한 판입니다." : "문서가 삭제된 판입니다.");
        let metadata;
        if (!revision.image || revision.content) {
          addText(article, "p", "미리보기를 불러오는 중…").setAttribute("role", "status");
          metadata = await renderNamuMarkup(revision.content, article, revision.title);
          if (metadata) renderDocumentMetadata(article, metadata, revision.title, revision.content);
        }
        if (revision.image) renderFilePanel(revision.image, metadata?.fileDetails, article);
      });
      // The renderer displays failures inside each pane, leaving the other version and source accessible.
      return Promise.allSettled(tasks);
    }
  }
  return select(mode);
}

async function openPageHistory(title, previousId = null, revisionId = null, push = true, display = "source", view = null) {
  if (!title) return showHome(false);
  const params = view || (push ? {} : Object.fromEntries(new URLSearchParams(location.hash.split("?")[1])));
  const type = Object.hasOwn(historyTypes, params.type) ? params.type : "history";
  const positive = key => Number.isSafeInteger(+params[key]) && +params[key] > 0 ? +params[key] : 0;
  const offset = positive("offset"), until = positive("until"), number = until || positive("number");
  const rev = title.startsWith("파일:") && params.rev === "-1" ? -1 : positive("rev");
  const limit = Math.min(historyPageSize, positive("limit") || historyPageSize);
  const query = new URLSearchParams({title, type, offset, limit});
  if (view?.uuid !== undefined) {
    query.set("uuid", view.uuid);
    if (view.olduuid != null) query.set("olduuid", view.olduuid);
  } else if (revisionId) query.set("rev", revisionId);
  else if (rev) query.set("rev", rev);
  else if (number) {
    query.set("number", number);
    if (until) query.set("until", 1);
  }
  const options = previousId && revisionId ? {from: previousId, to: revisionId, display} : revisionId ? {to: revisionId, display} : {};
  const {body, status, requestId} = openRecordView(title + " (역사)", historyRoute(title, options), push, title);
  historyRobots(true);
  body.classList.add("wiki-history");
  historyCanRestore = false;
  try {
    const data = await api("/api/history?" + query);
    if (requestId !== pageNavigationSequence) return;
    const uuids = view?.keepSelection && title === historyDocumentTitle ? historyView.uuids : new Map();
    for (const row of data.revisions || []) {
      uuids.set(row.id, row.uuid);
      if (row.previous_id) uuids.set(row.previous_id, row.previous_uuid);
    }
    if (view?.uuid !== undefined) {
      if (!data.selected || data.selected.uuid !== view.uuid.toLowerCase()) throw new Error("해당 문서의 리비전을 찾을 수 없습니다.");
      revisionId = data.selected.id;
      if (view.diff) {
        previousId = data.older?.id ?? data.selected.previous_id;
        if (!previousId) throw new Error("비교할 이전 판이 없습니다.");
        if (data.older) uuids.set(data.older.id, data.older.uuid);
      }
    } else if (revisionId && !uuids.has(revisionId)) throw new Error("해당 문서의 리비전을 찾을 수 없습니다.");
    historyDocumentTitle = title;
    historyCanRestore = data.canRestore === true;
    historyCanEdit = data.canEdit === true;
    historyDeleted = data.deleted === true;
    body.classList.toggle("deleted-page-history", historyDeleted);
    status.textContent = "";
    historyItemsForCompare = (data.revisions || []).map(item => ({...item, id: Number(item.id)}));
    historyView = {type, offset:data.offset ?? offset, total:data.total ?? historyItemsForCompare.length, rev, number, until, limit, uuids, revMissing:data.revMissing};
    if (!view?.keepSelection) {
      revisionA = previousId || null;
      revisionB = previousId ? revisionId : null;
    }
    if (revisionId && previousId) await renderRevisionComparison(previousId, revisionId, display, view?.diff && view.olduuid == null);
    else if (revisionId && display === "revert") showRevertPage(historyItemsForCompare.find(item => item.id === revisionId));
    else if (revisionId) await (display === "render" ? showRevisionRendered(revisionId, false) : display === "blame" ? showRevisionBlame(revisionId) : showRevisionSource(revisionId));
    else showHistoryList();
  } catch (error) {
    if (requestId === pageNavigationSequence) status.textContent = error.message;
  }
}
$("history-tab").onclick = event => historyLinkClick(event, () => openPageHistory(currentTitle));
async function openLatestSource(display) {
  const title = currentTitle, sequence = pageNavigationSequence;
  try {
    const data = await api("/api/history?" + new URLSearchParams({title, limit:1}));
    if (sequence !== pageNavigationSequence || title !== currentTitle || memberReturn) return;
    const latest = data.revisions?.[0];
    if (!latest) return historyToast("아직 저장된 판이 없습니다.");
    return openPageHistory(title, null, latest.id, true, display);
  } catch (error) {
    if (sequence === pageNavigationSequence) historyToast(error.message);
  }
}
$("document-raw").onclick = () => openLatestSource("source");
$("document-blame").onclick = () => openLatestSource("blame");
$("document-move").onclick = async () => {
  const title = currentTitle;
  await editPage(title, currentContent);
  if (title === editorOriginalTitle && !$("editor-view").hidden) $("editor-move-action").click();
};
$("backlinks-tab").onclick=()=>loadBacklinks(currentTitle,true);
function renameFile(id, filename, onRenamed) {
  const base = filename.replace(/\.[^.]+$/, "");
  showDialog("파일 이름 변경", [{id:"rename-file-name", label:"새 파일 이름", value:base}], async () => {
    const name = $("rename-file-name").value.trim();
    if (!name) throw Error("파일 이름을 입력하세요.");
    if (name === base || name === filename) return $("dialog").close();
    const save = $("save");
    save.disabled = true;
    try {
      const result = await api("/api/file", {method:"PATCH", body:JSON.stringify({id,filename:name})});
      invalidateNamuDatabaseCache();
      $("dialog").close();
      await onRenamed(result);
    } finally { save.disabled = false; }
  }, "변경");
}
async function openFileManager(push = true) {
 const {body, status, requestId} = openRecordView("파일 관리", "#/files", push);
 try{
  const data=await api("/api/files?manage=1");
  if(requestId !== pageNavigationSequence)return;
  status.textContent = "";
  const intro=addText(body,"p",data.isAdmin?"전체 파일을 관리할 수 있습니다.":"내가 업로드한 파일만 이름을 변경할 수 있습니다.");
  intro.className="file-manager-intro";
  const files=data.files||[];
  if(!files.length){addText(body,"p","관리할 파일이 없습니다.").className="empty-list";return}
  const list=document.createElement("div");list.className="file-manager-list";
  files.forEach(file=>{
   const row=document.createElement("div");row.className="file-manager-row";
   const image=document.createElement("img");image.src=apiBase()+"/media/"+file.id;image.alt=file.filename;image.loading="lazy";
   const info=document.createElement("div");info.className="file-manager-info";
   const detail = addText(info, "a", file.filename);
   detail.href = wikiFileRoute(file.filename);
   const uploaded = file.created_at || file.uploaded_at;
   addText(info, "small", [file.content_type || "이미지", uploaded && new Date(uploaded).toLocaleDateString("ko-KR")].filter(Boolean).join(" · "));
   if(data.isAdmin&&file.owner)addText(info,"small","업로더: "+file.owner);
   const actions=document.createElement("div");actions.className="file-manager-actions";
   const rename=document.createElement("button");rename.type="button";rename.className="button";setAonIconLabel(rename,"pencil-line","이름 변경");
   rename.onclick=()=>renameFile(file.id, file.filename, () => openFileManager(false));
   const insert=document.createElement("button");insert.type="button";insert.className="button";setAonIconLabel(insert,"copy","문법 복사");
   insert.onclick=async()=>{
    const markup="[[파일:"+file.filename+"|width=500]]";
    try{await navigator.clipboard.writeText(markup);setAonIconLabel(insert,"check","복사됨")}catch{setAonIconLabel(insert,"circle-alert","복사 권한 없음")}
   };
   actions.append(rename,insert);row.append(image,info,actions);list.append(row)
  });
  body.append(list)
 }catch(error){status.textContent=error.message}
}
$("file-manager").onclick=()=>openFileManager();
$("scroll-top")?.addEventListener("click",()=>window.scrollTo({top:0,behavior:"smooth"}));
$("scroll-bottom")?.addEventListener("click",()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:"smooth"}));
$("upload").onclick=()=>{$("file").click()};
$("editor-image").onclick=()=>{$("file").click()};
const MAX_RAW_IMAGE_BYTES=3*1024*1024;
const MAX_STORED_IMAGE_BYTES=900*1024;
async function decodeImageFile(file){
 if(typeof createImageBitmap==="function"){
  try{const bitmap=await createImageBitmap(file);return {source:bitmap,width:bitmap.width,height:bitmap.height,close:()=>bitmap.close?.()}}catch{}
 }
 const url=URL.createObjectURL(file);
 try{const image=new Image();image.src=url;await image.decode();return {source:image,width:image.naturalWidth,height:image.naturalHeight,close:()=>URL.revokeObjectURL(url)}}
 catch(error){URL.revokeObjectURL(url);throw error}
}
async function compressImageForUpload(file){
 if(file.type==="image/svg+xml"||/\.svg$/i.test(file.name))return {blob:new Blob([await file.text()],{type:"image/svg+xml"}),filename:file.name.replace(/\.svg$/i,"")+".svg",compressed:false,animatedGif:false,originalSize:file.size,isSvg:true};
 if(file.size<=MAX_STORED_IMAGE_BYTES)return {blob:file,filename:file.name,compressed:false,animatedGif:false,originalSize:file.size};
 const decoded=await decodeImageFile(file);
 try{
  if(!decoded.width||!decoded.height)throw Error("이미지 크기를 확인할 수 없습니다.");
  const canvas=document.createElement("canvas");
  const context=canvas.getContext("2d",{alpha:true});
  if(!context)throw Error("이미지 압축 기능을 사용할 수 없습니다.");
  let scale=Math.min(1,2400/Math.max(decoded.width,decoded.height));
  const qualities=[0.86,0.78,0.70,0.62,0.54];
  for(let pass=0;pass<6;pass++){
   canvas.width=Math.max(1,Math.round(decoded.width*scale));
   canvas.height=Math.max(1,Math.round(decoded.height*scale));
   context.clearRect(0,0,canvas.width,canvas.height);
   context.drawImage(decoded.source,0,0,canvas.width,canvas.height);
   for(const quality of qualities){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",quality));
    if(!blob)continue;
    if(blob.type!=="image/webp")throw Error("이 브라우저에서 WebP 압축을 지원하지 않습니다. 이미지를 더 작은 파일로 저장한 뒤 다시 시도하세요.");
    if(blob.size<=MAX_STORED_IMAGE_BYTES){
     const base=file.name.replace(/\.[^.]+$/,"")||"image";
     return {blob,filename:base+".webp",compressed:true,animatedGif:file.type==="image/gif",originalSize:file.size}
    }
   }
   scale*=0.82;
  }
  throw Error("자동 압축 후에도 900KB를 넘습니다. 더 작은 이미지로 다시 시도하세요.");
 }finally{decoded.close()}
}
function formatImageSize(bytes){return bytes>=1024*1024?(bytes/1024/1024).toFixed(2)+"MB":Math.round(bytes/1024)+"KB"}

const uploadExtensions = {
  "image/png":"png", "image/jpeg":"jpg", "image/gif":"gif", "image/webp":"webp", "image/svg+xml":"svg"
};

function imageUploadName(name, type) {
  const base = name.trim().replace(/\.(?:png|jpe?g|gif|webp|svg)$/i, "").trim();
  return base && base + "." + uploadExtensions[type];
}

function addUploadActions(host, filename, markup) {
  const actions = addText(host, "span", "");
  actions.className = "upload-actions";
  const copy = addText(actions, "button", "");
  copy.id = "upload-copy";
  copy.type = "button";
  setAonIconLabel(copy, "copy", "문법 복사");
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(markup);
      setAonIconLabel(copy, "check", "복사 완료");
    } catch {
      let field = host.querySelector("#uploaded-image-markup");
      if (!field) {
        field = addText(host, "input", "");
        field.readOnly = true;
        field.value = markup;
        field.setAttribute("aria-label", "복사할 나무마크");
      }
      field.focus();
      field.select();
      setAonIconLabel(copy, "check", "선택 완료");
    }
  };
  const detail = addText(actions, "a", "파일 상세");
  detail.id = "upload-detail";
  detail.href = wikiFileRoute(filename);
  if (host === $("editor-status")) {
    detail.target = "_blank";
    detail.rel = "noopener";
    detail.setAttribute("aria-label", "파일 상세 (새 탭)");
  }
}

function showUploadedFile(form, filename, markup, note) {
  const result = document.createElement("section");
  result.className = "upload-result";
  form.replaceWith(result);
  const heading = addText(result, "h2", filename + " 업로드 완료");
  heading.tabIndex = -1;
  addText(result, "p", note);
  addText(result, "label", "문서에 붙여넣을 나무마크").htmlFor = "uploaded-image-markup";
  const field = addText(result, "input", "");
  field.id = "uploaded-image-markup";
  field.readOnly = true;
  field.value = markup;
  addUploadActions(result, filename, markup);
  const again = addText(result, "button", "다른 파일 올리기");
  again.id = "upload-again";
  again.type = "button";
  again.onclick = () => {
    const host = result.parentElement;
    result.remove();
    mountImageUpload(host);
    $("upload-choose").focus();
  };
  heading.focus();
}

// Capture the destination before opening a native picker. Never insert into a
// different editor, or replace source text selected when the picker opened.
function imageUploadDestination() {
  const field = $("editor-content");
  const editor = document.body.dataset.workspace === "editor" && !$("editor-view").hidden;
  return {
    requestId: pageNavigationSequence, editor, title: currentTitle,
    content: editor ? field.value : currentContent,
    caret: field.selectionDirection === "backward" ? field.selectionStart : field.selectionEnd,
    scrollTop: $("editor-code-pane").scrollTop,
    request: $("edit").classList.contains("edit-request-button")
  };
}

async function insertUploadedFile(destination, filename, markup, note) {
  const field = $("editor-content");
  const status = $("editor-status");
  const {editor, title, content, caret, scrollTop, request, requestId} = destination;
  if (pageNavigationSequence !== requestId) return;
  if (editor) {
    if ($("editor-view").hidden || document.body.dataset.workspace !== "editor") return;
    if (field.value !== content || field.disabled || field.readOnly || editorSavePending ||
        field.value.length + markup.length > 200000) {
      status.textContent = "파일은 업로드했지만 본문에 삽입하지 못했습니다. 문법을 복사해 주세요. ";
      addUploadActions(status, filename, markup);
      return;
    }
    if ($("editor-code-pane").hidden) setEditorMode("write", {render:false});
    field.focus({preventScroll:true});
    field.setSelectionRange(caret, caret);
    if (!document.execCommand?.("insertText", false, markup)) {
      field.setRangeText(markup, caret, caret, "end");
      field.dispatchEvent(new Event("input", {bubbles:true}));
    }
    $("editor-code-pane").scrollTop = scrollTop;
  } else {
    if (!title || currentTitle !== title || document.body.dataset.workspace) return;
    await editPage(title, content, {appendMarkup:markup, request});
    if (pageNavigationSequence !== requestId + 1 || $("editor-view").hidden || editorOriginalTitle !== title) return;
    field.setSelectionRange(field.value.length, field.value.length);
  }
  status.replaceChildren();
  const success = addText(status, "span", "파일을 본문에 삽입했습니다. " + note + " ");
  success.className = "upload-success";
  addUploadActions(status, filename, markup);
}

function mountImageUpload(host, destination = null, initialFile = null) {
  const modal = Boolean(destination);
  const dialog = $("dialog");
  const requestId = destination?.requestId ?? pageNavigationSequence;
  // Navigation can leave an inactive workspace mounted.
  document.querySelector("#discussion-view .upload-form, #discussion-view .upload-result")?.remove();
  if ($("editor-view").hidden && $("editor-status").querySelector(".upload-actions")) $("editor-status").replaceChildren();
  const form = document.createElement("form");
  form.id = "upload-form";
  form.className = "upload-form";
  host.append(form);
  const live = () => requestId === pageNavigationSequence && form.isConnected &&
    (modal ? dialog.open : !$("discussion-view").hidden);
  const fields = addText(form, "fieldset", "");
  const drop = addText(fields, "div", "");
  drop.id = "upload-drop";
  const picker = addText(drop, "div", "");
  picker.className = "upload-picker special-filter";
  const display = addText(picker, "span", "여기에 이미지 한 장을 끌어다 놓으세요.");
  const choose = addText(picker, "button", "");
  choose.type = "button";
  choose.id = "upload-choose";
  setAonIconLabel(choose, "upload", "파일 선택");
  choose.onclick = () => $("file").click();
  const preview = addText(drop, "div", "");
  preview.id = "upload-preview";
  preview.hidden = true;
  const hint = addText(drop, "p", "PNG, JPG, GIF, WebP는 원본 3MB까지, SVG는 1MB까지 올릴 수 있습니다. 900KB를 넘는 일반 이미지는 WebP로 압축합니다.");
  hint.id = "upload-hint";
  choose.setAttribute("aria-describedby", "upload-hint");

  function control(name, label, tag, limit, placeholder = "") {
    const row = addText(fields, "div", "");
    row.className = "upload-field";
    const id = "upload-" + name;
    addText(row, "label", label).htmlFor = id;
    const input = addText(row, tag, "");
    input.id = id;
    input.name = name;
    if (limit) input.maxLength = limit;
    if (placeholder) input.placeholder = placeholder;
    return input;
  }
  function menu(name, label, options) {
    const select = control(name, label, "select");
    select.add(new Option("선택 안 함", ""));
    for (const value of options) select.add(new Option(value, value));
  }
  const filename = control("filename", "파일 이름", "input", 105, "예시.png");
  const source = control("source", "출처 및 설명", "textarea", 2000, "이미지에 대한 설명과 원본 주소, 저작자 등을 적어 주세요. (선택)");
  source.rows = modal ? 4 : 10;
  const licenseMenu = control("license", "라이선스", "select");
  licenseMenu.add(new Option("선택 안 함", ""));
  const groups = new Map();
  for (const item of imageLicenses) {
    if (!groups.has(item.group)) {
      const group = document.createElement("optgroup");
      group.label = item.group;
      licenseMenu.append(group);
      groups.set(item.group, group);
    }
    groups.get(item.group).append(new Option(item.name, item.name));
  }
  const licensePreview = addText(fields, "div", "");
  licensePreview.className = "upload-license-preview";
  licensePreview.hidden = true;
  const originalPrompt = source.placeholder;
  const sourcePreview = document.createElement("p");
  sourcePreview.className = "media-source";
  const previewSource = () => {
    if (sourcePreview.parentNode === licensePreview) {
      sourcePreview.textContent = "출처: " + fileAttribution(source.value, licenseMenu.value);
    }
  };
  source.addEventListener("input", previewSource);
  licenseMenu.addEventListener("change", () => {
    licensePreview.hidden = !licenseMenu.value;
    licensePreview.replaceChildren();
    if (licenseMenu.value) licensePreview.insertAdjacentHTML("beforeend", fileLicenseNotice(licenseMenu.value));
    const item = imageLicense(licenseMenu.value);
    source.placeholder = originalPrompt;
    if (item?.group === "공공누리") {
      if (item.name !== "공공누리 제0유형") {
        source.placeholder = "제공 기관 또는 저작자, 자료명, 원본 주소를 적어 주세요.";
      }
      licensePreview.append(sourcePreview);
      previewSource();
    }
  });
  menu("category", "분류", ["사진", "그림", "지도", "도표", "로고", "아이콘", "스크린샷", "기타"]);
  control("summary", "요약", "input", 200, "업로드에 대한 간단한 설명 (선택)");
  const policy = addText(fields, "p", "올릴 권한이 있는 파일만 선택하세요. ");
  const license = addText(policy, "a", "아온위키 라이선스");
  license.href = "#/special/license";
  license.target = "_blank";
  license.rel = "noopener";
  policy.append("와 원본의 이용 조건을 확인하고, 확인된 라이선스만 선택해 주세요.");
  if (loggedInName || isWikiAdmin) {
    policy.append(" 파일 역사에 계정 이름과 업로드 요약이 공개됩니다.");
  } else {
    addText(fields, "p", "비로그인 상태로 올리면 IP 주소가 서버에 기록됩니다. 파일 역사에는 비회원으로 표시되며 파일 이름을 변경할 수 없습니다.").className = "upload-anonymous";
  }
  const status = modal ? $("dialog-status") : addText(form, "p", "");
  if (!modal) {
    status.id = "upload-status";
    status.setAttribute("role", "status");
  }
  const submit = modal ? $("save") : addText(form, "button", "");
  if (!modal) {
    submit.type = "submit";
    submit.id = "upload-submit";
    setAonIconLabel(submit, "upload", "업로드");
  }
  let file = null;
  let busy = false;
  function message(text, error = false) {
    status.textContent = text;
    status.classList.toggle("upload-error", error);
  }
  function selectFile(files) {
    if (!live() || busy || !files.length) return;
    const candidate = files[0];
    const svg = candidate.type === "image/svg+xml" || /\.svg$/i.test(candidate.name);
    file = null;
    preview.replaceChildren();
    preview.hidden = true;
    display.textContent = "여기에 이미지 한 장을 끌어다 놓으세요.";
    filename.value = "";
    if (files.length !== 1) return message("이미지는 한 번에 한 장씩 선택해 주세요.", true);
    if (!svg && !Object.hasOwn(uploadExtensions, candidate.type)) return message("PNG, JPG, GIF, WebP, SVG 파일만 지원합니다.", true);
    if (!candidate.size) return message("내용이 없는 파일은 올릴 수 없습니다.", true);
    if (candidate.size > (svg ? 1024 * 1024 : MAX_RAW_IMAGE_BYTES)) {
      return message(svg ? "SVG 파일은 1MB 이하만 업로드할 수 있습니다." : "이미지는 원본 3MB 이하만 업로드할 수 있습니다.", true);
    }
    file = candidate;
    filename.value = file.name;
    display.textContent = file.name + " · " + formatImageSize(file.size);
    message("");
    const image = addText(preview, "img", "");
    image.alt = file.name + " 미리보기";
    const url = URL.createObjectURL(file);
    image.onload = image.onerror = event => {
      URL.revokeObjectURL(url);
      if (file !== candidate || !live()) return;
      if (event.type === "error") {
        preview.hidden = true;
        message("미리보기를 표시할 수 없습니다. 이미지 형식을 확인해 주세요.", true);
        return;
      }
      preview.hidden = false;
      const convert = !svg && file.size > MAX_STORED_IMAGE_BYTES;
      addText(preview, "span", image.naturalWidth + " × " + image.naturalHeight + " px" +
        (convert ? (file.type === "image/gif" ? " · GIF 첫 장만 WebP로 저장" : " · WebP로 압축 예정") : " · 원본 형식 유지"));
    };
    image.src = url;
  }
  form.addEventListener("upload-files", event => selectFile(event.detail));
  for (const type of ["dragover", "dragleave", "drop"]) {
    drop.addEventListener(type, event => {
      event.preventDefault();
      drop.classList.toggle("is-dragging", type === "dragover" && !busy);
      if (type === "drop") selectFile(event.dataTransfer.files);
    });
  }
  async function upload() {
    if (busy || !live()) return;
    if (!file) {
      choose.focus();
      return message("먼저 이미지 파일을 선택해 주세요.", true);
    }
    const type = /\.svg$/i.test(file.name) ? "image/svg+xml" : file.type;
    const name = imageUploadName(filename.value, type);
    if (!name || name.lastIndexOf(".") > 100 || /[\[\]|]/.test(name)) {
      filename.focus();
      return message("파일 이름은 확장자를 제외하고 1~100자로 입력하세요. 대괄호와 | 기호는 사용할 수 없습니다.", true);
    }
    const body = new FormData(form);
    busy = true;
    fields.disabled = submit.disabled = true;
    form.setAttribute("aria-busy", "true");
    try {
      message("이미지를 확인하는 중…");
      const compressed = await compressImageForUpload(file);
      if (!live()) return;
      if (compressed.animatedGif && !confirm("용량을 줄이기 위해 GIF의 첫 프레임을 정적 WebP 이미지로 변환합니다. 애니메이션은 유지되지 않습니다. 계속할까요?")) {
        message("변환을 취소했습니다. 애니메이션을 유지하려면 900KB 이하의 GIF를 선택하세요.");
        return;
      }
      const note = compressed.compressed ? "원본 " + formatImageSize(compressed.originalSize) + " → " + formatImageSize(compressed.blob.size) + "로 자동 압축했습니다." :
        compressed.isSvg ? "SVG 벡터 이미지를 원본 형식으로 업로드했습니다." : "원본 파일을 그대로 업로드했습니다.";
      message(compressed.compressed ? "압축 완료 · " + formatImageSize(compressed.blob.size) + " 업로드 중…" : "업로드 중…");
      body.set("filename", imageUploadName(name, compressed.blob.type));
      body.set("file", compressed.blob, compressed.filename);
      const data = await api("/api/upload", {method:"POST", body});
      invalidateNamuDatabaseCache();
      if (!live()) return;
      const markup = "[[파일:" + data.filename + "|width=500]]";
      if (modal) {
        dialog.close();
        await insertUploadedFile(destination, data.filename, markup, note);
      } else {
        showUploadedFile(form, data.filename, markup, note);
      }
    } catch (error) {
      if (live()) message(error.message || "파일을 올리지 못했습니다.", true);
    } finally {
      busy = false;
      fields.disabled = false;
      form.removeAttribute("aria-busy");
      if (!modal || host.contains(form)) submit.disabled = false;
    }
  }
  form.onsubmit = event => { event.preventDefault(); upload(); };
  if (modal) {
    submit.disabled = false;
    submit.onclick = upload;
    dialog.addEventListener("close", () => {
      if (host.contains(form)) {
        submit.disabled = false;
        submit.onclick = null;
        status.classList.remove("upload-error");
        form.remove();
      }
    }, {once:true});
  }
  if (initialFile) selectFile([initialFile]);
}

let uploadTarget;
$("file").addEventListener("click", () => { uploadTarget = imageUploadDestination(); });
$("file").addEventListener("cancel", () => { uploadTarget = null; });
$("file").onchange = () => {
  const files = Array.from($("file").files);
  $("file").value = "";
  const destination = uploadTarget || imageUploadDestination();
  uploadTarget = null;
  if (!files.length || destination.requestId !== pageNavigationSequence) return;
  const dialog = $("dialog");
  const form = dialog.open ? dialog.querySelector("#upload-form") :
    !$("discussion-view").hidden && $("discussion-view").querySelector("#upload-form");
  if (form) {
    form.dispatchEvent(new CustomEvent("upload-files", {detail:files}));
    return;
  }
  if (dialog.open || (!destination.editor && (!destination.title || document.body.dataset.workspace))) return;
  showDialog("이미지 업로드", [], () => {}, "업로드");
  mountImageUpload($("dialog-body"), destination, files[0]);
};
// Fragment navigation may dispatch both events. Reopening the same route would
// clear live forms when returning from a member page.
let handledPopUrl = "";
window.addEventListener("popstate", () => {
  handledPopUrl = location.href;
  readRoute();
});
window.addEventListener("hashchange", event => {
  const handled = handledPopUrl === event.newURL;
  handledPopUrl = "";
  if (!handled) readRoute();
});
const initialIdentity = publicEntry ? Promise.resolve() : refreshIdentity().catch(()=>{}).finally(()=>syncDocumentEditControls());
if (publicEntry) {
  // The API accepts credentials from HTTPS only. Keep direct article links usable.
  if (location.hash.startsWith("#/w/")) {
    const link = $("intro-home");
    link.href = DEFAULT_API_URL + location.hash.slice(1);
    link.textContent = "요청한 문서 열기";
  }
} else if(document.body.dataset.ssrPage==="true"){
 if(initialSsrState?.image){
  // Reapply the same controls and metadata as a search or intra-wiki navigation.
  currentTitle="";
  readRoute();
 }else if(initialSsrState?.exists){
  markArticleNamespace($("title"));
  syncReaderDetails(initialSsrState.updatedAt, initialSsrState);
  syncDocumentEditControls();
  if($("article")?.dataset.clientRenderPending==="true"){
   if(location.hash.startsWith("#/"))requestAnimationFrame(readRoute);
   else requestAnimationFrame(()=>loadPage(currentTitle,false,location.hash?location.hash.slice(1):""));
  }else{
    prepareServerRenderedMarkup($("article"),currentTitle,initialSsrState.metadata?.imageMap);
    ensureClientDocumentToc($("article"), initialSsrState.content, true);
    renderDocumentMetadata($("article"),initialSsrState?.metadata,currentTitle,initialSsrState?.content||"");
   activateAonWikiInteractions($("article")).catch(error => console.warn("초기 문서 상호작용 초기화 실패",error));
   if(location.hash.startsWith("#/"))requestAnimationFrame(readRoute);
   else if(location.hash)requestAnimationFrame(()=>scrollToAnchor(location.hash.slice(1)));
  }
 }else{
  // A missing or malformed SSR state must never leave an inert document shell.
  // Re-read the canonical /w/<title> route through the normal API path.
  currentTitle="";
  requestAnimationFrame(readRoute);
 }
}else{
 readRoute();
}
if (!publicEntry) {
  loadGlobalRail(false);
  startLivePageWatcher();
}

