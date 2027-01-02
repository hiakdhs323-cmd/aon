// The parser is never sent to clients. Every comparison is authorized on the server.
export function syncParserLab(form, api, user, enabled, onChange) {
  if (!form) return;
  const prior = form.querySelector('#aonix-lab');
  if (user && prior?.dataset.owner === user) return;
  prior?.remove();
  if (!user) return;
  const create = (parent, tag, text='') => {
    const el=document.createElement(tag);
    if (text) el.textContent=text;
    parent.append(el);
    return el;
  };
  const lab=create(form,'details');
  lab.id='aonix-lab';
  lab.dataset.owner=user;
  lab.style.cssText='border-top:1px solid var(--wiki-border);padding-top:16px;margin-top:18px;min-width:0';
  const summary=create(lab,'summary','파서 테스트 · 관리자 전용');
  summary.style.cssText='cursor:pointer;font-weight:600;color:var(--wiki-link)';
  const label=create(lab,'label');
  label.style.cssText='display:flex;align-items:center;gap:8px;margin:18px 0 4px;cursor:pointer';
  const toggle=create(label,'input');
  toggle.type='checkbox';
  toggle.id='aonix-reader-toggle';
  toggle.style.cssText='width:18px;height:18px;margin:0;accent-color:#1764ba';
  toggle.checked=enabled;
  toggle.onchange=()=>onChange(toggle.checked);
  label.append('이 탭에서만 자체 파서로 문서 읽기');
  create(lab,'small','일반 문서의 최신판에만 적용됩니다. 새로고침하거나 계정을 바꾸면 꺼집니다.');
  create(lab,'p','기존 파서와 개발 중인 자체 파서를 비교합니다. 문서는 저장되지 않습니다. 링크와 파일은 실제 위키에 연결되지 않습니다.');
  function input(parent,label,max,rows){
    const wrap=create(parent,'label',label);
    wrap.style.display='block';
    const box=create(wrap,rows?'textarea':'input');
    if(rows)box.rows=rows;
    box.maxLength=max;
    box.autocomplete='off';
    box.setAttribute('aria-label',label);
    box.style.cssText='box-sizing:border-box;display:block;width:100%;padding:10px;margin:6px 0 12px;font:14px/1.6 monospace;color:inherit;background:var(--wiki-panel);border:1px solid var(--wiki-border);border-radius:5px;resize:vertical';
    return box;
  }
  const source=input(lab,'나무마크 원문',20000,7);
  source.value='[목차]\n== 개요 ==\n[[서울|수도]] 문서입니다.[* 예시 각주]\n|| 항목 || 설명 ||';
  const example=create(lab,'details');
  create(example,'summary','테스트용 틀 입력');
  const title=input(example,'틀 이름',150);
  title.placeholder='틀:예시';
  const template=input(example,'틀 내용',5000,4);
  template.placeholder='안녕하세요, @이름@ 님';
  const submit=create(lab,'button','파서 비교');
  submit.type='button';
  submit.style.cssText='margin:12px 0;padding:8px 16px;border:0;border-radius:5px;background:#1658a4;color:white;cursor:pointer';
  const status=create(lab,'div');
  status.setAttribute('role','status');
  const output=create(lab,'div');
  output.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr));gap:14px';
  form.style.maxWidth='100%';
  let serial=0;
  function clear(){
    serial++;
    status.textContent='';
    output.replaceChildren();
    submit.disabled=false;
  }
  lab.addEventListener('input',clear);
  lab.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target===title)e.preventDefault();
  });
  lab.addEventListener('toggle',()=>{
    if(!lab.open)clear();
  });
  function panel(name,data){
    const card=create(output,'section');
    card.style.minWidth='0';
    create(card,'h3',name);
    const frame=create(card,'iframe');
    frame.title=name;
    frame.setAttribute('sandbox','');
    frame.referrerPolicy='no-referrer';
    frame.style.cssText='width:100%;height:235px;background:white;border:1px solid var(--wiki-border);border-radius:5px;box-sizing:border-box';
    const safe=data.html.replace(/<iframe\b[^>]*><\/iframe>/gi,'[동영상]').replace(/\s(?:href|src)="[^"]*"/gi,'');
    frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><style>body{font:15px/1.6 system-ui;padding:8px;overflow-wrap:anywhere}table{border-collapse:collapse}td{border:1px solid #bbb;padding:5px}a{color:#1462b0}.not-exist{color:#c33131}.toc-item,.footnote-list{display:block}.toc-indent{padding-left:16px}</style>'+safe;
    const details=create(card,'details');
    create(details,'summary','HTML과 분류·역링크 보기');
    const pre=create(details,'pre',JSON.stringify(data,null,2));
    pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:300px;overflow:auto;font-size:13px';
  }
  submit.onclick=async()=>{
    clear();
    if(!source.value.trim()){source.focus();return}
    const id=serial;
    submit.disabled=true;
    status.textContent='두 결과를 비교하고 있습니다.';
    try{
      const result=await api('/api/admin/aonix-lab',{method:'POST',
        body:JSON.stringify({source:source.value,title:title.value,template:template.value})});
      if(!lab.isConnected||id!==serial)return;
      const labels={html:'HTML',backlinks:'역링크',categories:'분류',redirect_target:'넘겨주기',redirect_anchor:'문단'};
      status.textContent=result.changes.length?'차이가 있습니다 · '+result.changes.map(k=>labels[k]||k).join(', '):'두 결과가 일치합니다.';
      if(result.changes.includes('html')){
        const a=result.fresh.html,b=result.old.html;
        let pos=0;
        while(pos<a.length&&a[pos]===b[pos])pos++;
        const details=create(status,'details');
        create(details,'summary','HTML에서 처음 다른 부분 보기');
        const snippet=create(details,'pre','자체 · '+a.slice(pos,pos+140)+'\n기존 · '+b.slice(pos,pos+140));
        snippet.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';
      }
      panel('Aonix 자체 파서',result.fresh);
      panel('기존 파서',result.old);
    }catch(error){
      if(!lab.isConnected||id!==serial)return;
      if(error.status===403){lab.remove();return}
      status.textContent=error.message||'파서를 실행하지 못했습니다.';
    }finally{if(id===serial)submit.disabled=false}
  };
}
