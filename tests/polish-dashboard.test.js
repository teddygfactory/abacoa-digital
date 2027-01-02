const test=require('node:test'),assert=require('node:assert/strict');
const {summarize,example}=require('../assets/products/polish-dashboard.js');
const today='2026-12-31';
const entry=(key,due,completed='')=>({name:key,key,text:'Task '+key,due,completed});
test('Dashboard counts today through six days ahead and separates overdue and undated work',()=>{
  const {total,items,rows}=summarize([
    entry('B','2026-12-29',today),entry('B','2027-01-07'),entry('A','2027-01-06'),
    entry('A',''),entry('A',today),entry('C','2026-12-30')
  ],today);
  assert.deepEqual(total,{total:6,open:5,done:1,late:1,week:2,undated:1});
  assert.deepEqual(items.map(i=>i.kind),['late','week','week','later','undated','done']);
  assert.deepEqual(rows.map(r=>r.key),['A','C','B']);
  assert.equal(rows[2].done,1);
});
test('Example data stays separate from actual metrics, including empty libraries and anonymous voices',()=>{
  const examples=summarize(example(today),today);
  assert.equal(examples.total.total,20);assert.equal(examples.total.done,9);
  assert.equal(summarize([],today).total.total,0);
  const rows=['voice:meeting1','voice:meeting2'].map(k=>({...entry(k,''),name:'Speaker 1'}));
  assert.equal(summarize(rows,today).rows.length,2);
});
test('Public Polish has no recording service or cross-origin data connections',()=>{
  const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../polish.html'),'utf8');
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/polish-audio\.js|name="polish-local"/);
  assert.match(html,/polish-dashboard\.js/);
});
