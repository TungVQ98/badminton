import {applyImpact,conclusion,history,queue,unresolved} from './scripts/state.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const dir = path.dirname(fileURLToPath(import.meta.url));
export const root = path.dirname(dir);
export const registry = path.join(dir, 'QA_TEST_REGISTRY.json');
export const statuses = ['PASS','FAIL','RETEST','NOT TESTED','BLOCKED','VERIFIED','IN PROGRESS'];
export const read = () => JSON.parse(fs.readFileSync(registry, 'utf8'));
export const json = value => JSON.stringify(value, null, 2) + '\n';
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const fileHash = name => fs.existsSync(path.join(root,name)) ? hash(fs.readFileSync(path.join(root,name))) : null;
const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8'}).trim();
export function snapshot(data) {
  const candidates=git('ls-files','-z','--cached','--others','--exclude-standard').split('\0');
  const source=candidates.filter(f=>!f.startsWith('qa_audit/')&&
    /\.(?:html?|css|[cm]?js|[cm]?ts|jsx|tsx|py|sql|json|toml|ya?ml|ini|lock|svg|png|jpe?g|webp|woff2?)$/i.test(f)&&
    !/(?:^|\/)(?:node_modules|\.venv|venv|dist)\//.test(f)&&!/(?:secret|credential|token)/i.test(f));
  const files = [...new Set([...data.cases.flatMap(test => test.files),...source])].sort();
  const hashes = Object.fromEntries(files.map(name => [name,fileHash(name)]));
  const commit = git('rev-parse','HEAD');
  return {id:commit.slice(0,12)+'-'+hash(json(hashes)).slice(0,12), commit, hashes,
    gitStatus:git('status','--short','--','.',':(exclude)qa_audit'), diffSummary:git('diff','HEAD','--stat','--','.',':(exclude)qa_audit')};
}
const checked = status => ['PASS','VERIFIED'].includes(status);
const mark = status => checked(status) ? '[x]' : '[ ]';
const md = value => String(value ?? '—').replaceAll('|','\\|').replace(/\r?\n/g,' ');
const link = item => item ? '['+md(path.basename(item))+']('+encodeURI(item)+')' : '—';
const escape = value => String(value ?? '—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const csv = value => '"'+String(value ?? '').replaceAll('"','""')+'"';
const evidence = run => (run?.evidence ?? []).map(link).join(', ') || '—';

export function sync(data, verify=false, validateOnly=false) {
  if (!data.source?.hashes || !data.session?.id || !Array.isArray(data.cases) ||
      !Array.isArray(data.bugs) || !Array.isArray(data.acceptedVersions)) throw Error('Registry thiếu cấu trúc bắt buộc');
  const outputs = {};
  const ids = new Set();
  const bugs = new Map(data.bugs.map(bug=>[bug.id,bug]));
  const counts = Object.fromEntries(statuses.map(status=>[status,0]));
  for (const test of data.cases) {
    if (ids.has(test.id) || !statuses.includes(test.status) || !data.groups[test.group])
      throw new Error('Test case không hợp lệ: '+test.id);
    ids.add(test.id);
    counts[test.status]++;
    const run = test.history.at(-1);
    if (checked(test.status) && (run?.status !== test.status || !run.at || !run.source || !run.commit || !run.evidence?.length ||
        !run.evidence.every(file=>fs.existsSync(path.resolve(dir,file))) ||
        (test.status==='VERIFIED' && !run.independentReviewer))) throw new Error('Thiếu bằng chứng: '+test.id);
    if (test.status==='FAIL' && !bugs.has(run?.bug)) throw new Error('Thiếu Bug ID: '+test.id);
  }
  const bugStatuses=['OPEN','IN PROGRESS','FIXED','RETEST','VERIFIED','CLOSED','REOPENED'];
  for(const bug of data.bugs) {
    if (bugs.size!==data.bugs.length||!bugStatuses.includes(bug.status)||!bug.tests.every(id=>ids.has(id))||
        !bug.history.length||bug.history.at(-1).status!==bug.status) throw Error('Bug không hợp lệ: '+bug.id);
  }
  for(const event of history(data)) {
    for(const proof of event.evidence??[]) {
      const location=path.resolve(dir,proof);
      if (!location.startsWith(dir+path.sep)||!fs.existsSync(location)||!fs.statSync(location).isFile()) {
        throw Error('Bằng chứng thiếu: '+event.eventId+' '+proof);
      }
    }
  }
  if (validateOnly) return;
  const active = data.cases.filter(t=>t.status==='IN PROGRESS');
  const remaining = queue(data,'QA RESUME');
  const next = queue(data,'QA RESUME')[0];
  const done = counts.PASS+counts.VERIFIED;
  const session = {...data.session, currentTestCase:active[0]?.id??null,
    nextTestCase:next?.id??null, queue:remaining.map(t=>t.id), counts, total:data.cases.length, sourceVersion:data.source,
    remaining:remaining.map(t=>({id:t.id, status:t.status, task:t.name, reason:t.reason}))};
  outputs['QA_SESSION_STATE.json'] = json(session);
  outputs['QA_CHANGE_IMPACT.json'] = json(data.impact??null);
  const journal=history(data);
  outputs['QA_HISTORY.jsonl']=journal.map(event=>JSON.stringify(event)+'\n').join('');
  const release=conclusion(data);
  const open=data.bugs.filter(unresolved);
  const coverage=(100*done/Math.max(1,data.cases.length)).toFixed(1);
  const attempts=data.cases.flatMap(t=>t.history.map(r=>({t,r})))
    .filter(({r})=>r.sessionId===data.session.id || (r.at&&r.at>=data.session.startedAt));
  const lines=(items,empty='Không có')=>items.length?items.join('\n'):empty;
  outputs['QA_MASTER_REPORT.md']='# Báo cáo QA\n\n'+
    'Source '+data.source.id+' · '+data.session.updatedAt+'\n\n'+
    Object.keys(data.groups).length+' nhóm · '+data.cases.length+' test case · '+coverage+'% đạt\n\n'+
    statuses.map(s=>s+' '+counts[s]).join(' · ')+'\n\n'+
    '## Kết luận · '+release.result+'\n\n'+
    (release.approved?'Phiên bản có quyết định nghiệm thu được ghi nhận.':'Chưa có quyết định nghiệm thu cho phiên bản này.')+'\n\n'+
    'Nghiệp vụ thiết yếu chưa đạt: '+(release.critical.join(', ')||'Không có')+'\n\n'+
    '## Lần chạy trong phiên hiện tại\n\n'+lines(attempts.map(({t,r})=>'- '+t.id+' · '+r.status+' · '+md(r.actual)+' · '+evidence(r)))+'\n\n'+
    '## Lỗi tồn đọng và tái phát\n\n'+lines(open.map(b=>'- '+b.id+' · '+b.severity+' · '+b.status+' · '+md(b.title)))+'\n\n'+
    '## Trở ngại xác định\n\n'+lines([
      ...(data.session.blockers??[]).map(item=>'- '+md(item)),
      ...data.cases.filter(t=>t.status==='BLOCKED').map(t=>'- '+t.id+' · '+md(t.reason))
    ])+'\n\n'+
    '## Việc tiếp theo\n\n'+(next?next.id+' · '+md(next.name):'Hàng đợi đã hoàn thành')+'\n\n'+
    'Các mục còn lại có trong [trạng thái phiên](QA_SESSION_STATE.json). Bằng chứng theo từng ca có trong [checklist](QA_MASTER_CHECKLIST.md).\n';
  const summary = statuses.map(s=>s+' '+counts[s]).join(' · ');
  outputs['QA_MASTER_CHECKLIST.md'] = '# Checklist QA chính thức\n\nNguồn dữ liệu [QA_TEST_REGISTRY.json](QA_TEST_REGISTRY.json). Chỉnh registry và chạy `node qa_audit/sync.mjs`. Các mã đã cấp được giữ nguyên.\n\n'+
    'Source '+data.source.id+' · '+data.session.updatedAt+'\n\n'+summary+'\n\n'+
    '## Quy trình mỗi phiên\n\n1. Đọc checklist, trạng thái phiên và hồ sơ lỗi. Chạy `node qa_audit/sync.mjs --impact` và xem Git status, diff, so sánh SHA-256.\n2. Phân tích ảnh hưởng trực tiếp và gián tiếp qua UI/CSS, dependency chung, API, database, cấu hình và môi trường. Mở rộng hồi quy khi phạm vi chưa rõ. Giữ nguyên PASS/VERIFIED của mục ngoài phạm vi.\n3. Chạy lại mục IN PROGRESS bị gián đoạn trước khi kết luận. Ưu tiên RETEST, FAIL, NOT TESTED và BLOCKED đã gỡ trở ngại. Chạy smoke và hồi quy tự động phù hợp.\n4. Ghi thời điểm, source, SHA-256, môi trường, dữ liệu, kết quả và bằng chứng vào lịch sử. Đồng bộ sau mỗi mục hoặc nhóm nhỏ. PASS cần bằng chứng thực thi, VERIFIED cần nghiệm thu độc lập.\n\n'+
    Object.entries(data.groups).map(([group,title])=>'## '+group+' · '+title+'\n\n'+data.cases.filter(t=>t.group===group).map(t=>{
      const run=t.history.at(-1);
      return '- '+mark(t.status)+' **'+t.status+' · '+t.id+' · '+t.name+'**\n'+
      '  - Trang/route và điều kiện: '+md(t.route)+' · '+md(t.condition)+'\n'+
      '  - Dữ liệu và kỳ vọng: '+md(t.input)+' → '+md(t.expected)+'\n'+
      '  - Kết quả thực tế: '+md(run?.actual)+'\n'+
      '  - Lần gần nhất: '+md(run?.at)+' · Source: '+md(run?.source)+' · Số lần: '+t.history.length+'\n'+
      '  - Module/dependency: '+t.dependencies.map(md).join(', ')+'\n'+
      '  - Tệp/SHA-256: '+t.files.map(f=>md(f)+' `'+md(run?.hashes?.[f])+'`').join(', ')+'\n'+
      '  - Bug: '+md(run?.bug)+' · Bằng chứng: '+evidence(run)+' · Automation: '+link(t.automation)+'\n'+
      '  - Lý do kiểm thử lại: '+md(t.reason);
    }).join('\n')+'\n').join('\n');
  outputs['QA_BUG_TRACKER.md'] = '# Hồ sơ lỗi QA\n\nLuồng trạng thái OPEN → IN PROGRESS → FIXED → RETEST → VERIFIED → CLOSED. Developer ghi FIXED sau khi sửa. Tester ghi VERIFIED hoặc CLOSED sau khi kiểm thử lại thành công. Lỗi tái phát chuyển REOPENED với cùng Bug ID. Giữ mọi sự kiện trong lịch sử registry.\n\n'+
    (data.bugs.map(b=>'## '+b.id+' · '+b.title+'\n\n'+b.status+' · '+b.severity+' · '+b.tests.join(', ')+'\n\n'+b.history.map(h=>'- '+md(h.at)+' · '+md(h.status)+' · '+md(h.note)+' '+evidence(h)).join('\n')+'\n').join('\n') || 'Chưa ghi nhận lỗi có bằng chứng.\n');
  const columns=['id','name','group','route','condition','input','expected','actual','status','at','source','hashes','dependencies','bug','evidence','automation','attempts','reason'];
  outputs['TEST_RESULTS.csv']='\ufeff'+[columns,...data.cases.map(t=>{
    const run=t.history.at(-1)??{};
    return columns.map(c=>({hashes:JSON.stringify(run.hashes??{}),dependencies:t.dependencies.join('; '),evidence:run.evidence?.join('; '),attempts:t.history.length})[c]??({...t,...run,status:t.status})[c]);
  })].map(row=>row.map(csv).join(',')).join('\r\n')+'\r\n';
  const versions=new Set([data.source.id,...data.cases.flatMap(t=>t.history.map(r=>r.source))]);
  const filter=(id,label,values)=>'<label>'+label+' <select id="'+id+'"><option value="">Tất cả</option>'+[...values].map(v=>'<option>'+escape(v)+'</option>').join('')+'</select></label>';
  const htmlLinks=run=>(run?.evidence??[]).map(f=>'<a href="'+escape(encodeURI(f))+'">'+escape(path.basename(f))+'</a>').join(' ');
  const bugList=(title,allowed)=>'<h2>'+title+'</h2><ul>'+ (data.bugs.filter(b=>allowed.includes(b.status)).map(b=>'<li>'+escape([b.id,b.title,b.status,b.severity].join(' · '))+'</li>').join('')||'<li>Chưa có</li>')+'</ul>';
  outputs['QA_DASHBOARD.html']='<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tiến độ QA</title>'+
    '<style>body{font:16px system-ui;margin:24px auto;padding:0 16px;max-width:1120px;color:#17304a;background:#f4f8fc}section,details{background:white;border:1px solid #ccdbe7;border-radius:8px;padding:14px;margin:12px 0}label{display:inline-block;margin:5px}select{font:inherit;max-width:100%}summary{cursor:pointer}.ok{color:#08743a;font-weight:700}progress{width:min(100%,360px)}li{margin:.3em 0}</style>'+
    '<h1>Tiến độ QA</h1><section><p>'+new Set(data.cases.map(t=>t.feature??t.id)).size+' chức năng · '+data.cases.length+' test case</p><p>'+summary+'</p><progress value="'+done+'" max="'+data.cases.length+'"></progress> '+(100*done/Math.max(1,data.cases.length)).toFixed(1)+'%'+
    '<p>Source đang kiểm thử '+escape(data.source.id)+'</p><p>Source đã nghiệm thu '+escape(data.acceptedVersions.join(', ')||'Chưa có')+'</p></section><h2>Tiến độ theo nhóm</h2><ul>'+
    Object.entries(data.groups).map(([g,title])=>{const all=data.cases.filter(t=>t.group===g);return '<li>'+escape(g+' · '+title)+' · '+all.filter(t=>checked(t.status)).length+'/'+all.length+'</li>';}).join('')+'</ul>'+
    bugList('Lỗi đang mở',['OPEN','IN PROGRESS','RETEST','REOPENED'])+bugList('Lỗi đã sửa',['FIXED','VERIFIED','CLOSED'])+bugList('Lỗi tái phát',['REOPENED'])+
    '<h2>Kết quả và lịch sử kiểm thử</h2>'+filter('status','Trạng thái',statuses)+filter('group','Nhóm',Object.keys(data.groups))+filter('severity','Mức độ lỗi',new Set(data.bugs.map(b=>b.severity)))+filter('version','Phiên bản',versions)+
    data.cases.map(t=>{const run=t.history.at(-1);return '<details data-status="'+t.status+'" data-group="'+t.group+'" data-severity="'+escape(bugs.get(run?.bug)?.severity??'')+'" data-version="'+escape([...new Set([data.source.id,...t.history.map(r=>r.source)])].join('|'))+'"><summary>'+
      (checked(t.status)?'<span class="ok">✓</span> ':'')+escape(t.id+' · '+t.name+' · '+t.status)+' '+htmlLinks(run)+'</summary>'+
      '<p>'+escape(t.expected)+'</p><ol>'+t.history.map(r=>'<li data-run-version="'+escape(r.source)+'">'+escape([r.at??'Chưa rõ thời điểm',r.status,r.source,r.actual].join(' · '))+' '+htmlLinks(r)+'</li>').join('')+'</ol></details>';}).join('')+
    '<script>const filters=[...document.querySelectorAll("select")];for(const filter of filters)filter.onchange=()=>{const version=document.querySelector("#version").value;for(const item of document.querySelectorAll("details")){item.hidden=filters.some(f=>f.value&&!item.dataset[f.id].split("|").includes(f.value));for(const run of item.querySelectorAll("[data-run-version]"))run.hidden=!!version&&run.dataset.runVersion!==version;}};</script></html>\n';
  for (const [name, content] of Object.entries(outputs)) {
    const file=path.join(dir,name);
    if (verify) {
      if (!fs.existsSync(file) || fs.readFileSync(file,'utf8')!==content) throw new Error('Báo cáo lệch registry: '+name);
    } else write(file,content);
  }
}

function write(file,content) {
  const temp=file+'.'+process.pid+'.tmp';
  fs.writeFileSync(temp,content);
  fs.renameSync(temp,file);
}
export function save(data) {
  sync(data,false,true);
  write(registry,json(data));
  sync(data);
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const data=read();
  if (process.argv.includes('--impact')) {
    const at=new Date().toISOString();
    applyImpact(data,snapshot(data),at);
    data.session.updatedAt=at;
    save(data);
  } else sync(data,process.argv.includes('--check'));
}
