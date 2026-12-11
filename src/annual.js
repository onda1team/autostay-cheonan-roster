
(() => {
 const $=id=>document.getElementById(id),tabs=[$('rosterTab'),$('leaveTab'),$('staffTab')],views=[$('rosterView'),$('annualView'),$('staffView')];
 function show(i,focus=false){
  resetAnnualDrag();document.dispatchEvent(new Event('roster-tab-changed'));
  for(let n=0;n<tabs.length;n++){
   tabs[n].setAttribute('aria-selected',String(n===i));tabs[n].tabIndex=n===i?0:-1;views[n].hidden=n!==i;
  }
  if(i===1){render();refreshInputs(true);}
  if(focus)tabs[i].focus();
 }
 tabs.forEach((tab,i)=>{
  tab.onclick=()=>show(i);
  tab.onkeydown=e=>{const dest={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];if(dest!=null){e.preventDefault();show(dest,true);}};
 });
 function openStaffForm(part){
  show(2);
  const field=$(part?'partName':'name');
  field.scrollIntoView({block:'center'});
  field.focus({preventScroll:true});
 }
 for(const id of ['quickAddStaff','staffJumpAdd'])$(id).onclick=()=>openStaffForm(false);
 for(const id of ['quickAddPart','staffJumpPart'])$(id).onclick=()=>openStaffForm(true);
 function openSkillSettings(){
  show(0);
  const title=$('staffSkillTitle');
  title.scrollIntoView({block:'start'});
  title.focus({preventScroll:true});
 }
 for(const id of ['quickSkill','staffJumpSkill'])$(id).onclick=openSkillSettings;
 const storageKey='autostay-leave-2027-preview-v1';
 function getLog(){try{return JSON.parse(localStorage.getItem(storageKey))??{};}catch{return {};}}
 const rawLog=getLog(), uses=new Map(Object.entries(rawLog.records??{}).filter(([,v])=>Array.isArray(v)));
 $('annualMonthly').value=rawLog.monthly===11?'11':'8';
 const monthly=()=>Number($('annualMonthly').value)===11?11:8;
 function saveLog(){try{localStorage.setItem(storageKey,JSON.stringify({records:Object.fromEntries(uses),monthly:monthly()}));return true;}catch{return false;}}
 const emptyArchive=JSON.parse(document.getElementById('archiveData').textContent),archiveKey='autostay-annual-2026-local-v1';
 let archive=emptyArchive;
 try{archive=JSON.parse(localStorage.getItem(archiveKey))??emptyArchive;}catch{}
 function checkedArchive(o){
  const cols={'주4일제 사용 합계':7,'주5일제 사용 합계':6,'고정 알바 휴무 합계':2,'잔여 시간':2};
  if(!o||!Array.isArray(o.dateEntries)||o.dateEntries.length>600||!o.summaries||typeof o.summaries!=='object')return false;
  return o.dateEntries.every(x=>Array.isArray(x)&&x.length===2&&/^2026-\d{2}-\d{2}$/.test(x[0])&&typeof x[1]==='string'&&x[1].length<=500)
    &&Object.keys(o.summaries).every(k=>Object.hasOwn(cols,k)&&Array.isArray(o.summaries[k])&&o.summaries[k].length<=200&&o.summaries[k].every(row=>Array.isArray(row)&&row.length===cols[k]&&row.every(x=>x===null||typeof x==='number'||(typeof x==='string'&&x.length<=500))));
 }
 if(!checkedArchive(archive))archive=emptyArchive;

 const headers={
 '주4일제 사용 합계':['이름','반차 횟수','연차 횟수','반차 사용 시간','연차 사용 시간','총 사용 시간','추가 시간'],
 '주5일제 사용 합계':['이름','연차 횟수','반차 횟수','일반 사용 시간','원본 설날 사용 시간','총 사용 시간'],
 '고정 알바 휴무 합계':['이름','휴무 횟수'],
 '잔여 시간':['이름','잔여 시간']
 };
 for(let m=6;m<=12;m++){const option=document.createElement('option');option.value=String(m).padStart(2,'0');option.textContent=m+'월';$('archiveMonth').append(option);}
 function archiveRows(){
  const body=$('archiveRows'),m=$('archiveMonth').value;body.replaceChildren();
  for(const [date,event] of archive.dateEntries)if(!m||date.slice(5,7)===m){
   const row=body.insertRow();row.insertCell().textContent=date;row.insertCell().textContent=event;
  }
  if(!body.rows.length){const td=body.insertRow().insertCell();td.colSpan=2;td.textContent=archive.dateEntries.length?'이 달의 날짜별 기록이 없어요.':'날짜별 내역은 공개하지 않아요.';}
 }
 $('archiveMonth').onchange=archiveRows;
 function drawArchiveSummaries(){
  $('archiveSummaries').replaceChildren();
  for(const [title,rows] of Object.entries(archive.summaries)){
  const details=document.createElement('details'),summary=document.createElement('summary'),wrap=document.createElement('div'),table=document.createElement('table');
  wrap.className='tableWrap';table.className='annual-ledger';summary.textContent=title;details.open=title==='잔여 시간';
  const head=table.createTHead().insertRow();
  for(const label of headers[title]??[]){const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);}
  const body=table.createTBody();for(const vals of rows){const row=body.insertRow();vals.forEach(v=>row.insertCell().textContent=v??'—');}
  wrap.append(table);details.append(summary,wrap);$('archiveSummaries').append(details);
  }
 }
 function refreshArchive(){
  archiveRows();drawArchiveSummaries();$('archiveClear').hidden=!archive.dateEntries.length;
 }
 function saveArchive(payload){
  if(!checkedArchive(payload)||!payload.dateEntries.length)throw Error();
  if(archive.dateEntries.length&&!confirm('현재 이 브라우저에 저장한 2026년 기록을 가져온 자료로 바꿀까요?'))return false;
  localStorage.setItem(archiveKey,JSON.stringify(payload));archive=payload;
  refreshArchive();render();$('archiveLocalStatus').textContent='이 브라우저에만 저장했어요.';
  return true;
 }
 $('archiveLocal').onchange=async e=>{
  const f=e.target.files?.[0];e.target.value='';if(!f)return;
  try{if(f.size>500000)throw Error();saveArchive(JSON.parse(await f.text()));}
  catch{$('archiveLocalStatus').textContent='2026년 오토스테이 기록 JSON 파일을 열 수 없어요.';}
 };
 const archiveOrigin='https://autostay-roster-leave-preview.grownchar2.chatgpt.site';
 let archiveWindow=null,archiveNonce='';
 $('archiveFromAccount').onclick=()=>{
  archiveNonce=crypto.randomUUID();
  archiveWindow=window.open(archiveOrigin+'/2026-import.html#'+archiveNonce,'_blank','popup,width=540,height=540');
  $('archiveLocalStatus').textContent=archiveWindow?'열린 창에서 불러오기를 누르면 이 화면에 자료가 표시돼요.':'창이 차단됐어요. 아래 파일 가져오기를 이용할 수 있어요.';
 };
 window.addEventListener('message',event=>{
  if(event.origin!==archiveOrigin||!archiveWindow||event.source!==archiveWindow||event.data?.type!=='autostay-2026-import'||event.data.nonce!==archiveNonce)return;
  try{
   const ok=saveArchive(event.data.payload);
   archiveWindow.postMessage({type:'autostay-2026-import-reply',nonce:archiveNonce,ok},archiveOrigin);
  }catch{$('archiveLocalStatus').textContent='기록을 저장하지 못했어요. 파일 가져오기를 이용해 주세요.';}
  finally{archiveWindow=null;archiveNonce='';}
 });
 $('archiveClear').onclick=()=>{
  if(!confirm('이 브라우저에 저장된 2026년 기록만 지울까요? 원본 파일과 근무표는 그대로예요.'))return;
  try{localStorage.removeItem(archiveKey);archive=emptyArchive;refreshArchive();render();$('archiveLocalStatus').textContent='이 브라우저의 날짜별 사본만 지웠어요. 기본 엑셀 집계는 그대로예요.';}
  catch{$('archiveLocalStatus').textContent='브라우저 저장소에서 기록을 지우지 못했어요.';}
 };
 refreshArchive();
 function readRoster(){try{return JSON.parse(localStorage.getItem('autostay-cheonan-roster-v1'))??{};}catch{return {};}}
 function listPeople(){
  const state=readRoster();
  const rank=new Map([...(Array.isArray(state.skillOrder)?state.skillOrder:[]),...(Array.isArray(state.partOrder)?state.partOrder:[])].map((id,i)=>[id,i]));
  return (state.people??[]).filter(p=>!p.inactiveSince)
   .sort((a,b)=>Number(a.kind==='part')-Number(b.kind==='part')||(rank.get(a.id)??1e6)-(rank.get(b.id)??1e6))
   .map(p=>({...p,displayRole:displayTitleFor(p,state.skillProfiles?.[p.id]?.title),hire:state.skillProfiles?.[p.id]?.started??''}));
 }
 function listStaff(){return listPeople().filter(p=>p.kind==='staff');}
 function syncAnnualPeople(){
  const sel=$('annualPerson'),keep=sel.value, staff=activeAnnualStaff();
  sel.replaceChildren(...staff.map(p=>{const item=document.createElement('option');item.value=p.id;item.textContent=p.name+(p.kind==='part'?' (알바)':'');return item;}));
  if(staff.some(p=>p.id===keep))sel.value=keep;
 }
 const yearSelect=$('annualYear'),yearMin=2027,yearMax=2037;
 for(let year=yearMin+1;year<=yearMax;year++)yearSelect.add(new Option(year+'년',String(year)));
 const viewYear=()=>Number(yearSelect.value), ledgerYear=()=>Math.max(yearMin,viewYear());
 const bounds=(year=ledgerYear())=>({first:year+'-01-01',last:year+'-12-31'});
 const exclusionKey='autostay-annual-excluded-v1', removeType='application/x-autostay-annual-person';
 let excluded=[];
 try{const saved=JSON.parse(localStorage.getItem(exclusionKey));if(Array.isArray(saved))excluded=saved.filter(r=>r&&typeof r.key==='string'&&typeof r.name==='string'&&Number.isInteger(r.year));}catch{}
 const hideKey=(history,value)=>(history?'archive:':'staff:')+value;
 const applies=(record,year)=>record.year===2026?year===2026:year>=record.year;
 const isExcluded=(key,year=viewYear())=>excluded.some(r=>r.key===key&&applies(r,year));
 const activeAnnualStaff=()=>listStaff().filter(p=>!isExcluded(hideKey(false,p.id)));
 function saveExclusions(next){
  try{localStorage.setItem(exclusionKey,JSON.stringify(next));excluded=next;return true;}
  catch{$('annualRosterManageStatus').textContent='브라우저에 저장하지 못했어요. 명단은 그대로예요.';return false;}
 }
 function excludeAnnual(key,name,year){
  if(year!==viewYear()||isExcluded(key,year))return;
  const scope=year===2026?'2026년 현황판':year+'년 이후 연차 현황판';
  if(!confirm(name+'님을 '+scope+'에서 뺄까요? 연차 내역과 근무표는 그대로 남아요.'))return;
  const next=excluded.filter(r=>r.key!==key).concat({key,name,year});
  if(!saveExclusions(next))return;
  render();refreshInputs(true);$('annualRosterManageStatus').textContent=name+'님을 연차 명단에서 뺐어요.';
 }
 let dragAnnual=null;
 const tray=$('annualDropTray');
 function resetAnnualDrag(){
  if(dragAnnual?.tile)delete dragAnnual.tile.dataset.dragging;
  dragAnnual=null;tray.hidden=true;delete tray.dataset.over;
 }
 function dropAnnual(){
  const d=dragAnnual;resetAnnualDrag();
  if(d)excludeAnnual(d.key,d.name,d.year);
 }
 function wireAnnualDrag(tile,key,name){
  const grip=document.createElement('span');grip.textContent='⠿';grip.className='annual-drag-grip';grip.setAttribute('aria-hidden','true');tile.append(grip);
  tile.draggable=true;tile.title='이름을 명단에서 빼기 영역으로 드래그';
  function start(){
   resetAnnualDrag();dragAnnual={key,name,tile,year:viewYear()};return dragAnnual;
  }
  const showTarget=()=>{tray.hidden=false;tile.dataset.dragging='true';};
  tile.ondragstart=e=>{
   if(!e.dataTransfer)return;
   start();showTarget();e.dataTransfer.effectAllowed='move';e.dataTransfer.setData(removeType,key);
  };
  tile.ondragend=resetAnnualDrag;
  function over(e){if(tray.hidden)return false;const r=tray.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;}
  grip.onpointerdown=e=>{
   if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
   e.preventDefault();const d=start();d.pointer=e.pointerId;d.touch=true;d.origin=[e.clientX,e.clientY];grip.setPointerCapture?.(e.pointerId);
  };
  grip.onpointermove=e=>{
   if(dragAnnual?.tile!==tile||!dragAnnual?.touch||dragAnnual.pointer!==e.pointerId)return;
   e.preventDefault();
   if(tray.hidden){if(Math.hypot(e.clientX-dragAnnual.origin[0],e.clientY-dragAnnual.origin[1])<6)return;showTarget();}
   if(over(e))tray.dataset.over='true';else delete tray.dataset.over;
  };
  grip.onpointerup=e=>{
   if(dragAnnual?.tile!==tile||!dragAnnual?.touch||dragAnnual.pointer!==e.pointerId)return;
   e.preventDefault();if(over(e))dropAnnual();else resetAnnualDrag();
  };
  grip.onpointercancel=()=>{if(dragAnnual?.tile===tile)resetAnnualDrag();};
 }
 window.addEventListener('blur',resetAnnualDrag);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')resetAnnualDrag();});
 tray.ondragover=e=>{
  if(!dragAnnual||dragAnnual.touch)return;
  e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='move';tray.dataset.over='true';
 };
 tray.ondragleave=()=>{delete tray.dataset.over;};
 tray.ondrop=e=>{
  if(!dragAnnual||dragAnnual.touch||e.dataTransfer?.getData(removeType)!==dragAnnual.key)return;
  e.preventDefault();dropAnnual();
 };
 function drawExclusions(selected){
  const year=viewYear(),available=excluded.filter(r=>applies(r,year)),restore=$('annualRestore'),list=$('annualRestoreList'),remove=$('annualExcludeSelected');
  list.replaceChildren();restore.hidden=!available.length;
  remove.hidden=!selected;remove.onclick=()=>{if(selected)excludeAnnual(selected.key,selected.name,year);};
  for(const item of available){
   const button=document.createElement('button');button.type='button';button.textContent=item.name+' 다시 표시';
   button.onclick=()=>{
    if(!saveExclusions(excluded.filter(x=>x!==item)))return;
    render();refreshInputs(true);$('annualRosterManageStatus').textContent=item.name+'님을 다시 표시했어요.';
   };
   list.append(button);
  }
 }
 const dateAutoKey='autostay-annual-auto-date-v1';
 let dateAuto=false,midnightTimer=null;
 try{dateAuto=localStorage.getItem(dateAutoKey)==='true';}catch{}
 function koreaDefault(now=Date.now()){
  const {first,last}=bounds(),day=new Date(now+9*3600000).toISOString().slice(0,10);
  return day<first?first:day>last?last:day;
 }
 function saveAuto(enabled){
  dateAuto=enabled;try{localStorage.setItem(dateAutoKey,String(enabled));}catch{}
  $('annualAutoDate').setAttribute('aria-pressed',String(enabled));
 }
 function syncAutoDate(update=true){
  clearTimeout(midnightTimer);
  $('annualAutoDate').setAttribute('aria-pressed',String(dateAuto));
  if(!dateAuto)return;
  const now=Date.now(),day=koreaDefault(now),input=$('annualAsOf');
  if(input.value!==day){input.value=day;if(update)render();}
  const shifted=now+9*3600000,delay=86400000-(shifted%86400000)+45;
  midnightTimer=setTimeout(syncAutoDate,delay);
 }
 function setAnnualDate(yearChanged=false){
  const {first,last}=bounds(),date=$('annualAsOf');
  date.min=first;date.max=last;
  if(yearChanged||!date.value||date.value<first||date.value>last)date.value=dateAuto?koreaDefault():first;
  $('annualUseDate').min=first;
 }
 setAnnualDate();
 $('annualAutoDate').onclick=()=>{saveAuto(!dateAuto);syncAutoDate();};
 window.addEventListener('pageshow',()=>syncAutoDate());
 window.addEventListener('focus',()=>syncAutoDate());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncAutoDate();});
 const clean=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s));
 const toIso=d=>d.toISOString().slice(0,10);
 function anniversary(hire,months){
  const [y,m,d]=hire.split('-').map(Number), lastDay=new Date(Date.UTC(y,m+months,0)).getUTCDate();
  return toIso(new Date(Date.UTC(y,m+months-1,Math.min(d,lastDay))));
 }
 function earned(hire,year=ledgerYear()){
  const {first,last}=bounds(year);
  if(!clean(hire)||hire>last)return [];
  if(anniversary(hire,12)<=first)return [{date:first,amount:120,label:'1년 이상 근무'}];
  return Array.from({length:11},(_,i)=>({date:anniversary(hire,i+1),amount:monthly(),label:'월 개근 적립 (예시)'})).filter(x=>x.date>=first&&x.date<=last);
 }
 function profile(){
  const all=activeAnnualStaff(), key=$('annualPerson').value;
  const p=all.find(x=>x.id===key)??all[0]??{id:'',hire:''};
  if(!uses.has(p.id))uses.set(p.id,[]);
  return {...p,uses:uses.get(p.id)};
 }
 const current=()=>$('annualAsOf').value;
 const carryKey='autostay-annual-carry-mode-v1',carryModes=['off','underOne','all'];
 let carryModesByYear={};
 try{const saved=JSON.parse(localStorage.getItem(carryKey));if(saved&&typeof saved==='object'&&!Array.isArray(saved))carryModesByYear=saved;}catch{}
 const carryMode=year=>carryModes.includes(carryModesByYear[year])?carryModesByYear[year]:'off';
 function priorBalance(person,year){
  if(year===2026){
   const staff=listStaff(),matched=legacyNames().filter(p=>legacyMember(p,staff)?.id===person.id);
   if(matched.length!==1)return null;
   const d=legacyState(matched[0]);
   if(d.base==null)return null;
   return d.base+d.records.filter(x=>x.date<='2026-12-31').reduce((sum,x)=>sum+x.amount,0);
  }
  if(!clean(person.hire))return null;
  return ledger(person,bounds(year).last).reduce((sum,x)=>sum+x.amount,0);
 }
 function carriedIn(person,year){
  if(!person.id||year<yearMin||year>yearMax)return 0;
  const mode=carryMode(year),{first}=bounds(year),known=clean(person.hire);
  if(mode==='off'||(known&&person.hire>=first))return 0;
  if(mode==='underOne'&&(!known||anniversary(person.hire,12)<=first))return 0;
  return Math.max(0,priorBalance(person,year-1)??0);
 }
 $('annualCarryMode').onchange=e=>{
  const year=viewYear(),mode=e.target.value;
  if(year<yearMin||!carryModes.includes(mode))return;
  const next={...carryModesByYear,[year]:mode};
  try{localStorage.setItem(carryKey,JSON.stringify(next));carryModesByYear=next;render();}
  catch{e.target.value=carryMode(year);$('annualCarryInfo').textContent='브라우저에 설정을 저장하지 못했어요.';}
 };
 function ledger(person,until){
  const year=Number(until.slice(0,4)),{first,last}=bounds(year);
  const amount=carriedIn(person,year),carry=amount>0?[{date:first,amount,type:'carry',label:(year-1)+'년 잔여 연차 이월'}]:[];
  return [...carry,...earned(person.hire,year),...person.uses.filter(x=>x.date>=person.hire&&x.date>=first&&x.date<=last)]
   .filter(x=>x.date<=until).sort((a,b)=>a.date.localeCompare(b.date)||b.amount-a.amount);
 }
 function appendSignContent(tile,name,remaining,unknown,dayHours=11){
  const nameNode=document.createElement('span'),hours=document.createElement('span');
  nameNode.className='sign-name';nameNode.textContent=name;
  hours.className=remaining==null?'sign-hours sign-unknown'+(unknown==='입사일 미등록'?' hire-missing':''):'sign-hours';
  hours.textContent=remaining==null?unknown:remaining+'시간';
  if(remaining!=null){
   const level=remaining<=dayHours?'low':remaining<=2*dayHours?'mid':'high';
   hours.dataset.balance=level;
   if(level==='low'){
    const tears=document.createElement('span');tears.className='sign-tears';tears.setAttribute('aria-hidden','true');
    for(let i=0;i<3;i++)tears.append(document.createElement('i'));
    tile.append(tears);
   }
  }
  tile.append(nameNode,hours);
 }
 const legacyKey='autostay-2026-live-records-v1';
 let legacy={people:{},selected:''};
 try{const saved=JSON.parse(localStorage.getItem(legacyKey));if(saved&&saved.people&&typeof saved.people==='object')legacy={people:saved.people,selected:typeof saved.selected==='string'?saved.selected:''};}catch{}
 const legacyHave=(o,k)=>Object.hasOwn(o,k)?o[k]:undefined;
 const legacyNumber=v=>typeof v==='number'&&Number.isFinite(v);
 const legacyAmount=n=>String(Math.round(n*100)/100);
 function legacyNames(){
  const m=new Map(),groups=['잔여 시간','주4일제 사용 합계','주5일제 사용 합계'];
  const refs=groups.flatMap(group=>(archive.summaries[group]??[]).map(row=>String(row[0]??'').trim()));
  function keyFor(name){
   if(!/^[가-힣]{2}$/.test(name))return name;
   const full=[...new Set(refs.filter(n=>/^[가-힣]{3}$/.test(n)&&n.endsWith(name)))];
   if(full.length!==1)return name;
   // Keep separate entries if both have already been edited in this browser.
   return legacyHave(legacy.people,name)?name:full[0];
  }
  for(const group of groups){
   for(const row of archive.summaries[group]??[]){
    const original=typeof row[0]==='string'?row[0].trim():'';
    if(!original)continue;
    const name=keyFor(original),p=m.get(name)??{name,balance:null,four:false,five:false,used4:null,used5:null,full:null,half:null,positive:0};
    if(group==='잔여 시간'&&legacyNumber(row[1]))p.balance=row[1];
    if(group==='주4일제 사용 합계'){
     p.four=true;if(legacyNumber(row[5]))p.used4=row[5];
     if(legacyNumber(row[1]))p.half=(p.half??0)+row[1];if(legacyNumber(row[2]))p.full=(p.full??0)+row[2];
     const extra=typeof row[6]==='string'?row[6].match(/^\s*(\d+(?:\.\d+)?)(?:\s*\(|\s*$)/):null;
     if(legacyNumber(row[6])&&row[6]>0)p.positive=row[6];else if(extra)p.positive=Number(extra[1]);
    }
    if(group==='주5일제 사용 합계'){p.five=true;if(legacyNumber(row[5]))p.used5=row[5];
     if(legacyNumber(row[1]))p.full=(p.full??0)+row[1];if(legacyNumber(row[2]))p.half=(p.half??0)+row[2];}
    m.set(name,p);
   }
  }
  return [...m.values()];
 }
 function legacyMember(p,staff=listStaff()){
  const exact=staff.filter(x=>x.name.trim()===p.name),short=p.name.slice(-2);
  const aliases=/^[가-힣]{3}$/.test(p.name)?staff.filter(x=>x.name.trim()===short):[];
  return exact.length===1?exact[0]:exact.length===0&&aliases.length===1?aliases[0]:null;
 }
 function legacyCandidate(p){
  const used=(p.used4??0)+(p.used5??0);
  if(p.used4==null&&p.used5==null)return null;
  const hire=legacyMember(p)?.hire??'';
  let grant=null,label='',oldBalance=null;
  if(clean(hire)&&hire<='2025-01-01'){grant=120;label='입사일 기준 연초 120시간 가정';}
  else if(clean(hire)&&hire>='2026-01-01'&&hire<='2026-12-03'){
   const months=Array.from({length:11},(_,i)=>anniversary(hire,i+1)).filter(date=>date<='2026-12-03').length;
   grant=months*8;oldBalance=months*11-used+p.positive;label='12월 3일 기준 월 개근 '+months+'회 × 8시간';
  }else if(!clean(hire)){grant=120;label='연초 120시간 부여 대상이라는 가정';}
  if(grant==null)return {used};
  return {used,grant,balance:grant-used+p.positive,oldBalance,label,apply:clean(hire)};
 }
 function legacyState(p){
  const d=legacyHave(legacy.people,p.name);
  return {base:legacyNumber(d?.base)?d.base:p.balance,override:legacyNumber(d?.base),period:[4,5].includes(d?.period)?d.period:p.four===p.five?0:p.four?4:5,
   records:Array.isArray(d?.records)?d.records:[]};
 }
 function legacySave(name,record){
  const replacement={...legacy,people:{...legacy.people,[name]:record}};
  try{localStorage.setItem(legacyKey,JSON.stringify(replacement));legacy=replacement;return true;}catch{return false;}
 }
 function legacyVisible(){return legacyNames().filter(p=>!isExcluded(hideKey(true,p.name),2026));}
 function legacyPerson(){const people=legacyVisible();return people.find(p=>p.name===legacy.selected)??people[0];}
 const formatBalance=v=>v==null?'확인 필요':legacyAmount(v)+'시간';
 function legacyView(){
  const staff=listStaff(),rank=new Map(staff.map((u,i)=>[u.id,i]));
  const people=legacyVisible().sort((a,b)=>(rank.get(legacyMember(a,staff)?.id)??1e6)-(rank.get(legacyMember(b,staff)?.id)??1e6)),panel=$('oldAnnualWorking'),p=people.find(x=>x.name===legacy.selected)??people[0],grid=$('annualRosterNeon');
  panel.hidden=!p;grid.hidden=false;grid.replaceChildren();
  drawExclusions(p?{key:hideKey(true,p.name),name:p.name}:null);
  $('annualStats').hidden=false;$('annualHireInfo').hidden=!p;
  if(!p){
   const filteredAll=legacyNames().length>0;
   $('annualSummary').textContent=filteredAll?'2026년 연차 현황판에 표시할 직원이 없어요.':'2026년 엑셀 자료를 가져오면 정확한 잔여시간이 표시돼요.';
   for(const id of ['annualEarned','annualUsed','annualLeft'])$(id).textContent='—';
   delete $('annualLeft').dataset.balance;
   for(const member of filteredAll?[]:staff){
    const tile=document.createElement('button');tile.type='button';tile.className='annual-sign';tile.setAttribute('aria-pressed','false');
    if(member.displayRole)tile.dataset.roleColor=member.displayRole;
    appendSignContent(tile,member.name,null,'자료 없음',weeklyDaysFor(member)===5?8:11);
    tile.setAttribute('aria-label',member.name+' · 2026년 자료 없음');
    tile.onclick=()=>$('archiveLocal').focus();
    grid.append(tile);
   }
   if(filteredAll||!staff.length){const empty=document.createElement('p');empty.textContent='아직 표시할 직원이 없어요.';grid.append(empty);}
   return;
  }
  legacy.selected=p.name;
  for(const person of people){
   const d=legacyState(person), net=d.records.reduce((n,x)=>n+x.amount,0),left=d.base==null?null:d.base+net;
   const button=document.createElement('button');button.type='button';button.className='annual-sign';
   const guess=left==null?legacyCandidate(person):null;
   const member=legacyMember(person,staff),estimate=guess?.apply&&legacyNumber(guess.balance)?guess.balance:null;
   if(member?.displayRole)button.dataset.roleColor=member.displayRole;
   appendSignContent(button,person.name,left??estimate,member&&!clean(member.hire)?'입사일 미등록':'확인 필요',(d.period||(member?weeklyDaysFor(member):4))===5?8:11);
   if(left==null&&estimate!=null){const tag=document.createElement('small');tag.className='sign-estimate';tag.textContent='계산값';button.append(tag);}
   button.setAttribute('aria-label',person.name+' 잔여 연차 '+formatBalance(left??estimate)+(left==null&&estimate!=null?' 계산값':''));
   button.setAttribute('aria-pressed',String(person.name===p.name));button.dataset.legacyName=person.name;
   button.onclick=()=>{
    legacy.selected=person.name;$('oldAnnualStatus').textContent='';legacyView();
    [...grid.children].find(x=>x.dataset.legacyName===person.name)?.focus({preventScroll:true});
   };
   wireAnnualDrag(button,hideKey(true,person.name),person.name);grid.append(button);
  }
  const d=legacyState(p),left=d.base==null?null:d.base+d.records.reduce((n,x)=>n+x.amount,0);
  $('oldAnnualName').textContent=p.name;$('oldAnnualLedgerTitle').textContent=p.name+' 연차표';$('oldAnnualBalance').textContent=formatBalance(left);
  $('oldAnnualBase').textContent=d.base==null?'엑셀 잔여시간 칸이 비어 있어요. 확인한 기준 잔여 시간을 먼저 저장하세요.':(d.override?'저장한 기준 잔여':'엑셀 저장 잔여')+' '+formatBalance(d.base);
  $('oldAnnualBaseValue').value=d.base??'';
  const candidate=legacyCandidate(p),staleGuess=p.balance==null&&d.override&&candidate?.oldBalance===d.base&&candidate.balance!==d.base;
  const guess=d.base==null||staleGuess?candidate:null, help=$('oldAnnualEstimate'),fill=$('oldAnnualEstimateFill');
  const proposed=guess?.apply&&legacyNumber(guess.balance)?guess.balance:null;
  const showBalance=left??proposed, usedOriginal=candidate?.used;
  const addedUse=d.records.reduce((sum,entry)=>sum+Math.max(0,-entry.amount),0);
  $('annualSummary').textContent=p.name+' · 2026년 엑셀'+(left==null&&proposed!=null?' · 남은 시간은 계산값':'')+(staleGuess?' · 저장한 기준 확인 필요':'');
  const legacyCount=type=>p[type]==null?'—':String(p[type]+d.records.filter(entry=>entry.type===type).length)+'회';
  $('oldAnnualBreakdown').textContent='연차 '+legacyCount('full')+' · 반차 '+legacyCount('half');
  $('annualHireInfo').textContent='';
  $('annualEarned').textContent=candidate?.apply&&legacyNumber(candidate.grant)?legacyAmount(candidate.grant)+'시간 (계산)':'—';
  $('annualUsed').textContent=legacyNumber(usedOriginal)?legacyAmount(usedOriginal+addedUse)+'시간':'—';
  $('annualLeft').textContent=showBalance==null?'—':legacyAmount(showBalance)+'시간';
  const days=d.period||(legacyMember(p,staff)?weeklyDaysFor(legacyMember(p,staff)):4),dayHours=days===5?8:11;
  if(showBalance==null)delete $('annualLeft').dataset.balance;
  else $('annualLeft').dataset.balance=showBalance<=dayHours?'low':showBalance<=2*dayHours?'mid':'high';
  help.textContent=!guess?'':(legacyNumber(guess.balance)
   ?(staleGuess?'기존 저장값이 이전 월 11시간 계산과 같아요. 확인 후 기준을 수정할 수 있어요. ':'')+guess.label+' · 엑셀에 기록된 사용 '+legacyAmount(guess.used)+'시간'+(p.positive?' · 추가 '+p.positive+'시간':'')+' → 계산값 '+legacyAmount(guess.balance)+'시간 (확정 아님)'
   :'엑셀에 기록된 사용 '+legacyAmount(guess.used)+'시간. 부여 시간 확인 필요.');
  fill.hidden=!guess?.apply||!legacyNumber(guess.balance)||guess.balance<0;
  fill.onclick=()=>{
   const box=$('oldAnnualBaseValue');box.closest('details').open=true;box.value=legacyAmount(guess.balance);box.focus();
  };
  $('oldAnnualPeriod').value=String(d.period||(legacyMember(p,staff)?weeklyDaysFor(legacyMember(p,staff)):''));
  const day=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  $('oldAnnualUsedOn').max=day<'2026-12-31'?day:'2026-12-31';
  if(!$('oldAnnualUsedOn').value)$('oldAnnualUsedOn').value=day<'2026-01-01'?'2026-01-01':day>'2026-12-31'?'2026-12-31':day;
  const body=$('oldAnnualRows');body.replaceChildren();
  if(!d.records.length){const td=body.insertRow().insertCell();td.colSpan=4;td.textContent='여기에서 추가한 기록이 없어요. 엑셀 원본 기록은 아래에 있어요.';}
  for(const x of d.records.slice().reverse()){
   const row=body.insertRow();
   for(const val of [x.date,x.label,(x.amount>0?'+':'')+legacyAmount(x.amount)+'시간'])row.insertCell().textContent=val;
   const cell=row.insertCell(),del=document.createElement('button');del.type='button';del.className='annual-record-delete danger';del.textContent='삭제';cell.append(del);
   del.onclick=()=>{
    if(!confirm(x.date+' '+x.label+' 기록을 삭제할까요?'))return;
    const next=d.records.filter(entry=>entry!==x);
    if(d.base!=null&&d.base+next.reduce((n,v)=>n+v.amount,0)<0){$('oldAnnualStatus').textContent='이 기록을 지우면 잔여 시간이 부족해져요.';return;}
    if(legacySave(p.name,{...d,records:next})){$('oldAnnualStatus').textContent='추가 기록만 삭제했어요.';legacyView();}
   };
  }
  legacyChargeView();
 }
 const holidayRecordLabels={chuseok:'추석 당일',seollal:'설날 당일'};
 const isHolidayRecord=type=>Object.hasOwn(holidayRecordLabels,type);
 function manualFields(prefix){
  const type=$(prefix+'Type').value,active=type==='manual',optionalHours=active||isHolidayRecord(type),toggle=$(prefix+'ManualToggle'),content=$(prefix+'ManualText'),hours=$(prefix+'ManualHours');
  toggle.textContent=active?'기록 종류 선택으로 돌아가기':'직접 입력';toggle.setAttribute('aria-pressed',String(active));
  $(prefix+'ManualLabel').hidden=!active;$(prefix+'ManualHoursLabel').hidden=!optionalHours;
  content.disabled=!active;content.required=active;hours.disabled=!optionalHours;
  return optionalHours;
 }
 function bindManual(prefix,refresh){
  $(prefix+'ManualToggle').onclick=()=>{
   const type=$(prefix+'Type');type.value=type.value==='manual'?'full':'manual';clearManual(prefix);refresh();
   (type.value==='manual'?$(prefix+'ManualText'):type).focus();
  };
 }
 function manualEntry(prefix){
  const type=$(prefix+'Type').value,label=isHolidayRecord(type)?holidayRecordLabels[type]:$(prefix+'ManualText').value.trim();
  const raw=$(prefix+'ManualHours').value,hours=raw===''?0:Number(raw);
  return label&&label.length<=120&&Number.isFinite(hours)&&hours>=0&&hours<=24&&Number.isInteger(hours*2)?{label,hours}:null;
 }
 function clearManual(prefix){$(prefix+'ManualText').value='';$(prefix+'ManualHours').value='';}
 function legacyChargeView(){
  const type=$('oldAnnualType').value,days=Number($('oldAnnualPeriod').value),field=$('oldAnnualHours'),manual=manualFields('oldAnnual');
  $('oldAnnualHoursField').hidden=manual;field.disabled=manual;
  const preset=[4,5].includes(days)?(days===5?8:11)/(type==='half'?2:1):null;
  field.readOnly=type==='full'||type==='half'||type==='off';
  field.value=field.readOnly?(type==='off'?'0':preset??''):'';
 }
 bindManual('oldAnnual',legacyChargeView);
 $('oldAnnualPeriod').onchange=legacyChargeView;$('oldAnnualType').onchange=()=>{clearManual('oldAnnual');legacyChargeView();};
 $('oldAnnualBaseSave').onclick=()=>{
  const p=legacyPerson();if(!p)return;
  const input=$('oldAnnualBaseValue'),base=Number(input.value);
  if(input.value===''||!legacyNumber(base)||base<0||base>10000){$('oldAnnualStatus').textContent='확인한 기준 잔여 시간을 입력해 주세요.';return;}
  const d=legacyState(p);
  if(d.records.length&&!confirm('기준 잔여만 바꾸고, 이 화면에서 추가한 기록은 그대로 둘까요?'))return;
  if(base+d.records.reduce((n,x)=>n+x.amount,0)<0){$('oldAnnualStatus').textContent='추가 사용 시간보다 기준 잔여가 작아요. 입력값을 확인해 주세요.';return;}
  if(legacySave(p.name,{...d,base})){$('oldAnnualStatus').textContent='기준 잔여 시간을 저장했어요.';legacyView();}
 };
 $('oldAnnualForm').onsubmit=e=>{
  e.preventDefault();const p=legacyPerson();if(!p)return;
  const date=$('oldAnnualUsedOn').value,type=$('oldAnnualType').value,period=Number($('oldAnnualPeriod').value);
  const named={full:'연차',half:'반차',off:'휴무',credit:'시간 추가',manual:'직접 입력',...holidayRecordLabels};
  if(!clean(date)||date<'2026-01-01'||date>$('oldAnnualUsedOn').max||!Object.hasOwn(named,type))return;
  const d=legacyState(p);
  if((type==='full'||type==='half')&&![4,5].includes(period)){$('oldAnnualStatus').textContent='사용 당시 주 4일제 또는 주 5일제를 선택해 주세요.';return;}
  const optional=type==='manual'||isHolidayRecord(type),manual=optional?manualEntry('oldAnnual'):null;
  if(optional&&!manual){$('oldAnnualStatus').textContent='기록 내용과 차감 시간을 확인해 주세요.';return;}
  const label=manual?manual.label:named[type],amount=manual?-manual.hours:type==='off'?0:type==='credit'?Number($('oldAnnualHours').value):-(period===5?8:11)/(type==='half'?2:1);
  if(!legacyNumber(amount)||(type==='credit'&&(amount<=0||amount>240)))return;
  if(amount!==0&&d.base==null){$('oldAnnualStatus').textContent='원본 또는 확인한 기준 잔여 시간을 먼저 입력해 주세요.';return;}
  if(amount<0&&d.base+d.records.reduce((n,x)=>n+x.amount,0)+amount<0){$('oldAnnualStatus').textContent='잔여 시간이 부족해요.';return;}
  if(d.records.some(x=>x.date===date&&x.type===type&&(type!=='manual'||x.label===label))){$('oldAnnualStatus').textContent='같은 날짜와 구분의 추가 기록이 이미 있어요.';return;}
  if(archive.dateEntries.some(x=>x[0]===date)&&!confirm('엑셀에 이 날짜의 기존 기록이 있어요. 이미 들어 있는 사용은 다시 차감하지 마세요. 새 기록이 맞나요?'))return;
  const records=[...d.records,{date,type,label,amount}];
  if(legacySave(p.name,{...d,period:[4,5].includes(period)?period:d.period,records})){
   if(manual)clearManual('oldAnnual');$('oldAnnualStatus').textContent='이 브라우저에 추가 기록을 저장했어요.';legacyView();
  }
 };
 function holidayForecast(person,year,rows){
  if(year<yearMin||!clean(person.hire)||anniversary(person.hire,12)>bounds(year).first)return null;
  const dayHours=weeklyDaysFor(person)===5?8:11;
  let remainingAdjustment=0;
  for(const type of Object.keys(holidayRecordLabels)){
   const alreadyDebited=rows.filter(row=>row.type===type).reduce((sum,row)=>sum+Math.max(0,-row.amount),0);
   remainingAdjustment+=Math.max(0,dayHours-alreadyDebited);
  }
  return {amount:dayHours*2,remainingAdjustment,left:rows.reduce((sum,row)=>sum+row.amount,0)-remainingAdjustment};
 }
 function drawAnnualRoster(staff,until){
  const grid=$('annualRosterNeon'),selected=$('annualPerson').value;
  grid.replaceChildren();
  if(!staff.length){const p=document.createElement('p');p.textContent='등록된 직원이 없어요.';grid.append(p);return;}
  for(const p of staff){
   const button=document.createElement('button');button.type='button';button.className='annual-sign'+(p.kind==='part'?' is-part':'');
   const known=clean(p.hire);
   const member={...p,uses:uses.get(p.id)??[]},carry=carriedIn(member,viewYear()),rows=known||carry>0?ledger(member,until):[];
   const remaining=known||carry>0?rows.reduce((n,x)=>n+x.amount,0):null,holiday=holidayForecast(member,viewYear(),rows);
   if(p.displayRole)button.dataset.roleColor=p.displayRole;
   appendSignContent(button,p.name,remaining,'입사일 미등록',p.kind==='staff'&&weeklyDaysFor(p)===5?8:11);
   const estimate=holiday?'명절 제외 예상 '+legacyAmount(holiday.left)+'시간':'';
   if(estimate){const tag=document.createElement('span');tag.className='annual-holiday-forecast';tag.textContent=estimate;button.append(tag);}
   button.setAttribute('aria-label',p.name+(remaining==null?' · 입사일 미등록':' · 잔여 연차 '+remaining+'시간')+(estimate?' · '+estimate:''));
   button.setAttribute('aria-pressed',String(p.id===selected));
   button.dataset.annualPerson=p.id;
   button.onclick=()=>{
    $('annualPerson').value=p.id;
    $('annualPerson').dispatchEvent(new Event('change'));
    const el=[...grid.children].find(n=>n.dataset.annualPerson===p.id);el?.focus({preventScroll:true});
   };
   wireAnnualDrag(button,hideKey(false,p.id),p.name);grid.append(button);
  }
 }
 function render(){
  const history=$('annualYear').value==='2026';
  $('archiveImportTop').hidden=!history;
  $('annualCarryGroup').hidden=history;
  $('annualHolidaySummary').hidden=true;
  if(!history){
   const y=viewYear(),mode=carryMode(y);
   $('annualCarryMode').value=mode;
   $('annualCarryLabel').textContent=(y-1)+'년 잔여 연차 이월';
   $('annualCarryInfo').textContent=mode==='off'?'이월 꺼짐':mode==='underOne'?'1월 1일 기준 근속 1년 미만 직원만 적용':'직원별로 확인된 양수 잔여시간만 적용';
  }
  $('annualDashboardTitle').textContent=viewYear()+'년 연차 현황판';
  $('archiveImportHelp').textContent=legacyNames().length
   ?'직원별 엑셀 집계는 업로드 없이 표시돼요. 아래 기능은 날짜별 내역을 이 브라우저에 추가할 때만 필요해요.'
   :'엑셀 자료를 한 번 불러오면 이 브라우저에만 저장돼요. 이월은 다음 연도에서 따로 설정할 수 있어요.';
  $('annualRosterNeon').hidden=history;$('annualDateGroup').hidden=history;$('annualHireInfo').hidden=history;
  $('annualArchive').hidden=!history;$('annualCurrent').hidden=history;$('annualStats').hidden=history;
  if(history){legacyView();return;}
  syncAnnualPeople();
  const p=profile(),until=current();
  $('annualLedgerTitle').textContent=p.name?p.name+' 연차표':'연차표';
  drawAnnualRoster(activeAnnualStaff(),until);
  drawExclusions(p.id?{key:hideKey(false,p.id),name:p.name}:null);
  $('annualRecordCard').hidden=!p.id;$('annualForm').hidden=$('annualRecordCard').hidden;
  const known=clean(p.hire),year=viewYear(),rule=known?(anniversary(p.hire,12)<=bounds(year).first?'연초 120시간 기준':until<anniversary(p.hire,12)?'1년 미만 · 월 '+monthly()+'시간 기준':'연중 1년 도달 · 이후 부여 기준 확인'):'입사일 미등록';
  $('annualSummary').textContent=(p.name?p.name+' · ':'')+rule;
  $('annualHireInfo').textContent=known?'입사일: '+p.hire:'직원 관리에서 입사일을 등록하면 연차 시간이 계산돼요.';
  $('annualUseDate').max=until;if(!$('annualUseDate').value||$('annualUseDate').value<bounds(year).first||$('annualUseDate').value>until)$('annualUseDate').value=until;
  const rows=ledger(p,until),total=rows.reduce((n,x)=>n+Math.max(0,x.amount),0),used=rows.reduce((n,x)=>n+Math.max(0,-x.amount),0);
  const holiday=holidayForecast(p,year,rows);
  if(holiday){
   const hint=$('annualHolidaySummary');
   hint.hidden=false;
   $('annualHolidayEstimate').textContent=legacyAmount(holiday.left)+'시간';
   $('annualHolidayNote').textContent='설날·추석 당일 총 '+holiday.amount+'시간을 뺀 가정'+(holiday.remainingAdjustment<holiday.amount?' · 이미 등록한 차감은 중복 제외':'')+' · 실제 잔액에는 반영하지 않음';
  }
  const counts=Object.fromEntries(['full','half'].map(t=>[t,rows.filter(x=>x.type===t).length]));
  $('annualBreakdown').textContent='연차 '+counts.full+'회 · 반차 '+counts.half+'회';
  const carry=rows.find(x=>x.type==='carry')?.amount??0, showBalance=known||carry>0;
  $('annualCarryAmount').hidden=carryMode(year)==='off'||!p.id;
  $('annualCarryAmount').textContent=(year-1)+'년 이월: '+legacyAmount(carry)+'시간'+(carryMode(year)==='underOne'&&!known?' · 입사일 미등록':showBalance&&total-used<0?' · 사용 기록을 확인해 주세요.':'');
  $('annualEarned').textContent=known?legacyAmount(total-carry)+'시간':'—';$('annualUsed').textContent=showBalance?legacyAmount(used)+'시간':'—';$('annualLeft').textContent=showBalance?legacyAmount(total-used)+'시간':'—';
  if(showBalance){
   const day=p.kind==='staff'&&weeklyDaysFor(p)===5?8:11;
   $('annualLeft').dataset.balance=(total-used)<=day?'low':(total-used)<=2*day?'mid':'high';
  }else delete $('annualLeft').dataset.balance;
  const body=$('annualRows');body.replaceChildren();
  if(!rows.length){const cell=body.insertRow().insertCell();cell.colSpan=4;cell.textContent='등록된 기록이 없어요.';}
  rows.forEach(x=>{
   const row=body.insertRow();
   for(const value of [x.date,x.label,x.type==='work'?(x.worked??0)+'시간 근무':(x.amount>0?'+':'')+x.amount+'시간'])row.insertCell().textContent=value;
   const action=row.insertCell();
   if(!p.uses.includes(x))return;
   const del=document.createElement('button');del.type='button';del.className='annual-record-delete danger';del.textContent='삭제';
   del.setAttribute('aria-label',x.date+' '+x.label+' 기록 삭제');del.onclick=()=>removeAnnualRecord(p,x);
   action.append(del);
  });
 }
 const status=$('annualStatus'),previewStatus=$('annualPreviewStatus');
 function removeAnnualRecord(p,entry){
  if(viewYear()<yearMin||Number(entry.date.slice(0,4))!==viewYear())return;
  const i=p.uses.indexOf(entry);if(i<0||!confirm(entry.date+' '+entry.label+' 기록을 삭제할까요?'))return;
  p.uses.splice(i,1);
  if(entry.amount>0){
   const eventTimes=[...new Set(p.uses.filter(x=>Number(x.date.slice(0,4))===viewYear()).map(x=>x.date))].sort();
   if(eventTimes.some(day=>ledger(p,day).reduce((n,x)=>n+x.amount,0)<0)){
    p.uses.splice(i,0,entry);previewStatus.textContent='이 시간을 지우면 사용 기록의 잔액이 부족해져요. 관련 사용 기록을 먼저 확인해 주세요.';return;
   }
  }
  if(!saveLog()){
   p.uses.splice(i,0,entry);previewStatus.textContent='브라우저에 저장하지 못했어요. 기록은 그대로 두었습니다.';return;
  }
  render();previewStatus.textContent='기록을 삭제하고 잔여 연차를 다시 계산했어요.';
 }
 const chargeFor=(p,type)=>p.kind==='staff'&&(type==='full'||type==='half')?(weeklyDaysFor(p)===5?8:11)/(type==='half'?2:1):null;
 const labels={full:'연차',half:'반차',off:'휴무',work:'고정 알바 근무',credit:'시간 추가',manual:'직접 입력',...holidayRecordLabels};
 function refreshInputs(reset){
  const p=profile(),type=$('annualType');
  type.querySelector('[value=work]').hidden=p.kind!=='part';
  if(p.kind!=='part'&&type.value==='work')type.value='full';
  const manual=manualFields('annual'),off=type.value==='off'||manual,hours=$('annualHours');
  $('annualHoursField').hidden=off;hours.disabled=off;
  const charge=chargeFor(p,type.value);hours.readOnly=charge!=null;
  if(charge!=null)hours.value=String(charge);
  else if(reset)hours.value='';
  hours.title=charge!=null?'저장한 주간 근무일수에 따라 자동 차감돼요.':'';
 }
 bindManual('annual',()=>refreshInputs(true));
 $('annualType').onchange=()=>{clearManual('annual');refreshInputs(true);};
 yearSelect.onchange=()=>{resetAnnualDrag();$('annualRosterManageStatus').textContent='';status.textContent='';previewStatus.textContent='';if(viewYear()>=yearMin)setAnnualDate(true);render();refreshInputs(true);};
 $('annualMonthly').onchange=()=>{saveLog();render();};
 for(const id of ['annualPerson','annualAsOf'])$(id).onchange=()=>{if(id==='annualAsOf'){saveAuto(false);syncAutoDate(false);}status.textContent='';previewStatus.textContent='';render();refreshInputs(id!=='annualAsOf');};
 $('annualForm').onsubmit=e=>{
  e.preventDefault();if(viewYear()<yearMin||viewYear()>yearMax)return;
  const {first}=bounds();
  const p=profile(),date=$('annualUseDate').value,type=$('annualType').value,optional=type==='manual'||isHolidayRecord(type),manual=optional?manualEntry('annual'):null;
  if(optional&&!manual){status.textContent='기록 내용과 차감 시간을 확인해 주세요.';return;}
  const amount=manual?manual.hours:type==='off'?0:(chargeFor(p,type)??Number($('annualHours').value));
  if(!p.id||!labels[type]||!clean(date)||date<first||date>current()||(clean(p.hire)&&date<p.hire)||(type==='work'&&p.kind!=='part'))return;
  if(type!=='off'&&!optional&&(!Number.isFinite(amount)||amount<=0||amount>240)){status.textContent='시간을 입력해 주세요.';return;}
  if(type==='full'||type==='half'||(manual&&amount>0)){
   if(!clean(p.hire)){status.textContent='연차·반차를 차감하려면 직원 관리에서 입사일을 먼저 넣어 주세요.';return;}
   if(amount>ledger(p,date).reduce((n,x)=>n+x.amount,0)){status.textContent='사용일 기준 잔여 시간이 부족해요.';return;}
  }
  p.uses.push({date,type,amount:type==='full'||type==='half'||manual?-amount:type==='credit'?amount:0,label:manual?manual.label:labels[type],...(type==='work'?{worked:amount}:{})});
  if(manual)clearManual('annual');
  status.textContent=saveLog()?'이 브라우저에 기록했어요.':'화면에 반영했지만 이 브라우저에 저장하지 못했어요.';render();
 };
 if(location.hash==='#annual2026'){$('annualYear').value='2026';show(1);}else if(location.hash==='#annualView')show(1);else if(location.hash==='#staffView')show(2);syncAutoDate(false);render();refreshInputs(true);
})();