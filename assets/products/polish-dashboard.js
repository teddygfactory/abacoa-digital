/* Only saved meetings visible to this library enter the team view. */
(function(root,build){
  const api=build();
  if(typeof module==='object' && module.exports)module.exports=api;
  else root.PolishDashboard=api;
})(this,()=>{
  'use strict';
  const rate=r=>r.total?Math.round(100*r.done/r.total):null;
  const blank=()=>({total:0,open:0,done:0,late:0,week:0,undated:0});
  const days=(due,today)=>(Date.parse(due)-Date.parse(today))/86400000;
  function summarize(entries,today){
    const total=blank(),people=new Map(),items=[];
    for(const t of entries){
      if(!people.has(t.key))people.set(t.key,{...blank(),key:t.key,name:t.name});
      const left=t.due?days(t.due,today):Infinity;
      const kind=t.completed?'done':!t.due?'undated':left<0?'late':left<7?'week':'later';
      for(const row of [total,people.get(t.key)]){
        row.total++;
        if(kind==='done')row.done++;
        else {row.open++;if(kind!=='later')row[kind]++;}
      }
      items.push({...t,kind,left});
    }
    const rows=[...people.values()].sort((a,b)=>b.open-a.open||b.late-a.late||a.name.localeCompare(b.name));
    items.sort((a,b)=>Number(!!a.completed)-Number(!!b.completed)||
      (a.completed?b.completed.localeCompare(a.completed):a.left-b.left)||a.text.localeCompare(b.text));
    return {total,rows,items};
  }
  function example(today){
    const offset=d=>new Date(Date.parse(today)+d*86400000).toISOString().slice(0,10);
    const meetings=['Monday planning','Harbor Point review','Site handoff'];
    return [
      ['Priya Shah',-3,1,'Confirm the permit with the county'],
      ['Luis Rivera',-1,2,'Send the updated crew schedule'],
      ['Dana Ellis',0,0,'Call the client about access'],
      ['Priya Shah',1,1,'Review the revised supplier quote'],
      ['Maya Chen',2,0,'Share the new site plan'],
      ['Luis Rivera',4,2,'Reserve the lift for installation'],
      ['Priya Shah',6,2,'Schedule the final walkthrough'],
      ['Dana Ellis',8,0,'Prepare the monthly report'],
      ['Priya Shah',12,0,'Compare two delivery options'],
      ['Luis Rivera',null,1,'Collect photos from the site'],
      ['Unassigned',null,1,'Book a backup delivery slot'],
      ['Priya Shah',-2,0,'Check the materials list',true],
      ['Priya Shah',-3,2,'Approve the gate dimensions',true],
      ['Luis Rivera',-1,1,'Measure the driveway',true],
      ['Dana Ellis',-2,0,'Confirm the delivery window',true],
      ['Dana Ellis',-4,1,'Check site access',true],
      ['Dana Ellis',-2,1,'Update the project brief',true],
      ['Maya Chen',-3,2,'Send the safety checklist',true],
      ['Maya Chen',-1,0,'File the signed estimate',true],
      ['Maya Chen',0,2,'Order the new signs',true]
    ].map(([name,d,m,text,done])=>({name,key:name,text,title:meetings[m],
      due:d===null?'':offset(d),completed:done?offset(d):''}));
  }
  function install({panel,editTask,ownerKey,ownerLabel,render,refresh,go}){
    const {esc,plural}=Kit;
    let selected=null,filter='open',exampleOff=false,report,limit=10;
    const date=s=>new Date(s+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    const ranges={open:'Open tasks',late:'Overdue',week:'Next 7 days',done:'Completed',undated:'No due date',all:'All tasks'};
    const show=(item,f)=>f==='all'||(f==='open'?!item.completed:item.kind===f);
    const percent=r=>r.total?rate(r)+'%':'—';
    function task(t,i){
      const when=t.completed?'Done '+date(t.completed):!t.due?'No due date':t.left===0?'Due today':
        t.left===1?'Due tomorrow':t.left<0?plural(-t.left,'day')+' overdue':date(t.due);
      const content=`<span class="dash-task-title">${esc(t.text)}</span>
        <span class="dash-task-meta">${esc(t.name)} · ${esc(t.title)}${t.linked?' +'+t.linked+' linked':''}</span>
        <span class="dash-tags"><span class="dash-date ${t.kind}" title="${t.due?date(t.due):''}">${when}</span>
        ${t.check?'<span>Review source</span>':''}${t.status?'<span>'+t.status+'</span>':''}</span>`;
      return t.original?`<button class="dash-task" data-entry="${i}">${content}</button>`:`<div class="dash-task">${content}</div>`;
    }
    function draw(groups,cards,today,problem){
      const sample=!problem&&!cards.length&&!exampleOff;
      const grants=new Map((PolishAccounts.store.assignments||[]).filter(a=>a.group).map(a=>[a.group,a]));
      const entries=sample?example(today):groups.map(t=>{
        const grant=grants.get(t.group),name=grant?.assignee||ownerLabel(t);
        const status=grant?.progress==='blocked'?'Blocked':grant?.progress==='working'?'In progress':'';
        return {original:t,name,key:grant?'name:'+name.toLowerCase():ownerKey(t),status,
          text:t.text,due:t.due,completed:t.completed,title:t.members[0].card.title,
          linked:t.members.length-1,check:t.members.some(m=>m.task.check)};
      });
      report=summarize(entries,today);
      const {total,rows,items}=report;
      const person=rows.find(r=>r.key===selected);
      if(!person)selected=null;
      const scope=person||total,visible=items.filter(t=>(!person||t.key===selected)&&show(t,filter));
      const max=Math.max(1,rows[0]?.open||0);
      const counts=[['open','Open tasks',scope.open,scope.undated+' without a date'],
        ['late','Overdue',scope.late,'Before today'],['week','Next 7 days',scope.week,'Including today'],
        ['done','Completion',percent(scope),scope.done+' of '+scope.total+' tasks']];
      const summary=sample?'Example team · 3 fictional meetings':plural(cards.length,'saved meeting')+' · '+plural(total.total,'unique task');
      const meters=counts.map(([k,title,n,hint])=>`<button class="dash-stat ${k}" data-scope="${k}" aria-pressed="${filter===k}">
        <span>${title}</span><strong>${n}</strong><small>${hint}</small></button>`).join('');
      const owners=rows.map((r,i)=>{
        const initials=r.name==='Unassigned'?'?':r.name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase();
        const segment=(n,cl)=>`<i class="${cl}" style="width:${100*n/max}%"></i>`;
        return `<button class="dash-person" data-person="${i}" aria-pressed="${r.key===selected}">
          <span class="dash-id"><span class="dash-face c${i%4}" aria-hidden="true">${esc(initials)}</span><strong>${esc(r.name)}</strong></span>
          <span class="dash-load"><span class="dash-track" aria-hidden="true">${segment(r.late,'late')}${segment(r.week,'week')}${segment(r.open-r.week-r.late,'later')}</span>
          <span>${r.open} open · ${r.late} overdue · ${r.week} soon</span></span>
          <span class="dash-rate"><strong>${percent(r)}</strong><small>${r.done}/${r.total} done</small></span></button>`;
      }).join('');
      panel.innerHTML=`<section class="dash" aria-label="Team dashboard">
        <div class="dash-head"><div><h2 tabindex="-1">Team dashboard</h2>
          <p>${esc(summary)} · ${date(today)}</p></div>
          <div>${sample?'<button data-empty class="secondary">Hide example</button>':'<button data-reload class="secondary">Refresh</button>'}
          <button data-go="${sample?'workspace':'actions'}" class="btn">${sample?'Review a meeting':'Manage actions'} →</button></div></div>
        ${problem?'<p role="alert">'+esc(problem)+'</p>':''}
        ${person?`<button class="dash-clear" data-everyone>${esc(person.name)} · Show everyone ×</button>`:''}
        <div class="dash-stats">${meters}</div>
        ${rows.length?`<div class="dash-grid">
          <section class="dash-box"><div class="dash-heading"><h3>Workload</h3><span>Most open first</span></div>
            <div class="dash-key"><span class="late">Overdue</span><span class="week">Next 7 days</span><span class="later">Later or undated</span></div>
            ${owners}
            <p class="dash-foot">Select a row to filter by owner. Completion counts finished tasks out of all tasks. Linked actions count once.</p>
          </section>
          <section class="dash-box dash-list"><div class="dash-heading"><h3 aria-live="polite">${ranges[filter]} <span>${visible.length}</span></h3>
            <button data-scope="all">Show all</button></div>
            ${scope.undated?`<button data-scope="undated" class="dash-missing">${plural(scope.undated,'task')} without a due date →</button>`:''}
            ${visible.slice(0,limit).map(t=>task(t,items.indexOf(t))).join('')||'<p class="dash-foot">No matching tasks.</p>'}
            ${limit<visible.length?'<button class="dash-more" data-more>Show more ↓</button>':''}
          </section>
        </div>`:`<div class="library-empty"><h3>No saved tasks yet</h3><p>Track an action in a review, then save the meeting to see it here.</p>
          <button data-go="workspace" class="btn">Open workspace</button>
          ${!cards.length?'<button data-example>Show example team</button>':''}</div>`}
      </section>`;
    }
    function click(b){
      const d=b.dataset;
      if(d.go)return go(d.go);
      if('reload' in d)return refresh();
      if('entry' in d)return editTask(report.items[+d.entry].original);
      if('more' in d)limit+=10;
      else {
        limit=10;
        if('example' in d||'empty' in d){exampleOff='empty' in d;selected=null;filter='open';}
        if(d.scope)filter=d.scope;
        if('everyone' in d){selected=null;filter='open';}
        if('person' in d){
          const r=report.rows[+d.person];
          selected=selected===r.key?null:r.key;
          if(selected&&!r.open)filter='done';
          else if(!selected||!r[filter])filter='open';
        }
      }
      render();
      const target=panel.querySelector('.dash-list .dash-heading h3')||panel.querySelector('h2');
      target.tabIndex=-1;target.focus({preventScroll:true});
      if(matchMedia('(max-width:900px)').matches)target.scrollIntoView({block:'start'});
    }
    return {render:draw,click};
  }
  return {install,summarize,example};
});
