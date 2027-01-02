const test=require('node:test');
const assert=require('node:assert/strict');
const {bucket,schedule,calendar}=require('../assets/products/polish-reminders');
const today='2026-12-31';
const prefs={lead:3,snoozes:{}};
const task=(group,due,completed='')=>({group,due,completed,text:'Confirm '+group});

test('reminders use inclusive calendar days across New Year and daylight saving',()=>{
  for(const [due,expected] of [['2026-12-29','late'],[today,'today'],['2027-01-01','soon'],
    ['2027-01-03','soon'],['2027-01-04','later'],['','undated']]){
    assert.equal(bucket({due},today,3),expected);
  }
  assert.equal(bucket({due:'2027-01-01'},today,0),'later');
  assert.equal(bucket({due:'2027-01-07'},today,7),'soon');
  assert.equal(bucket({due:'2027-03-15'},'2027-03-13',2),'soon');
  assert.equal(bucket({due:'2027-11-08'},'2027-11-06',2),'soon');
});
test('self assignments count once, other assignments appear only in their respective views',()=>{
  const grants=[
    {id:'a',mine:1,group:'self'},
    {id:'b',mine:0,group:'delegated'},
    {id:'c',mine:1,group:null,due:'2027-01-02',text:'External task'},
    {id:'hidden',mine:0,group:null}
  ];
  const result=schedule([task('delegated',today),task('self','2026-12-25')],grants,today,prefs);
  assert.deepEqual(result.map(t=>t.key),['self','delegated','c']);
  assert.deepEqual(result.filter(t=>t.mine).map(t=>t.key),['self','c']);
  assert.ok(result.every(t=>t.alert));
});
test('snooze lasts through today only and only for the original deadline',()=>{
  const settings={lead:3,snoozes:{a:{date:today,due:today}}};
  const view=(now,due)=>schedule([task('a',due)],[],now,settings)[0];
  assert.equal(view(today,today).snoozed,true);
  assert.equal(view(today,today).alert,false);
  assert.equal(view('2027-01-01',today).alert,true);
  assert.equal(view(today,'2027-01-02').alert,true);
});
test('completed, undated and later work remains available without generating alerts',()=>{
  const items=schedule([task('done','2026-12-01',today),task('no date',''),task('later','2027-01-05')],[],today,prefs);
  assert.deepEqual(items.map(t=>t.category),['later','undated','done']);
  assert.equal(items.some(t=>t.alert),false);
});
test('a calendar file contains just the chosen task, folded safely with local 9 AM alarms',()=>{
  const item={key:'task1',text:'Follow up, review; \\ '+('📝é'.repeat(36))+'\r\nBEGIN:VEVENT',
    due:'2027-01-02',owner:'Private name',quote:'Private material'};
  const file=calendar(item,3,new Date('2026-12-31T17:30:05Z'));
  const lines=file.split('\r\n');
  assert.equal(lines.at(-1),'');
  assert.ok(lines.every(l=>Buffer.byteLength(l)<=75));
  assert.equal(lines.filter(l=>l==='BEGIN:VEVENT').length,1);
  assert.deepEqual(lines.filter(l=>l.startsWith('TRIGGER:')),['TRIGGER:-P3D','TRIGGER:PT0S']);
  assert.ok(lines.includes('DTSTART:20270102T090000'));
  assert.ok(lines.includes('DTSTAMP:20261231T173005Z'));
  assert.doesNotMatch(file,/Private/);
  assert.ok(file.replaceAll('\r\n ','').includes('SUMMARY:Follow up\\, review\\; \\\\ '+('📝é'.repeat(36))+'\\nBEGIN:VEVENT'));
  assert.deepEqual(calendar(item,0).split('\r\n').filter(l=>l.startsWith('TRIGGER:')),['TRIGGER:PT0S']);
});
