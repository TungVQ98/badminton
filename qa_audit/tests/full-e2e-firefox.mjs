import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {dir,json,read,save} from '../sync.mjs';
import {bootstrapServer} from '../scripts/server.mjs';

const kind=process.argv[2]??'full';
assert(['repro','full','interleaved','verify'].includes(kind));
const id='full-e2e-'+kind+'-'+Date.now();
const runtime=path.join(dir,'runtime',id);
const screenshotDir=path.join(dir,'screenshots',id);
fs.mkdirSync(runtime,{recursive:true});
fs.mkdirSync(screenshotDir,{recursive:true});
const trace='traces/'+id+'.jsonl';
const append=(step,detail)=>fs.appendFileSync(path.join(dir,trace),JSON.stringify({at:new Date().toISOString(),step,...detail})+'\n');
const data=read();
data.session={...data.session,id,startedAt:new Date().toISOString(),updatedAt:new Date().toISOString(),phase:'FULL E2E QA Firefox',resumeTestCase:'QA-24-01',fullE2E:{kind,trace,checkpoint:'Starting'}};
save(data);

const server=kind==='verify'?data.session.server:await bootstrapServer({fresh:true});
assert.equal(server.mode,'qa-local');
assert.notEqual(server.port,8765);
append('server',{origin:server.origin,hashes:server.hashes,database:server.database});
data.session.server={status:'READY',...server};
save(data);
const driverLog=fs.openSync(path.join(runtime,'geckodriver.log'),'a');
const port=kind==='repro'?43763:kind==='full'?43764:kind==='verify'?43766:43765;
const endpoint='http://127.0.0.1:'+port;
const driver=spawn(path.join(dir,'runtime','geckodriver','geckodriver.exe'),['--host','127.0.0.1','--port',String(port)],
  {stdio:['ignore',driverLog,driverLog],windowsHide:true});
fs.closeSync(driverLog);
const connectionError=new Promise((_,reject)=>driver.once('error',reject));
const firefox='C:/Program Files/Mozilla Firefox/firefox.exe';
assert(fs.existsSync(firefox));
delete process.env.MOZ_HEADLESS;
async function http(method,route,body) {
  const r=await fetch(endpoint+route,{method,headers:{'content-type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(55000)});
  const result=await r.json();
  if(!r.ok)throw Error(route+' '+JSON.stringify(result.value));
  return result.value;
}
async function wait(fn,message){
  let last;
  for(let i=0;i<35;i++){
    try{const value=await fn();if(value)return value;}catch(e){last=e;}
    await delay(150);
  }
  throw Error(message+(last?' '+last.message:''));
}
let session,btc,viewer,current,restarted,qaChild;
const call=(method,route,body)=>http(method,'/session/'+session+route,body);
const execute=(script,...args)=>call('POST','/execute/sync',{script,args});
const elements=selector=>call('POST','/elements',{using:'css selector',value:selector});
const elementId=element=>element['element-6066-11e4-a52e-4f735466cecf'];
const element=async selector=>elementId((await elements(selector))[0]??(()=>{throw Error('Missing '+selector)})());
const click=async selector=>call('POST','/element/'+await element(selector)+'/click',{});
const visible=async selector=>(await elements(selector)).length>0;
const goto=url=>call('POST','/url',{url});
async function tab(handle){
 if(current!==handle){await call('POST','/window',{handle});current=handle;}
}
async function picture(label){
 const png=await call('GET','/screenshot');
 const name=label.replace(/[^\p{L}\d_.-]/gu,'-')+'.png';
 fs.writeFileSync(path.join(screenshotDir,name),Buffer.from(png,'base64'));
 return 'screenshots/'+id+'/'+name;
}
const state=mode=>execute("return JSON.parse(localStorage.getItem('badminton_v10_real_'+arguments[0]))?.state??null",mode);
const snapshotRead=async()=>{
 const r=await fetch(server.origin+'/api/live',{signal:AbortSignal.timeout(3000)});
 assert.equal(r.status,200);
 return r.json();
};
async function published(mode,s){
 return wait(async()=>{
  const body=await snapshotRead();
  const event=body?.events?.[mode];
  return event?.matches.length===s.matches.length&&
    s.matches.every((m,i)=>m.score===event.matches[i].score&&m.winner===event.matches[i].winner)&&body;
 },'Viewer API mismatch '+mode);
}
async function checkpoint(label,mode){
 await tab(btc);
 const s=await state(mode);
 const body=s?await published(mode,s):null;
 const db=new DatabaseSync(server.database,{readOnly:true});
 const row=db.prepare('SELECT revision,body,sent FROM snapshot WHERE id=1').get();
 db.close();
 if(body)assert.deepEqual(JSON.parse(Buffer.from(row.body).toString()),body);
 const screenshot=await picture(label);
 const status=await execute("return document.getElementById('status').textContent");
 const network=await execute("return performance.getEntriesByType('resource').filter(e=>e.name.includes('/admin/sync')).slice(-8).map(e=>({url:e.name,status:e.responseStatus,duration:e.duration}))");
 const summary=s&&{phase:s.phase,round:s.rounds.at(-1).index,total:s.matches.length,
   scored:s.matches.filter(m=>m.winner!==null).map(({id,score,winner})=>({id,score,winner})),
   points:s.players.map(({playerId,totalWins})=>({playerId,totalWins})),draws:s.draws.length,podium:s.podium,
   maxMatches:Math.max(...s.players.map(p=>p.totalMatches))};
 append('checkpoint',{label,mode,status,summary,screenshot,network,sqliteRevision:row?.revision??null});
 data.session.fullE2E.checkpoint=label;
 data.session.updatedAt=new Date().toISOString();
 save(data);
 return summary;
}
const events=['nam','mixed','nữ'];
const eventSelector=(mode,role='event')=>'[data-a="'+role+':'+mode+'"]';
const page=id=>'#nav [data-a="page:'+id+'"]';
async function dismissLottery(){
 if(await visible('#draw-lottery[open]')){
  await click('#lottery-all');
  await click('#draw-lottery form button');
 }
}
async function alertAccept(){
 await call('GET','/alert/text');
 await call('POST','/alert/accept',{});
}
async function setup(mode){
 await tab(btc);
 await click(eventSelector(mode));
 await click(page('setup'));
 await execute(`const set=(node,value)=>{node.value=value;node.dispatchEvent(new Event('change',{bubbles:true}));};
  set(document.querySelector('#n'),32);
  const mode=arguments[0],levels=['Y','Y+','TBY','TB-','TB','TB+'];
  [...document.querySelectorAll('[data-roster-row]')].forEach((row,i)=>{
   const [name,gender,level]=row.querySelectorAll('input,select');
   name.value=arguments[1]&&i===0&&mode!=='nữ'?'QA Shared Nam':arguments[1]&&((mode==='mixed'&&i===1)||(mode==='nữ'&&i===0))?'QA Shared Nu':'QA '+mode+' '+(i+1);
   gender.value=mode==='mixed'?(i%2?'nữ':'nam'):mode;
   level.value=levels[i%levels.length];
   level.dispatchEvent(new Event('change',{bubbles:true}));
  });`,mode,kind==='interleaved');
 await call('POST','/refresh',{});
 assert.equal(await execute("return [...document.querySelectorAll('[data-roster-row] input')].filter(e=>e.value.startsWith('QA ')).length"),32);
 await checkpoint('setup-'+mode,mode);
 await click('[data-a="create"]');
 await alertAccept();
 await dismissLottery();
 const s=await state(mode);
 assert.equal(s.players.length,32);
 assert.equal(s.teams.length,16);
 assert.equal(s.matches.length,8);
 assert.equal(new Set(s.teams.flatMap(t=>t.players)).size,32);
 if(mode==='mixed')assert(s.teams.every(t=>new Set(t.players.map(i=>s.players[i].gender)).size===2));
 await checkpoint('opening-draw-'+mode,mode);
}
async function saveResult(id,score,rejectWrong=false,changeWinner=false){
 if(rejectWrong){
  await execute("const e=document.querySelector('#result-score');e.value='99-99';");
  await click('#result-editor .save-result');
  assert(await execute("return document.querySelector('#result-error').textContent.trim()"));
  append('invalid-score-rejected',{id,screenshot:await picture('invalid-score-'+id)});
 }
 await execute("const input=document.querySelector('#result-score');input.value=arguments[0];input.dispatchEvent(new Event('input',{bubbles:true}));",score);
 await click('#result-editor .save-result');
 if(changeWinner)await alertAccept();
 assert(!(await visible('#result-editor[open]')),'result dialog did not close');
}
async function match(mode,invalid=false){
 const action=await execute("return document.querySelector(arguments[0])?.dataset.a??null",'#main [data-a^="win:"]');
 if(!action)return false;
 const mid=Number(action.split(':')[1]);
 const start='[data-a="start:'+mid+'"]';
 if(await visible(start))await click(start);
 await click('[data-a="'+action+'"]');
 await saveResult(mid,'21-12',invalid);
 const s=await state(mode);
 assert.equal(s.matches[mid-1].score,'21-12');
 assert.equal(s.matches[mid-1].live,false);
 await published(mode,s);
 return true;
}
async function rotate(mode,action){
 const group=action.split(':')[1],node=s=>s.rounds.flatMap(r=>r.nodes).find(n=>n.nodeId===group);
 const before=await state(mode),old=node(before);
 assert.equal(old.incoming.length,4);
 await click('[data-a="'+action+'"]');
 await click('#reference-detail [data-a^="rotate-preview:"]');
 const first=await execute("return document.querySelector('#reference-detail ol')?.innerText");
 assert(first);
 await click('#reference-detail [data-a^="rotate-preview:"]');
 const second=await execute("return document.querySelector('#reference-detail ol')?.innerText");
 assert.notEqual(first,second);
 assert.deepEqual(node(await state(mode)).matchIds,[]);
 await click('#reference-detail [data-a^="rotate-confirm:"]');
 const after=await state(mode),next=node(after);
 assert.equal(next.matchIds.length,2);
 const oldPairs=old.incoming.map(id=>before.teams[id-1].players.toSorted((a,b)=>a-b).join(','));
 for(const id of next.teamIds){
  const pair=after.teams[id-1].players;
  assert(!oldPairs.includes(pair.toSorted((a,b)=>a-b).join(',')));
  if(mode==='mixed')assert.notEqual(after.players[pair[0]].gender,after.players[pair[1]].gender);
 }
 append('rotation',{mode,group,first,second,matches:next.matchIds.length,screenshot:await picture('rotation-'+mode+'-'+group)});
 await click('#reference-detail form button');
}
async function step(mode){
 await tab(btc);
 const before=await state(mode);
 if(before.phase==='DONE')return false;
 const rot=await execute("return document.querySelector(arguments[0])?.dataset.a??null",'#toolbar [data-a^="rotate:"]');
 if(rot)await rotate(mode,rot);
 else if(await visible('#toolbar [data-a^="round-roster:"]')){
  await click('#toolbar [data-a^="round-roster:"]');
  await click('#round-draw-roster [data-a^="round-draw:"]');
  await dismissLottery();
 }else if(!await match(mode,before.matches.every(m=>m.winner===null))){
  throw Error('No real operation '+mode+' '+await execute("return document.querySelector('#main').innerText.slice(0,550)"));
 }
 const after=await state(mode);
 const last=after.matches.findLast(m=>m.winner!==null);
 const next=after.matches.find(m=>m.winner===null);
 if(last&&(!next||last.roundId!==next.roundId||last.layer!==next.layer)&&
    after.matches.filter(m=>m.roundId===last.roundId&&m.layer===last.layer).every(m=>m.winner!==null)){
  const key='round-'+mode+'-'+last.roundId+'-'+last.layer;
  if(data.session.fullE2E.checkpoint!==key)await checkpoint(key,mode);
 }
 return true;
}
function scheduleConflicts(all) {
 const events=Object.entries(all.events), conflicts=[];
 for(let i=0;i<events.length;i++)for(let j=i+1;j<events.length;j++){
  const [one,a]=events[i],[two,b]=events[j];
  const players=(s,m)=>m.teams.flatMap(id=>s.teams[id-1].players.map(index=>s.players[index].name));
  for(const m of a.matches)for(const n of b.matches)if(m.start<n.end&&n.start<m.end){
   if(m.court===n.court)conflicts.push({kind:'court',one,two,first:m.id,second:n.id,court:m.court});
   const shared=players(a,m).filter(name=>players(b,n).includes(name));
   if(shared.length)conflicts.push({kind:'player',one,two,first:m.id,second:n.id,shared});
  }
 }
 return conflicts;
}
async function restartQa(mode){
 const before=await snapshotRead(), local=await state(mode);
 assert.equal(server.reused,false);
 assert.notEqual(server.port,8765);
 process.kill(server.pid);
 await wait(async()=>{try{await snapshotRead();return false;}catch{return true;}},'QA did not stop');
 const out=fs.openSync(path.join(runtime,'qa-restart.log'),'a');
 qaChild=spawn(server.python.executable,['-I','-B','main.py','--qa-local','--no-browser','--port',String(server.port)],
  {cwd:path.dirname(server.database),stdio:['ignore',out,out],windowsHide:true,detached:true});
 fs.closeSync(out);
 qaChild.unref();
 await wait(async()=>Boolean(await snapshotRead()),'QA did not restart');
 assert.deepEqual(await snapshotRead(),before);
 await call('POST','/refresh',{});
 assert.deepEqual(await state(mode),local);
 restarted=true;
 append('qa-restart',{mode,oldPid:server.pid,newPid:qaChild.pid,origin:server.origin,dataPreserved:true,screenshot:await picture('after-restart')});
 data.session.server.pid=qaChild.pid;
 save(data);
}
async function viewerCheck(){
 await tab(viewer);
 await click(eventSelector('nam','live-event'));
 await wait(()=>visible('[data-a="detail:V1-L1-N1"]'),'Viewer group unavailable');
 await click('[data-a="detail:V1-L1-N1"]');
 await wait(()=>execute("return document.querySelector('#reference-detail')?.textContent.includes('21-12')"),'Viewer score before edit');
 const before=await picture('viewer-before-edit');
 await tab(btc);
 await click('#main details summary');
 await click('#main [data-a="edit:1"]');
 await execute("document.querySelector('#result-winner').value='1';");
 await saveResult(1,'15-21',false,true);
 await published('nam',await state('nam'));
 await tab(viewer);
 await delay(3300);
 const actual=await execute("return document.querySelector('#reference-detail')?.textContent");
 const winner=await execute("return document.querySelector('#reference-detail .won')?.innerText??''");
 const s=await (await snapshotRead()).events.nam;
 const match=s.matches[0];
 const names=s.teams[match.teams[match.winner]-1].players.map(i=>s.players[i].name);
 const updated=actual?.includes('15-21')&&!actual?.includes('21-12')&&names.every(name=>winner.includes(name));
 append('viewer-popup',{updated,oldVisible:actual?.includes('21-12'),newVisible:actual?.includes('15-21'),winner,names,before,after:await picture('viewer-after-edit')});
 if(kind==='repro')return updated;
 assert(updated,'BUG-0005: popup score remained stale');
}
try {
 await Promise.race([wait(()=>http('GET','/status'),'GeckoDriver did not start'),connectionError]);
 const value=await http('POST','/session',{capabilities:{alwaysMatch:{browserName:'firefox',unhandledPromptBehavior:'ignore',
  'moz:firefoxOptions':{binary:firefox,args:[],prefs:{'browser.startup.homepage_override.mstone':'ignore','browser.shell.checkDefaultBrowser':false}}}}});
 session=value.sessionId;
 append('browser',{browser:value.capabilities.browserName,version:value.capabilities.browserVersion,headless:value.capabilities['moz:headless']});
 assert.equal(value.capabilities['moz:headless'],false);
 btc=current=await call('GET','/window');
 await call('POST','/window/rect',{x:0,y:0,width:1440,height:850});
 await goto(server.btc);
 viewer=(await call('POST','/window/new',{type:'window'})).handle;
 await tab(viewer);
 await goto(server.viewer);
 await tab(btc);
 const navigation=[];
 for(const action of [...events.map(m=>'event:'+m),...['run','overview','graph','courts','setup','lab','export'].map(k=>'page:'+k)]){
  await click('#nav [data-a="'+action+'"]');
  const active=await execute("return [...document.querySelectorAll('#nav button[data-nav-active]')].map(e=>e.dataset.a)");
  assert.deepEqual(active,[action]);
  navigation.push(action);
 }
 append('navigation',{navigation,screenshot:await picture('navigation')});
 if(kind==='verify'){
  const all=await snapshotRead();
  const titles={CHAMPION:'Giải nhất',RUNNER_UP:'Giải nhì',THIRD_PLACE:'Giải ba',FOURTH_PLACE:'Hạng tư'};
  await tab(viewer);
  for(const mode of events){
   const s=all.events[mode];
   assert.equal(s.matches.length,52);
   assert(s.matches.every(m=>m.winner!==null));
   await click(eventSelector(mode,'live-event'));
   const expected=Object.entries(titles).map(([key,title])=>({title,names:s.teams[s.podium[key]-1].players.map(i=>s.players[i].name)}));
   const publishedPodium=await wait(()=>execute("return document.querySelector('#main .podium')?.innerText??''"),'missing viewer podium');
   for(const {title,names} of expected){
    assert(publishedPodium.toLowerCase().includes(title.toLowerCase()),publishedPodium);
    for(const name of names)assert(publishedPodium.includes(name),publishedPodium);
   }
   append('viewer-final',{mode,expected,screenshot:await picture('viewer-final-'+mode)});
  }
 }else if(kind==='repro'){
  await setup('nam');
  await match('nam',true);
  await viewerCheck();
 }else if(kind==='full'){
  for(const mode of events){
   await setup(mode);
   if(mode==='nam'){await match('nam',true);await viewerCheck();await tab(viewer);await click('#reference-detail form button');await tab(btc);}
   for(let limit=0;limit<115&&await step(mode);limit++){}
   const final=await checkpoint('final-'+mode,mode);
   assert.equal(final.phase,'DONE');
   await call('POST','/refresh',{});
   assert.equal((await state(mode)).phase,'DONE');
  }
 }else{
  for(const mode of events)await setup(mode);
  const conflicts=scheduleConflicts(await snapshotRead());
  append('interleaved-schedule',{conflictCount:conflicts.length,examples:conflicts.slice(0,16),
   court:conflicts.filter(c=>c.kind==='court').length,player:conflicts.filter(c=>c.kind==='player').length,
   screenshot:await picture('shared-schedule')});
  for(let count=0;count<115;count++){
   let advanced=false;
   for(const mode of events){
    await tab(btc);await click(eventSelector(mode));await click(page('run'));
    if(await step(mode))advanced=true;
    if(count===3&&mode==='nam'&&!restarted)await restartQa(mode);
   }
   if(!advanced)break;
  }
  for(const mode of events){
   await tab(btc);await click(eventSelector(mode));await click(page('run'));
   assert.equal((await checkpoint('interleaved-final-'+mode,mode)).phase,'DONE');
  }
  if(conflicts.length)append('known-blocker',{case:'shared schedule',conflicts:conflicts.length});
 }
 append('complete',{kind});
}catch(error){
 append('error',{message:error.stack,screenshot:session?await picture('error').catch(()=>null):null});
 console.error(error);
 process.exitCode=1;
}finally{
 if(session)await http('DELETE','/session/'+session).catch(()=>{});
 driver.kill();
 console.log(trace);
}
