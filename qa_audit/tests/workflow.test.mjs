import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {dir,root,read,snapshot,sync} from '../sync.mjs';
import {applyImpact,conclusion,history,queue} from '../scripts/state.mjs';

const data=read();
const report=name=>fs.readFileSync(path.join(dir,name),'utf8');
const command=(...args)=>spawnSync(process.execPath,[path.join(dir,'scripts/qa.mjs'),...args],{cwd:root,encoding:'utf8'});

test('registry, historic evidence and all reports remain consistent',()=>{
  sync(data,true);
  const events=report('QA_HISTORY.jsonl').trim().split('\n').map(JSON.parse);
  assert.deepEqual(events,history(data));
  assert.equal(new Set(events.map(e=>e.eventId)).size,events.length);
  const legacyEvidence=fs.readdirSync(path.join(dir,'evidence'));
  const referenced=new Set(events.flatMap(e=>e.evidence??[]));
  for(const file of legacyEvidence) assert(referenced.has('evidence/'+file),file);
  assert.equal(events.filter(e=>e.type==='test-run').length,data.cases.reduce((n,t)=>n+t.history.length,0));
});

test('impact detects byte changes and keeps passing cases outside their scope',()=>{
  const copy=structuredClone(data);
  const old=snapshot(copy);
  const passed=copy.cases.filter(t=>t.status==='PASS');
  const file=passed.find(t=>t.files.length===1).files[0];
  const other=passed.find(t=>!t.files.includes(file));
  // Apply a different hash to a snapshot without changing any application file.
  copy.source=old;
  const after={...old,id:old.id+'-test',hashes:{...old.hashes,[file]:'changed-bytes'}};
  const impact=applyImpact(copy,after,new Date().toISOString());
  assert(impact.changed.some(change=>change.file===file));
  assert(impact.affected.some(t=>t.fromStatus==='PASS'&&t.status==='RETEST'));
  assert.equal(copy.cases.find(t=>t.id===other.id).status,'PASS');
  const uncertain={...after,hashes:{...after.hashes,'new-source.mjs':'unmapped'}};
  assert.equal(applyImpact(copy,uncertain,new Date().toISOString()).affected.length,copy.cases.length);
});

test('interrupted test resumes first, even ahead of a saved cursor',()=>{
  const copy=structuredClone(data);
  const resume=queue(copy,'QA RESUME')[0];
  const interrupted=copy.cases.find(t=>t.id!==resume.id&&t.automation);
  copy.session.resumeTestCase=resume.id;
  interrupted.status='IN PROGRESS';
  assert.equal(queue(copy,'QA RESUME')[0].id,interrupted.id);
  assert.equal(queue(copy,'QA RESUME')[1].id,resume.id);
  assert.equal(queue(copy,'QA ALL').length,copy.cases.length);
  assert(queue(copy,'QA RETEST').some(t=>t.id===interrupted.id));
  assert(queue(copy,'QA VERIFY').every(t=>copy.bugs.some(b=>b.tests.includes(t.id))));
});

test('validation refuses a manufactured PASS and status command is read-only',()=>{
  const copy=structuredClone(data);
  const untested=copy.cases.find(t=>!t.history.length);
  untested.status='PASS';
  assert.throws(()=>sync(copy,false,true),new RegExp(untested.id));
  const before=report('QA_TEST_REGISTRY.json');
  const status=command('status');
  assert.equal(status.status,0,status.stderr);
  const result=JSON.parse(status.stdout);
  assert.equal(result.total,data.cases.length);
  assert.equal(result.conclusion.result,conclusion(data).result);
  assert.equal(report('QA_TEST_REGISTRY.json'),before);
  for(const mode of ['QA','QA UI','QA ALL','QA RETEST','QA FIX','QA VERIFY','QA STATUS','QA DASHBOARD','QA RESUME','QA FINAL']){
    const output=command('plan',mode);
    assert.equal(output.status,0,output.stderr);
    assert(Array.isArray(JSON.parse(output.stdout)));
  }
});

test('dashboard totals and filter behavior match the registry',()=>{
  const html=report('QA_DASHBOARD.html');
  const reached=data.cases.filter(t=>['PASS','VERIFIED'].includes(t.status)).length;
  assert(html.includes('<progress value="'+reached+'" max="'+data.cases.length+'">'));
  assert.equal((html.match(/class="ok"/g)??[]).length,reached);
  const selectors=['status','group','severity','version'].map(id=>({id,value:''}));
  const run={dataset:{runVersion:'v1'}};
  const cards=[
    {dataset:{status:'PASS',group:'QA-01',severity:'',version:'v1'},querySelectorAll:()=>[run]},
    {dataset:{status:'FAIL',group:'QA-02',severity:'P1',version:'v2'},querySelectorAll:()=>[]}
  ];
  const document={querySelectorAll:s=>s==='select'?selectors:cards,querySelector:()=>selectors[3]};
  vm.runInNewContext(html.match(/<script>(.*?)<\/script>/s)[1],{document});
  for(const [id,value,shown] of [['status','PASS',0],['group','QA-02',1],['severity','P1',1],['version','v2',1]]){
    const filter=selectors.find(f=>f.id===id);
    filter.value=value;
    filter.onchange();
    assert.equal(cards[shown].hidden,false);
    assert.equal(cards[1-shown].hidden,true);
    filter.value='';
  }
  assert.equal(run.hidden,true);
});
