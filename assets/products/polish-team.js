/* Sharing is explicit. The only data sent to another local account is preview text. */
(() => {
  'use strict';
  const {esc,plural}=Kit, F=PolishFollowups, {profile,shareRequest}=PolishAccounts;
  const paths={
    team:'M15 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M12 7a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0M16 4a3.5 3.5 0 010 7m2 4a4 4 0 014 4v2',
    mail:'M2 5h20v14H2zM2 6l10 7 10-7', close:'M6 6l12 12M6 18 18 6',
    file:'M5 2h10l4 4v16H5zM9 11h6M9 16h4M14 2v5h5',
    copy:'M9 9h12v12H9zM15 6V3H3v12h3', download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
    arrow:'M5 12h14m-6-6 6 6-6 6',back:'M19 12H5m6-6-6 6 6 6',
    share:'M10 6H4v15h16v-6M12 12l9-9m0 7V3h-7',
    inbox:'M3 13l3-9h12l3 9v7H3zM3 13h5l2 3h4l2-3h5'
  };
  const icon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`;
  const button=(id,label,mark,style='quiet')=>`<button type="button" class="${style}" data-team="${id}">${mark?icon(mark):''}${label}</button>`;
  const parts=(d,selector)=>d.querySelector(selector);
  const avatar=name=>`<span class="team-avatar" aria-hidden="true">${esc(name.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase())}</span>`;
  function frame(title,subtitle,style=''){
    const d=document.createElement('dialog');
    d.className='team-dialog '+style;
    d.setAttribute('aria-label',title);
    d.innerHTML=`<div class="team-frame">
      <div class="team-head"><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div>
        <button type="button" class="team-x" aria-label="Close" data-team="close">${icon('close')}</button>
      </div><div class="team-tabs"></div><div class="team-content"></div>
      <div class="team-foot"><p role="status"></p><div class="team-buttons"></div></div>
    </div>`;
    document.body.append(d);
    const find=s=>parts(d,s);
    const say=(message,error=false)=>{
      const box=find('[role=status]');
      box.textContent=message;box.classList.toggle('error',error);
    };
    const close=()=>d.close();
    find('.team-x').onclick=close;
    d.onclose=()=>d.remove();
    d.showModal();
    return {d,find,say,close,body:find('.team-content'),tools:find('.team-buttons'),tabs:find('.team-tabs')};
  }
  async function copy(text,say){
    if(await Kit.copy(text))say('Copied to clipboard.');
    else say('Clipboard unavailable. Select the text to copy it manually.',true);
  }
  function openMail(draft){
    const a=document.createElement('a');
    a.href=F.mailto(draft);a.rel='noreferrer';document.body.append(a);a.click();a.remove();
  }
  const download=(text,filename='polish-recap.txt')=>Kit.download(filename,text,'text/plain;charset=utf-8');
  function sendCopy(title,body,notify){
    const {d,find,close,say,body:area,tools,tabs}=frame('Share in Polish','Read-only copy · Local accounts on this PC','team-short');
    tabs.remove();
    area.innerHTML=`<label>Recipient usernames<input type="text" name="recipients" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="720" placeholder="e.g. priya, luis"></label>
      <p>Use commas between usernames. Each person gets a separate copy. Changes to the meeting won’t update it.</p>
      <details open><summary>What they’ll receive</summary><pre tabindex="0">${esc(body)}</pre></details>`;
    tools.innerHTML=button('cancel','Cancel')+button('send','Share copy','share','primary');
    const recipients=find('[name=recipients]'), submit=find('[data-team=send]');
    recipients.focus();
    recipients.oninput=()=>say('');
    find('[data-team=cancel]').onclick=close;
    submit.onclick=async()=>{
      const names=[...new Set(recipients.value.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))];
      if(!names.length)return say('Enter a recipient username.',true);
      submit.disabled=true;d.oncancel=e=>e.preventDefault();
      find('.team-x').disabled=find('[data-team=cancel]').disabled=true;
      try{
        const result=await shareRequest('share',{title,body,recipients:names});
        close();notify('Shared with '+plural(result.count,'account')+'. Manage copies in Shared.');
      }catch(e){
        say(e.message,true);d.oncancel=null;
        submit.disabled=find('.team-x').disabled=find('[data-team=cancel]').disabled=false;
      }
    };
  }
  const timed=value=>new Date(value).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  function inbox(refresh){
    if(Kit.flags.touring||!profile)return;
    const {d,find,say,body,tools,tabs}=frame('Shared','Read-only copies on this PC');
    let sent=false,all=[],selected=null,ticket=0,confirming=false;
    const visible=()=>all.filter(x=>!!x.sent===sent);
    function describe(row){return (row.sent?'To ':'From ')+row.person+' · '+timed(row.created);}
    async function detail(row){
      const current=++ticket;
      selected=row;confirming=false;
      const panel=find('.team-paper');
      panel.textContent='Opening…';tools.innerHTML='';
      d.querySelectorAll('[data-row]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.row===row.id)));
      try {
        const response=await shareRequest('snapshot',{id:row.id});
        if(ticket!==current||!d.open)return;
        panel.innerHTML=`<p class="team-kicker">${esc(describe(row))}</p><pre>${esc(response.body)}</pre>`;
        tools.innerHTML=button('copy','Copy','copy')+button('save','Save .txt','download')+
          button('withdraw',sent?'Revoke access':'Remove copy',null,'danger');
        say('This copy is independent of the original meeting.');
        find('[data-team=copy]').onclick=()=>copy(response.body,say);
        find('[data-team=save]').onclick=()=>download(response.body);
        const remove=find('[data-team=withdraw]');
        remove.onclick=async()=>{
          if(!confirming){
            confirming=true;
            say(sent?'Removes this copy for both accounts. Downloads and copied text remain.':'Removes this copy for both accounts. The sender keeps the original meeting.',true);
            remove.textContent='Confirm removal';return;
          }
          remove.disabled=true;
          try{
            await shareRequest('withdraw',{id:row.id});selected=null;
            await load();refresh();say(sent?'Access revoked.':'Copy removed.');
          }catch(e){say(e.message,true);remove.disabled=false;}
        };
      }catch(e){if(ticket===current){panel.textContent=e.message;say('Refresh Shared to check for changes.',true);}}
    }
    function render(){
      const rows=visible();
      tabs.innerHTML=button('received','Received '+all.filter(x=>!x.sent).length,'inbox')+
        button('sent','Sent '+all.filter(x=>x.sent).length,'share')+button('reload','Refresh');
      for(const mode of ['received','sent']){
        const b=find('[data-team='+mode+']');
        b.setAttribute('aria-pressed',String(sent===(mode==='sent')));
        b.onclick=()=>{sent=mode==='sent';selected=null;render();find('[data-team='+mode+']').focus();};
      }
      find('[data-team=reload]').onclick=()=>load();
      tools.innerHTML='';say('');ticket++;
      if(!rows.length){
        body.innerHTML=`<div class="team-empty">${icon('inbox')}<h3>${sent?'No copies sent':'Nothing shared with you yet'}</h3>
          <p>${sent?'Use Share in a review to share selected notes and tasks.':'Teammates on this PC can share a recap with '+esc(profile.name)+'.'}</p></div>`;return;
      }
      body.innerHTML=`<div class="team-grid"><div class="team-side">${rows.map(r=>`<button class="team-recipient" type="button" data-row="${esc(r.id)}">
        ${avatar(r.person)}<span>${esc(r.title)}<small>${esc(describe(r))}</small></span></button>`).join('')}</div>
        <div class="team-paper" tabindex="0" role="region" aria-label="Shared copy"></div></div>`;
      for(const b of d.querySelectorAll('[data-row]'))b.onclick=()=>detail(rows.find(r=>r.id===b.dataset.row));
      return detail(rows.find(x=>x.id===selected?.id)||rows[0]);
    }
    async function load(quiet=false){
      const current=ticket;
      try{
        const {items}=await shareRequest('shared');
        if(!d.open||current!==ticket)return;
        if(quiet && all.length===items.length && items.every((x,i)=>x.id===all[i].id))return;
        all=items;await render();
      }catch(e){if(!quiet)say(e.message,true);}
    }
    const timer=setInterval(()=>{if(!document.hidden)load(true);},10000);
    d.addEventListener('close',()=>clearInterval(timer));render();load();
  }


  function compose(model,startDrafts=false){
    if(Kit.flags.touring||!model.items.length)return;
    const {d,find,say,body,tools,tabs}=frame('Share & follow up',[model.title,F.date(model.date)].filter(Boolean).join(' · '));
    const selected=new Set(model.items.filter(t=>!t.check));
    let quotes=false,personal=startDrafts,active='',drafts=[],changes=new Map();
    const picked=()=>model.items.filter(x=>selected.has(x));
    const summary=()=>F.recap(model,picked(),quotes);
    function emailRecap(){
      const email={to:'',subject:model.title,body:summary()};
      try{openMail(email);say('Add recipients and review the recap in your email app.');}
      catch{Kit.download('polish-recap.eml',F.eml(email),'message/rfc822');say('This recap is long. Saved the complete draft as an .eml file.');}
    }
    const hasEdits=()=>[...changes.values()].some(x=>x.dirty);
    function updateDrafts(){
      drafts=F.drafts(model,picked()).map(row=>{
        const saved=changes.get(row.key);
        if(saved && saved.tasks.length===row.tasks.length && saved.tasks.every((t,i)=>t===row.tasks[i]))return saved;
        if(saved?.dirty)throw Error('Reset the edited draft for '+row.name+' before changing its tasks.');
        row.to=saved?.to||'';
        return row;
      });
      if(!drafts.some(x=>x.key===active))active=drafts[0]?.key||'';
    }
    function tabbar(){
      tabs.innerHTML=button('recap','Team recap','file')+button('drafts','Email drafts <b>'+drafts.length+'</b>','mail');
      for(const b of tabs.querySelectorAll('button')){
        b.setAttribute('aria-pressed',String(personal===(b.dataset.team==='drafts')));
        b.onclick=()=>{personal=b.dataset.team==='drafts';render();find('[data-team='+b.dataset.team+']').focus();};
      }
    }
    function preview(){
      const chosen=picked();
      const box=find('.team-paper');
      const held=model.items.filter(t=>t.check&&!selected.has(t)).length;
      find('.picked-count').textContent=chosen.length+' of '+model.items.length+' selected';
      if(!chosen.length)box.innerHTML='<div class="team-empty"><h3>Choose items to share</h3><p>Flagged notes start unchecked. Check their sources before adding them.</p></div>';
      else box.innerHTML=`<div class="preview-tools"><p class="team-kicker">Preview</p>${profile?button('email','Email recap','mail'):''}</div><h3>${esc(model.title)}</h3>${model.date?'<p>'+esc(F.date(model.date))+'</p>':''}
        ${F.sections(chosen).map(([label,rows])=>`<h4>${label}</h4>${rows.map(t=>`<div class="recap-entry">
          <strong>${t.check?'<span class="team-flag">[check]</span> ':''}${esc(t.text)}</strong>
          ${F.tag(t)?`<small class="team-meta">${esc(F.tag(t))}</small>`:''}
          ${t.refs.map(ref=>quotes&&ref.quote?`<blockquote>${esc([ref.title,ref.quote].filter(Boolean).join(' · '))}</blockquote>`:
            F.reference(ref)?`<small>${esc(F.reference(ref))}</small>`:'').join('')}
        </div>`).join('')}`).join('')}`;
      const email=find('[data-team=email]');
      if(email)email.onclick=emailRecap;
      tools.querySelectorAll('button').forEach(b=>b.disabled=!chosen.length);
      const hint=held?plural(held,'flagged item')+' held for review. ':'';
      say(hint+(profile?'Only the preview is shared.':'Copy, download or open a draft in your email app.'));
      tabbar();
    }
    function recap(){
      body.innerHTML=`<div class="team-grid">
        <div class="team-side"><div class="team-side-title"><h3>Include</h3><span class="picked-count"></span></div>
          <label class="team-sources"><input type="checkbox" data-quotes ${quotes?'checked':''}>Include source quotes</label>
          <div class="team-items">${model.items.map((t,i)=>`<label class="team-choice">
            <input type="checkbox" data-item="${i}" ${selected.has(t)?'checked':''}>
            <span>${esc(t.text)}<small>${t.check?'<span class="team-flag">Check first · </span>':''}${esc(t.kind==='Action'?F.tag(t):t.kind)}</small></span></label>`).join('')}</div>
        </div>
        <section class="team-paper" tabindex="0" aria-label="Recap preview"></section></div>`;
      tools.innerHTML=button('save','Save .txt','download')+button('copy','Copy recap','copy',profile?'secondary':'primary')+
        (profile?button('local','Share in Polish','team','primary'):button('email','Email recap','mail'));
      find('[data-quotes]').onchange=e=>{quotes=e.target.checked;preview();};
      for(const box of d.querySelectorAll('[data-item]'))box.onchange=()=>{
        const t=model.items[+box.dataset.item];
        if(box.checked)selected.add(t);else selected.delete(t);
        try{updateDrafts();preview();}
        catch(e){
          box.checked=!box.checked;
          if(box.checked)selected.add(t);else selected.delete(t);
          say(e.message,true);
        }
      };
      find('[data-team=copy]').onclick=()=>copy(summary(),say);
      find('[data-team=save]').onclick=()=>download(summary());
      if(profile)find('[data-team=local]').onclick=()=>sendCopy(model.title,summary(),say);
      preview();
    }
    function composeDraft(){
      const draft=drafts.find(x=>x.key===active);
      for(const b of d.querySelectorAll('[data-person]'))b.setAttribute('aria-pressed',String(drafts[+b.dataset.person]===draft));
      const pane=find('.team-paper');
      pane.innerHTML=`<div class="team-side-title"><h3>${esc(draft.name)}</h3>${button('reset','Reset draft')}</div>
        <label>To <input type="email" autocomplete="off" spellcheck="false" name="to" placeholder="Optional email address" maxlength="254" value="${esc(draft.to)}"></label>
        <label>Subject <input name="subject" autocomplete="off" maxlength="200" value="${esc(draft.subject)}"></label>
        <label class="draft-message">Message <textarea name="body" rows="11">${esc(draft.body)}</textarea></label>`;
      for(const field of pane.querySelectorAll('input,textarea'))field.oninput=()=>{
        find('[data-team=reset]').textContent='Reset draft';
        draft[field.name]=field.value;
        draft.dirty=true;changes.set(active,draft);
        say('Edited draft · Changes stay here until you close.');
      };
      const initial=()=>F.drafts(model,picked()).find(x=>x.key===active);
      const reset=find('[data-team=reset]');
      reset.onclick=()=>{
        if(draft.dirty&&reset.textContent!=='Confirm reset'){reset.textContent='Confirm reset';return;}
        changes.delete(active);Object.assign(draft,initial(),{dirty:false});composeDraft();
      };
      tools.innerHTML=button('copy','Copy draft','copy')+button('eml','Save .eml','download','secondary')+button('mail','Open email app','mail','primary');
      for(const b of tools.querySelectorAll('button'))b.onclick=async()=>{
        if(!draft.subject.trim()||!draft.body.trim())return say('Enter a subject and message first.',true);
        try{
          if(b.dataset.team==='copy')return copy(draft.subject+'\n\n'+draft.body,say);
          if(b.dataset.team==='eml'){
            Kit.download('polish-follow-up-'+(drafts.indexOf(draft)+1)+'.eml',F.eml(draft),'message/rfc822');
            say('Draft saved. Check the recipient and dates before sending.');
          }else{
            openMail(draft);say('Finish in your email app. You can also copy this draft.');
          }
        }catch(e){say(e.message,true);}
      };
      say('Check the recipient and dates. Polish never sends email.');
    }
    function emails(){
      const open=model.items.filter(t=>t.kind==='Action'&&!t.completed);
      const skipped=open.filter(t=>F.reason(t)||!selected.has(t));
      const counts=skipped.reduce((m,t)=>{const key=F.reason(t)||'Left out';m[key]=(m[key]||0)+1;return m;},{});
      const warnings=Object.entries(counts).map(([name,n])=>n+' '+({'Needs owner':'without a named owner','Needs review':'awaiting review','Left out':'left out'})[name]).join(' · ');
      tools.innerHTML='';
      if(!drafts.length){
        body.innerHTML=`<div class="team-empty">${icon('mail')}<h3>No personal drafts yet</h3>
        <p>Drafts use selected, open tasks with named owners. Review flagged tasks and assign a person before drafting.</p>
        ${warnings?`<small>${esc(warnings)}</small>`:''}${button('choose','Choose recap items','back','secondary')}</div>`;
        find('[data-team=choose]').onclick=()=>{personal=false;render();};
        say('Completed tasks stay out of email drafts.');return;
      }
      body.innerHTML=`<div class="team-grid team-emails"><div class="team-side">
        <div class="team-side-title"><h3>Recipients</h3><span>${plural(drafts.length,'draft')}</span></div>
        <div class="team-owners">${drafts.map((x,i)=>`<button type="button" class="team-recipient" data-person="${i}">
          ${avatar(x.name)}<span>${esc(x.name)}<small>${plural(x.tasks.length,'open task')}${x.tasks.some(t=>!t.due)?' · Missing date':''}</small></span>
          ${icon('arrow')}</button>`).join('')}</div>
        <p class="team-detail">Each draft includes one person’s open tasks. Check for teammates who share a name.</p>
        ${warnings?`<p class="team-detail team-flag">${esc(warnings)}</p>`:''}
        </div><div class="team-paper team-editor"></div></div>`;
      for(const b of d.querySelectorAll('[data-person]'))b.onclick=()=>{active=drafts[+b.dataset.person].key;composeDraft();};
      composeDraft();
    }
    function render(){
      tabbar();
      if(personal)emails();else recap();
      body.scrollTop=0;
    }
    function leave(){
      if(!hasEdits()){d.close();return;}
      const conf=frame('Discard draft edits?','Copy or save your edits before closing.','team-short');
      conf.body.remove();conf.tabs.remove();
      conf.tools.innerHTML=button('stay','Keep editing')+button('discard','Discard edits',null,'danger');
      conf.find('[data-team=stay]').onclick=conf.close;
      conf.find('[data-team=discard]').onclick=()=>{conf.close();d.close();};
    }
    const before=e=>{if(hasEdits()){e.preventDefault();e.returnValue=true;}};
    window.addEventListener('beforeunload',before);
    d.addEventListener('close',()=>window.removeEventListener('beforeunload',before));
    d.oncancel=e=>{e.preventDefault();leave();};
    find('.team-x').onclick=leave;
    updateDrafts();render();
  }
  window.PolishTeam={icon,inbox,compose};
})();
