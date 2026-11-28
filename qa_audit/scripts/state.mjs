const passed = status => ['PASS','VERIFIED'].includes(status);
export const unresolved = bug => !['VERIFIED','CLOSED'].includes(bug.status);
export const priorities = ['P0','P1','P2','P3'];
export const uiGroups = ['QA-01','QA-02','QA-03','QA-04','QA-06','QA-09','QA-28'];

export function applyImpact(data,next,at,{indirect=[],reason=null}={}) {
  const previous=data.source;
  const paths=new Set([...Object.keys(previous.hashes),...Object.keys(next.hashes)]);
  const changed=[...paths].filter(file=>(previous.hashes[file]??null)!==(next.hashes[file]??null));
  const mapped=new Set(data.cases.flatMap(test=>test.files));
  const unmapped=changed.filter(file=>!mapped.has(file));
  const current=new Set(indirect);
  if ([...current].some(id=>!data.cases.some(t=>t.id===id))) throw Error('Test ID gián tiếp không tồn tại');
  if (current.size&&!reason) throw Error('Cần ghi lý do tác động gián tiếp');
  const affected=[];
  const kept=[];
  for (const test of data.cases) {
    const files=test.files.filter(file=>changed.includes(file)||
      (passed(test.status)&&(test.history.at(-1).hashes[file]??null)!==(next.hashes[file]??null)));
    const why=[...files.map(file=>'SHA-256: '+file)];
    if (current.has(test.id)) why.push(reason);
    if (unmapped.length) why.push('Phạm vi chưa rõ: '+unmapped.join(', '));
    if (!why.length) {
      if (passed(test.status)) kept.push(test.id);
      continue;
    }
    const fromStatus=test.status;
    if (passed(fromStatus)) {
      test.status='RETEST';
      test.reason=why.join(' · ');
      (test.changes??=[]).push({at,source:next.id,from:fromStatus,status:test.status,reason:test.reason});
    }
    affected.push({id:test.id,fromStatus,status:test.status,reason:why});
  }
  data.source=next;
  const report={at,from:previous.id,to:next.id,changed:changed.map(file=>({file,
    before:previous.hashes[file]??null,after:next.hashes[file]??null})),unmapped,affected,kept};
  if (changed.length||affected.length||previous.id!==next.id||!data.impact) data.impact=report;
  return report;
}

export function queue(data,mode='QA') {
  const fixed=new Set(data.bugs.filter(b=>['FIXED','RETEST'].includes(b.status)).flatMap(b=>b.tests));
  const priorityById=new Map();
  for (const bug of data.bugs.filter(unresolved)) {
    const priority=priorities.indexOf(bug.severity);
    if (priority<0) continue;
    for(const id of bug.tests) priorityById.set(id,Math.min(priority,priorityById.get(id)??4));
  }
  const eligible=t=>{
    if (mode==='QA VERIFY') return fixed.has(t.id);
    if (mode==='QA RETEST') return fixed.has(t.id)||['IN PROGRESS','FAIL','RETEST'].includes(t.status);
    if (mode==='QA UI') return uiGroups.includes(t.group)||t.ui===true;
    if (mode==='QA ALL') return true;
    if (mode==='QA FINAL') return t.essential||!passed(t.status);
    return !passed(t.status);
  };
  const rank=t=>{
    if (t.status==='IN PROGRESS') return -3;
    if (mode==='QA RESUME'&&t.id===data.session.resumeTestCase) return -2;
    if (t.status==='BLOCKED'&&!t.unblocked) return 10;
    const p=priorityById.get(t.id);
    if (p===0||p===1) return p;
    if (t.essential) return 2;
    if (fixed.has(t.id)||t.status==='FAIL') return 3;
    if (t.status==='RETEST') return 4;
    if (t.status==='BLOCKED') return 5;
    if (t.status==='NOT TESTED') return 6;
    return 8;
  };
  return data.cases.filter(eligible).sort((a,b)=>rank(a)-rank(b));
}

export function conclusion(data) {
  const critical=data.cases.filter(t=>t.essential&&!passed(t.status)).map(t=>t.id);
  const bugs=data.bugs.filter(unresolved);
  const severe=bugs.filter(b=>b.severity==='P0'||b.severity==='P1'&&b.operationalImpact!==false);
  const approved=data.acceptedVersions.includes(data.source.id);
  const failures=data.cases.filter(t=>t.status==='FAIL');
  const unresolvedCount=data.cases.filter(t=>!passed(t.status)).length;
  const result=critical.length||severe.length||!approved?'NO-GO':
    unresolvedCount||bugs.length?'CONDITIONAL GO':'GO';
  return {result,critical,severe:severe.map(b=>b.id),approved,failures:failures.map(t=>t.id)};
}

export function history(data) {
  const events=[];
  for(const t of data.cases){
    t.history.forEach((run,i)=>events.push({...run,eventId:t.id+'/run/'+(i+1),type:'test-run',
      testId:t.id,name:run.name??t.name,expected:run.expected??t.expected,
      dependencies:run.dependencies??t.dependencies,attempt:i+1,isLegacy:!run.commit}));
    (t.changes??[]).forEach((change,i)=>events.push({...change,eventId:t.id+'/change/'+(i+1),type:'test-change',testId:t.id}));
  }
  for(const b of data.bugs) b.history.forEach((item,i)=>events.push({...item,eventId:b.id+'/event/'+(i+1),type:'bug-change',bugId:b.id}));
  return events.sort((a,b)=>(a.at??'').localeCompare(b.at??'')||a.eventId.localeCompare(b.eventId));
}
