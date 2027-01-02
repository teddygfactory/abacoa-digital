/* Date-only deadlines use the user's calendar, including across daylight saving changes. */
(function(root,build){
  const api=build();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PolishReminders=api;
})(this,()=>{
  'use strict';
  const statuses={open:'Open',working:'In progress',blocked:'Blocked',done:'Completed'};
  const distance=(due,today)=>Math.round((Date.parse(due)-Date.parse(today))/86400000);
  function bucket(t,today,lead){
    if(t.completed)return 'done';
    if(!t.due)return 'undated';
    const n=distance(t.due,today);
    return n<0?'late':n===0?'today':n<=lead?'soon':'later';
  }
  function schedule(groups,assignments,today,settings){
    const byGroup=new Map(assignments.filter(a=>a.group).map(a=>[a.group,a]));
    const list=groups.map(g=>({key:g.group,local:g,grant:byGroup.get(g.group),
      text:g.text,due:g.due,completed:g.completed,owner:g.owner}));
    for(const a of assignments)if(a.mine && !a.group)list.push({key:a.id,grant:a,text:a.text,due:a.due,completed:a.completed});
    for(const t of list){
      t.category=bucket(t,today,settings.lead);
      const paused=settings.snoozes[t.key];
      t.snoozed=!!paused&&paused.date===today&&paused.due===t.due&&!t.completed;
      t.alert=!t.snoozed&&['late','today','soon'].includes(t.category);
      t.mine=!!t.grant?.mine;
    }
    return list.sort((a,b)=>Number(!!a.completed)-Number(!!b.completed)||
      (a.completed?b.completed.localeCompare(a.completed):(a.due||'z').localeCompare(b.due||'z'))||a.text.localeCompare(b.text));
  }

  const icsText=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[;,]/g,'\\$&');
  const encoder=new TextEncoder();
  function fold(line){
    const chunks=[];let chunk='',length=0;
    for(const c of line){
      const n=encoder.encode(c).length;
      if(length+n>75){chunks.push(chunk);chunk=' ';length=1;}
      chunk+=c;length+=n;
    }
    return chunks.concat(chunk).join('\r\n');
  }
  function calendar(t,lead,now=new Date()){
    const day=t.due.replaceAll('-',''),stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
    const alarm=trigger=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Polish task due','TRIGGER:'+trigger,'END:VALARM'];
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Polish//Action items//EN','BEGIN:VEVENT',
      'UID:'+t.key+'@polish.local','DTSTAMP:'+stamp,'DTSTART:'+day+'T090000','DURATION:PT15M',
      'SUMMARY:'+icsText(t.text),'CLASS:PRIVATE','TRANSP:TRANSPARENT',
      ...(lead?alarm('-P'+lead+'D'):[]),...alarm('PT0S'),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
  }

  const glyph=path=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  const bell=glyph('M5 11V9a7 7 0 0 1 14 0v2c0 4 2 5 2 6H3c0-1 2-2 2-6m5 10h4');
  const settingsIcon=glyph('M3 7h6m4 0h8M3 17h10m4 0h4M13 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0');
  const tick=glyph('m5 12 5 5 9-10');
  const clock=glyph('M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2');
  function install({modal,day,refresh,announce,go,page,groups,panel,editTask,editGroup}){
    const {esc,plural}=Kit,{profile,store}=PolishAccounts;
    const key='polish-reminders-v1-'+(profile?.id||'guest');
    const choices=[0,1,3,7];
    const read=()=>{
      let o;
      try{o=JSON.parse(localStorage.getItem(key));}catch{}
      return {lead:choices.includes(o?.lead)?o.lead:3,snoozes:o?.snoozes||{},desktop:o?.desktop===true,last:o?.last||''};
    };
    const write=state=>{try{localStorage.setItem(key,JSON.stringify(state));return true;}catch{return false;}};
    const button=document.createElement('button');
    button.type='button';button.id='reminderButton';button.title='Reminders and tasks assigned to you';
    button.innerHTML=bell+'<b></b>';
    const user=document.getElementById('accountButton');
    const menu=document.createElement('div');menu.className='personal-tools';
    menu.append(button);
    if(user){user.before(menu);menu.append(user);}
    else document.querySelector('.workspace-head').append(menu);
    const banner=document.createElement('div');
    banner.className='due-banner';banner.hidden=true;
    document.querySelector('.workspace-head').after(banner);
    let current='',items=[],mode='due',filter='',settings=read(),notified='',notice=null;
    const assignments=()=>store.assignments||[];
    const grantFor=t=>assignments().find(a=>a.group===t.group);
    const nice=s=>new Date(s+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    const choose=tab=>{mode=tab;filter='';go('tasks');};
    const updateView=()=>{sync();if(page()==='tasks')render();};
    const permission=()=>typeof Notification==='function'?Notification.permission:'unsupported';
    function desktop(count){
      if(notified===current||!settings.desktop||settings.last===current||permission()!=='granted'||!count)return;
      try{
        notice=new Notification('Polish reminders',{tag:'polish-deadlines',body:plural(count,'open task')+' due soon or overdue. Open Polish to review.'});
        notice.onclick=()=>{window.focus();choose('due');notice.close();};
        notified=current;
        settings.last=current;write(settings);
      }catch{Kit.say('Desktop alerts unavailable. Your reminders are in Polish.');}
    }
    function sync(){
      current=day();settings=read();
      items=schedule(groups(),assignments(),current,settings);
      const alerts=items.filter(x=>x.alert), assigned=items.filter(x=>x.mine&&!x.completed).length;
      const count=c=>alerts.filter(x=>x.category===c).length;
      const late=count('late'),now=count('today'),soon=count('soon');
      const label=[late?late+' overdue':'',now?now+' due today':'',soon?soon+' coming up':''].filter(Boolean).join(' · ');
      button.querySelector('b').textContent=alerts.length||'';
      button.classList.toggle('urgent',late>0);
      button.setAttribute('aria-label','Reminders and my tasks, '+plural(alerts.length,'reminder'));
      button.setAttribute('aria-pressed',String(page()==='tasks'));
      banner.hidden=(!alerts.length&&!assigned)||page()!=='workspace';
      if(!banner.hidden){
        banner.innerHTML=`<div>${bell}<span><strong>${esc(label||plural(assigned,'task')+' assigned to you')}</strong>
          <small>${alerts.length&&assigned?plural(assigned,'open task')+' assigned to you':'Your action items'}</small></span></div>
          <button type="button" data-view>${alerts.length?'Review reminders':'My tasks'} →</button>`;
        banner.querySelector('button').onclick=()=>choose(alerts.length?'due':'mine');
      }
      if(!Kit.flags.touring&&!document.body.classList.contains('session-ended'))desktop(alerts.length);
      return alerts.length;
    }
    function open(){
      choose(items.some(t=>t.alert)?'due':items.some(t=>t.mine&&!t.completed)?'mine':'open');
    }
    button.onclick=open;
    const changeDay=()=>{if(current&&day()!==current)refresh();};
    setInterval(changeDay,30000);
    window.addEventListener('storage',e=>{if(e.key===key)updateView();});
    window.addEventListener('pagehide',()=>notice?.close());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)changeDay();});

    function preferences(){
      const supported=permission()!=='unsupported'&&permission()!=='denied';
      modal('Reminder settings',`<label>Show upcoming tasks<select name="lead">
          ${choices.map(n=>`<option value="${n}" ${settings.lead===n?'selected':''}>${n?plural(n,'day')+' ahead':'On the due date'}</option>`).join('')}</select></label>
        <p class="lib-hint">Overdue tasks stay visible until completed or rescheduled. Snoozed reminders return tomorrow.</p>
        <label class="lib-check"><input type="checkbox" name="desktop" ${settings.desktop&&supported?'checked':''} ${supported?'':'disabled'}>Daily desktop reminder</label>
        <p class="lib-hint">${supported?'One alert per day with a count only, while Polish is open.':'Desktop alerts are unavailable or blocked in this browser.'} Settings apply to this browser. Download a calendar reminder for a task if you need alerts when Polish is closed.</p>`,
        'Save settings',async data=>{
          let enabled=data.has('desktop');
          if(enabled && permission()!=='granted'){
            try{enabled=(await Notification.requestPermission())==='granted';}catch{enabled=false;}
          }
          const state={...read(),desktop:enabled,lead:+data.get('lead')};
          if(!write(state))throw Error('Allow browser storage to save reminder settings.');
          if(!enabled)notice?.close();
          return ()=>{updateView();Kit.say(!enabled&&data.has('desktop')?'Desktop permission unavailable. In-app reminders remain on.':'Reminder settings saved.');};
        },'reminder-settings');
    }
    function accessFields(t){
      if(!profile)return '';
      const grant=grantFor(t);
      const details=grant?`<div class="update-summary"><strong>${esc(statuses[grant.progress])} · @${esc(grant.assignee)}</strong>
        ${grant.comment?`<p>${esc(grant.comment)}</p>`:''}<small>Updated by ${esc(grant.actor)} · ${esc(new Date(grant.modified).toLocaleString())}</small></div>`:'';
      return `<div class="access-box">${details}<label>Allow task updates from
        <input name="username" value="${esc(grant?.assignee||'')}" maxlength="32" placeholder="Polish username · optional" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
        <p class="lib-hint">This local account can see the task and update its date and status across linked meetings. Notes and audio stay private. ${grant?'Clear the username to revoke access. Changing the owner, task text or links can end access.':'An owner name alone gives no access.'}</p></div>`;
    }
    function accessPlan(t,plan,data){
      if(!profile)return;
      const account=data.get('username').trim(),prior=grantFor(t)?.assignee||'';
      if(account.toLowerCase()===prior.toLowerCase())return;
      if(account&&t.members[0].task.check)throw Error('Review and confirm the task in its meeting before granting access.');
      if(account&&(!plan.owner||(prior&&plan.owner===t.owner))){plan.owner=account;plan.override=true;}
      plan.access={username:account,group:plan.group,task:t.members[0].task.id};
    }
    function statusText(t){
      const grant=grantFor(t);
      return grant?`<small class="live-owner">${esc(statuses[grant.progress])} · @${esc(grant.assignee)}</small>`:'';
    }


    const tabs={
      due:['Reminders',t=>t.alert],
      mine:['Assigned to me',t=>t.mine&&!t.completed],
      open:['All open',t=>!t.completed],
      snoozed:['Snoozed',t=>t.snoozed],
      done:['Completed',t=>!!t.completed]
    };
    const relative=t=>{
      if(t.completed)return 'Done '+nice(t.completed);
      if(!t.due)return 'No due date';
      const n=distance(t.due,current);
      if(n<0)return plural(-n,'day')+' overdue';
      if(n===0)return 'Due today';
      if(n===1)return 'Due tomorrow';
      return t.category==='soon'?'Due in '+plural(n,'day'):'Due '+nice(t.due);
    };
    const badge=t=>`<span class="deadline ${t.category}">${esc(relative(t))}</span>`;
    const calendarButton=t=>!t.completed&&t.due&&(t.due>current||(t.due===current&&new Date().getHours()<9))?
      `<button class="secondary get-calendar" type="button" title="Download a calendar copy with this task’s text and date" data-calendar="${esc(t.key)}">Calendar file</button>`:'';
    function card(t){
      const a=t.grant;
      const who=t.mine?'Assigned by '+a.organizer:(!a?t.owner||'Unassigned':
        (t.owner&&t.owner.toLowerCase()!==a.assignee.toLowerCase()?t.owner+' · ':'')+'@'+a.assignee);
      const status=a?statuses[a.progress]:(t.completed?'Completed':'Open');
      return `<article class="deadline-card">
        <button type="button" class="deadline-check" data-finish="${esc(t.key)}" role="checkbox" aria-checked="${!!t.completed}" aria-label="${esc(t.text)}">${tick}</button>
        <div class="deadline-main">
          <button type="button" class="deadline-title" data-detail="${esc(t.key)}">${esc(t.text)}</button>
          <div class="deadline-info"><span class="progress-label ${a?.progress||''}">${esc(status)}</span><span>${esc(who)}</span>${t.snoozed?'<span>Quiet until tomorrow</span>':''}</div>
          ${a?.comment?`<p class="progress-note">${esc(a.comment)}</p>`:''}
        </div>
        <div class="deadline-when">${badge(t)}${!t.completed&&['late','today','soon'].includes(t.category)?`<small>${nice(t.due)}</small>`:''}</div>
        <div class="deadline-buttons">
          ${t.snoozed||t.alert?`<button type="button" data-snooze="${esc(t.key)}" aria-label="${t.snoozed?'Resume reminder':'Snooze until tomorrow'}" title="${t.snoozed?'Resume reminder':'Snooze until tomorrow'}">${clock}${t.snoozed?'Resume':'Snooze'}</button>`:''}
          ${calendarButton(t)}
          <button class="secondary" type="button" data-detail="${esc(t.key)}">${t.mine?'Update':'Edit'}</button>
        </div>
      </article>`;
    }
    function render(){
      const visible=items.filter(t=>tabs[mode][1](t)&&(!filter||t.category===filter));
      const stats=[['late','Overdue'],['today','Due today'],['soon',settings.lead?'Next '+plural(settings.lead,'day'):'Upcoming alerts off']];
      const title=filter?'No reminders in this group':mode==='mine'?'No open assignments':mode==='due'?'You’re all caught up':mode==='done'?'No completed tasks':mode==='snoozed'?'No snoozed reminders':'No open tasks';
      const detail=filter?'Select Reminders to see every active reminder.':mode==='mine'?'A teammate can assign a saved action to your Polish username.':mode==='snoozed'?'Snoozing pauses a reminder until tomorrow.':mode==='due'?'New reminders appear automatically as deadlines approach.':'Your saved actions and team assignments appear here.';
      panel.innerHTML=`<div class="reminder-view">
        <div class="reminder-head"><div><h2 tabindex="-1">Tasks &amp; reminders</h2>
          <p>${profile?'Tasks for @'+esc(profile.name):'Your saved actions'} · <time>${nice(current)}</time></p></div>
          <div><button class="secondary" data-refresh-tasks type="button">Refresh</button><button class="secondary" type="button" data-settings>${settingsIcon} Settings</button></div></div>
        <div class="deadline-stats">${stats.map(([kind,label])=>`<button type="button" class="metric ${kind}" data-filter="${kind}" aria-pressed="${filter===kind}"><span>${esc(label)}</span><b>${items.filter(t=>t.alert&&t.category===kind).length}</b></button>`).join('')}</div>
        <div class="reminder-tabs">${Object.entries(tabs).filter(([k])=>k!=='mine'||profile).map(([k,[name,test]])=>`<button type="button" data-range="${k}" aria-pressed="${mode===k&&!filter}">${name}<b>${items.filter(test).length}</b></button>`).join('')}</div>
        <div class="deadline-list">${visible.length?visible.map(card).join(''):`<div class="library-empty">${bell}<h3>${title}</h3><p>${detail}</p><button class="secondary" data-manage>Go to actions</button></div>`}</div>
        <p class="reminder-hint">${clock} Snooze pauses an alert until tomorrow. Calendar files are one-time copies for import, with a reminder at 9 AM on the due date${settings.lead?' and '+plural(settings.lead,'day')+' before':''}.</p></div>`;
    }
    async function saveProgress(a,progress,due,comment){
      await store.updateTask({id:a.id,version:a.version,progress,due,comment});
      await announce(progress==='done'?'Completed. The organizer’s action list is updated.':'Task updated for you and the organizer.');
    }
    function detail(t){
      if(!t.mine)return editTask(t.local);
      const a=t.grant;
      modal('Update my task',`<div class="member-task"><p>${esc(t.text)}</p>
        <small>Assigned by ${esc(a.organizer)} · Last updated by ${esc(a.actor)}</small></div>
        <div class="plan-grid"><label>Progress<select name="progress">
          ${Object.entries(statuses).map(([key,name])=>`<option value="${key}" ${a.progress===key?'selected':''}>${name}</option>`).join('')}
        </select></label><label>Due date<input type="date" name="due" value="${esc(a.due)}" min="1000-01-01" max="9999-12-31"></label></div>
        <label>Progress note<textarea name="comment" maxlength="500" rows="3" placeholder="Share a result, next step or blocker">${esc(a.comment)}</textarea></label>
        <p class="lib-hint">Changes update the organizer’s task and linked meetings. A new note replaces the previous one.</p>`,
        'Save update',data=>saveProgress(a,data.get('progress'),data.get('due'),data.get('comment')),'member-editor');
    }
    async function click(b){
      const data=b.dataset;
      if('settings' in data)return preferences();
      if('refreshTasks' in data)return refresh();
      if('manage' in data)return go('actions');
      if(data.range||data.filter){
        mode=data.range||'due';filter=data.filter&&filter!==data.filter?data.filter:'';
        render();panel.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});return;
      }
      const t=items.find(item=>item.key===(data.finish||data.detail||data.snooze||data.calendar));
      if(!t)return;
      if(data.detail)return detail(t);
      if(data.snooze){
        const updated=read();
        for(const [id,entry] of Object.entries(updated.snoozes))if(entry.date!==current)delete updated.snoozes[id];
        if(t.snoozed)delete updated.snoozes[t.key];else updated.snoozes[t.key]={date:current,due:t.due};
        if(!write(updated))return Kit.say('Allow browser storage to snooze tasks.');
        updateView();Kit.say(t.snoozed?'Reminder resumed.':'Snoozed until tomorrow. The due date is unchanged.');return;
      }
      if(data.calendar){
        Kit.download('polish-task-'+t.due+'.ics',calendar(t,settings.lead),'text/calendar;charset=utf-8');
        Kit.say('Import the calendar file for a one-time copy of this deadline.');return;
      }
      if(data.finish){
        b.disabled=true;
        try{
          if(t.mine)await saveProgress(t.grant,t.completed?'open':'done',t.due,t.grant.comment);
          else await editGroup(t.local.members,{...t.local,completed:t.completed?'':day()});
          panel.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
        }catch(e){b.disabled=false;Kit.say(e.message);await refresh();}
      }
    }
    return {sync,render,click,accessFields,accessPlan,statusText,
      mine:()=>items.filter(x=>x.mine&&!x.completed).length,
      showMine:()=>choose('mine'),due:()=>choose('due')};
  }
  return {install,bucket,schedule,calendar};
});
