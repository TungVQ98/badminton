import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import worker from '../worker.mjs';
import {dir,root,read,save,snapshot} from './sync.mjs';
import {applyImpact} from './scripts/state.mjs';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const html='Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html';
const script=fs.readFileSync(path.join(root,html),'utf8').split('<script>')[1];
const engineEnd=script.indexOf('(function v10ui(E)');
assert(engineEnd>0);
const E=vm.runInNewContext(script.slice(0,engineEnd)+'\nEngine');
const make=(overrides={})=>{
  const config={...E.D,...overrides};
  return E.create(config,E.sample(config),true);
};
function complete(config) {
  const state=make(config);
  let steps=0;
  while (E.sim(state)) assert(++steps<=state.plan.matches,'Vượt số trận dự kiến');
  assert.equal(state.phase,'DONE');
  E.verify(state);
  return state;
}
const key='synthetic-qa-key';
function api() {
  let body=null;
  const env={PUBLISH_KEY:key,BUCKET:{
    get:async()=>body===null?null:{body,httpEtag:'"qa-fixture"'},
    put:async(_,value)=>{body=value;}
  }};
  return (method='GET',payload,headers={},route='/api/live')=>
    worker.fetch(new Request('http://qa.invalid'+route,{method,body:payload,headers}),env);
}
const auth={Authorization:'Bearer '+key};
const payload=()=>JSON.stringify(make());
const serverTests=new Set(['QA-17-02','QA-18-01','QA-23-01']);
function publisherCheck(...modes) {
  const info=data.session.server;
  assert.equal(info?.status,'READY','Chạy SERVER BOOTSTRAP trước');
  const sandbox=fs.mkdtempSync(path.join(dir,'runtime','publisher-'));
  const source=path.join(path.dirname(info.database),'main.py');
  const file=path.join(dir,'tests','publisher.py');
  return modes.map(mode=>{
    const run=spawnSync(info.python.executable,['-I','-B',file,mode,source,sandbox],
      {cwd:sandbox,windowsHide:true,timeout:15000,encoding:'utf8'});
    assert.ifError(run.error);
    assert.equal(run.status,0,run.stderr);
    return run.stdout.trim();
  }).join(' ');
}
const checks={
  'QA-17-02':async()=>{
    const info=data.session.server;
    assert.equal(info?.status,'READY','Chạy SERVER BOOTSTRAP trước');
    const body=payload();
    const response=await fetch(info.origin+'/admin/sync',{method:'POST',body,redirect:'error',
      headers:{Origin:info.origin,'Content-Type':'application/json'},signal:AbortSignal.timeout(2500)});
    assert.equal(response.headers.get('content-security-policy'),"connect-src 'self'");
    assert.equal(response.status,202);
    const live=await fetch(info.origin+'/api/live',{signal:AbortSignal.timeout(2500)});
    assert.equal(live.status,200);
    assert.equal(await live.text(),body);
    return 'BTC POST snapshot mẫu nhận 202. Endpoint đọc của Viewer trả đúng snapshot từng byte.';
  },
  'QA-18-01':()=>publisherCheck('write','read'),
  'QA-23-01':()=>publisherCheck('retry'),
  'QA-05-01':()=>{
    const players=E.parse(E.sample(E.D),E.D);
    assert.equal(players.length,32);
    assert.equal(players[0].name,'VĐV 01');
    assert(players.every(p=>p.gender==='nam'&&p.skillPower>0));
    return 'Đọc đủ 32 VĐV, kiểm tra tên đầu tiên, giới tính và trình độ.';
  },
  'QA-05-02':()=>{
    const current=make();
    const before=JSON.stringify(current);
    const incomplete=E.sample(E.D).split('\n').slice(0,-1).join('\n');
    assert.throws(()=>E.parse(incomplete,E.D),/32.*31/);
    assert.equal(JSON.stringify(current),before);
    return 'Engine từ chối 31/32 VĐV. Snapshot giải mẫu giữ nguyên.';
  },
  'QA-08-02':()=>{
    const config={...E.D,n:5};
    const players=E.sample(config);
    assert.throws(()=>E.create(config,players,false,true),/BLOCKED/);
    const state=E.create(config,players,true,true);
    assert.equal(state.plan.rounds[0].kind,'playin');
    assert.equal(E.pending(state).length,1);
    return 'Thể thức cũ chặn khi chưa duyệt và mở đúng một trận sơ loại sau khi duyệt.';
  },
  'QA-07-01':()=>{
    const state=make({mode:'mixed'});
    const ids=state.teams.flatMap(team=>{
      const [a,b]=team.players;
      assert.notEqual(state.players[a].gender,state.players[b].gender);
      return [a,b];
    });
    assert.equal(ids.length,32);
    assert.equal(new Set(ids).size,32);
    return '16 cặp hỗn hợp hợp lệ, mỗi VĐV xuất hiện đúng một lần.';
  },
  'QA-08-01':()=>{
    const state=complete();
    return 'Engine kết thúc ở DONE, verify thành công, '+state.matches.length+' trận đã tạo.';
  },
  'QA-08-03':()=>{
    const state=complete({n:22});
    assert.equal(state.players.length,44);
    assert.equal(state.plan.rounds[0].kind,'adaptive');
    assert.equal(state.plan.rounds[0].next,16);
    return '22 đội, 44 VĐV, mở nhánh adaptive xuống 16 đội. Giải DONE và qua kiểm tra bất biến.';
  },
  'QA-08-04':()=>{
    const state=complete({n:32});
    assert.equal(state.players.length,64);
    assert.equal(state.plan.rounds[0].kind,'double-triangle');
    assert.equal(state.plan.rounds[0].next,16);
    return '32 đội, 64 VĐV, vòng double-triangle xuống 16 đội. Giải DONE và qua kiểm tra bất biến.';
  },
  'QA-08-05':()=>{
    let count=0;
    for(const format of ['fixed','rotate']){
      for(let n=format==='fixed'?2:4;n<=64;n++){
        const config={...E.D,format,n};
        const plan=E.TournamentGraph.plan(config);
        const state=E.create(config,E.sample(config),true);
        assert.equal(state.players.length,2*n);
        assert.equal(plan.rounds.at(-1).next,0);
        assert(state.matches.length>0,'Không tạo trận mở đầu cho '+format+'/'+n);
        E.verify(state);
        count++;
      }
    }
    return 'Tạo và kiểm tra trạng thái mở giải cho '+count+' cỡ/thể thức (fixed 2–64, rotate 4–64).';
  },
  'QA-13-02':()=>{
    const state=make();
    const first=E.pending(state)[0];
    E.start(state,first.id);
    assert(first.live);
    assert.throws(()=>E.start(state,first.id),/không còn chờ/);
    return 'Trận chờ chuyển sang đang đấu, lần bắt đầu thứ hai bị từ chối.';
  },
  'QA-17-01':async()=>{
    const call=api();
    const empty=await call();
    assert.equal(empty.status,200);
    assert.equal(await empty.json(),null);
    assert.equal((await call('PUT',payload(),auth)).status,204);
    const response=await call();
    assert.equal(response.status,200);
    assert.equal((await response.json()).players.length,32);
    assert.equal((await call('GET',undefined,{'If-None-Match':response.headers.get('etag')})).status,304);
    return 'Đọc rỗng 200, đọc snapshot 200 và trả 304 khi ETag trùng.';
  },
  'QA-18-02':async()=>{
    const call=api(), body=payload();
    assert.equal((await call('PUT',body,auth)).status,204);
    assert.equal(await (await call()).text(),body);
    return 'Adapter R2 giả lập nhận ghi 204 và đọc lại snapshot giống từng byte.';
  },
  'QA-21-01':async()=>{
    const call=api(), body=payload();
    assert.equal((await call('PUT',body)).status,403);
    assert.equal((await call('PUT',body,auth)).status,204);
    return 'Worker trả 403 khi thiếu khóa và 204 với khóa mẫu đúng.';
  },
  'QA-22-02':async()=>{
    const call=api(), body=payload();
    assert.equal((await call('PUT',body,auth)).status,204);
    assert.equal((await call('PUT','{"players":[]}',auth)).status,400);
    assert.equal(await (await call()).text(),body);
    return 'Worker trả 400 cho snapshot sai schema và giữ nguyên bản ghi trước đó.';
  },
  'QA-25-01':async()=>{
    const state=complete(), call=api();
    const viewer=await call('GET',undefined,{},'/');
    assert.equal(viewer.status,200);
    assert.match(await viewer.text(),/data-live-viewer/);
    assert.equal((await call()).status,200);
    return 'Engine hoàn tất '+state.matches.length+' trận. Worker phục vụ HTML viewer và API đọc trả 200.';
  }
};
const data=read();
applyImpact(data,snapshot(data),new Date().toISOString());
const selected=process.argv.slice(2);
if(selected.some(id=>serverTests.has(id))&&data.session.server?.status!=='READY') throw Error('SERVER BOOTSTRAP chưa READY');
if (selected.some(id=>!checks[id])) throw new Error('Test ID chưa có automation');
for (const id of (selected.length?selected:Object.keys(checks))) {
  const check=checks[id];
  if(!selected.length&&serverTests.has(id)&&data.session.server?.status!=='READY') continue;
  const test=data.cases.find(item=>item.id===id);
  const at=new Date().toISOString();
  const log='logs/'+id+'-'+at.replace(/[:.]/g,'-')+'-'+randomUUID()+'.log';
  test.status='IN PROGRESS';
  test.automation='run-smoke.mjs';
  data.session.phase='Smoke Engine và Worker cô lập';
  data.session.updatedAt=at;
  save(data);
  const result={at,source:data.source.id,commit:data.source.commit,
    hashes:Object.fromEntries(test.files.map(file=>[file,data.source.hashes[file]])),
    environment:serverTests.has(id)
      ? 'Python '+data.session.server.python.version+' · main.py QA loopback và SQLite riêng'
      : 'Node '+process.version+' · Engine VM và Worker Request/Response với R2 ghi trong bộ nhớ',
    input:test.input,name:test.name,expected:test.expected,dependencies:test.dependencies,
    sessionId:data.session.id,attempt:test.history.length+1,evidence:[log],bug:null};
  try {
    result.actual=await check();
    result.status='PASS';
  } catch (error) {
    result.actual=error.stack;
    result.status='FAIL';
    let bug=data.bugs.find(b=>b.automationTest===id);
    if (!bug) {
      let number=data.bugs.length+1;
      while(data.bugs.some(b=>b.id==='BUG-'+String(number).padStart(4,'0'))) number++;
      bug={id:'BUG-'+String(number).padStart(4,'0'),title:'Smoke thất bại · '+test.name,
        automationTest:id,severity:'Chưa phân loại',status:'OPEN',tests:[id],history:[]};
      data.bugs.push(bug);
    }
    if (['FIXED','RETEST','VERIFIED','CLOSED'].includes(bug.status)) bug.status='REOPENED';
    bug.history.push({at,status:bug.status,note:result.actual,evidence:[log]});
    result.bug=bug.id;
    process.exitCode=1;
  }
  fs.writeFileSync(path.join(dir,log),JSON.stringify({id,...result},null,2)+'\n');
  test.history.push(result);
  test.status=result.status;
  test.reason=null;
  delete test.unblocked;
  data.session.lastCompletedTestCase=id;
  if(data.session.resumeTestCase===id) delete data.session.resumeTestCase;
  data.session.updatedAt=new Date().toISOString();
  save(data);
  console.log(id,result.status,result.actual);
}
data.session.phase='Smoke hoàn tất. Tiếp tục kiểm thử trình duyệt và publisher theo danh sách còn lại.';
save(data);
