// All offsets are UTF-16 offsets into the original textarea. Never substitute
// text in the preview or keep a second copy of the draft for completions.
const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const normalize = text => text.normalize('NFC').toLowerCase().replace(/[\s_]+/gu, '');
const firstLetters = text => text.replace(/[가-힣]/g, c => initials[Math.floor((c.charCodeAt(0)-44032)/588)]);
const macros = [
  ['목차','문서 목차'], ['br','줄바꿈'], ['include(틀:)','틀 삽입',1], ['* ','각주 작성',0],
  ['각주','각주 목록'], ['clearfix','정렬 해제'], ['anchor()','문단 위치',1],
  ['date','오늘 날짜'], ['youtube()','동영상',1], ['ruby()','루비 문자',1],
  ['math()','수식',1], ['age()','나이',1], ['dday()','날짜 계산',1]
];
const prefixes = ['분류:', '파일:', '틀:', '사용자:'];
const labels = {link:'문서 연결', include:'틀 삽입', category:'분류', file:'파일', macro:'문법', heading:'문단'};
const icons = {link:'file', include:'file-code', category:'list', file:'file-image', macro:'code', heading:'heading'};

export function completionContext(value, caret, literal) {
  const lineStart = caret ? value.lastIndexOf('\n', caret - 1) + 1 : 0;
  const left = value.slice(Math.max(lineStart, caret-150),caret);
  const index = left.lastIndexOf('[');
  if (index < 0) return null;
  const double = left[index-1] === '[';
  const from = caret - left.length + index - Number(double);
  const before = value.slice(lineStart,from);
  if (/^\s*##/.test(before) || (before.match(/\\+$/)?.[0].length || 0) % 2) return null;
  let kind = double ? 'link' : 'macro';
  let query = left.slice(index+1);
  let start = caret - query.length;
  if (double) {
    if (/[\]|\n]/.test(query) || /^https?:\/\//i.test(query)) return null;
    const prefix = /^(분류|category|파일|file):/i.exec(query);
    if (prefix) {
      kind = /^(분류|category):/i.test(prefix[0]) ? 'category' : 'file';
      query = query.slice(prefix[0].length);
      start += prefix[0].length;
    } else if (query.startsWith('#')) {
      kind = 'heading';
      start++;
      query = query.slice(1);
    } else if (query.includes('#')) return null;
  } else if (/^include\(/i.test(query)) {
    kind = 'include';
    query = query.slice(8);
    start += 8;
    if (/[,|\]]/.test(query) || query.endsWith(')')) return null;
  } else if (!/^[a-z가-힣ㄱ-ㅎ*]{0,15}$/i.test(query)) return null;
  if (query.length > 120 || literal?.(value,lineStart,before)) return null;
  return {kind,query,from,start,caret};
}

function rank(name, needle) {
  if (!needle) return 1;
  const key = normalize(name);
  if (key === needle) return 0;
  if (key.startsWith(needle)) return 1;
  if (/^[ㄱ-ㅎ]+$/.test(needle)) {
    const initial = firstLetters(key);
    if (initial.startsWith(needle)) return 2;
    if (initial.includes(needle)) return 4;
  }
  return key.includes(needle) ? 3 : 9;
}
export function completionOptions(context, names) {
  const {kind,query} = context;
  const needle = normalize(kind === 'include' ? query.replace(/^틀:/,'') : query);
  if (kind === 'macro') return macros.filter(([value]) => rank(value,needle)<9)
    .map(([value,hint,inside]) => ({value,hint,inside})).slice(0,7);
  const options = [];
  if (kind === 'link' && !query.includes(':')) {
    for (const value of prefixes) {
      if (rank(value,needle) <= 2) options.push({value,hint:'이름 공간',inside:0});
    }
  }
  const matches = [];
  for (const value of new Set(names)) {
    if (!value || /[\r\n\[\]|]/.test(value)) continue;
    const name = kind === 'include' ? value.replace(/^틀:/,'') : value;
    const score = rank(name,needle);
    if (score > 4) continue;
    matches.push({value,score,hint:kind === 'link' ? '문서' : labels[kind]});
  }
  matches.sort((a,b) => a.score-b.score || (needle ? a.value.length-b.value.length : 0));
  if (kind==='link' && !needle) {
    // Offer a complete target first so Enter never leaves an empty namespace.
    const docs = matches.filter(item=>item.value.length>1 && !item.value.includes(':') && !/^\d/.test(item.value));
    return [...docs.slice(0,3),...options,...docs.slice(3)].slice(0,7);
  }
  if (options.length && matches.length && (/^[ㄱ-ㅎ]+$/.test(needle) || matches[0].score===0)) {
    // For initials like ㅅㅇ, rank real titles such as 서울 above 사용자:.
    return [matches[0],...options,...matches.slice(1)].slice(0,7);
  }
  return options.concat(matches).slice(0,7);
}

// Preserve display labels, file options, include arguments and enclosing
// footnotes. Replace the existing closing delimiter rather than duplicating it.
export function completionEdit(value, context, item) {
  const {kind,start,caret} = context;
  const tail = value.slice(caret,caret+160);
  const close = kind === 'macro' ? ']' : kind === 'include' ? ')]' : ']]';
  let end = caret;
  const stop = kind === 'include' ? /^[^[\]\n,]*?(?=,|\)\])/ : kind === 'macro'
    ? /^[a-z가-힣]*(?=\])/i : /^[^[\]|\n#]*?(?=\]\]|\||#)/;
  const rest = stop.exec(tail)?.[0] || '';
  // With an unfinished link, a later separator may be part of the next
  // sentence or table. Only consume an existing target inside a closed pair.
  const next = tail.slice(rest.length);
  if (next.startsWith(close) || tail.includes(close)) end += rest.length;
  const after = value.slice(end,end+2);
  if ((kind === 'include' && after.startsWith(',')) ||
      (close === ']]' && /^[|#]/.test(after))) {
    return {start,end,text:item.value,caret:start+item.value.length};
  }
  if (after.startsWith(close)) end += close.length;
  else if (after.startsWith(']') || (kind === 'include' && after.startsWith(')'))) end++;
  const text = item.value+close;
  return {start,end,text,caret:start+text.length-(item.inside == null ? 0 : close.length+item.inside)};
}

function caretRect({field, code}, offset) {
  const prefix = field.value.slice(0,offset);
  const line = code.children[prefix.split('\n').length-1];
  let column = prefix.length-1-prefix.lastIndexOf('\n');
  if (!line) return null;
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  for (let node=walker.nextNode(); node; node=walker.nextNode()) {
    if (column <= node.length) {
      const range = document.createRange();
      range.setStart(node,column);
      range.collapse(true);
      const rect = range.getClientRects()[0];
      if (rect?.height) return rect;
    }
    column -= node.length;
  }
  return line.getBoundingClientRect();
}

export function createWikiCompletion({api,icon,identity,literal,bracket}) {
  let menu, owner, selected, options, context, revision=0, frame=0, timer=0, controller;
  const cache = new Map(), fields=new WeakMap();
  let account;
  function close() {
    ++revision;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    controller?.abort();
    controller=null;
    owner?.field.removeAttribute('aria-activedescendant');
    owner?.field.removeAttribute('aria-controls');
    owner = null;
    if (menu) { menu.hidden=true; menu.replaceChildren(); }
  }
  function position() {
    if (!owner || menu.hidden) return;
    const {field} = owner;
    if (!field.isConnected || document.activeElement !== field || !field.getClientRects().length ||
        account !== identity() || !owner.enabled()) return close();
    const caret = caretRect(owner,context.caret);
    if (!caret) return close();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0, left = viewport?.offsetLeft || 0;
    const bottom = top+(viewport?.height || innerHeight), right = left+(viewport?.width || innerWidth);
    const fieldBox = field.getBoundingClientRect();
    const scroll = field.closest('#editor-code-pane')?.getBoundingClientRect() || fieldBox;
    if (caret.top > Math.min(bottom,scroll.bottom) || caret.bottom < Math.max(top,scroll.top)) return close();
    const below = bottom - caret.bottom - 14, above = caret.top - top - 14;
    const up = below < 176 && above > below;
    menu.style.maxHeight = Math.max(66,Math.min(292,up ? above : below))+'px';
    menu.style.width = Math.min(330,right-left-16)+'px';
    menu.style.left = Math.round(Math.max(left+8,Math.min(caret.left-8,right-menu.offsetWidth-8)))+'px';
    menu.style.top = Math.round(up ? caret.top-6-menu.offsetHeight : caret.bottom+6)+'px';
  }
  function select(i) {
    const rows=menu.querySelectorAll('[role=option]');
    selected=(i+rows.length)%rows.length;
    rows.forEach((row,j)=>row.setAttribute('aria-selected',String(j===selected)));
    const row=rows[selected];
    owner.field.setAttribute('aria-activedescendant',row.id);
    if (row.offsetTop < menu.scrollTop + menu.firstChild.offsetHeight) menu.scrollTop=row.offsetTop-menu.firstChild.offsetHeight;
    else if (row.offsetTop+row.offsetHeight > menu.scrollTop+menu.clientHeight) menu.scrollTop=row.offsetTop+row.offsetHeight-menu.clientHeight;
  }
  function valid(binding, token) {
    const {field}=binding;
    return token===revision && owner===binding && !binding.composing && binding.enabled() &&
      document.activeElement===field && !field.disabled && !field.readOnly && field.isConnected &&
      identity()===account && field.selectionStart===context.caret && field.selectionEnd===context.caret &&
      field.value.slice(context.start,context.caret)===context.query;
  }
  function accept(i) {
    if (!owner || !valid(owner,revision)) return close();
    const binding=owner, {field}=owner, item=options[i];
    const edit=completionEdit(field.value,context,item);
    close();
    if (field.maxLength>=0 && field.value.length-(edit.end-edit.start)+edit.text.length>field.maxLength) return;
    field.focus({preventScroll:true});
    field.setSelectionRange(edit.start,edit.end);
    if (!document.execCommand?.('insertText',false,edit.text)) {
      field.setRangeText(edit.text,edit.start,edit.end,'end');
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }
    field.setSelectionRange(edit.caret,edit.caret);
    close();
    if (item.inside != null) request(binding);
  }
  function createMenu() {
    const panel = document.createElement('div');
    panel.id='wiki-completions';
    panel.setAttribute('role','listbox');
    panel.hidden=true;
    // Keep focus, the selection, and the software keyboard on the textarea.
    panel.addEventListener('pointerdown',e=>e.preventDefault());
    panel.addEventListener('click',e=>{
      const row=e.target.closest('[role=option]');
      if (row) accept(Number(row.dataset.index));
    });
    document.body.append(panel);
    window.addEventListener('scroll',e=>{if(e.target!==panel)position();},true);
    window.addEventListener('resize',position);
    window.visualViewport?.addEventListener('resize',position);
    window.visualViewport?.addEventListener('scroll',position);
    window.addEventListener('blur',close);
    window.addEventListener('popstate',close);
    window.addEventListener('hashchange',close);
    return panel;
  }
  function paint(rows) {
    if (!rows.length) return close();
    menu ||= createMenu();
    options=rows;
    const header=document.createElement('div');
    header.className='wiki-completion-label';
    header.setAttribute('aria-hidden','true');
    header.textContent=labels[context.kind];
    const keys=document.createElement('span');
    keys.textContent='↑ ↓ 선택　Enter 입력';
    header.append(keys);
    menu.replaceChildren(header);
    menu.setAttribute('aria-label',labels[context.kind]+' 자동완성');
    options.forEach((item,i)=>{
      const row=document.createElement('div');
      row.dataset.index=String(i);
      row.id='wiki-completion-'+i;
      row.setAttribute('role','option');
      const text=document.createElement('span'), hint=document.createElement('small');
      const name=context.kind==='macro'?'['+item.value+']':item.value;
      const q=context.query.trim(), index=q && name.toLowerCase().indexOf(q.toLowerCase());
      if (q && index>=0) {
        const match=document.createElement('b');
        match.textContent=name.slice(index,index+q.length);
        text.append(name.slice(0,index),match,name.slice(index+q.length));
      } else text.textContent=name;
      hint.textContent=item.hint;
      row.title=name;
      row.append(icon(icons[context.kind]),text,hint);
      menu.append(row);
    });
    menu.hidden=false;
    menu.scrollTop=0;
    position();
    if (owner) select(0);
  }
  async function candidates(c,field,signal) {
    if (c.kind==='macro') return [];
    if (c.kind==='heading') return Array.from(field.value.matchAll(/^(={1,6})[ \t]+(.+?)[ \t]+\1[ \t]*$/gm),m=>m[2]);
    if (c.kind==='file') {
      const params=new URLSearchParams({scope:'title',namespace:'파일',q:c.query.trim(),limit:'20',page:'1'});
      const data=await api('/api/pages?'+params,{signal});
      return (data.files || []).map(file=>file.filename);
    }
    const categories=c.kind==='category', path=categories?'/api/categories':'/api/page-index';
    let hit=cache.get(path);
    if (!hit || Date.now()-hit.time>30000) {
      const data=await api(path,{signal});
      const names=categories ? (data.categories||[]).map(c=>c.name) : (data.pages||[]).map(p=>p.title);
      hit={time:Date.now(),names};
      if (!signal.aborted && account===identity()) cache.set(path,hit);
    }
    if (c.kind==='include') return hit.names.filter(n=>n.startsWith('틀:'));
    return hit.names;
  }
  function request(binding) {
    close();
    const {field}=binding;
    if (binding.composing || !binding.enabled() || field.disabled || field.readOnly ||
        document.activeElement!==field || field.selectionStart!==field.selectionEnd) return;
    const c=completionContext(field.value,field.selectionStart,literal);
    if (!c) return;
    if (account!==identity()) { account=identity(); cache.clear(); }
    owner=binding;
    context=c;
    const token=revision;
    timer=setTimeout(async()=>{
      if (!valid(binding,token)) return;
      controller=new AbortController();
      try {
        const names=await candidates(c,field,controller.signal);
        if (!valid(binding,token)) return;
        frame=requestAnimationFrame(()=>{
          if (valid(binding,token)) {
            field.setAttribute('aria-controls','wiki-completions');
            paint(completionOptions(c,names));
          }
        });
      } catch { if (revision===token) close(); }
    },c.kind==='file'?135:60);
  }
  function bind(field,code,enabled) {
    const binding={field,code,enabled,composing:false};
    fields.set(field,binding);
    field.setAttribute('aria-autocomplete','list');
    field.setAttribute('aria-haspopup','listbox');
    const composition=e=>binding.composing || e.isComposing || e.keyCode===229;
    field.addEventListener('compositionstart',()=>{binding.composing=true;close();});
    field.addEventListener('compositionend',()=>{binding.composing=false;request(binding);});
    field.addEventListener('blur',()=>{binding.composing=false;if(owner===binding)close();});
    field.addEventListener('input',e=>{ if (!composition(e)) request(binding); });
    field.addEventListener('pointerdown',close);
    field.addEventListener('selectionchange',()=>{
      if (owner===binding && (field.selectionEnd!==context.caret || field.selectionStart!==context.caret)) close();
    });
    field.addEventListener('beforeinput',e=>{
      if (!e.cancelable || composition(e) || !enabled() || field.readOnly || field.disabled) return;
      const key=e.inputType==='deleteContentBackward'?'Backspace':e.inputType==='insertText'?e.data:'';
      if (['[',']','[[','{','}','Backspace'].includes(key)) bracket(field,e,key);
    });
    field.addEventListener('keydown',e=>{
      if (composition(e) || !enabled()) return;
      if (e.ctrlKey && e.code==='Space') { e.preventDefault(); request(binding); return; }
      if (owner!==binding) return;
      if (e.key==='Escape') { e.preventDefault();close();return; }
      if (!menu || menu.hidden || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (e.key==='ArrowDown'||e.key==='ArrowUp') {
        e.preventDefault(); select(selected+(e.key==='ArrowDown'?1:-1));
      } else if (e.key==='Tab'||e.key==='Enter') {
        if (!valid(binding,revision)) return close();
        e.preventDefault(); accept(selected);
      }
    },true);
  }
  return {bind,close,reset(){cache.clear();close();},
    refresh(field){ const binding=fields.get(field); if (binding) request(binding); }};

}
