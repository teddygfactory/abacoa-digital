/* The page is bound to one account or to the guest browser archive for its lifetime. */
(() => {
  'use strict';
  const {esc,plural}=Kit, local=PolishArchive;
  const profile=JSON.parse(document.querySelector('meta[name=polish-account]')?.content || 'null');
  const token=document.querySelector('meta[name=polish-local]')?.content;
  // The public page only offers explicit saves to this browser. Never contact the companion.
  if(!token){
    window.PolishAccounts={profile:null,store:local,install:()=>({
      status:()=>'',prompt:()=>'<span>Only this browser · Clearing site data removes saved meetings</span>',bind:()=>{}
    })};
    return;
  }
  const bus=typeof BroadcastChannel==='function'?new BroadcastChannel('polish-account'):null;
  const conflict='Another window changed this meeting. Reopen the latest version or save a separate copy.';
  let locked=false, warnExpired=()=>{};
  async function request(action, data={}, file=null) {
    const json=new Blob([JSON.stringify(data)]);
    const body=new Blob(file?[json,file]:[json],{type:'application/octet-stream'});
    let response;
    try {
      response=await fetch('/polish/accounts/'+action,{method:'POST',body,
        headers:{'X-Polish-Session':token,'X-Polish-Size':String(json.size),'X-Polish-Account':action==='signin'?'':profile?.id||''},
        credentials:'same-origin',referrerPolicy:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store'});
    } catch {
      throw Error('Cannot reach Polish. Restart the local helper and check your library before trying again.');
    }
    if(!response.ok) {
      if(response.status===401 && profile && action!=='change') warnExpired();
      if(response.status===403) throw Error('Polish restarted. Keep a copy of unsaved work and reload the page.');
      if(response.status===413) throw Error('Meeting too large to save. Try a shorter recording or save text only.');
      throw Error(await response.text()||'Could not confirm the change. Refresh and try again.');
    }
    if(action!=='read')return response.json();
    const blob=await response.blob();
    const size=new DataView(await blob.slice(0,4).arrayBuffer()).getUint32(0);
    const {card,review,name,type}=JSON.parse(await blob.slice(4,4+size).text());
    const audio=card.audio?new File([blob.slice(4+size)],name,{type}):null;
    // JSON has no references. Relink every citation to its editable transcript row.
    const result=review.result, canonical=r=>result.rows[r.i]||r;
    result.missed=result.missed.map(canonical);
    function restore(note) {
      if(!note)return;
      for(const key of ['lead','acceptance','linked'])if(note[key])note[key]=canonical(note[key]);
      for(const key of ['rows','context'])if(note[key])note[key]=note[key].map(canonical);
      note.parts?.forEach(restore);
      if(note.previous)restore(note.previous);
    }
    result.notes.forEach(restore);
    Object.values(review.act).forEach(restore);
    return {card,review,audio};
  }

  // Read a compact index, then use an atomic compare-and-swap for the changed
  // cards only. Review text and recordings never enter IndexedDB in account mode.
  function accountStore() {
    let revision=null, index=[], assignments=[], writing=false, sequence=0;
    async function list() {
      const ticket=++sequence;
      const result=await request('list',{revision,includeTasks:true});
      if(ticket!==sequence)return index;
      if(JSON.stringify(assignments)!==JSON.stringify(result.assignments)){
        assignments=result.assignments;
        index=index.slice();
      }
      const badge=document.querySelector('#teamInbox b');
      if(badge)badge.textContent=result.received||'';
      if(result.cards && (revision===null||result.revision>=revision)){
        revision=result.revision;
        index=result.cards;
      }
      return index;
    }
    async function transact(change,file) {
      if(writing)throw Error('Wait for the current save to finish.');
      writing=true;
      try {
        if(revision===null)await list();
        const cards=structuredClone(index), pending={revision,cards:[],previous:{}};
        const check=(id,version)=>{
          const card=cards.find(c=>c.id===id);
          if(!card||card.version!==version)throw Error(conflict);
          return card;
        };
        const put=card=>{
          pending.previous[card.id]=card.version||null;
          card.version=local.rev();card.updated=Date.now();pending.cards.push(card);
        };
        const value=change({cards,check,put},pending);
        const result=await request('commit',pending,file);
        if(revision===pending.revision){
          const updates=new Map(pending.cards.map(c=>[c.id,c]));
          index=index.filter(c=>!updates.has(c.id)&&c.id!==pending.remove).concat(pending.cards);
          revision=result.revision;
        }
        return value;
      } finally {writing=false;}
    }
    return {
      list,rev:local.rev,read:id=>request('read',{id}),
      save:(entry,review,file)=>transact((ctx,pending)=>{
        Object.assign(pending,{primary:entry.id,review,name:file?.name,type:file?.type});
        return local.saveCard(entry,ctx);
      },file),
      get assignments(){return assignments;},
      updateTask:data=>request('update-task',data),
      edit:(members,plan)=>transact((ctx,pending)=>{
        if(plan.access)pending.access=plan.access;
        return local.editCards(members,plan,ctx);
      }),
      remove:card=>transact(({check},pending)=>{check(card.id,card.version);pending.remove=card.id;})
    };
  }
  const store=profile?accountStore():local;
  const svg=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  const person=svg('M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0');
  const lock=svg('M6 10h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7a2 2 0 012-2ZM8 10V7a4 4 0 018 0v3M12 14v3');
  const syncIcon=svg('M20 11a8 8 0 0 0-14-4L4 9m0-5v5h5M4 13a8 8 0 0 0 14 4l2-2m0 5v-5h-5');
  const folder=svg('M3 7V5h7l2 2h9v13H3V7ZM12 10v7m-3-3 3 3 3-3');
  const userField=`<label>Username<input name="name" maxlength="32" required autocomplete="username" autocapitalize="none" spellcheck="false" autofocus placeholder="Your username"></label>`;
  const passwordField=(newPass=false,name='password',title='Passphrase')=>`<label>${title}<input type="password" name="${name}" autocomplete="${newPass?'new':'current'}-password" required maxlength="256" ${newPass?'minlength="15" placeholder="At least 15 characters"':''}></label>`;
  const privacy='This account is stored on this PC. Clearing browser data signs you out. Sign back in here to get your saved meetings.';
  const link=(id,text)=>`<button type="button" class="account-link" data-account="${id}">${text}</button>`;
  function install({modal,dirty,stop,refresh,go,summary}) {
    const button=document.createElement('button');
    button.type='button';button.id='accountButton';
    button.innerHTML=profile?`<span class="account-avatar">${esc(profile.name[0].toUpperCase())}</span><span>${esc(profile.name)}</span>`:person+'Sign in';
    button.setAttribute('aria-label',profile?'Manage account, '+profile.name:'Sign in or create account');
    document.querySelector('.workspace-head').append(button);
    if(!profile){
      const hint=document.querySelector('.record-privacy');
      hint.innerHTML='Guest meetings stay in this browser. '+link('signin','Sign in to save them on this PC.');
      hint.querySelector('button').onclick=()=>auth('signin');
    } else {
      document.querySelector('.record-privacy').textContent='Account meetings are saved on this PC. Include a recording only if you want to keep it for playback.';
      document.querySelector('.device').innerHTML='<i></i> Account library · This PC';
    }
    function reload(signedIn=false) {
      bus?.postMessage('changed');
      history.replaceState(null,'','/polish'+(signedIn?'#meetings':''));
      location.reload();
    }
    const switchSafe=()=>!dirty()&&!document.querySelector('#recordingStudio.processing')&&!document.querySelector('#createNotes:not([hidden])');
    const needSave='Save or discard your current review and finish any recording before switching accounts.';
    const notice=msg=>{Kit.say(msg);};
    function codeDialog(code) {
      const d=modal('Save your recovery code',`
        <p>Store this code in your password manager. You’ll need it to reset a forgotten passphrase. There’s no email reset.</p>
        <code class="recovery-code">${esc(code)}</code>
        <button class="secondary" type="button" data-copy>Copy recovery code</button>
        <label class="lib-check"><input type="checkbox" required>I saved my recovery code</label>`,
        'Open my library',()=>()=>reload(true),'account-modal');
      d.oncancel=e=>e.preventDefault();
      d.querySelectorAll('[data-cancel]').forEach(b=>b.hidden=true);
      const copy=d.querySelector('[data-copy]');
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(code);copy.textContent='Copied';}
        catch{copy.textContent='Select the code above to copy it';}
      };
    }
    function auth(action) {
      if(!switchSafe())return notice(needSave);
      stop();
      const joining=action==='register', signin=action==='signin', recover=action==='recover', change=action==='change';
      const title=joining?'Create an account':signin?'Welcome back':recover?'Reset passphrase':'Change passphrase';
      const body=`<div class="account-info">${lock}<p>${change?'Changing your passphrase signs out other sessions and replaces your recovery code.':privacy}</p></div>
        ${change?passwordField(false,'current','Current passphrase'):userField}
        ${joining?'<small class="lib-hint">Use 3–32 letters, numbers, dots, hyphens or underscores.</small>':''}
        ${recover?'<label>Recovery code<input name="code" required autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="64"></label>':''}
        ${passwordField(!signin,'password',change||recover?'New passphrase':'Passphrase')}
        ${signin?'':passwordField(true,'repeat','Confirm passphrase')}
        <div class="auth-options">${signin?link('register','Create account')+link('recover','Forgot passphrase?'):!change?link('signin','Back to sign in'):''}</div>`;
      const d=modal(title,body,signin?'Sign in':joining?'Create account':'Save passphrase',async data=>{
        if(!signin&&data.get('password')!==data.get('repeat'))throw Error('The passphrases don’t match.');
        const result=await request(action,{name:profile?.name||data.get('name'),password:data.get('password'),current:data.get('current'),code:data.get('code')});
        return ()=>result.code?codeDialog(result.code):reload(true);
      },'account-modal');
      d.querySelectorAll('[data-account]').forEach(b=>b.onclick=()=>{d.close();auth(b.dataset.account);});
    }


    async function importList(){
      const [device,existing]=await Promise.all([local.list(),store.list()]);
      const ids=new Set(existing.map(c=>c.id));
      const available=device.filter(c=>!ids.has(c.id)).sort((a,b)=>b.date.localeCompare(a.date));
      if(!available.length) {
        notice(device.length?'These meetings are already in your account.':'No saved browser meetings on this device.');
        return;
      }
      const d=modal('Copy browser meetings',`
        <p>Choose meetings to copy into <strong>${esc(profile.name)}</strong>. Originals stay in this browser. Future edits are separate.</p>
        <label class="lib-check"><input type="checkbox" data-all>Select all (${available.length})</label>
        <div class="import-list">${available.map((c,i)=>`<label class="lib-check"><input type="checkbox" name="copy" value="${i}"><span>${esc(c.title)}<small>${esc(c.date)} · ${plural(c.tasks.length,'action')}${c.audio?' · Recording':''}</small></span></label>`).join('')}</div>
        ${available.some(c=>c.audio)?'<label class="lib-check"><input type="checkbox" name="audio">Include saved recordings for selected meetings</label>':''}
        <p class="lib-hint">Copy related meetings together to keep their action links. Previously copied meetings are skipped.</p>
        <p role="status"></p>`,'Copy to account',async data=>{
          const selected=data.getAll('copy').map(i=>available[+i]);
          if(!selected.length)throw Error('Select a meeting to copy.');
          const groups=new Map();
          let count=0;
          try {
            for(const c of selected){
              d.querySelector('[role=status]').textContent='Copying '+(count+1)+' of '+selected.length+'…';
              const {card,review,audio}=await local.read(c.id);
              if(card.version!==c.version)throw Error('A browser meeting changed. Close and reopen the copy list.');
              const file=data.has('audio')?audio:null;
              card.version=null;card.audio=!!file;
              for(const t of card.tasks){
                if(!groups.has(t.group))groups.set(t.group,local.rev());
                t.group=groups.get(t.group);
              }
              await store.save(card,review,file);
              count++;
            }
          } catch(e) {
            d.querySelector('[role=status]').textContent=plural(count,'meeting')+' copied. Reopen the copy list to continue.';
            throw e;
          } finally {await refresh();}
          return ()=>{go('meetings');notice(plural(count,'meeting')+' copied to your account.');};
        },'account-modal');
      d.querySelector('[data-all]').onchange=e=>d.querySelectorAll('[name=copy]').forEach(box=>box.checked=e.target.checked);
    }
    async function manage() {
      stop();
      const {cards,groups}=summary();
      const open=groups.filter(t=>!t.completed).length;
      const d=modal('Your account',`<div class="account-id"><span class="account-avatar">${esc(profile.name[0].toUpperCase())}</span>
          <div><strong>${esc(profile.name)}</strong><small>Account library on this PC</small></div></div>
        <div class="account-counts"><span><b>${cards.length}</b> Meetings</span><span><b>${open}</b> Open actions</span>
          <span><b>${groups.length-open}</b> Completed</span></div>
        <div class="account-info">${lock}<p>Meetings saved here survive clearing browser data. Keep exports for a separate backup. Cloud access is off.</p></div>
        <button type="button" data-copy-in class="secondary">${folder} Copy browser meetings</button>
        <button type="button" data-password class="secondary">${lock} Change passphrase</button>
        <label class="lib-check"><input type="checkbox" name="everywhere">Sign out of all sessions</label>`,
        'Sign out',async data=>{
          if(!switchSafe())throw Error(needSave);
          await request('signout',{everywhere:data.has('everywhere')});
          return ()=>reload(false);
        },'account-modal');
      d.querySelector('[data-password]').onclick=()=>{d.close();auth('change');};
      d.querySelector('[data-copy-in]').onclick=()=>{d.close();importList().catch(e=>notice(e.message));};
    }
    button.onclick=()=>profile?manage():auth('signin');
    warnExpired=()=>{
      if(locked || !profile)return;
      locked=true;
      stop();
      document.body.classList.add('session-ended');
      const d=modal('Session ended',`<p>Sign in as <strong>${esc(profile.name)}</strong> to resume this review. If another account is active, close this review first.</p>
        ${passwordField()}<button type="button" class="secondary" data-reload>Close review and reload</button>
        <p class="lib-hint">Closing discards any unsaved changes.</p>`,'Resume review',async data=>{
          const signed=await request('signin',{name:profile.name,password:data.get('password')});
          if(signed.id!==profile.id){location.reload();return;}
          return ()=>{locked=false;document.body.classList.remove('session-ended');refresh();};
        },'account-modal locked-session');
      d.oncancel=e=>e.preventDefault();
      d.querySelectorAll('[data-cancel]').forEach(b=>b.hidden=true);
      d.querySelector('[data-reload]').onclick=()=>location.reload();
    };
    if(bus)bus.onmessage=()=>{
      if(profile)refresh();
      else if(switchSafe()&&!document.querySelector('dialog[open]'))location.reload();
    };
    window.addEventListener('pageshow',e=>{if(e.persisted&&profile)refresh();});
    if(profile) {
      setInterval(()=>{if(!document.hidden&&!locked&&!Kit.flags.touring)refresh(true);},15000);
    }
    const status=problem=>{
      if(!profile)return '';
      return `<div class="library-status">
        <span class="${problem?'attention':''}">${lock} ${problem?'Refresh needed':'Saved on this PC'}</span><button type="button" data-refresh>${syncIcon} Refresh</button>
      </div>`;
    };
    const bind=panel=>{
      const b=panel.querySelector('[data-refresh]');
      if(b)b.onclick=async()=>{b.disabled=true;await refresh();};
      const sign=panel.querySelector('[data-signin]');
      if(sign)sign.onclick=()=>auth('signin');
      const copy=panel.querySelector('[data-import-account]');
      if(copy)copy.onclick=()=>importList().catch(e=>notice(e.message));
    };
    const prompt=()=>profile?`<button data-import-account class="account-link">Copy browser meetings</button>`:
      `<button data-signin class="account-link">Sign in to keep meetings after clearing browser data</button>`;
    return {status,bind,prompt};
  }
  const shareRequest=(action,data)=>{
    if(!profile||!['share','shared','snapshot','withdraw'].includes(action))throw Error('Sign in to share in Polish.');
    return request(action,data);
  };
  window.PolishAccounts={install,profile,store,shareRequest};
})();
