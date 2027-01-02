const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../assets/products/polish-followups');
const item=changes=>({text:'Confirm the budget.',kind:'Action',owner:'Priya',due:'2027-02-14',refs:[{time:'00:12',quote:'Dana · 00:12 · “Original source”'}],...changes});
const model={title:'Production planning',date:'2027-01-20'};
test('Draft only selected, named, open assignments with no review warning',()=>{
  const rows=[item({text:'Cover the booth.',due:''}),item({owner:'PRIYA'}),item({owner:'José',text:'Check the signs.'}),
    item({completed:'2026-12-30'}),item({kind:'Reconsidered'}),item({check:true}),item({kind:'Decision'}),
    ...['','Unassigned','Speaker 12','Unclear','Everyone','TBD','Team'].map(owner=>item({owner}))];
  const drafts=F.drafts(model,rows);
  assert.equal(drafts.length,2);
  assert.equal(drafts[0].tasks.length,2);
  assert.match(drafts[0].body,/Confirm the budget[\s\S]*Feb 14, 2027[\s\S]*Cover the booth[\s\S]*No due date set/);
  assert.doesNotMatch(drafts[0].body,/Check the signs|José|Original source/);
  assert.match(drafts[1].body,/Hi José,/);
  assert.doesNotMatch(drafts[1].body,/Priya|budget|booth/);
  assert.equal(drafts[0].to,'');
});
test('Linked tasks appear once, with only the filtered meeting in a scoped recap',()=>{
  const member=(id,text)=>({card:{id,title:id,date:'2026-12-31'},task:{text,time:'00:03',quote:'Quote '+id}});
  const group={...item(),members:[member('B','Latest statement'),member('A','Earlier task')]};
  const all=F.tracker([group],'*'),one=F.tracker([group],'A');
  assert.equal(F.drafts(all,all.items)[0].tasks.length,1);
  assert.match(F.recap(all,all.items,true),/Quote B[\s\S]*Quote A/);
  assert.doesNotMatch(F.recap(one,one.items,true),/Quote B|Latest statement/);
  assert.match(F.drafts(one,one.items)[0].body,/Earlier task/);
});
test('Recap includes warnings and selected sources only, with original timestamp when quotes are off',()=>{
  const a=item({check:true});
  assert.match(F.recap(model,[a],true),/\[check\][\s\S]*Original source/);
  assert.match(F.recap(model,[a],false),/00:12/);
  assert.doesNotMatch(F.recap(model,[a],false),/Original source/);
  assert.equal(F.drafts(model,[a]).length,0);
});
test('Draft export preserves UTF-8, folds long subject lines and keeps line breaks out of headers',()=>{
  const draft={subject:'Next steps · 東京 🌇 '.repeat(8)+'\r\nCc: private',to:'a+test@example.invalid',body:'Olá! 🎨\nPlan & budget? #1'};
  const raw=F.eml(draft);
  assert.doesNotMatch(raw,/\r\nCc:/i);
  const words=[...raw.matchAll(/=\?UTF-8\?B\?(.+?)\?=/g)];
  assert.ok(words.length>1);
  assert.equal(words.map(m=>Buffer.from(m[1],'base64').toString()).join(''),draft.subject.replace(/\s+/g,' '));
  assert.equal(Buffer.from(raw.split('\r\n\r\n')[1],'base64').toString(),draft.body.replace('\n','\r\n'));
  const url=new URL(F.mailto(draft));assert.equal(url.searchParams.get('body'),'Olá! 🎨\r\nPlan & budget? #1');
  assert.equal(url.searchParams.size,2);
  assert.throws(()=>F.mailto({...draft,body:'z'.repeat(2100)}),/Save .eml/);
});
test('Mail handoff accepts one explicit address or a blank recipient',()=>{
  for(const to of ['one@example.org,two@example.org','one@example.org\nBcc:two@example.org','one@example.org?cc=other','name%0a@example.org']){
    const draft={to,subject:'Hello',body:'Hi'};
    assert.throws(()=>F.mailto(draft),/one email address/);assert.throws(()=>F.eml(draft),/one email address/);
  }
  assert.doesNotMatch(F.eml({to:'',subject:'Hello',body:'Hi'}),/\r\nTo:/);
});
