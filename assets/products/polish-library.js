/* Private local workspace. Saving a meeting is the only way into the library. */
(() => {
  'use strict';
  const {profile,store:db}=PolishAccounts, {esc,plural}=Kit;
  const $=selector=>document.querySelector(selector);
  const pad=n=>String(n).padStart(2,'0');
  const day=(date=new Date())=>[date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-');
  const dateOf=s=>new Date(s+'T12:00:00');
  const pretty=(s,year=true)=>dateOf(s).toLocaleDateString('en-US',{month:'short',day:'numeric',year:year?'numeric':undefined});
  const soon=()=>{const now=new Date(); now.setDate(now.getDate()+6);return day(now);};
  const folded=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  const textMatch=(value,query)=>folded(value).includes(folded(query.trim()));
  const short=(s,len=112)=>s.length>len?s.slice(0,len-1)+'…':s;
  const paths={
    dashboard:'M4 20V10h3v10zm7 0V4h3v16zm7 0V8h3v12z', workspace:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    meetings:'M4 4v16M9 4v16M13 5l4-1 4 15-4 1z',
    actions:'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2Zm2 9 3 3 7-7',
    save:'M6 3h12v18l-6-4-6 4z', arrow:'M4 12h16m-6-6 6 6-6 6',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    add:'M12 5v14M5 12h14', calendar:'M3 6h18v15H3zM3 11h18M8 3v5M16 3v5',
    sound:'M4 10v4m4-7v10m4-14v18m4-14v10m4-7v4', edit:'M4 16l-1 5 5-1L21 7l-4-4L4 16Zm10-10 4 4',
    trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 5v5m4-5v5',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5', check:'m5 12 5 5L20 6',
    close:'M6 6l12 12M6 18 18 6', link:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2'
  };
  const icon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`;
  const dueStatus=t=>t.completed?'done':!t.due?'undated':t.due<day()?'late':t.due===day()?'today':'later';
  const dueText=t=>t.completed?'Done '+pretty(t.completed,false):!t.due?'No due date':(t.due===day()?'Due today':(t.due<day()?'Overdue · ':'Due ')+pretty(t.due,t.due.slice(0,4)!==day().slice(0,4)));
  const ownerText=t=>t.owner||'Unassigned';
  // Anonymous voice numbers are meaningful only inside their own recording.
  const anonymous=t=>!t.override && /^Speaker \d+$/i.test(t.owner);
  const ownerKey=t=>anonymous(t)?'voice:'+t.members[0].card.id+':'+folded(t.owner):'name:'+folded(t.owner);
  const ownerLabel=t=>anonymous(t)?t.owner+' · '+t.members[0].card.title:ownerText(t);
  const planText=n=>n.plan ? [n.plan.completed?'Completed '+n.plan.completed:'Open',n.plan.due?'Due '+n.plan.due:''].filter(Boolean).join(' · ') : '';
  const controls=n=>{
    if (Kit.flags.touring) return '';
    if (n.kind!=='Action') return '<button class="jump track-note" data-act="plan">+ Track as action</button>';
    const t=n.plan||{};
    return `<button data-act="plan" data-key="plan" class="plan-link ${dueStatus(t)}">${icon('calendar')} ${esc(t.due||t.completed?dueText(t):'Set due date & status')} ${icon('edit')}</button>`;
  };
  const sortCards=cards=>cards.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.updated-a.updated);
  function grouped(cards) {
    const map=new Map();
    for (const card of sortCards(cards)) for(const task of card.tasks) {
      if (!map.has(task.group)) map.set(task.group,{...task,members:[]});
      map.get(task.group).members.push({card,task});
    }
    return [...map.values()].sort((a,b)=>Number(!!a.completed)-Number(!!b.completed) ||
      (a.completed?b.completed.localeCompare(a.completed):(a.due||'z').localeCompare(b.due||'z')));
  }
  function overlay(review,card) {
    const {result}=review;
    for(const t of card.tasks) {
      const n=result.notes[t.index];
      if (!n) continue;
      n.plan={id:t.id,group:t.group,due:t.due,completed:t.completed};
      if (t.override) n.assigned=t.owner;
    }
    result.library={id:card.id,title:card.title,date:card.date,version:card.version,keep:card.audio};
  }
  const failure=e=>e?.name==='QuotaExceededError'?'The browser is out of space. Try saving without audio or remove old meetings.':
    e instanceof Error && !(e instanceof DOMException) && e.name==='Error'?e.message:'Browser storage is unavailable. Allow site data or use a regular browser window. Your review is still open.';
  function modal(title,body,submit,save,style='') {
    const d=document.createElement('dialog');
    d.className='library-modal '+style;
    d.setAttribute('aria-labelledby','libraryTitle');
    d.innerHTML=`<form><header><h2 id="libraryTitle">${esc(title)}</h2><button type="button" aria-label="Close" data-cancel>${icon('close')}</button></header>
      <div class="dialog-body">${body}</div><p role="alert"></p>
      <footer><button type="button" data-cancel class="secondary">Cancel</button><button type="submit" class="btn">${esc(submit)}</button></footer></form>`;
    document.body.append(d);
    let pending=false;
    d.oncancel=e=>{if(pending)e.preventDefault();};
    d.onclose=()=>d.remove();
    d.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>{if(!pending)d.close();});
    const form=d.querySelector('form'), confirm=form.querySelector('[type=submit]');
    form.onsubmit=async e=>{
      e.preventDefault();
      if(pending)return;
      pending=confirm.disabled=true;
      const error=d.querySelector('[role=alert]');
      error.textContent='';
      try {const after=await save(new FormData(form)); d.close(); if(typeof after==='function') after();}
      catch(err){error.textContent=failure(err);pending=confirm.disabled=false;}
    };
    d.showModal();
    return d;
  }
  const ownerFields=(t,people)=>`<div class="plan-grid">
    <label>Owner<input type="text" autocomplete="off" maxlength="64" name="owner" placeholder="Unassigned" value="${esc(t.owner)}" list="ownersList"></label>
    <datalist id="ownersList">${[...new Set(people.filter(Boolean))].map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>
    <label>Due date<input type="date" name="due" value="${esc(t.due||'')}" min="1000-01-01" max="9999-12-31"></label></div>
    <label class="lib-check"><input name="done" type="checkbox" ${t.completed?'checked':''}>Completed${t.completed?' · '+pretty(t.completed):''}</label>`;
  function changes(t,data) {
    const owner=data.get('owner').trim();
    return {...t,owner,override:t.override||owner!==t.owner,due:data.get('due')||'',
      completed:data.has('done')?t.completed||day():''};
  }
  function install(api) {
    const main=$('main.wrap'), save=document.createElement('button'), nav=document.createElement('nav');
    const panel=document.createElement('section'), recent=document.createElement('section');
    save.id='saveMeeting'; save.type='button';
    const share=document.createElement('button');
    share.id='shareMeeting';share.type='button';
    share.innerHTML=PolishTeam.icon('share')+'Share';
    share.title='Share a recap or draft personal follow-ups';
    share.onclick=()=>{
      const s=api.state();
      if(s.blocked||s.editing||Kit.flags.touring)return;
      if(!notice.hidden)return Kit.say('Open the latest meeting or save a separate copy before sharing.');
      if(!s.summary.length)return Kit.say('Add a note or action before sharing.');
      api.stop();
      PolishTeam.compose(PolishFollowups.meeting(s));
    };
    $('#summaryJump').after(share,save);
    $('#app').addEventListener('click',e=>{if(e.target.closest('[data-team-review]'))share.click();});
    const notice=document.createElement('div');
    notice.className='account-notice';notice.hidden=true;
    notice.setAttribute('role','status');
    $('#app').before(notice);
    function checkVersion(){
      if(!profile)return;
      const meta=api.state().result.library;
      const latest=cards.find(c=>c.id===meta?.id);
      notice.hidden=!meta||latest?.version===meta.version||!!problem;
      if(notice.hidden)return;
      notice.innerHTML=latest?
        'Updated in another session. <button type="button" class="account-link">Open latest version</button>':
        'Deleted in another session. Save a separate copy to keep this review.';
      if(latest)notice.querySelector('button').onclick=()=>openMeeting(latest.id);
    }
    nav.className='library-nav'; nav.setAttribute('aria-label','Polish');
    nav.innerHTML=`<button data-page="workspace">${icon('workspace')}Workspace</button><button data-page="meetings">${icon('meetings')}Meetings <b></b></button><button data-page="actions">${icon('actions')}Actions <b></b></button><button data-page="team" title="Team dashboard">${icon('dashboard')}Team</button>`;
    if(profile){
      const inbox=document.createElement('button');
      inbox.id='teamInbox';inbox.type='button';
      inbox.innerHTML=PolishTeam.icon('inbox')+'Shared <b></b>';
      inbox.onclick=()=>{api.stop();PolishTeam.inbox(refresh);};
      nav.append(inbox);
    }
    $('.identity').after(nav);
    panel.className='library-pane';panel.hidden=true;
    recent.className='recent-meetings';recent.hidden=true;
    main.append(panel); $('#recordingStudio')?.after(recent);
    let page='workspace', cards=[], groups=[], baseline=null, problem='', epoch=0, loaded=false;
    let query='', sort='newest', status='open', owner='*', meeting='*', limit=40;
    const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('polish-library-updated'):null;
    const signature=s=>JSON.stringify([s.act,s.extra,s.result.notes.map(n=>[n.kind,n.assigned,n.plan,n.untracked])]);
    const modified=s=>!baseline || baseline.result!==s.result || s.script!==baseline.script ||
      s.file!==baseline.file || signature(s)!==baseline.sign;
    const mark=s=>{baseline={result:s.result,script:s.script,file:s.file,sign:signature(s)};};
    function sync() {
      const s=api.state(), meta=s.result.library;
      if(baseline && baseline.result!==s.result && !Kit.flags.touring)baseline=null;
      save.hidden=s.blocked || Kit.flags.touring;
      save.disabled=s.editing;
      share.hidden=save.hidden;share.disabled=s.editing;
      save.classList.toggle('saved',!!meta && !modified(s));
      save.innerHTML=icon(meta?'check':'save')+(meta?(modified(s)?'Save changes':'Saved'):'Save meeting');
      save.title=meta?'Update title, date, recording or review':(profile?'Save this meeting to your account':'Save this meeting to your browser');
      if(meta && !s.blocked && !Kit.flags.touring) {
        $('#meetingName').textContent=meta.title;
        $('#dataLabel').textContent=modified(s)?'Unsaved changes':pretty(meta.date);
      }
      nav.hidden=s.blocked || Kit.flags.touring;
      checkVersion();
    }
    function header() {
      for (const link of nav.querySelectorAll('button')) {
        if(link.dataset.page===page)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
      }
      nav.querySelector('[data-page=meetings] b').textContent=cards.length||'';
      nav.querySelector('[data-page=actions] b').textContent=groups.filter(t=>!t.completed).length||'';
      recent.hidden=!cards.length;
      recent.innerHTML=`<div><h2>Recent meetings</h2><button class="jump" data-browse>View all ${icon('arrow')}</button></div>
      <div class="recent-list">${sortCards(cards).slice(0,3).map(c=>`<button data-open="${c.id}"><small>${pretty(c.date)}</small><strong>${esc(c.title)}</strong><span>${plural(c.tasks.filter(t=>!t.completed).length,'open action')}</span></button>`).join('')}</div>`;
    }
    async function refresh(quiet=false) {
      const ticket=++epoch;
      try {
        const list=await db.list();
        if(ticket!==epoch)return;
        if(quiet && list===cards && !problem)return;
        cards=list;groups=grouped(cards);problem='';loaded=true;
      } catch(e){if(ticket!==epoch)return;problem=failure(e);}
      header();checkVersion();
      if(!problem)reminders.sync();
      if(page!=='workspace') render();
    }
    const announce=async message=>{channel?.postMessage('refresh');await refresh();Kit.say(message);};
    if(channel)channel.onmessage=()=>{if(!Kit.flags.touring)refresh();};
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden && !Kit.flags.touring)refresh();
    });
    function switchPage(next) {
      if(Kit.flags.touring || $('#recordingStudio')?.classList.contains('processing'))return;
      api.stop();
      page=next;
      if(profile || !window.PolishAudio || location.hash==='#team')history.replaceState(null,'',location.pathname+location.search+(page==='workspace'?'':'#'+page));
      query='';owner=meeting='*';status='open';limit=40;
      document.body.classList.toggle('library-open',page!=='workspace');
      panel.hidden=page==='workspace';
      header();reminders.sync();
      if(!panel.hidden) {render();panel.querySelector('h2')?.focus({preventScroll:true});refresh();}
      window.scrollTo({top:0,behavior:'instant'});
    }
    const people=()=>[...api.state().result.people,...groups.filter(t=>!anonymous(t)).map(t=>t.owner)].filter(p=>!/^Speaker \d+$/i.test(p));
    function saveMeeting() {
      const s=api.state(), meta=s.result.library;
      if (s.editing || s.blocked || Kit.flags.touring) return;
      api.stop();
      const title=meta?.title||s.file?.name.replace(/\.[^.]+$/,'')||(s.sample?'Weekly crew meeting':'');
      const count=s.actions.length;
      const body=`<p>${plural(s.result.rows.length,'passage')} · ${plural(s.result.notes.length,'note')} · ${plural(count,'action item')}</p>
        <label>Meeting title<input name="title" value="${esc(title.slice(0,100))}" autocomplete="off" maxlength="100" placeholder="Weekly planning" required autofocus></label>
        <label>Meeting date<input name="date" type="date" value="${meta?.date||day()}" required min="1000-01-01" max="9999-12-31"></label>
        ${s.file?`<label class="lib-check"><input type="checkbox" name="keep" ${meta?.keep?'checked':''}>Keep the recording for playback (${(s.file.size/1048576).toFixed(1)} MB)</label>`:''}
        ${meta?'<label class="lib-check"><input name="copy" type="checkbox">Save as a separate meeting</label>':''}
        <p class="lib-hint">${profile?'Saved to '+esc(profile.name)+' on this PC. Sign in here to reopen it after clearing browser data.':'Saved in this browser profile on this computer. Anyone using this profile can open saved meetings. Clearing site data removes them.'} ${s.file?'Leave audio unchecked to store text only.':''}</p>`;
      modal(meta?'Update meeting':'Save meeting',body,meta?'Save changes':'Save meeting',async data=>{
        const name=data.get('title').trim();
        if(!name) throw Error('Enter a meeting title.');
        const fresh=!meta||data.has('copy'), keep=!!s.file && data.has('keep');
        const review=structuredClone({result:s.result,act:s.act,extra:s.extra,notes:s.notes,script:s.script,on:s.on,withSources:s.withSources});
        delete review.result.library;
        const tasks=s.actions.map(item=>{
          const n=review.result.notes[item.index];
          const id=fresh?db.rev():n.plan?.id||db.rev();
          const group=fresh?id:n.plan?.group||id;
          n.plan={id,group,due:n.plan?.due||'',completed:n.plan?.completed||''};
          return {...item,...n.plan};
        });
        const entry={id:fresh?db.rev():meta.id,version:fresh?null:meta.version,date:data.get('date'),title:name,
          audio:keep,sample:s.sample,people:s.result.people,lines:s.result.rows.map(r=>[r.speaker,r.text].filter(Boolean).join(' · ')),
          notes:s.excerpts,tasks,flags:s.flags};
        const media=keep?new File([await s.file.arrayBuffer()],s.file.name,{type:s.file.type}):null;
        const saved=await db.save(entry,review,media);
        overlay(s,saved);mark(s);api.redraw();await announce(profile?'Meeting saved to your account.':'Meeting saved to this browser.');
      });
    }
    save.onclick=saveMeeting;
    function plan(n,report) {
      const s=api.state(), action=n.kind==='Action';
      const base={...n.plan,owner:action?PolishPeople.owner(n,report).name:'',override:n.assigned!==undefined};
      api.stop();
      modal(action?'Action details':'Track as action',`<p class="task-sentence">${esc(s.act[n.n]?.text||n.note)}</p>
        ${ownerFields(base,people())}
        ${action?'<label class="lib-check"><input name="untrack" type="checkbox">Stop tracking and keep the note</label>':''}
        <p class="lib-hint">Save the meeting to update your action list. Linked meetings share the owner, due date and status.</p>`,'Apply',data=>{
          if(data.has('untrack')) {
            n.kind=n.priorKind||'Note'; delete n.plan; delete n.assigned;
          } else {
            const updated=changes(base,data);
            if(!action){n.priorKind=n.kind;n.kind='Action';}
            if(updated.override)n.assigned=updated.owner;
            n.plan={...n.plan,due:updated.due,completed:updated.completed};
          }
          api.redraw(); Kit.say('Applied to this review. Save the meeting to keep changes.');
        });
    }

    const hasChanges=s=>s.editing||modified(s)&&(!s.sample||s.result.library||Object.keys(s.act).length||s.extra.length||s.actions.length);
    window.addEventListener('beforeunload',event=>{
      if(!Kit.flags.touring && hasChanges(api.state())){event.preventDefault();event.returnValue=true;}
    });
    function guard(next) {
      const s=api.state();
      if(s.editing||s.blocked) {
        switchPage('workspace');api.returnToReview();Kit.say('Finish your open edit first.');return;
      }
      if(hasChanges(s)) {
        modal('Leave this review?', '<p>Opening another meeting will discard unsaved changes. Cancel and return to Workspace to save the review first.</p>',
          'Discard and open',()=>next());
      } else next().catch(e=>Kit.say(failure(e)));
    }
    function openMeeting(id,target={}) {
      guard(async()=>{
        const {card,review,audio}=await db.read(id);
        overlay(review,card);
        review.result.byOwner=null;
        switchPage('workspace');
        api.open(review,audio,target);
        mark(api.state());sync();
        if(profile)refresh(true);
      });
    }
    function removeMeeting(card) {
      const current=api.state().result.library?.id===card.id;
      const warning=current?' The review in your workspace will remain open as an unsaved copy.':'';
      modal('Delete saved meeting?',`<p><strong>${esc(card.title)}</strong></p><p>This removes its saved notes, transcript, audio and action entries from ${profile?'your account':'this browser'}. Actions linked to another meeting remain there.${warning}</p>`,
        'Delete meeting',async()=>{
          await db.remove(card);
          if(current) {delete api.state().result.library;baseline=null;api.redraw();}
          await announce('Saved meeting deleted.');
        },'delete-dialog');
    }
    async function editGroup(members,plan) {
      const s=api.state(), current=members.find(m=>m.card.id===s.result.library?.id);
      if(current && (modified(s)||s.editing)) {
        throw Error('The workspace has other changes. Save or reopen that meeting before updating this action.');
      }
      // Edits use the latest listed cards. Leave an older review intact with its reload notice.
      const saved=await db.edit(members,plan);
      if(current && s.result.library?.version===current.card.version) {
        overlay(s,saved.find(c=>c.id===current.card.id));mark(s);api.redraw();
      }
      await announce('Action updated.');
    }
    function editTask(t) {
      const ids=new Set(t.members.map(x=>x.card.id));
      const linkable=groups.filter(g=>g.members.every(m=>!ids.has(m.card.id)));
      const options=linkable.map(g=>`<option value="${g.group}">${esc(short(g.text,60))} · ${esc(g.members[0].card.title)} · ${esc(ownerText(g))}</option>`).join('');
      const refs=t.members.map(({card,task})=>`<button type="button" data-ref="${card.id}" data-index="${task.index}">
        <span>${esc(card.title)} · ${pretty(card.date)} ${esc(task.time)}</span><span>${esc(task.quote||task.text)}</span></button>`).join('');
      const d=modal('Action details',`<p class="task-sentence">${esc(t.text)}</p>${ownerFields(t,people())}
        ${reminders.accessFields(t)}
        ${options?`<label>Link the same task across meetings<select name="link"><option value="">Keep current links</option>${options}</select></label>
        <p class="lib-hint">Linking uses the selected task’s details. Check them before saving. Changes apply to all linked meetings.</p>`:''}
        ${t.members.length>1?'<label class="lib-check"><input name="detach" type="checkbox">Separate the latest meeting from this task</label>':''}
        <h3>Meeting sources</h3><div class="source-list">${refs}</div>`,'Save changes',async data=>{
          const target=linkable.find(g=>g.group===data.get('link'));
          if(target && data.has('detach'))throw Error('Choose either link or separate.');
          const plan=changes(target||t,data);
          const members=data.has('detach')?t.members.slice(0,1):t.members.concat(target?.members||[]);
          if(target || data.has('detach')) {
            plan.group=db.rev();
            plan.override=true;
          }
          reminders.accessPlan(t,plan,data);
          await editGroup(members,plan);
        });
      const link=d.querySelector('[name=link]');
      if(link)link.onchange=()=>{
        const selected=linkable.find(g=>g.group===link.value)||t;
        d.querySelector('[name=owner]').value=selected.owner;
        d.querySelector('[name=due]').value=selected.due;
        d.querySelector('[name=done]').checked=!!selected.completed;
      };
      for(const b of d.querySelectorAll('[data-ref]'))b.onclick=()=>{d.close();openMeeting(b.dataset.ref,{note:+b.dataset.index});};
    }
    const matchRecord=c=>{
      if(!query.trim()) return {};
      const found=val=>textMatch(val,query);
      if(found(c.title)||found(c.date))return {};
      const item=c.tasks.find(t=>found(t.owner)||found(t.text));
      if(item)return {note:item.index,snippet:item.text};
      const note=c.notes.find(x=>found(x.text));
      if(note)return {note:note.index,line:note.line,snippet:note.text};
      const line=c.lines.findIndex(found);
      return line<0?null:{line,snippet:c.lines[line]};
    };
    const snippet=match=>{
      const s=match.snippet;
      if(!s)return '';
      const i=folded(s).indexOf(folded(query.trim()));
      if(i<0)return esc(short(s));
      const j=i+query.trim().length;
      return (i>54?'…':'')+esc(s.slice(i>54?i-40:0,i))+'<mark>'+esc(s.slice(i,j))+'</mark>'+esc(s.slice(j,j+86))+(s.length>j+86?'…':'');
    };
    function meetingRow(c,match) {
      const open=c.tasks.filter(t=>!t.completed).length;
      const desc=match.snippet?snippet(match):esc(short(c.people.join(', ') || c.notes[0]?.text || 'Transcript'));
      return `<article class="meeting-row">
        <button class="meeting-main" data-open="${c.id}" ${match.line!=null?'data-line="'+match.line+'"':match.note!=null?'data-note="'+match.note+'"':''}>
          <span class="record-type ${c.audio||c.sample?'has-audio':''}">${icon(c.audio||c.sample?'sound':'meetings')}</span>
          <span class="meeting-title"><strong>${esc(c.title)}</strong><small>${desc}</small></span>
          <time datetime="${c.date}">${pretty(c.date)}</time><span class="work-count">${open?plural(open,'open action'):c.tasks.length?'All complete':'No actions'}</span>
          ${icon('arrow')}
        </button><button class="trash" data-delete="${c.id}" title="Delete meeting" aria-label="Delete ${esc(c.title)}">${icon('trash')}</button>
      </article>`;
    }
    const criteria = {
      open:['Open',t=>!t.completed],
      late:['Overdue',t=>dueStatus(t)==='late'],
      week:['Next 7 days',t=>!t.completed && t.due>=day() && t.due<=soon()],
      free:['Unassigned',t=>!t.completed && !t.owner],
      done:['Completed',t=>!!t.completed],
      all:['All',()=>true]
    };
    const filteredTasks=()=>groups.filter(t=>criteria[status][1](t) && (owner==='*'||ownerKey(t)===owner) &&
      (meeting==='*'||t.members.some(m=>m.card.id===meeting)) &&
      (!query.trim()||textMatch(t.owner,query)||t.members.some(({card,task})=>[card.title,task.text,task.quote].some(x=>textMatch(x,query)))));
    function taskRow(t) {
      const ref=t.members.find(m=>m.card.id===meeting)||t.members[0], {card,task}=ref;
      const initials=t.owner.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase();
      const color=[...t.owner].reduce((i,c)=>i+c.codePointAt(0),0)%5;
      return `<article class="tracker-row ${dueStatus(t)}">
        <button class="task-toggle" data-toggle="${t.group}" role="checkbox" aria-checked="${!!t.completed}" aria-label="${esc(t.text)}">${icon('check')}</button>
        <div class="task-summary"><button data-task="${t.group}" class="task-title">${esc(task.text)}</button>
          <div><button data-open="${card.id}" data-note="${task.index}" class="source-jump">${icon('link')} ${esc(short(card.title,38))}${task.time?' · '+esc(task.time):''}</button>
          ${t.members.length>1?`<button class="linked-count" data-task="${t.group}">+${t.members.length-1} linked</button>`:''}
          ${t.members.some(m=>m.task.check)?'<small class="flagged">Review</small>':''}${reminders.statusText(t)}</div>
        </div>
        <button class="task-owner" data-task="${t.group}" aria-label="Edit owner, ${esc(ownerText(t))}"><span class="avatar speaker-${color}">${esc(initials||'–')}</span>${esc(ownerText(t))}</button>
        <button data-task="${t.group}" class="task-due" aria-label="Edit date, ${esc(dueText(t))}">${icon('calendar')} ${esc(dueText(t))}</button>
        <button data-task="${t.group}" class="edit-task" aria-label="Edit action, ${esc(t.text)}">${icon('edit')}</button>
      </article>`;
    }
    function rows() {
      const meetings=page==='meetings';
      const list=meetings?sortCards(cards).map(c=>[c,matchRecord(c)]).filter(pair=>pair[1]):filteredTasks();
      if(meetings && sort==='oldest') list.reverse();
      if(meetings && sort==='updated') list.sort((a,b)=>b[0].updated-a[0].updated);
      const zone=panel.querySelector('.library-list');
      panel.querySelector('[role=status]').textContent=plural(list.length,meetings?'meeting':'action');
      if(!meetings)for(const b of panel.querySelectorAll('[data-export],[data-followups]'))b.disabled=!list.length;
      const empty=meetings?!cards.length:!groups.length;
      zone.innerHTML=list.length ? list.slice(0,limit).map(x=>meetings?meetingRow(...x):taskRow(x)).join('')+
        (list.length>limit?'<button class="show-more" data-more>Show more</button>':'') :
        `<div class="library-empty">${icon(meetings?'meetings':'actions')}
          <h3>${empty?meetings?'Your first meeting starts here':'No tracked actions yet':'No matches'}</h3>
          <p>${empty?(meetings?'Choose Save meeting after reviewing a recording or importing text.':'Save a meeting with action items, or choose Track as action on any note.'):'Try a different search or clear the filters.'}</p>
          <button class="secondary" ${empty?'data-workspace':'data-clear'}>${empty?'Go to workspace':'Clear filters'}</button></div>`;
    }
    function render() {
      if(page==='team'){
        if(!loaded&&!problem)panel.innerHTML='<h2 tabindex="-1">Team dashboard</h2><p role="status">Loading saved actions…</p>';
        else dashboard.render(groups,cards,day(),problem);
        return;
      }
      if(page==='tasks'){
        reminders.render();
        if(problem){const p=document.createElement('p');p.setAttribute('role','alert');p.textContent=problem;panel.prepend(p);}
        return;
      }
      const meetings=page==='meetings';
      const names=[...new Map(groups.map(t=>[ownerKey(t),ownerLabel(t)])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
      if(owner!=='*' && !names.some(([name])=>name===owner))owner='*';
      if(!cards.some(c=>c.id===meeting))meeting='*';
      const filters=meetings ? `<select aria-label="Sort meetings" id="meetingSort"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="updated">Recently updated</option></select>` :
        `<select aria-label="Filter by owner" id="actionOwner"><option value="*">All owners</option>${names.map(([key,name])=>`<option value="${esc(key)}">${esc(name)}</option>`).join('')}</select>
          <select aria-label="Filter by meeting" id="actionMeeting"><option value="*">All meetings</option>${sortCards(cards).map(c=>`<option value="${c.id}">${esc(c.title)} · ${pretty(c.date)}</option>`).join('')}</select>`;
      const focus=document.activeElement?.id;
      panel.innerHTML=`<div class="library-head"><div><h2 tabindex="-1">${meetings?'Meetings':'Action items'}</h2>
        <p>${meetings?(profile?'Your account library · '+plural(cards.filter(c=>c.audio).length,'saved recording'):'Saved in this browser · Audio is optional'):'Track follow-ups across your saved meetings. Select a meeting to check the source.'}</p></div>
        ${meetings?`<button class="btn" data-new>${icon('add')} New meeting</button>`:`<div class="action-exports"><button class="secondary" data-export>${icon('download')} Export list</button><button class="btn" data-followups>${PolishTeam.icon('mail')} Follow-ups</button></div>`}</div>
        <div class="account-tools">${account.status(problem)}${meetings?account.prompt():`<div class="action-shortcuts"><button type="button" data-due-list>Reminders</button>${profile?`<button type="button" data-my-list>Assigned to me <b>${reminders.mine()}</b></button>`:''}</div>`}</div>
        ${problem?`<p role="alert">${esc(problem)}</p>`:''}
        ${meetings?'':`<div class="action-tabs">${Object.entries(criteria).map(([k,[name,fn]])=>`<button data-status="${k}" aria-pressed="${status===k}">${name}<b>${groups.filter(fn).length}</b></button>`).join('')}</div>`}
        <div class="library-controls"><label>${icon('search')}<input id="librarySearch" type="search" autocomplete="off" maxlength="200" aria-label="Search ${page}" placeholder="${meetings?'Search notes, speakers, transcripts…':'Search actions, owners or sources'}" value="${esc(query)}"></label>${filters}</div>
        <div class="list-count"><span role="status"></span><span>${meetings?'Select a meeting to open it':'Select an action to edit or link it'}</span></div>
        <div class="library-list"></div>`;
      account.bind(panel);
      if(meetings)$('#meetingSort').value=sort;
      else {$('#actionOwner').value=owner;$('#actionMeeting').value=meeting;}
      rows();
      if(focus && panel.contains(document.getElementById(focus))) document.getElementById(focus).focus({preventScroll:true});
    }

    function exportList() {
      const lines=filteredTasks().map(t=>{
        const title=[t.completed?'Completed '+t.completed:'Open',ownerText(t),t.due?'Due '+t.due:'No due date'].join(' · ');
        const refs=t.members.map(({card,task})=>`  ${card.date} · ${card.title} · ${task.time||'Transcript'}${task.check?' [check]':''}\n  ${task.quote||task.text}`);
        return title+'\n'+t.text+'\n'+refs.join('\n');
      });
      Kit.download('polish-actions-'+day()+'.txt','Action items · '+day()+'\nCheck suggested owners against the source.\n\n'+lines.join('\n\n'),'text/plain;charset=utf-8');
    }
    nav.onclick=e=>{const b=e.target.closest('[data-page]');if(b)switchPage(b.dataset.page);};
    recent.onclick=e=>{
      const b=e.target.closest('button');
      if(b?.dataset.open)openMeeting(b.dataset.open);
      else if(b)switchPage('meetings');
    };
    panel.oninput=e=>{if(e.target.id==='librarySearch'){query=e.target.value;limit=40;rows();}};
    panel.onchange=e=>{
      if(e.target.tagName!=='SELECT')return;
      const value=e.target.value;
      if(e.target.id==='meetingSort')sort=value;
      if(e.target.id==='actionOwner')owner=value;
      if(e.target.id==='actionMeeting')meeting=value;
      limit=40;rows();
    };
    panel.onclick=async e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const a=b.dataset;
      if(page==='team')return dashboard.click(b);
      if(page==='tasks')return reminders.click(b);
      if('dueList' in a)return reminders.due();
      if('myList' in a)return reminders.showMine();
      if(a.open)openMeeting(a.open,{line:a.line==null?null:+a.line,note:a.note==null?null:+a.note});
      if(a.delete)removeMeeting(cards.find(c=>c.id===a.delete));
      if('workspace' in a)switchPage('workspace');
      if('new' in a)guard(async()=>{switchPage('workspace');api.newMeeting();});
      if('more' in a){limit+=40;rows();}
      if('clear' in a)switchPage(page);
      if('export' in a)exportList();
      if('followups' in a){
        const model=PolishFollowups.tracker(filteredTasks(),meeting);
        PolishTeam.compose(model,model.items.some(t=>!PolishFollowups.reason(t)));
      }
      if(a.status){status=a.status;limit=40;render();panel.querySelector('[data-status="'+status+'"]').focus({preventScroll:true});}
      if(a.task)editTask(groups.find(x=>x.group===a.task));
      if(a.toggle) {
        const t=groups.find(x=>x.group===a.toggle);
        b.disabled=true;
        try {
          await editGroup(t.members,{...t,completed:t.completed?'':day()});
          const target=panel.querySelector('[data-toggle="'+a.toggle+'"]')||panel.querySelector('[aria-pressed=true]');
          target?.focus({preventScroll:true});
          Kit.say(t.completed?'Action reopened.':'Action completed. Reopen it from Completed.');
        } catch(err) {b.disabled=false;Kit.say(failure(err));}
      }
    };
    const account=PolishAccounts.install({modal,dirty:()=>api.state().blocked||hasChanges(api.state()),stop:api.stop,refresh,go:switchPage,summary:()=>({cards,groups})});
    const reminders=PolishReminders.install({modal,day,refresh,announce,go:switchPage,page:()=>page,groups:()=>groups,panel,editTask,editGroup});
    const dashboard=PolishDashboard.install({panel,editTask,ownerKey,ownerLabel,render,refresh,go:switchPage});
    sync();header();
    if(location.hash==='#team'||((profile||!window.PolishAudio)&&['#meetings','#actions','#tasks'].includes(location.hash)))switchPage(location.hash.slice(1));
    else refresh();
    return {sync,plan};
  }
  window.PolishLibrary={install,controls,planText};
})();
