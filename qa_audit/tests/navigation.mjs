import assert from 'node:assert/strict';
import vm from 'node:vm';
import {read,json} from '../sync.mjs';

const server=read().session.server;
assert.equal(server.status,'READY');
const response=await fetch(server.btc);
assert.equal(response.status,200);
const html=await response.text();
assert.match(html,/data-local-publisher data-qa-local/);
const script=html.split('<script>')[1].split('</script>')[0];
const startup="if(viewer){$('toolbar').remove();$('nav').remove();renderLive();void refreshLive();}else{render();startLiveSync();}";
assert(script.includes(startup));
const fixtureScript=script.replace(startup,`globalThis.fixture={
 Engine:E, renderNavigation, selectEvent, selectNavigation, current:()=>({eventId,page,state:s(),cfg,roster}), setPage:id=>{page=id;}
};`);
const storage=new Map();
function boot(){
  const nav={innerHTML:'',scrollLeft:123,contains:()=>false};
  const context={localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
    document:{getElementById:id=>id==='nav'?nav:null,documentElement:{hasAttribute:()=>false},addEventListener(){}},
    window:{addEventListener(){}}};
  vm.runInNewContext(fixtureScript,context);
  return {nav,app:context.fixture};
}
let {app}=boot();
const dataKeys=[];
for(const [mode,score] of [['nam','21-11'],['mixed','21-12'],['nữ','21-13']]){
  const E=app.Engine,c={...E.D,n:4,mode,courtIds:[40+dataKeys.length,71,81]};
  const roster=E.sample(c).split('\n').map((row,i)=>row.split('|').map((field,j)=>j?field.trim():mode+' QA '+i));
  const state=E.create(c,roster,true);
  E.result(state,state.matches[0].id,0,score);
  const key='badminton_v10_real_'+mode;
  storage.set(key,JSON.stringify({state,undo:null}));
  dataKeys.push(key);
}
const saved=dataKeys.map(key=>storage.get(key));
let page=boot();
page.app.setPage('graph');
const seen=[];
const clicks=[];
function assertHighlight(action){
 page.app.renderNavigation();
 const active=[...page.nav.innerHTML.matchAll(/<button[^>]*\bdata-nav-active\b[^>]*>/g)].map(match=>match[0]);
 assert.equal(active.length,1,page.nav.innerHTML);
 assert(active[0].includes('data-a="'+action+'"'),active[0]);
 clicks.push(action);
}
for(const [event,result] of [['nam','21-11'],['mixed','21-12'],['nữ','21-13']]){
  page.app.selectEvent(event);
  page.app.selectNavigation('event:'+event);
  assertHighlight('event:'+event);
  assert.equal((page.nav.innerHTML.match(/aria-pressed="true"/g)??[]).length,1);
  assert.match(page.nav.innerHTML,new RegExp('data-a="event:'+event+'"[^>]+aria-pressed="true"'));
  assert.equal((page.nav.innerHTML.match(/aria-current="page"/g)??[]).length,1);
  assert.match(page.nav.innerHTML,/data-a="page:graph" aria-current="page"/);
  const {state,cfg,roster}=page.app.current();
  assert(state.players.every(player=>player.name.startsWith(event+' QA ')));
  assert(roster.every(row=>row[0].startsWith(event+' QA ')));
  assert.equal(state.players.reduce((points,player)=>points+player.totalWins,0),2);
  assert.equal(state.matches[0].score,result);
  assert.equal(cfg.courtIds[0],40+seen.length);
  seen.push({event,score:result,court:cfg.courtIds[0]});
}
for(const id of ['run','overview','graph','setup','lab','export','courts']){
 page.app.setPage(id);
 page.app.selectNavigation('page:'+id);
 assertHighlight('page:'+id);
 assert.equal(page.app.current().eventId,'nữ');
 assert.equal(page.app.current().state.matches[0].score,'21-13');
}
assert.equal(new Set(clicks).size,10);
assert.match(page.nav.innerHTML,/data-a="event:nữ"[^>]+aria-pressed="true"/);
page=boot();
page.app.renderNavigation();
assert.equal(page.app.current().eventId,'nữ');
assert.equal(page.app.current().page,'courts');
assert.match(page.nav.innerHTML,/data-a="page:courts" aria-current="page" data-nav-active/);
assert.deepEqual(dataKeys.map(key=>storage.get(key)),saved);
storage.set('vq-badminton-page','unknown');
assert.equal(boot().app.current().page,'run');
console.log(json({source:server.hashes,url:server.btc,fixture:'main.py HTTP + JS UI state in VM; no browser rendering',seen,clicks,restored:{event:'nữ',page:'courts'},savedStateUnchanged:true}));
