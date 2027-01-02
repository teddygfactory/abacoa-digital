/* Pure projections of the review. No recording, transcript or login data in these models. */
(function(root, build){
  const api=build();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PolishFollowups=api;
})(this,()=>{
  'use strict';
  const line=v=>String(v??'').replace(/[\s\u0000-\u001f\u007f]+/gu,' ').trim();
  const date=iso=>iso?new Date(iso+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';
  const due=t=>t.due?'Due '+date(t.due):'No due date set';
  const reference=({title,time})=>[title,time].map(line).filter(Boolean).join(' · ');
  const quote=rows=>rows.filter(x=>x.text).map(x=>[x.manual?'Linked manually':'',x.speaker,x.time,'“'+line(x.text)+'”'].filter(Boolean).join(' · ')).join(' / ');
  function meeting(s) {
    const meta=s.result.library;
    const title=line(meta?.title||(s.sample?'Weekly crew meeting':'Meeting recap'));
    const tasks=new Map(s.actions.map(t=>[t.index,t]));
    const items=s.summary.map(item=>{
      const note=s.result.notes[item.n], action=tasks.get(item.n);
      const kind=action?'Action':note?.kind||'Note';
      const refs=[{time:action?.time||item.sources.find(x=>x.time)?.time||'',quote:action?.quote||quote(item.sources)}];
      return {kind,text:line(item.text),check:!!item.check,owner:line(action?.owner),
        due:note?.plan?.due||'',completed:note?.plan?.completed||'',refs};
    });
    return {title,date:meta?.date||'',items};
  }
  function tracker(groups,filter) {
    const items=groups.map(group=>{
      const sources=group.members.filter(m=>filter==='*'||m.card.id===filter);
      if(!sources.length)return null;
      const refs=sources.map(({card,task})=>({title:line(card.title)+' · '+date(card.date),time:task.time,quote:task.quote}));
      return {kind:'Action',text:line(sources[0].task.text),check:sources.some(m=>m.task.check),
        owner:line(group.owner),due:group.due,completed:group.completed,refs};
    }).filter(Boolean);
    return {title:'Team action items',items,tracker:true};
  }
  function reason(t) {
    if(t.kind!=='Action')return 'Note';
    if(t.completed)return 'Completed';
    if(t.check)return 'Needs review';
    if(!t.owner||/^(?:speaker\s*\d+|unassigned|unclear|unknown|team|everyone|we|tbd|n\/a)$/i.test(t.owner))return 'Needs owner';
    return '';
  }
  function sections(items) {
    return [['Meeting notes',items.filter(t=>t.kind!=='Action')],['Action items',items.filter(t=>t.kind==='Action')]].filter(([,rows])=>rows.length);
  }
  function tag(t){
    if(t.kind!=='Action')return t.kind==='Note'?'':t.kind;
    return [t.owner||'Unassigned',t.completed?'Completed '+date(t.completed):'Open',due(t)].join(' · ');
  }
  function recap(model,items,quotes) {
    const text=[[line(model.title),date(model.date)].filter(Boolean).join(' · ')];
    for(const [name,rows] of sections(items)){
      text.push('',name.toUpperCase());
      for(const row of rows){
        text.push('',(row.check?'[check] ':'')+line(row.text));
        if(tag(row))text.push(tag(row));
        for(const ref of row.refs){
          if(quotes&&ref.quote)text.push([ref.title,line(ref.quote)].filter(Boolean).join(' · '));
          else if(reference(ref))text.push(reference(ref));
        }
      }
    }
    return text.join('\n');
  }
  function drafts(model,items){
    const owners=new Map();
    for(const row of items){
      if(reason(row))continue;
      const key=line(row.owner).toLowerCase();
      if(!owners.has(key))owners.set(key,{name:line(row.owner),tasks:[]});
      owners.get(key).tasks.push(row);
    }
    return [...owners.entries()].map(([key,{name,tasks}])=>{
      tasks.sort((a,b)=>(a.due||'z').localeCompare(b.due||'z'));
      const title=line(model.title);
      const subject=model.tracker?'Your open action items':'Follow-up · '+title;
      const intro=model.tracker?'Here are your open tasks from our meetings.':
        'Here are your open tasks from '+(title==='Meeting recap'?'our meeting':title)+(model.date?' on '+date(model.date):'')+'.';
      const details=tasks.map((t,i)=>{
        const ref=reference(t.refs[0]);
        return (i+1)+'. '+line(t.text)+'\n   '+due(t)+(ref?(model.tracker?'\n   From ':' · Discussed at ')+ref:'');
      });
      const closing=tasks.some(t=>!t.due)?'Could you suggest a date for anything without a deadline and flag any corrections?':
        'Please let me know if any of these assignments or dates need to change.';
      return {key,name,tasks,to:'',subject,body:['Hi '+name+',',intro,...details,closing,'Thanks!'].join('\n\n')};
    });
  }
  // Accept a single mailbox. Display names and extra recipients belong in the user's mail app.
  function address(value) {
    const v=value.trim();
    if(v && (v.length>254||v.includes('..')||!(/^[a-z0-9_+-][a-z0-9._+-]*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(v))))
      throw Error('Enter one email address or leave it blank.');
    return v;
  }
  const crlf=s=>s.replace(/\r\n|\r|\n/g,'\r\n');
  function mailto(d){
    const to=address(d.to);
    const link='mailto:'+to+'?subject='+encodeURIComponent(line(d.subject))+'&body='+encodeURIComponent(crlf(d.body));
    if(link.length>1900)throw Error('For a draft this long, use Save .eml or Copy draft to keep the full message.');
    return link;
  }
  const bytes=s=>new TextEncoder().encode(s);
  function base64(s){
    const data=bytes(s),parts=[];
    for(let i=0;i<data.length;i+=8192)parts.push(String.fromCharCode(...data.subarray(i,i+8192)));
    return btoa(parts.join(''));
  }
  function eml(d){
    const to=address(d.to),words=[];
    let part='';
    for(const ch of line(d.subject)){
      if(bytes(part+ch).length>39){words.push(part);part='';}
      part+=ch;
    }
    words.push(part);
    const subject=words.map(w=>'=?UTF-8?B?'+base64(w)+'?=').join('\r\n ');
    const encoded=base64(crlf(d.body)).match(/.{1,76}/g)||[];
    return ['X-Unsent: 1',...(to?['To: '+to]:[]),'Subject: '+subject,'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',...encoded,''].join('\r\n');
  }
  return {meeting,tracker,reason,sections,tag,recap,drafts,mailto,eml,date,reference};
});
