const sb=supabase.createClient(CFG.url,CFG.key),$=s=>document.querySelector(s),V=$('#v');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const now=()=>new Date().toISOString(),fd=x=>new Date(x).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
const KINDS=['Sales','Purchases','Customers / Parties','Payments','Other'],FIELDS=[['name','Name'],['phone','Phone'],['amount','Amount'],['date','Date'],['invoice','Invoice number']];
const LBL={new:'Needs review',cf:'Confirmed duplicate',rj:'Not a duplicate',ig:'Ignored'};
let U,M,SET={mappings:{},rule_stats:{}},ST={kind:'Sales',strict:'normal',map:{},auto:{},f:null},R={};
let RUN=false,NOTE='';
async function all(mk){let o=[],i=0;for(;;){const{data,error}=await mk().range(i,i+999);if(error)throw error;o=o.concat(data);if(data.length<1000)return o;i+=1000}}
async function saveSet(){await sb.from('settings').upsert({user_id:U.id,mappings:SET.mappings,rule_stats:SET.rule_stats,strictness:ST.strict})}
(async()=>{const{data:{session}}=await sb.auth.getSession();if(!session)return location.replace('index.html');
U=session.user;M=U.user_metadata||{};$('#co').textContent=M.company||'Your company';$('#usr').textContent=M.name||U.email;
const{data}=await sb.from('settings').select('*').maybeSingle();if(data){SET=data;ST.strict=data.strictness||'normal'}
addEventListener('hashchange',route);route()})();
$('#out').onclick=async()=>{await sb.auth.signOut();location.href='index.html'};
(()=>{const b=$('#th');if(!b)return;const root=document.documentElement,sync=()=>{const d=root.dataset.theme==='dark';b.setAttribute('aria-pressed',d);b.title=d?'Switch to light mode':'Switch to dark mode'};b.onclick=()=>{const t=root.dataset.theme==='dark'?'light':'dark';root.dataset.theme=t;try{localStorage.setItem('dc-theme',t)}catch(e){}sync()};sync()})();
function route(){const h=(location.hash.slice(2)||'dash').split('/'),f={dash,upload,run,results,history}[h[0]]||dash;V.style.animation='none';V.offsetHeight;V.style.animation='';f(h[1]).catch(e=>{V.innerHTML=`<div class="err"><h1>Something went wrong</h1><p>Please check your internet connection and refresh the page.</p></div>`;console.error(e)})}
function ask(t,x,ok){return new Promise(r=>{const d=$('#dlg');d.innerHTML=`<h2 style="margin-top:0">${t}</h2><p class="mut">${x}</p><div class="row" style="justify-content:flex-end"><button class="btn" value="n">Cancel</button><button class="btn pri" value="y">${ok}</button></div>`;d.querySelectorAll('button').forEach(b=>b.onclick=()=>{d.close();r(b.value==='y')});d.showModal()})}
const left=e=>{const m=Math.max(0,Math.round((new Date(e)-Date.now())/6e4));return`${Math.floor(m/60)} h ${m%60} min`};
async function banner(){const{data}=await sb.from('records').select('expires_at').gt('expires_at',now()).order('expires_at').limit(1);if(!data||!data.length)return'';
const warn=new Date(data[0].expires_at)-Date.now()<3*36e5;return`<div class="banner ${warn?'warn':''}"><span>Your stored scan data starts being erased in <b>${left(data[0].expires_at)}</b>. Download it first if you want to keep it.</span><button class="btn sm" onclick="dl()">Download data</button></div>`}
async function dl(){const sc=await all(()=>sb.from('scans').select('id,file_name').order('id')),nm={};sc.forEach(s=>nm[s.id]=s.file_name);
const rc=await all(()=>sb.from('records').select('*').gt('expires_at',now()).order('id')),fl=await all(()=>sb.from('flags').select('*,a:records!flags_record_id_fkey(*),b:records!flags_other_id_fkey(*)').gt('expires_at',now()).order('id'));
const wb=XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rc.map(r=>({File:nm[r.scan_id],Row:r.row_no,Name:r.name,Phone:r.phone,Amount:r.amount,Date:r.rdate,Invoice:r.invoice}))),'Records');
XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(fl.map(f=>({File:nm[f.scan_id],Row:f.a&&f.a.row_no,Name:f.a&&f.a.name,'Matches row':f.b&&f.b.row_no,'Matches name':f.b&&f.b.name,Reason:f.reason,Confidence:f.confidence,Decision:LBL[f.status]}))),'Flags');
XLSX.writeFile(wb,'DupiCheck-data-'+now().slice(0,10)+'.xlsx')}
const scansTable=l=>`<div class="card sc" style="padding:0"><table><tr><th>File name</th><th>Scan date</th><th>Records</th><th>Flags found</th><th>Confirmed</th><th>Status</th><th></th></tr>${l.map(s=>{const live=new Date(s.created_at).getTime()+864e5>Date.now();return`<tr><td><b>${esc(s.file_name)}</b><div class="sub">${esc(s.kind||'')}</div></td><td>${fd(s.created_at)}</td><td>${s.row_count}</td><td>${s.flag_count}</td><td>${s.confirmed_count}</td><td><span class="pill ${live?'cf':'rj'}">${live?'Data stored':'Data erased'}</span></td><td><button class="btn sm" onclick="location.hash='#/results/${s.id}'">View results</button></td></tr>`}).join('')}</table></div>`;
async function dash(){const[{data:sc},bn]=await Promise.all([sb.from('scans').select('*').order('created_at',{ascending:false}).limit(20),banner()]);
if(!sc.length){V.innerHTML=`<div class="empty"><h1>Start your first scan</h1><p class="mut">Upload an Excel or CSV file to find duplicate and suspicious records.</p><p><button class="btn pri lgb" onclick="location.hash='#/upload'">Upload your first file</button></p></div>`;return}
const fl=await all(()=>sb.from('flags').select('id,rule,status').gt('expires_at',now()).order('id')),c=(r)=>fl.filter(f=>f.rule===r&&f.status==='new').length;
V.innerHTML=`<div class="row sp"><div><h1>Welcome, ${esc(M.company||'')}</h1><p class="mut" style="margin:0">Here is where your checks stand.</p></div><button class="btn pri" onclick="location.hash='#/upload'">New scan</button></div><div style="height:18px"></div>${bn}
<div class="grid"><div class="card"><div class="sub">Last scan</div><div style="font-weight:600;margin-top:6px">${fd(sc[0].created_at)}</div></div><div class="card"><div class="sub">Duplicates waiting for review</div><div class="num">${c('dup')}</div></div><div class="card"><div class="sub">Suspicious entries</div><div class="num">${c('susp')}</div></div><div class="card"><div class="sub">Total records scanned</div><div class="num">${sc.reduce((a,s)=>a+s.row_count,0).toLocaleString('en-IN')}</div></div></div>
<h2>Recent scans</h2>${scansTable(sc.slice(0,8))}<p class="sub">New files are compared with scans from the last 24 hours. Stored data is erased automatically after 24 hours.</p>`}
async function history(){const sc=await all(()=>sb.from('scans').select('*').order('created_at',{ascending:false}));
V.innerHTML=`<h1>Scan history</h1><p class="mut">Records from the last 24 hours are included in every comparison. Older data is erased automatically, so only the summary stays here.</p>${await banner()}${sc.length?scansTable(sc):'<p class="mut">No scans yet.</p>'}`}
/* ---------- upload ---------- */
const fmt=v=>v instanceof Date?dt(v)||'':String(v??'');
/*E1*/
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function ymd(y,m,d){y=+y;m=+m;d=+d;if(y<100)y+=y>=70?1900:2000;if(!(y>=1990&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31))return null;const t=new Date(Date.UTC(y,m-1,d));return t.getUTCMonth()===m-1&&t.getUTCDate()===d?`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`:null}
function dt(v){
if(v instanceof Date){if(isNaN(v))return null;const d=new Date(v.getTime()+432e5);return ymd(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate())}
if(typeof v==='number'){if(v>=20000&&v<=80000){const d=new Date(Math.round((v-25569)*864e5));return ymd(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate())}return null}
if(typeof v!=='string')return null;
let s=v.trim().replace(/^'+/,'');if(!s)return null;
s=s.replace(/[T\s]+\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?\s*([ap]\.?m\.?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i,'').trim();
let m;
if(/^\d{5}(\.\d+)?$/.test(s))return dt(parseFloat(s));
if(m=s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/))return ymd(m[1],m[2],m[3]);
if(m=s.match(/^(\d{4})(\d{2})(\d{2})$/))return ymd(m[1],m[2],m[3]);
if(m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})$/))return ymd(m[3],m[2],m[1])||ymd(m[3],m[1],m[2]);
if(m=s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\/\-.,]+([A-Za-z]{3,9})\.?[\s\/\-.,]+(\d{4}|\d{2})$/)){const mo=MON[m[2].slice(0,3).toLowerCase()];return mo?ymd(m[3],mo,m[1]):null}
if(m=s.match(/^([A-Za-z]{3,9})\.?[\s\/\-.,]+(\d{1,2})(?:st|nd|rd|th)?[\s\/\-.,]+(\d{4})$/)){const mo=MON[m[1].slice(0,3).toLowerCase()];return mo?ymd(m[3],mo,m[2]):null}
return null}
const num=v=>{if(typeof v==='number')return isFinite(v)?v:null;const s=String(v??'').trim();if(!s)return null;const n=parseFloat(s.replace(/[^0-9.\-]/g,''));return isNaN(n)?null:(/^\(.*\)$/.test(s)?-Math.abs(n):n)};
/*E1END*/
const guess=(h,k)=>k==='date'?/date/i.test(h):k==='invoice'?!/date/i.test(h)&&/inv|bill|voucher/i.test(h):k==='name'?/name|party|customer|client|particular/i.test(h)&&!/inv/i.test(h):k==='phone'?/phone|mobile|contact|cell/i.test(h):/amount|total|value|price|debit|credit/i.test(h);
function computeMap(){const sv=SET.mappings[ST.kind]||{},hd=ST.f.head;ST.map={};ST.auto={};FIELDS.forEach(([k])=>{let i=sv[k]?hd.indexOf(sv[k]):-1;if(i<0)i=hd.findIndex(h=>guess(h,k));if(i>=0){ST.map[k]=String(i);ST.auto[k]=String(i)}else ST.map[k]=''})}
async function readFile(f){const csv=/\.csv$/i.test(f.name);
const wb=csv?XLSX.read(await f.text(),{type:'string',raw:true}):XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:true}),
a=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''}),blank=x=>String(x).trim()==='',hi=a.findIndex(r=>r.filter(x=>!blank(x)).length>=2);if(hi<0)throw 0;
const total=r=>r.some(x=>typeof x==='string'&&/^\s*(grand\s+)?totals?\s*:?\s*$/i.test(x));
return{name:f.name,size:f.size,head:a[hi].map((h,i)=>String(h||'Column '+(i+1)).trim()),rows:a.slice(hi+1).filter(r=>r.some(x=>!blank(x))&&!total(r))}}
async function pick(f){if(!f)return;if(!/\.(xlsx|xls|csv)$/i.test(f.name)){alert('Please choose an Excel (.xlsx, .xls) or CSV file.');return}
try{ST.f=await readFile(f);if(!ST.f.rows.length)throw 0}catch(e){ST.f=null;alert('We couldn’t read any records in this file. Check that it has a header row and at least one record.');return}computeMap();upload()}
async function upload(){const F=ST.f,ok=()=>F&&ST.map.name&&ST.map.amount;
V.innerHTML=`<h1>New scan</h1><p class="mut">Four quick steps. We remember your choices for next time.</p><h2>1. Upload the file</h2>${F?`<div class="card row sp"><div><b>${esc(F.name)}</b><div class="sub">${(F.size/1024).toFixed(0)} KB · ${F.rows.length} rows</div></div><button class="btn sm" id="rm">Replace file</button></div>`:`<div class="drop" id="dz"><b>Drop your Excel or CSV file here</b><div class="mut">or click to browse</div></div>`}<input type="file" id="fi" accept=".xlsx,.xls,.csv" hidden>
<h2>2. What kind of records are these?</h2><div class="opts">${KINDS.map(k=>`<label class="opt"><input type="radio" name="k" value="${k}" ${ST.kind===k?'checked':''}>${k}</label>`).join('')}</div>
${F?`<h2>3. Match the columns</h2><div class="card"><p class="mut" style="margin:0">Detected columns are marked. Change any that look wrong. Name and Amount are required.</p><div class="map">${FIELDS.map(([k,l])=>`<div><label>${l}${ST.auto[k]!==undefined&&ST.map[k]===ST.auto[k]?' <span class="pill cf">detected</span>':''}</label><select data-f="${k}"><option value="">${k==='name'||k==='amount'?'Choose a column':'Not in my file'}</option>${F.head.map((h,i)=>`<option value="${i}" ${ST.map[k]===String(i)?'selected':''}>${esc(h)}</option>`).join('')}</select></div>`).join('')}</div><div class="sc"><table><tr>${F.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${F.rows.slice(0,5).map(r=>`<tr>${F.head.map((_,i)=>`<td>${esc(fmt(r[i]))}</td>`).join('')}</tr>`).join('')}</table></div></div>`:''}
<h2>4. How strict should the check be?</h2><div class="opts" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))"><label class="opt"><input type="radio" name="s" value="normal" ${ST.strict==='normal'?'checked':''}><b>Normal</b> (recommended)<div class="sub">Finds likely duplicates without too many false matches.</div></label><label class="opt"><input type="radio" name="s" value="strict" ${ST.strict==='strict'?'checked':''}><b>Strict</b><div class="sub">Uses stronger rules and flags more possible duplicates.</div></label></div>
<p class="sub" style="margin-top:20px">Your file is read in your browser. Only the columns you match are stored, and they are erased after 24 hours.</p><p><button class="btn pri lgb" id="go" ${ok()?'':'disabled'}>Start scan</button></p>`;
const fi=$('#fi'),dz=$('#dz');if(dz){dz.onclick=()=>fi.click();dz.ondragover=e=>{e.preventDefault();dz.classList.add('on')};dz.ondragleave=()=>dz.classList.remove('on');dz.ondrop=e=>{e.preventDefault();pick(e.dataTransfer.files[0])}}
fi.onchange=()=>pick(fi.files[0]);if($('#rm'))$('#rm').onclick=()=>{ST.f=null;upload()};
document.querySelectorAll('[name=k]').forEach(r=>r.onchange=()=>{ST.kind=r.value;if(ST.f){computeMap();upload()}});document.querySelectorAll('[name=s]').forEach(r=>r.onchange=()=>ST.strict=r.value);
document.querySelectorAll('select[data-f]').forEach(s=>s.onchange=()=>{ST.map[s.dataset.f]=s.value;$('#go').disabled=!ok()});$('#go').onclick=()=>location.hash='#/run'}
/* ---------- scan engine ---------- */
/*E2*/
const AL={mohd:'mohammad',md:'mohammad',mohamed:'mohammad',mohammed:'mohammad',muhammad:'mohammad',mohamad:'mohammad',shri:'sri',smt:'',mr:'',mrs:'',ms:'',pvt:'',ltd:'',private:'',limited:'',llp:''};
const nk=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(Boolean).map(w=>Object.prototype.hasOwnProperty.call(AL,w)?AL[w]:w).filter(Boolean).join(' ');
const ik1=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^([A-Z]*)0+(?=\d)/,'$1'),ik2=s=>{const d=String(s||'').replace(/\D/g,'').replace(/^0+/,'');return d.length>=2?d:''};
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return Math.max(m,n);let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
const srt=s=>s.split(' ').sort().join(' '),sim=(a,b)=>{if(!a||!b)return 0;const f=(x,y)=>1-lev(x,y)/Math.max(x.length,y.length);return Math.max(f(a,b),f(srt(a),srt(b)))};
const days=(a,b)=>a.rdate&&b.rdate?Math.abs(Date.parse(a.rdate)-Date.parse(b.rdate))/864e5:null,dn=c=>({High:'Medium',Medium:'Low'}[c]||c);
/* Reasons in order of importance. A record is flagged once, with the strongest reason that applies. */
const RULES=['Exact copy','Same invoice number','Same invoice number, different party','Same name, amount and date','Same phone number and a similar name','Same name','Very similar name and the same amount','Very similar name','Invoice number written differently','Same name and amount, a few days apart','Same phone number, different name','Amount may have a typing mistake','Same name and amount in the same month','Same name and amount (date missing)'],RK={High:3,Medium:2,Low:1},NEVER=/^(Exact copy|Same invoice number)/;
/* Decide whether two records are duplicates. Returns a list of [reason, confidence]. */
function judge(a,b,X){const o=[],P=(r,c)=>o.push([r,c]),nm=a._n&&b._n,same=nm&&a._n===b._n,ns=nm?(same?1:(a._n.length>=3&&b._n.length>=3?sim(a._n,b._n):0)):0,like=ns>=.8,close=ns>=X.th,
amt=a.amount!=null&&b.amount!=null&&Math.abs(a.amount-b.amount)<.005,d=days(a,b),near=d===null||d<=3,
pa=a.phone.length>=8&&b.phone.length>=8,ph=pa&&a.phone===b.phone,hasI=a._i1&&b._i1,inv=hasI&&a._i1===b._i1,sep=hasI&&!inv;
if(X.master){
if(ph)P(like?'Same phone number and a similar name':'Same phone number, different name',like?'High':'Medium');
if(same)P('Same name',pa&&!ph?'Medium':'High');else if(close)P('Very similar name',ph?'High':pa?'Low':'Medium');
return o}
if(inv){if(same&&amt&&(d===null||d===0))P('Exact copy','High');else if(like||!nm)P('Same invoice number','High');else P('Same invoice number, different party',X.purch?'Low':'High')}
else if(hasI&&a._i2&&a._i2===b._i2&&(like||amt))P('Invoice number written differently','Medium');
if(same&&amt){if(d===0)P('Same name, amount and date',sep?'Medium':'High');else if(d===null)P('Same name and amount (date missing)','Low');else if(d<=3)P('Same name and amount, a few days apart',sep?'Low':'Medium');else if(X.strict&&d<=30)P('Same name and amount in the same month','Low')}
else if(close&&!same&&amt&&near)P('Very similar name and the same amount',ph?'High':'Medium');
if(ph&&amt&&near)P(like?'Same phone number and a similar name':'Same phone number, different name',like?(sep?'Medium':'High'):'Medium');
if(X.strict&&same&&!amt&&a.amount&&b.amount&&d!==null&&d<=3){const s=v=>String(Math.abs(v)).replace(/\D/g,'').split('').sort().join(''),r=Math.max(Math.abs(a.amount),Math.abs(b.amount))/Math.min(Math.abs(a.amount),Math.abs(b.amount));if(s(a.amount)===s(b.amount)||r===10)P('Amount may have a typing mistake','Low')}
return o}
function compare(list,X){X.th=X.strict?.75:.85;list.forEach(r=>{r._n=nk(r.name);r._s=srt(r._n);r._i1=ik1(r.invoice);r._i2=ik2(r.invoice)});
const seen=new Set(),best=new Map(),pr=c=>RK[c.confidence]*100-c.pr,orr=c=>c.other.n?c.other.row_no:1e9+(c.other.id||0),better=(x,y)=>{const d=pr(x)-pr(y);return d?d>0:orr(x)<orr(y)};
const test=(a,b)=>{if(!a.n&&!b.n)return;const key=a.k<b.k?a.k+'|'+b.k:b.k+'|'+a.k;if(seen.has(key))return;seen.add(key);
const c=judge(a,b,X);if(!c.length)return;
let[reason,conf]=c.reduce((p,q)=>RK[q[1]]>RK[p[1]]||(RK[q[1]]===RK[p[1]]&&RULES.indexOf(q[0])<RULES.indexOf(p[0]))?q:p);
const rs=SET.rule_stats[reason];if(!NEVER.test(reason)&&rs&&rs.r>=5&&rs.r/(rs.r+Math.max(rs.c,0))>.7)conf=dn(conf);
const[x,y]=a.n&&b.n?(a.row_no>b.row_no?[a,b]:[b,a]):(a.n?[a,b]:[b,a]),cand={rec:x,other:y,rule:'dup',reason,confidence:conf,pr:RULES.indexOf(reason)},cur=best.get(x.k);if(!cur||better(cand,cur))best.set(x.k,cand)};
const bk=fn=>{const m=new Map();list.forEach(r=>{const k=fn(r);if(k)(m.get(k)||m.set(k,[]).get(k)).push(r)});return m},
each=(m,max=60)=>m.forEach(l=>{if(l.length>1&&l.length<=max)for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)test(l[i],l[j])}),
p3=s=>s.replace(/ /g,'').slice(0,3),p5=s=>s.replace(/ /g,'').slice(0,5),amtOK=r=>r.amount!=null&&r.amount!==0;
each(bk(r=>r._i1));each(bk(r=>r._i2));
if(X.master){each(bk(r=>r.phone.length>=8&&r.phone));each(bk(r=>r._n));each(bk(r=>r._n.length>=4&&p5(r._n)),300);each(bk(r=>r._n.length>=4&&p5(r._s)),300)}
else{each(bk(r=>r.phone.length>=8&&amtOK(r)&&r.phone+'|'+r.amount));each(bk(r=>r._n&&amtOK(r)&&r._n+'|'+r.amount));each(bk(r=>r._n.length>=3&&amtOK(r)&&p3(r._n)+'|'+r.amount));each(bk(r=>r._n.length>=3&&amtOK(r)&&p3(r._s)+'|'+r.amount));if(X.strict)each(bk(r=>r._n))}
return[...best.values()]}
/* Things that look wrong in a single record. */
function suspicious(recs,m){const pos=recs.map(r=>r.amount).filter(a=>a>0).sort((a,b)=>a-b),med=pos[Math.floor(pos.length/2)],today=new Date().toLocaleDateString('en-CA'),o=[];
const f=(r,reason,confidence='Medium')=>o.push({rec:r,other:null,rule:'susp',reason,confidence});
recs.forEach(r=>{if(m.name&&!r.name)f(r,'Name is missing');
if(m.amount){if(r.amount==null)f(r,'Amount is missing');else if(r.amount===0)f(r,'Amount is zero');else if(r.amount<0)f(r,'Amount is negative (check if it is a return or credit note)','Low')}
if(m.date){if(!r.rdate){if(String(r.draw??'').trim())f(r,'Date is not readable','Low');else f(r,'Date is missing','Low')}else if(r.rdate>today)f(r,'Date is in the future')}
if(pos.length>=10&&r.amount>med*10)f(r,'Amount is much larger than usual','Low')});return o}
/*E2END*/
async function run(){if(!ST.f)return location.hash='#/upload';if(RUN)return;RUN=true;
V.innerHTML=`<div class="card" style="max-width:560px;margin:40px auto"><h1>Scanning your file…</h1><div class="bar"><i id="pb"></i></div><div id="sl" style="margin-top:18px"></div></div>`;
const N=['Reading file','Cleaning names and numbers','Comparing records','Checking for suspicious entries','Saving results','Done'],set=n=>{$('#pb').style.width=Math.round(n/N.length*100)+'%';$('#sl').innerHTML=N.map((t,i)=>`<div class="st ${i<n?'ok':''}"><b>${i<n?'✓':''}</b>${t}</div>`).join('')},tick=()=>new Promise(r=>setTimeout(r,40));let sid;
try{set(1);await tick();const g=(r,k)=>ST.map[k]===''||ST.map[k]==null?'':r[+ST.map[k]],fix=message=>{throw{fix:1,message}};
const recs=ST.f.rows.map((r,i)=>({k:'n'+(i+1),n:1,row_no:i+1,name:String(g(r,'name')??'').trim(),phone:String(g(r,'phone')??'').replace(/\D/g,'').slice(-10),amount:num(g(r,'amount')),draw:g(r,'date'),rdate:dt(g(r,'date')),invoice:String(g(r,'invoice')??'').trim()}));
if(ST.map.amount&&recs.every(r=>r.amount==null))fix('The Amount column appears to be empty or has no usable numbers. Please go back and choose the correct Amount column.');
if(ST.map.name&&recs.every(r=>!r.name))fix('The Name column appears to be empty. Please go back and choose the correct Name column.');
if(ST.map.date){const filled=recs.filter(r=>String(r.draw??'').trim()!=='');if(!filled.length)fix('The Date column appears to be empty. Please go back and choose the correct Date column, or choose “Not in my file”.');
const good=filled.filter(r=>r.rdate).length;if(good/filled.length<.5)fix(`Most values in the Date column cannot be read as dates (for example “${String(filled.find(r=>!r.rdate).draw).slice(0,20)}”). Please choose the correct Date column, or choose “Not in my file”.`)}
set(2);await tick();
/* Compare only with scans of the same kind from the last 24 hours. A scan of the same file name is not compared: it gets replaced by this one. */
const since=new Date(Date.now()-864e5).toISOString(),scs=await all(()=>sb.from('scans').select('id,file_name,kind,created_at').gt('created_at',since).order('created_at')),
same=scs.filter(s=>(s.kind||'')===ST.kind&&(s.file_name||'').toLowerCase()===ST.f.name.toLowerCase()),keep=scs.filter(s=>(s.kind||'')===ST.kind&&!same.includes(s)).map(s=>s.id);
let old=[];for(let i=0;i<keep.length;i+=50){const part=keep.slice(i,i+50);old=old.concat(await all(()=>sb.from('records').select('*').in('scan_id',part).gt('expires_at',now()).order('id')))}
old=old.map(r=>({...r,k:'e'+r.id,n:0,amount:r.amount==null?null:+r.amount,name:r.name||'',phone:r.phone||'',invoice:r.invoice||''}));
set(3);await tick();const fl=compare(recs.concat(old),{strict:ST.strict==='strict',master:ST.kind==='Customers / Parties',purch:ST.kind==='Purchases'});
set(4);await tick();const su=suspicious(recs,ST.map);
set(5);const{data:sc,error}=await sb.from('scans').insert({file_name:ST.f.name,kind:ST.kind,row_count:recs.length}).select().single();if(error)throw error;sid=sc.id;const ids={};
for(let i=0;i<recs.length;i+=500){const{data,error}=await sb.from('records').insert(recs.slice(i,i+500).map(r=>({scan_id:sid,row_no:r.row_no,name:r.name,phone:r.phone,amount:r.amount,rdate:r.rdate,invoice:r.invoice}))).select('id,row_no');if(error)throw error;data.forEach(d=>ids[d.row_no]=d.id)}
const id=r=>r.n?ids[r.row_no]:r.id,rows=fl.concat(su).sort((x,y)=>x.rec.row_no-y.rec.row_no||(x.rule==='dup'?0:1)-(y.rule==='dup'?0:1)).map(f=>({scan_id:sid,record_id:id(f.rec),other_id:f.other?id(f.other):null,rule:f.rule,reason:f.reason,confidence:f.confidence}));
for(let i=0;i<rows.length;i+=500){const{error}=await sb.from('flags').insert(rows.slice(i,i+500));if(error)throw error}
await sb.from('scans').update({flag_count:rows.length}).eq('id',sid);
if(same.length){await sb.from('scans').delete().in('id',same.map(s=>s.id));NOTE=`You scanned “${esc(ST.f.name)}” before, so that earlier scan was replaced by this one.`}
SET.mappings[ST.kind]={};FIELDS.forEach(([k])=>{if(ST.map[k]!=='')SET.mappings[ST.kind][k]=ST.f.head[+ST.map[k]]});await saveSet();
set(6);await tick();ST.f=null;location.hash='#/results/'+sid}
catch(e){if(sid)await sb.from('scans').delete().eq('id',sid);console.error(e);V.innerHTML=`<div class="err" style="max-width:560px;margin:40px auto"><h1>We couldn’t complete the scan</h1><p>${esc(e.fix?e.message:'Something went wrong while saving your results, so nothing was kept. Check your internet connection and try again.')}</p><button class="btn pri" onclick="location.hash='#/upload'">${e.fix?'Fix column mapping':'Try again'}</button></div>`}
finally{RUN=false}}
/* ---------- results ---------- */
async function results(id){const{data:sc}=await sb.from('scans').select('*').eq('id',id).maybeSingle();if(!sc)return location.hash='#/history';
const fl=await all(()=>sb.from('flags').select('*,a:records!flags_record_id_fkey(*),b:records!flags_other_id_fkey(*)').eq('scan_id',id).gt('expires_at',now()).order('id')),nm={};(await all(()=>sb.from('scans').select('id,file_name').order('id'))).forEach(s=>nm[s.id]=s.file_name);R={sc,fl,nm,note:NOTE,flt:'all',f2:null,bn:await banner()};NOTE='';paintR()}
const cell=(a,b,k,f=x=>x)=>`${esc(f(a[k]))}${b?`<div class="sub">${esc(f(b[k]))}</div>`:''}`;
const acts=f=>f.status!=='new'?`<button class="gh" onclick="decide(${f.id},'new')">Undo</button>`:f.rule==='dup'?`<div class="row"><button class="btn sm" onclick="decide(${f.id},'cf')">Confirm duplicate</button><button class="btn sm" onclick="decide(${f.id},'rj')">Not a duplicate</button><button class="gh" onclick="decide(${f.id},'ig')">Ignore</button></div>`:`<div class="row"><button class="btn sm" onclick="decide(${f.id},'cf')">Needs fixing</button><button class="btn sm" onclick="decide(${f.id},'rj')">It’s fine</button><button class="gh" onclick="decide(${f.id},'ig')">Ignore</button></div>`;
function paintR(){const{sc,fl}=R,n=s=>fl.filter(f=>f.status===s).length,list=R.flt==='all'?fl:fl.filter(f=>f.status===R.flt),live=new Date(sc.created_at).getTime()+864e5>Date.now();
const rowH=f=>{const a=f.a,b=f.b,m=x=>x==null?'':Number(x).toLocaleString('en-IN');return`<tr class="${R.f2===f.id?'flash':''}"><td>#${a.row_no}${b?`<div class="sub">matches #${b.row_no}${b.scan_id!==a.scan_id?' (file: '+esc(R.nm[b.scan_id]||'earlier file')+')':''}</div>`:''}</td><td>${cell(a,b,'name')}</td><td>${cell(a,b,'phone')}</td><td>${cell(a,b,'amount',m)}</td><td>${cell(a,b,'rdate')}</td><td>${cell(a,b,'invoice')}</td><td><b>${esc(f.reason)}</b></td><td><span class="pill rj">${f.confidence} confidence</span><div style="margin-top:6px"><span class="pill ${f.status}">${LBL[f.status]}</span></div></td><td>${acts(f)}</td></tr>`};
V.innerHTML=`<div class="row sp"><div><h1>Scan results</h1><p class="mut" style="margin:0">${esc(sc.file_name)} · ${fd(sc.created_at)}</p></div><div class="row"><button class="btn" onclick="dl()">Download data</button><button class="btn" id="del">Delete scan data</button><button class="btn pri" onclick="location.hash='#/upload'">New scan</button></div></div><div style="height:16px"></div>${R.bn}${R.note?`<div class="banner">${R.note}</div>`:''}
<div class="grid"><div class="card"><div class="sub">Total records scanned</div><div class="num">${sc.row_count.toLocaleString('en-IN')}</div></div><div class="card"><div class="sub">Possible duplicates</div><div class="num">${fl.filter(f=>f.rule==='dup').length}</div></div><div class="card"><div class="sub">Suspicious entries</div><div class="num">${fl.filter(f=>f.rule==='susp').length}</div></div><div class="card"><div class="sub">Confirmed duplicates</div><div class="num">${n('cf')}</div></div><div class="card"><div class="sub">Records needing review</div><div class="num">${n('new')}</div></div></div>
${fl.length?`<div class="row" style="margin-bottom:12px">${[['all','All'],['new','Needs review'],['cf','Confirmed']].map(([k,l])=>`<button class="btn sm ${R.flt===k?'pri':''}" onclick="R.flt='${k}';paintR()">${l}</button>`).join('')}</div><div class="card sc" style="padding:0"><table><tr><th>Record</th><th>Name</th><th>Phone</th><th>Amount</th><th>Date</th><th>Invoice</th><th>Why it was flagged</th><th>Confidence / status</th><th>Action</th></tr>${list.map(rowH).join('')||'<tr><td colspan="9" class="mut">Nothing in this view.</td></tr>'}</table></div><p class="sub">The second line in each cell is the record it matches. Records from the last 24 hours are included in every comparison.</p>`
:`<div class="card empty" style="padding:50px 20px"><h2 style="margin-top:0">${sc.flag_count?'The details of this scan were erased':'No duplicates or suspicious entries found'}</h2><p class="mut">${sc.flag_count?'Stored data is erased 24 hours after a scan. Only this summary is kept.':'Your file looks clean.'}</p></div>`}`;
$('#del').onclick=async()=>{if(await ask('Delete this scan?','This will permanently remove the stored records and results associated with this scan.','Delete')){await sb.from('scans').delete().eq('id',sc.id);location.hash='#/history'}}}
async function decide(id,st){const f=R.fl.find(x=>x.id===id),prev=f.status;f.status=st;R.f2=id;paintR();
const{error}=await sb.from('flags').update({status:st}).eq('id',id);if(error){f.status=prev;paintR();return alert('We couldn’t save that choice. Please try again.')}
const s=SET.rule_stats[f.reason]||(SET.rule_stats[f.reason]={c:0,r:0});if(prev==='cf')s.c--;if(prev==='rj')s.r--;if(st==='cf')s.c++;if(st==='rj')s.r++;
R.sc.confirmed_count=R.fl.filter(x=>x.status==='cf').length;await sb.from('scans').update({confirmed_count:R.sc.confirmed_count}).eq('id',R.sc.id);await saveSet()}
