// Fully intercepted public page. No deployment or live user data required.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='http://127.0.0.1:41027',root=path.resolve(__dirname,'../..');
const engine=process.env.POLISH_BROWSER||'chromium',proof=process.env.POLISH_FICTIONAL_RESULTS;
(async()=>{
  const browser=await require('playwright')[engine].launch();
  try{
    const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
    p.setDefaultTimeout(6000);
    const errors=[],requests=[];
    p.on('pageerror',e=>{console.log(e.message);errors.push(e.message);});
    await p.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.hostname.startsWith('fonts.'))return r.abort();
      if(url.origin!==origin||r.request().method()!=='GET'){requests.push(url.pathname);return r.abort();}
      if(!url.pathname.startsWith('/assets/')&&url.pathname!=='/polish'){requests.push(url.pathname);return r.abort();}
      return r.fulfill({path:path.join(root,url.pathname==='/polish'?'polish.html':url.pathname)});
    });
    async function capture(label){
      if(!proof)return;
      if(process.env.POLISH_AXE){
        await p.evaluate(fs.readFileSync(require.resolve('axe-core'),'utf8'));
        const issues=await p.evaluate(async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes[0].target]));
        console.log('Accessibility',label,issues);
      }
      for(const width of [1440,1050,768,390,320]){
        await p.setViewportSize({width,height:width===1440?960:844});
        if([1440,390].includes(width))await p.screenshot({path:path.join(proof,label+'-'+width+'.png')});
        const over=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('.workspace-head,.library-nav,.dash,.dash-grid,.dash-person,.dash-task,.dash-box,.dash-stat,.dash-head,.bar,.tools')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.className||e.tagName));
        assert.deepEqual(over,[],label+' overflow '+width+' '+over);
      }
      await p.setViewportSize({width:1440,height:960});
    }
    await p.goto(origin+'/polish#team');await p.waitForSelector('.dash-person');
    await capture('team');
    assert.equal(await p.innerText('.dash-stat.open strong'),'11');
    assert.equal(await p.innerText('.dash-stat.done strong'),'45%');
    await p.click('.dash-stat.late');assert.equal(await p.locator('.dash-task').count(),2);
    await p.click('[data-person="0"]');assert.equal(await p.locator('.dash-task').count(),1);
    await p.click('[data-empty]');assert.equal(await p.locator('.dash-task').count(),0);
    assert.deepEqual(await p.evaluate(()=>PolishArchive.list()),[]);
    console.log('PASS Fictional example, filters and empty state without seeding the saved library');
    await p.click('[data-page=workspace]');await p.waitForSelector('#tryFriday');await capture('review');
    await p.click('#import');await p.fill('#notes','Call the county about the permit.');
    await p.fill('textarea#script','[00:04] Priya: I will call the county about the permit.\n[00:22] Luis: We need a date.');
    await p.click('[data-act=check]');await p.click('.current-note [data-act=plan]');
    await p.fill('[name=owner]','Priya');await p.fill('[name=due]','2026-01-01');
    const save=async()=>{await p.click('dialog[open] [type=submit]');await p.waitForSelector('dialog[open]',{state:'hidden'});};
    await save();await p.click('#saveMeeting');await p.fill('[name=title]','Site review');await save();
    await p.click('[data-page=team]');await p.waitForSelector('.dash-task');
    assert.doesNotMatch(await p.innerText('.dash'),/Example team|Shah|fictional/i);
    assert.equal(await p.innerText('.dash-stat.open strong'),'1');
    await p.click('button.dash-task');await p.check('[name=done]');await save();await p.reload();
    await p.waitForSelector('.dash-person');assert.equal(await p.innerText('.dash-stat.done strong'),'100%');
    await p.click('.dash-stat.done');await p.click('.dash-task');await p.click('[data-ref]');
    await p.waitForSelector('#saveMeeting.saved');assert.match(await p.innerText('.plan-link'),/Done/);
    await p.click('#shareMeeting');await p.waitForSelector('.team-dialog[open]');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS '+engine+' public save, reload, completion, source review and sharing without uploads or account requests');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
