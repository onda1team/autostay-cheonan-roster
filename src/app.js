(() => {
 const $=id=>document.getElementById(id), utcDay=86400000, store='autostay-cheonan-roster-v1';
 const jobTitles=['대표','실장','책임','부장','선임','주임','프로'];
 const workPreferences=[['','선호 없음'],['off3','3일 연속 휴무'],['off2split','2일 휴무 → 근무 → 1일 휴무'],['work3','3일 연속 근무'],['off2x3','2주에 2일 연속 휴무 3번']];
 const skillRanks=[[0,'미지정'],[1,'1순위 · 숙련자'],[2,'2순위 · 보완 필요'],[3,'3순위 · 교육 중']];
 const rankName=p=>skillRanks.find(([key])=>key===machineRank(p))[1];
 const notOperators=new Set(['민성','민수','승환']);
 const actual=[...['효겸','승환','민수','정섭','병용','성현','우섭','서준','민성','정호','부장'].map((name,i)=>({id:'s'+i,name,kind:'staff',skill:i===10?['open']:notOperators.has(name)?[]:['open','close'],roles:i===10?['open']:['open','close'],manager:i===10,lead:name==='정섭',max:name==='정섭'?5:4})),
  ...[['현민','am','weekday',5],['주형','pm','weekday',5],['성민','pm','weekend',2]].map(([name,role,group,max],i)=>({id:'p'+i,name,kind:'part',skill:[],roles:[role],group,max}))];
 const holder={people:actual,weeks:{},active:'2026-12-06',month:'2026-12',rosterRules:2,rotation:null,fixedPart:{opening:'p0',weekdayClose:'p1',weekendClose:'p2'}};
 const isWeekend=d=>d===0||d===6;
 const initials=()=>({staff:Array.from({length:7},()=>[1,1]),part:Array.from({length:7},(_,d)=>[isWeekend(d)?0:1,1]),special:Array(7).fill(''),off:{},result:null});
 function asDate(s){return new Date(s+'T00:00:00Z');}
 function datePlus(s,days){return new Date(+asDate(s)+days*utcDay).toISOString().slice(0,10);}
 function sunday(s){return datePlus(s,-asDate(s).getUTCDay());}
 function getWeek(){return holder.weeks[holder.active]??=initials();}
 try{
  const saved=JSON.parse(localStorage.getItem(store));
  if(saved&&Array.isArray(saved.people)&&saved.weeks&&/^\d{4}-\d{2}-\d{2}$/.test(saved.active)){
   Object.assign(holder,saved);

   if(!saved.rosterRules){
    holder.people=holder.people.map(p=>{
     const latest=actual.find(n=>n.id===p.id&&n.name===p.name&&p.kind==='staff');
     return latest?{...p,manager:latest.manager,skill:latest.skill,roles:latest.roles,max:4}:p;
    });
    holder.rosterRules=1;
   }
  }
 }catch{}
 for(const p of holder.people){
  if(p.kind!=='staff')continue;
 }
 if(!holder.fixedPart)holder.fixedPart={opening:'p0',weekdayClose:'p1',weekendClose:'p2'};
 if(!holder.weeks[holder.active]){const week=getWeek();week.staff=Array.from({length:7},(_,d)=>d===6?[4,4]:[3,3]);}
 let editing=null,editingPart=null;
 const leaveDrafts=new Map();
 const draftKey=p=>holder.month+'|'+p.id;
 let printStart=sunday(holder.month+'-01');
 const validStart=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='2000-01-01'&&s<='2100-12-31'&&Number.isFinite(+asDate(s))&&datePlus(s,0)===s;
 const rollingStart=()=>validStart(holder.scheduleStart)&&holder.scheduleStart.slice(0,7)===holder.month?holder.scheduleStart:null;
 const weekday=(start,d)=>(asDate(start).getUTCDay()+d)%7;
 function monthWeeks(month=holder.month){
  const custom=month===holder.month&&rollingStart();
  if(custom)return Array.from({length:5},(_,i)=>datePlus(custom,i*7));
  const first=month+'-01', start=sunday(first),d=asDate(first);d.setUTCMonth(d.getUTCMonth()+1);
  const next=d.toISOString().slice(0,10),weeks=[];for(let x=start;x<next;x=datePlus(x,7))weeks.push(x);return weeks;
 }
 function weekFor(start){
  if(holder.weeks[start])return holder.weeks[start];
  const w=getWeek();return holder.weeks[start]={...initials(),staff:w.staff.map(r=>r.slice()),part:w.part.map(r=>r.slice())};
 }
 function weekOff(start){
  if(start===sunday(start))return holder.weeks[start]?.off??{};
  const off=Object.create(null);
  for(let d=0;d<7;d++){
   const iso=datePlus(start,d),day=weekday(start,d);
   for(const [id,dates] of Object.entries(holder.weeks[sunday(iso)]?.off??{}))
    if(dates[day])(off[id]??=Array(7).fill(false))[d]=true;
  }
  return off;
 }
 function weekData(start){
  const w=holder.weeks[start];
  if(start===sunday(start))return w;
  return {...w,off:weekOff(start),special:Array.from({length:7},(_,d)=>specialAt(datePlus(start,d)))};
 }
 function specialAt(iso){return holder.weeks[sunday(iso)]?.special?.[weekday(iso,0)]??'';}
 function invalidateDate(iso){for(const [start,w] of Object.entries(holder.weeks))if(start<=iso&&datePlus(start,6)>=iso)w.result=null;}
 const labels=['오픈','오픈알바','마감','마감알바','알바휴무','직원휴무','특이건'];
 const save=()=>{try{localStorage.setItem(store,JSON.stringify(holder));return true;}catch{return false;}};
 function el(tag,t,cls){const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e;}
 const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 function ranges(p){return p.rosterRanges??[{from:'0000-01',to:null}];}
 function isActive(p,month=holder.month){return ranges(p).some(r=>r.from<=month&&(!r.to||month<r.to));}
 function activePeople(){return holder.people.filter(p=>isActive(p));}
 function noticeRoster(message,messageField='rosterMessage'){
  const saved=save();peopleView();updateCount();resultView();showMonthStatus();
  $(messageField).textContent=message+(saved?' 선택한 달의 새 근무표부터 적용돼요.':' 이 창에는 반영됐지만 브라우저에 저장하지 못했어요.');
 }
 function excludePerson(p){
  if(!confirm(p.name+'님을 '+holder.month+'부터 편성에서 제외할까요? 이미 만든 근무표는 유지돼요.'))return;
  p.rosterRanges=ranges(p).filter(r=>r.from<holder.month).map(r=>({from:r.from,to:!r.to||r.to>holder.month?holder.month:r.to}));
  p.inactiveSince=holder.month;
  for(const k of leaveDrafts.keys())if(k.endsWith('|'+p.id)&&k.slice(0,7)>=holder.month)leaveDrafts.delete(k);
  if(editing===p.id)resetEdit();if(editingPart===p.id)resetPartEdit();noticeRoster(p.name+'님을 편성 대상에서 제외했어요.',p.kind==='part'?'partMessage':'rosterMessage');
 }
 let rosterDragId=null;
 const DELETE_TYPE='application/x-autostay-person';
 const rosterTray=$('deleteTray');
 function showRosterDrop(){rosterTray.hidden=false;}
 function rosterTrayHit(e){
  if(rosterTray.hidden)return false;
  const r=rosterTray.getBoundingClientRect();
  return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
 }
 window.addEventListener('blur',clearRosterDrag);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')clearRosterDrag();});
 document.addEventListener('roster-tab-changed',clearRosterDrag);

 function clearRosterDrag(){
  rosterDragId=null;rosterTray.hidden=true;delete rosterTray.dataset.over;
  document.querySelectorAll('.neon-name[data-neon-drop]').forEach(x=>delete x.dataset.neonDrop);
 }
 function wireRosterDrag(el,p){
  el.draggable=true;el.title='이 이름을 아래 삭제함으로 끌 수 있어요.';
  el.ondragstart=e=>{
   if(!e.dataTransfer)return;
   rosterDragId=p.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData(DELETE_TYPE,p.id);
   showRosterDrop();
  };
  el.ondragend=clearRosterDrag;
  if(el.tagName!=='BUTTON'){
   el.classList.add('roster-name-drag');let gesture=null,suppressClick=false;
   el.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopPropagation();suppressClick=false;}},true);
   el.onpointerdown=e=>{
    if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
    suppressClick=false;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,started:false};
    el.setPointerCapture?.(e.pointerId);
   };
   el.onpointermove=e=>{
    if(gesture?.id!==e.pointerId)return;
    if(!gesture.started){if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<6)return;gesture.started=true;showRosterDrop();}
    e.preventDefault();
    if(rosterTrayHit(e))rosterTray.dataset.over='true';else delete rosterTray.dataset.over;
   };
   el.onpointerup=e=>{
    if(gesture?.id!==e.pointerId)return;
    const started=gesture.started,remove=started&&rosterTrayHit(e);gesture=null;
    if(started){e.preventDefault();suppressClick=true;clearRosterDrag();if(remove)erasePerson(p);}
   };
   el.onpointercancel=()=>{gesture=null;clearRosterDrag();};
  }
  return el;
 }
 function erasePerson(p){
  if(!holder.people.some(x=>x.id===p.id)||!confirm(p.name+'님을 등록 명단에서 삭제할까요? 이미 만든 근무표는 그대로 남아요.'))return;
  holder.people=holder.people.filter(x=>x.id!==p.id);
  if(Array.isArray(holder.skillOrder))holder.skillOrder=holder.skillOrder.filter(id=>id!==p.id);
  if(Array.isArray(holder.partOrder))holder.partOrder=holder.partOrder.filter(id=>id!==p.id);
  if(holder.skillProfiles)delete holder.skillProfiles[p.id];
  for(const byPerson of Object.values(holder.forcedShifts??{}))delete byPerson[p.id];
  if(holder.rotation)holder.rotation=holder.rotation.filter(id=>id!==p.id);
  for(const key of Object.keys(holder.fixedPart))if(holder.fixedPart[key]===p.id)holder.fixedPart[key]='';
  for(const w of Object.values(holder.weeks))if(!w.result&&w.off)delete w.off[p.id];
  for(const k of leaveDrafts.keys())if(k.endsWith('|'+p.id))leaveDrafts.delete(k);
  if(editing===p.id)resetEdit();if(editingPart===p.id)resetPartEdit();
  noticeRoster(p.name+'님을 등록 명단에서 삭제했어요.',p.kind==='part'?'partMessage':'rosterMessage');
 }
 $('deleteTray').ondragover=e=>{
  if(!rosterDragId||rosterTray.hidden)return;
  e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='move';rosterTray.dataset.over='true';
 };
 $('deleteTray').ondragleave=()=>$('deleteTray').dataset.over='false';
 $('deleteTray').ondrop=e=>{
  if(!rosterDragId)return;
  e.preventDefault();const id=e.dataTransfer?.getData(DELETE_TYPE), valid=id===rosterDragId;
  clearRosterDrag();
  if(valid){const p=holder.people.find(x=>x.id===id);if(p)erasePerson(p);}
 };
 function resumePerson(p){
  p.rosterRanges=[...ranges(p).filter(r=>r.from<holder.month&&(r.to&&r.to<=holder.month)),{from:holder.month,to:null}];
  delete p.inactiveSince;noticeRoster(p.name+'님을 다시 편성 대상에 넣었어요.',p.kind==='part'?'partMessage':'rosterMessage');
 }
 function labelOf(p){return p.kind==='staff'?(p.lead?'책임':p.manager?'부장':'직원')+' · 주 '+weeklyDaysFor(p)+'일제':'알바';}
 function shownDate(d){const s=datePlus(holder.active,d).split('-');return Number(s[1])+'/'+Number(s[2])+'('+DAYS[weekday(holder.active,d)]+')';}
 function updateCount(){const r=monthRules();$('count').textContent=[r.busy?'일·월·금·토 우선 배치':'요일 우선 배치 끔',r.weekend?'토·일 각각 직원 7~8명':'토·일 인원 제한 없음',r.part?'고정 알바 배치':'고정 알바 배치 안 함'].join(' · ');}
 function invalidate(){const w=getWeek();w.result=null;save();$('result').hidden=true;updateCount();printView();showMonthStatus();}
 function resetEdit(){editing=null;$('add').reset();$('staffConfig').open=false;$('cancelEdit').hidden=true;$('savePerson').textContent='직원 추가';toggleKind();}
 function toggleKind(){const part=$('kind').value==='part';$('staffConfig').hidden=part;$('partConfig').hidden=!part;$('partMax').disabled=!part;syncWeeklyField();}
 function syncWeeklyField(){
  const control=$('staffWeeklyDays');
  control.disabled=$('isManager').checked||$('kind').value==='part';
  if(control.disabled&&$('isManager').checked)control.value='4';
  control.title=$('isManager').checked?'부장은 화~금 오픈 고정이라 주 4일제입니다.':'직원별 주간 근무일수를 선택하세요.';
 }
 $('kind').onchange=toggleKind;
 $('isManager').onchange=()=>{if($('isManager').checked)$('isLead').checked=false;syncWeeklyField();};
 $('isLead').onchange=()=>{if($('isLead').checked){$('isManager').checked=false;if(!editing)$('staffWeeklyDays').value='5';}syncWeeklyField();};
 $('cancelEdit').onclick=resetEdit;
 function edit(p){editing=p.id;$('name').value=p.name;$('staffHire').value=holder.skillProfiles?.[p.id]?.started??'';$('staffTitle').value=holder.skillProfiles?.[p.id]?.title??'';$('kind').value=p.kind;$('isManager').checked=!!p.manager;$('isLead').checked=!!p.lead;$('staffWeeklyDays').value=String(weeklyDaysFor(p));$('partDays').value=p.group??'weekday';$('partRole').value=p.roles.length===2?'both':p.roles[0]==='am'?'am':'pm';$('partMax').value=p.max??5;$('cancelEdit').hidden=false;$('savePerson').textContent='변경 저장';$('staffConfig').open=!!(p.manager||p.lead);toggleKind();$('name').focus();}
 $('add').onsubmit=e=>{
  e.preventDefault();const name=$('name').value.trim();if(!name)return;
  const kind=$('kind').value, staff=kind==='staff', group=$('partDays').value, role=$('partRole').value;
  const manager=staff&&$('isManager').checked, lead=staff&&!manager&&$('isLead').checked;
  const p={id:editing||id(),kind,name,manager,lead,skillRank:staff?(editing?machineRank(holder.people.find(n=>n.id===editing)):0):0,skill:staff?(holder.people.find(n=>n.id===editing)?.skill||[]).filter(r=>!manager||r==='open'):[],roles:staff?(manager?['open']:['open','close']):role==='both'?['am','pm']:[role],max:staff?(manager?4:Number($('staffWeeklyDays').value)): +$('partMax').value,group:staff?null:group};
  if(staff)p.weeklyDays=p.max;
  let i=holder.people.findIndex(n=>n.id===p.id);
  if(i<0){p.rosterRanges=[{from:holder.month,to:null}];holder.people.push(p);}
  else{p.rosterRanges=holder.people[i].rosterRanges;p.inactiveSince=holder.people[i].inactiveSince;holder.people[i]=p;}
  const started=$('staffHire').value,title=$('staffTitle').value;
  if(staff){holder.skillProfiles??={};holder.skillProfiles[p.id]={...holder.skillProfiles[p.id],started,title:jobTitles.includes(title)?title:''};}
  resetEdit();noticeRoster(name+(i<0?'님을 추가했어요.':'님의 명단 정보를 수정했어요.'));
 };
 function resetPartEdit(){editingPart=null;$('addPart').reset();$('savePart').textContent='알바 추가';$('cancelPartEdit').hidden=true;}
 function editPart(p){editingPart=p.id;$('partName').value=p.name;$('partHire').value=holder.skillProfiles?.[p.id]?.started??'';$('savePart').textContent='변경 저장';$('cancelPartEdit').hidden=false;$('partName').focus();}
 $('cancelPartEdit').onclick=resetPartEdit;
 $('addPart').onsubmit=e=>{
   e.preventDefault();const name=$('partName').value.trim();if(!name)return;
   const p=holder.people.find(n=>n.id===editingPart&&n.kind==='part'),personId=p?.id??id(),started=$('partHire').value;
   if(p)p.name=name;
   else holder.people.push({id:personId,kind:'part',name,skill:[],roles:['am','pm'],max:7,group:'both',rosterRanges:[{from:holder.month,to:null}]});
   holder.skillProfiles??={};holder.skillProfiles[personId]={...holder.skillProfiles[personId],started};
   resetPartEdit();noticeRoster(name+(p?'님의 이름을 수정했어요.':'님을 추가했어요.'),'partMessage');
 };
 const neonSelection={staff:null,part:null};
 const visibleTitle=p=>displayTitleFor(p,holder.skillProfiles?.[p.id]?.title);
 function colorRole(node,role){if(role)node.dataset.roleColor=role;return node;}
 function paintNeonSelection(kind,active){
  const bar=$(kind==='staff'?'staffSelection':'partSelection'),id=neonSelection[kind],p=active.find(x=>x.id===id&&x.kind===kind);
  bar.replaceChildren();
  if(!p){neonSelection[kind]=null;bar.append(el('p','이름표를 끌어 순서를 바꾸세요. 휴대폰에서는 ⠿ 부분을 잡고, 이름을 누르면 수정·삭제할 수 있어요.','quiet'));return;}
  const info=el('div',null,'row'),acts=el('div',null,'buttons');
  info.append(colorRole(el('strong',p.name,'role-name'),visibleTitle(p)),colorRole(el('small',visibleTitle(p)||labelOf(p),'role-name'),visibleTitle(p)));
  if(p.kind==='staff'&&visibleTitle(p))info.append(el('small','주 '+weeklyDaysFor(p)+'일제'));
  const started=holder.skillProfiles?.[p.id]?.started,today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  info.append(el('small',started?'입사일 '+started+' · '+tenureLabel(started,today):'입사일 미등록','quiet'));
  if(p.kind==='staff')info.append(el('span',rankName(p),'badge'));
  else{
   const slot=Object.entries(holder.fixedPart).find(([,id])=>id===p.id)?.[0];
   if(slot)info.append(el('span',PART_PATTERN[slot].label,'badge'));
  }
  const editButton=el('button','수정'),deleteButton=el('button','삭제','danger');
  editButton.type=deleteButton.type='button';
  editButton.onclick=()=>p.kind==='part'?editPart(p):edit(p);
  deleteButton.setAttribute('aria-label',p.name+' 명단 삭제');deleteButton.onclick=()=>erasePerson(p);
  acts.append(editButton,deleteButton);bar.append(info,acts);
 }
 function peopleView(){
  const area=$('people'),partArea=$('partPeople'),active=activePeople(),retired=$('inactivePeople'),retiredPart=$('inactivePartPeople');area.replaceChildren();partArea.replaceChildren();retired.replaceChildren();retiredPart.replaceChildren();$('rosterTotal').textContent='직원 '+active.filter(p=>p.kind==='staff').length+' · 알바 '+active.filter(p=>p.kind==='part').length;
  if(!active.some(p=>p.kind==='staff'))area.append(el('p','아직 등록된 직원이 없어요.','quiet'));
  if(!active.some(p=>p.kind==='part'))partArea.append(el('p','아직 등록된 알바가 없어요.','quiet'));
  for(const p of orderedActivePeople()){
   const tile=wireRosterDrag(el('button',null,'neon-name'+(p.lead||p.manager?' is-lead':'')),p), grid=p.kind==='part'?partArea:area;
   tile.type='button';colorRole(tile,visibleTitle(p));tile.setAttribute('aria-pressed',String(neonSelection[p.kind]===p.id));
   const grip=el('span','⠿','neon-grip');grip.setAttribute('aria-hidden','true');
   tile.append(grip,el('span',p.name,'neon-label'));wireNeonMove(tile,p,grip,grid);
   if(visibleTitle(p)&&p.kind==='staff')tile.append(el('small',visibleTitle(p)));
   if(!holder.skillProfiles?.[p.id]?.started)tile.append(el('small','입사일 미등록','hire-missing'));
   tile.onclick=()=>{
    neonSelection[p.kind]=p.id;
    for(const node of grid.querySelectorAll('.neon-name'))node.setAttribute('aria-pressed',String(node===tile));
    paintNeonSelection(p.kind,active);
   };
   grid.append(tile);
  }
  paintNeonSelection('staff',active);paintNeonSelection('part',active);
  const inactive=holder.people.filter(p=>!isActive(p)&&((p.inactiveSince&&p.inactiveSince<=holder.month)||ranges(p).some(r=>r.from<holder.month)));
  $('inactivePanel').hidden=!inactive.some(p=>p.kind==='staff');$('inactivePartPanel').hidden=!inactive.some(p=>p.kind==='part');
  for(const p of inactive){
   const row=el('div',null,'row split person'),b=el('button','편성 재개');b.onclick=()=>resumePerson(p);
   const del=el('button','삭제','danger');del.setAttribute('aria-label',p.name+' 명단 삭제');del.onclick=()=>erasePerson(p);
   row.append(wireRosterDrag(el('span',p.name+' · '+(p.kind==='part'?'알바':'직원')),p),b,del);(p.kind==='part'?retiredPart:retired).append(row);
  }
  leaveView();skillView();branchSettings();
 }
 function leaveView(focusDay=null,notice=''){
   const select=$('leavePerson'), keep=select.value;
   select.replaceChildren(...orderedActivePeople().map(p=>{const o=el('option',p.name+(p.kind==='part'?' (알바)':''));o.value=p.id;return o;}));
   if(activePeople().some(p=>p.id===keep))select.value=keep;
   const person=activePeople().find(p=>p.id===select.value)||activePeople()[0], grid=$('leaveCalendar');
   const weeks=monthWeeks(), base=+asDate(weeks[0]), end=+asDate(datePlus(weeks.at(-1),7));
   grid.replaceChildren(...DAYS.map((_,d)=>el('span',DAYS[weekday(weeks[0],d)],'cal-head')));
   const draft=person?(leaveDrafts.get(draftKey(person))||new Set()):new Set();
   let n=0,focus=null;
   for(let time=base;time<end;time+=utcDay){
    const date=new Date(time),iso=date.toISOString().slice(0,10), d=date.getUTCDay(), start=sunday(iso);
    const outside=iso.slice(0,7)!==holder.month;
    const b=el('button',outside?(date.getUTCMonth()+1)+'/'+date.getUTCDate():String(date.getUTCDate()),[isWeekend(d)?'weekend':'',outside?'other-month':''].filter(Boolean).join(' ')),on=!!holder.weeks[start]?.off?.[person?.id]?.[d];
    const pending=draft.has(iso);
    b.type='button';b.disabled=!person||on;
    b.setAttribute('aria-label',iso+' 필수 휴무'+(on?' 등록됨':''));
    b.setAttribute('aria-pressed',String(on||pending));
    b.dataset.pending=String(pending);b.dataset.saved=String(on);
    if(on)n++;
    b.onclick=()=>{
     if(!person||on)return;
     if(draft.has(iso))draft.delete(iso);else draft.add(iso);
     if(draft.size)leaveDrafts.set(draftKey(person),draft);else leaveDrafts.delete(draftKey(person));
     leaveView(iso);
    };
    if(focusDay===iso)focus=b;grid.append(b);
   }
   $('addLeave').disabled=!person||!draft.size;
   $('leaveStatus').textContent=notice||(person?person.name+' · '+n+'일 등록'+(draft.size?' · 추가할 날짜 '+draft.size+'일':''):'직원·알바 설정에서 먼저 등록하세요.');
   $('addLeave').onclick=()=>{
    if(!person||!draft.size)return;
    const conflict=[...draft].find(date=>forceAt(person.id,date));
    if(conflict){$('leaveStatus').textContent=conflict+'에 필수 오픈·마감이 있어요. 먼저 그 등록을 취소해 주세요.';return;}
    for(const iso of draft){
     const w=weekFor(sunday(iso)),day=asDate(iso).getUTCDay(), arr=w.off[person.id]??=Array(7).fill(false);
     arr[day]=true;invalidateDate(iso);
    }
    const total=draft.size;leaveDrafts.delete(draftKey(person));const saved=save();
    leaveView(null,person.name+' · '+total+'일 추가'+(saved?'했어요.':' (이 창에서는 반영했지만 저장할 수 없어요).'));
    resultView();showMonthStatus();$('leaveStatus').setAttribute('tabindex','-1');$('leaveStatus').focus({preventScroll:true});
   };
   const summary=$('leaveSummary');summary.replaceChildren();let listed=0;
   for(const p of orderedActivePeople()){
    const selected=[];
    for(let t=base;t<end;t+=utcDay){
     const date=new Date(t),iso=date.toISOString().slice(0,10),day=date.getUTCDay();
     if(holder.weeks[sunday(iso)]?.off?.[p.id]?.[day]){
      const monthLabel=iso.slice(0,7)!==holder.month?(date.getUTCMonth()+1)+'월 ':'';
      selected.push({iso,label:monthLabel+date.getUTCDate()+'일('+DAYS[day]+')'});
     }
    }
    if(!selected.length)continue;
    const row=el('div',null,'leave-summary-row'),name=el('button',p.name);name.type='button';
    name.onclick=()=>{select.value=p.id;leaveView();select.focus({preventScroll:true});};
    const clear=el('button','×','leave-person-clear');clear.type='button';
    clear.setAttribute('aria-label',p.name+' 편성 기간 필수 휴무 '+selected.length+'일 모두 삭제');
    clear.title='이 직원의 등록된 필수 휴무 모두 삭제';
    clear.onclick=()=>{
     const first=new Date(base).toISOString().slice(0,10), last=new Date(end-utcDay).toISOString().slice(0,10);
     if(!confirm(p.name+'님의 '+first+'~'+last+' 필수 휴무 '+selected.length+'일을 모두 삭제할까요? 다른 직원과 기존 근무 배치는 그대로예요.'))return;
     for(const {iso} of selected){
      const w=holder.weeks[sunday(iso)], off=w?.off?.[p.id];
      if(off)off[asDate(iso).getUTCDay()]=false;
     }
     const saved=save();select.value=p.id;
     leaveView(null,p.name+'님 필수 휴무 '+selected.length+'일을 삭제했어요.'+(saved?' 새로 만드는 표부터 적용돼요.':' 이 창에 반영했지만 브라우저에 저장하지 못했어요.'));
     resultView();showMonthStatus();$('leaveStatus').setAttribute('tabindex','-1');$('leaveStatus').focus({preventScroll:true});
    };
    const owner=el('span',null,'leave-owner');owner.append(clear,name);
    row.append(owner,...selected.map(({iso,label})=>{
     const btn=el('button',label+' ×','leave-date-remove');btn.type='button';
     btn.setAttribute('aria-label',p.name+' '+iso+' 휴무 등록 취소');
     btn.onclick=()=>{const w=holder.weeks[sunday(iso)];w.off[p.id][asDate(iso).getUTCDay()]=false;invalidateDate(iso);save();leaveView(null,p.name+' '+label+' 휴무 등록을 취소했어요.');resultView();showMonthStatus();};
     return btn;
    }));summary.append(row);listed++;
   }
   if(!listed)summary.append(el('span','이 편성 기간에 등록된 휴무가 없어요.','quiet'));
   focus?.focus({preventScroll:true});forceView();
 }
 $('leavePerson').onchange=()=>leaveView();
 const forceDraft=new Set();
 let forceContext='';
 const forceLabel=role=>role==='close'?'마감':'오픈';
 function forceAt(id,date){
  const role=holder.forcedShifts?.[date]?.[id];return role==='open'||role==='close'?role:null;
 }
 function lockedDates(person,start){return Array.from({length:7},(_,i)=>forceAt(person,datePlus(start,i)));}
 function forceView(focusDate=null,notice=''){
  const select=$('forcePerson'),role=$('forceRole').value, keep=select.value;
  const eligible=new Set(activeRoster().map(p=>p.id)), staff=orderedSkillStaff().filter(p=>eligible.has(p.id));
  select.replaceChildren(...staff.map(p=>{const o=el('option',p.name);o.value=p.id;return o;}));
  if(eligible.has(keep))select.value=keep;
  const person=staff.find(p=>p.id===select.value),weeks=monthWeeks(), first=weeks[0],last=datePlus(weeks.at(-1),6);
  const ctx=[first,last,person?.id,role].join('|');
  if(ctx!==forceContext){forceDraft.clear();forceContext=ctx;}
  const grid=$('forceCalendar'),summary=$('forceSummary');summary.replaceChildren();
  grid.replaceChildren(...DAYS.map((_,d)=>el('span',DAYS[weekday(first,d)],'cal-head')));
  const roleOK=person?.roles.includes(role);
  let focus=null;
  for(let iso=first;iso<=last;iso=datePlus(iso,1)){
   const d=asDate(iso).getUTCDay(),outside=iso.slice(0,7)!==holder.month,saved=forceAt(person?.id,iso),pending=forceDraft.has(iso);
   const off=!!holder.weeks[sunday(iso)]?.off?.[person?.id]?.[d];
   const managerOK=!person?.manager||(!isWeekend(d)&&(!monthRules().manager||[2,3,4,5].includes(d)));
   const b=el('button',outside?(asDate(iso).getUTCMonth()+1)+'/'+asDate(iso).getUTCDate():String(asDate(iso).getUTCDate()),[isWeekend(d)?'weekend':'',outside?'other-month':''].filter(Boolean).join(' '));
   b.type='button';b.disabled=!roleOK||off||!managerOK||saved===role;
   b.dataset.pending=String(pending);b.dataset.saved=String(!!saved);b.dataset.shift=pending?role:saved??'';
   b.setAttribute('aria-pressed',String(!!saved||pending));
   b.setAttribute('aria-label',iso+(pending?' 필수 '+forceLabel(role)+' 선택됨':saved?' 필수 '+forceLabel(saved)+' 등록됨':off?' 필수 휴무 등록됨':' 필수 '+forceLabel(role)));
   if(pending||saved||off)b.append(el('small',pending?forceLabel(role):saved?forceLabel(saved):'휴무'));
   b.onclick=()=>{if(b.disabled)return;if(forceDraft.has(iso))forceDraft.delete(iso);else forceDraft.add(iso);forceView(iso);};
   if(iso===focusDate)focus=b;
   grid.append(b);
  }
  $('addForce').disabled=!person||!roleOK||!forceDraft.size;
  $('forceStatus').textContent=notice||(forceDraft.size?'선택 '+forceDraft.size+'일':person&&!roleOK?'이 직원에게는 이 교대를 지정할 수 없어요.':'');
  $('addForce').onclick=()=>{
   if(!person||!roleOK||!forceDraft.size)return;
   const dates=[...forceDraft];
   if(dates.some(iso=>holder.weeks[sunday(iso)]?.off?.[person.id]?.[asDate(iso).getUTCDay()])){
    $('forceStatus').textContent='필수 휴무와 겹치는 날짜가 있어요.';return;
   }
   holder.forcedShifts??={};
   for(const date of dates){holder.forcedShifts[date]??={};holder.forcedShifts[date][person.id]=role;}
   forceDraft.clear();
   const ok=save();
   forceView(null,person.name+'님 필수 '+forceLabel(role)+' '+dates.length+'일'+(ok?'을 저장했어요.':'을 화면에만 반영했어요.'));
  };
  let any=false;
  for(const p of holder.people.filter(p=>p.kind==='staff')){
   const items=Object.keys(holder.forcedShifts??{}).filter(iso=>iso>=first&&iso<=last&&forceAt(p.id,iso)).sort();
   if(!items.length)continue;
   const row=el('div',null,'leave-summary-row'),owner=el('span',null,'leave-owner');
   const clearAll=el('button','×','leave-person-clear');clearAll.type='button';
   clearAll.setAttribute('aria-label',p.name+' 편성 기간 필수 오픈·마감 '+items.length+'일 모두 삭제');
   clearAll.title='이 직원의 현재 편성 기간 필수 오픈·마감 모두 삭제';
   clearAll.onclick=()=>{
    if(!confirm(p.name+'님의 '+first+'~'+last+' 필수 오픈·마감 '+items.length+'일을 모두 삭제할까요? 기존 근무표와 필수 휴무는 그대로예요.'))return;
    for(const date of items){delete holder.forcedShifts[date][p.id];if(!Object.keys(holder.forcedShifts[date]).length)delete holder.forcedShifts[date];}
    const ok=save();forceView(null,p.name+'님 필수 오픈·마감 '+items.length+'일을 삭제했어요.'+(ok?'':' 이 창에 반영했지만 브라우저에 저장하지 못했어요.'));
   };
   owner.append(clearAll,el('strong',p.name));row.append(owner);
   for(const date of items){
    const label=date.slice(5).replace('-','/')+' '+forceLabel(forceAt(p.id,date)), clear=el('button',label+' ×','leave-date-remove');
    clear.type='button';clear.setAttribute('aria-label',p.name+' '+label+' 필수 교대 취소');
    clear.onclick=()=>{delete holder.forcedShifts[date][p.id];if(!Object.keys(holder.forcedShifts[date]).length)delete holder.forcedShifts[date];save();forceView(null,p.name+'님 '+label+' 등록을 취소했어요.');};
    row.append(clear);
   }
   summary.append(row);any=true;
  }
  if(!any)summary.append(el('span','이 편성 기간에 등록된 필수 교대가 없어요.','quiet'));
  focus?.focus({preventScroll:true});
 }
 $('forcePerson').onchange=() => forceView();
 $('forceRole').onchange=() => forceView();
 function hasPendingForce(){
  if(!forceDraft.size)return false;
  $('forceStatus').textContent='선택한 날짜를 먼저 필수 교대 추가로 등록해 주세요.';
  $('addForce').focus();return true;
 }
 let skillDrag=null;
 function orderedSkillStaff(){
  const staff=holder.people.filter(p=>p.kind==='staff'), known=new Map(staff.map(p=>[p.id,p])), out=[];
  for(const id of Array.isArray(holder.skillOrder)?holder.skillOrder:[]){
   if(known.has(id)){out.push(known.get(id));known.delete(id);}
  }
  return [...out,...known.values()];
 }
 function orderedPartPeople(){
  const known=new Map(holder.people.filter(p=>p.kind==='part').map(p=>[p.id,p])), out=[];
  for(const id of Array.isArray(holder.partOrder)?holder.partOrder:[]){
   if(known.has(id)){out.push(known.get(id));known.delete(id);}
  }
  return [...out,...known.values()];
 }
 function orderedActivePeople(){return [...orderedSkillStaff(),...orderedPartPeople()].filter(p=>isActive(p));}
 function reorderNeon(kind,source,target,after){
  if(source===target)return;
  const ordered=(kind==='staff'?orderedSkillStaff():orderedPartPeople()).map(p=>p.id), from=ordered.indexOf(source);
  if(from<0||!ordered.includes(target))return;
  ordered.splice(from,1);ordered.splice(ordered.indexOf(target)+(after?1:0),0,source);
  holder[kind==='staff'?'skillOrder':'partOrder']=ordered;
  const ok=save();peopleView();printView();
  const active=[...$(kind==='staff'?'people':'partPeople').querySelectorAll('.neon-name')].find(x=>x.dataset.neonId===source);
  active?.focus({preventScroll:true});
  $(kind==='staff'?'rosterMessage':'partMessage').textContent=ok?'표시 순서를 저장했어요.':'순서는 바뀌었지만 브라우저에 저장하지 못했어요.';
 }
 function wireNeonMove(tile,p,grip,grid){
  tile.dataset.neonId=p.id;tile.title='끌어서 자리 바꾸기 · 누르면 수정·삭제';
  tile.setAttribute('aria-keyshortcuts','Alt+ArrowLeft Alt+ArrowRight');
  const sameGrid=id=>!!id&&id!==p.id&&holder.people.some(x=>x.id===id&&x.kind===p.kind);
  const midpoint=(target,x)=>{const rect=target.getBoundingClientRect();return x>=rect.left+rect.width/2;};
  tile.ondragover=e=>{
   if(!sameGrid(rosterDragId))return;
   e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='move';
   tile.dataset.neonDrop=midpoint(tile,e.clientX)?'after':'before';
  };
  tile.ondragleave=()=>delete tile.dataset.neonDrop;
  tile.ondrop=e=>{
   if(!sameGrid(rosterDragId))return;
   e.preventDefault();const source=rosterDragId, after=midpoint(tile,e.clientX);
   const valid=e.dataTransfer?.getData(DELETE_TYPE)===source;
   clearRosterDrag();if(valid)reorderNeon(p.kind,source,p.id,after);
  };
  tile.onkeydown=e=>{
   if(!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
   const ids=[...grid.querySelectorAll('.neon-name')].map(n=>n.dataset.neonId);
   const right=e.key==='ArrowRight', other=ids[ids.indexOf(p.id)+(right?1:-1)];
   if(other){e.preventDefault();reorderNeon(p.kind,p.id,other,right);}
  };
  let pointer=null,target=null,origin=null;
  function point(e){
   const onTray=rosterTrayHit(e);
   if(onTray)rosterTray.dataset.over='true';else delete rosterTray.dataset.over;
   const found=document.elementFromPoint?.(e.clientX,e.clientY)?.closest('.neon-name');
   if(target)delete target.dataset.neonDrop;
   target=!onTray&&found&&found!==tile&&grid.contains(found)?found:null;
   if(target)target.dataset.neonDrop=midpoint(target,e.clientX)?'after':'before';
  }
  grip.onpointerdown=e=>{
   if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
   e.preventDefault();pointer=e.pointerId;origin=[e.clientX,e.clientY];grip.setPointerCapture?.(pointer);tile.dataset.neonMoving='true';
  };
  grip.onpointermove=e=>{
   if(pointer!==e.pointerId)return;
   e.preventDefault();
   if(rosterTray.hidden){if(Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<6)return;showRosterDrop();}
   point(e);
  };
  function finish(e,apply){
   if(pointer!==e.pointerId)return;
   pointer=null;e.preventDefault();delete tile.dataset.neonMoving;
   const remove=apply&&rosterTrayHit(e);
   if(apply&&!rosterTray.hidden)point(e);
   clearRosterDrag();
   if(remove){target=null;erasePerson(p);return;}
   if(target){
    const id=target.dataset.neonId,after=midpoint(target,e.clientX);
    delete target.dataset.neonDrop;target=null;
    if(apply)reorderNeon(p.kind,p.id,id,after);
   }
  }
  grip.onpointerup=e=>finish(e,true);grip.onpointercancel=e=>finish(e,false);
 }
 function finishSkillDrag(){
  skillDrag=null;
  for(const row of $('skillRows').children){delete row.dataset.drop;delete row.dataset.dragging;}
 }
 function moveSkill(source,target,after){
  if(source===target)return;
  const all=orderedSkillStaff().map(p=>p.id), from=all.indexOf(source);
  if(from<0||!all.includes(target))return;
  all.splice(from,1);all.splice(all.indexOf(target)+(after?1:0),0,source);
  holder.skillOrder=all;
  const ok=save();peopleView();printView();$('skill-order-'+source)?.focus({preventScroll:true});
  $('skillStatus').textContent=ok?'표시 순서를 저장했어요.':'순서를 바꿨지만 브라우저에 저장하지 못했어요.';
 }
 function tenureLabel(start,today){
  if(!start)return '입사일 미등록';
  const a=asDate(start), b=asDate(today);
  if(a>b)return '입사 예정';
  let months=(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth();
  const anchor=m=>{
   const d=new Date(+a);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+m);
   const end=new Date(+d);end.setUTCMonth(end.getUTCMonth()+1,0);
   d.setUTCDate(Math.min(a.getUTCDate(),end.getUTCDate()));return d;
  };
  if(anchor(months)>b)months--;
  const days=(b-anchor(months))/utcDay;
  return [months>=12?Math.floor(months/12)+'년':'',months%12?months%12+'개월':'',days?days+'일':''].filter(Boolean).join(' ')||'0일';
 }
 function skillView(){
  const area=$('skillRows');
  area.replaceChildren();
  const visible=orderedSkillStaff().filter(p=>isActive(p));
  for(const [index,p] of visible.entries()){
   const rank=machineRank(p), row=el('div',null,'skill-row'), name=el('button',p.name,'skill-grip'), field=el('select');
   name.type='button';name.id='skill-order-'+p.id;name.draggable=false;name.classList.add('role-name');colorRole(name,visibleTitle(p));
   name.title='이름을 끌어 위아래로 이동 · 키보드는 Alt + ↑/↓';
   const savedTitle=holder.skillProfiles?.[p.id]?.title;
   const title=jobTitles.includes(savedTitle)?savedTitle:'';
   if(title)name.append(document.createTextNode(' '),el('span',title,'skill-title-tag'));
   name.setAttribute('aria-label',p.name+(title?' '+title:'')+' 표시 순서 이동');
   name.setAttribute('aria-keyshortcuts','Alt+ArrowUp Alt+ArrowDown');
   function targetAt(e){
    for(const target of area.children){
     const box=target.getBoundingClientRect();
     if(e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom)
      return {row:target,id:target.dataset.personId,after:e.clientY>box.top+box.height/2};
    }
   }
   row.dataset.personId=p.id;
   name.onpointerdown=e=>{
    if(e.button!==0||skillDrag)return;
    skillDrag={id:p.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,moving:false};
    name.setPointerCapture(e.pointerId);
   };
   name.onpointermove=e=>{
    if(skillDrag?.pointer!==e.pointerId)return;
    if(!skillDrag.moving&&Math.hypot(e.clientX-skillDrag.x,e.clientY-skillDrag.y)<5)return;
    skillDrag.moving=true;row.dataset.dragging='true';
    for(const target of area.children)delete target.dataset.drop;
    const target=targetAt(e);
    if(target&&target.id!==p.id)target.row.dataset.drop=target.after?'after':'before';
   };
   name.onpointerup=e=>{
    if(skillDrag?.pointer!==e.pointerId)return;
    const target=skillDrag.moving?targetAt(e):null;
    finishSkillDrag();if(target)moveSkill(p.id,target.id,target.after);
   };
   name.onpointercancel=name.onlostpointercapture=e=>{if(skillDrag?.pointer===e.pointerId)finishSkillDrag();};
   name.onkeydown=e=>{
    if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();const down=e.key==='ArrowDown', other=visible[index+(down?1:-1)];
    if(other)moveSkill(p.id,other.id,down);
   };
   field.id='skill-rank-'+p.id;field.setAttribute('aria-label',p.name+' 기계 조작 숙련도');
   for(const [value,label] of skillRanks){const option=el('option',label);option.value=String(value);field.append(option);}
   field.value=String(rank);
   const changed=()=>{const ok=save();$('skillStatus').textContent=ok?'저장했어요. 새로 편성하는 근무표부터 적용돼요.':'이 창에 반영했지만 브라우저에 저장하지 못했어요.';};
   field.onchange=()=>{
    const n=Number(field.value);if(!skillRanks.some(([key])=>key===n))return;
    p.skillRank=n;changed();peopleView();$('skill-rank-'+p.id)?.focus({preventScroll:true});
   };
   const shifts=el('div',null,'skill-shifts');
   for(const [role,title] of [['open','오픈'],['close','마감']]){
    const tag=el('label',null,'chip'), input=el('input');input.type='checkbox';
    const profile=holder.skillProfiles?.[p.id];
    input.disabled=![1,2].includes(rank)||(p.manager&&role==='close');
    input.checked=!input.disabled&&(rank===1?p.skill.includes(role):pairedMachineOperator({...p,pairedShifts:profile?.pairedShifts},role));
    input.setAttribute('aria-label',p.name+' '+title+(rank===2?' 2순위 조작 가능':' 단독 조작 가능'));
    input.onchange=()=>{
     if(input.disabled)return;
     if(rank===2){
      holder.skillProfiles??={};
      const previous=holder.skillProfiles[p.id];
      const roles=Array.isArray(previous?.pairedShifts)?previous.pairedShifts:['open','close'];
      const next=roles.filter(x=>x!==role&&!(p.manager&&x==='close'));if(input.checked)next.push(role);
      holder.skillProfiles[p.id]={...previous,pairedShifts:next};
     }else{
      p.skill=p.skill.filter(x=>x!==role);if(input.checked)p.skill.push(role);
     }
     changed();
    };
    tag.append(input,el('span',title));shifts.append(tag);
   }
   const pref=el('select',null,'skill-preference');
   pref.setAttribute('aria-label',p.name+' 휴무·근무 선호');
   for(const [value,label] of workPreferences){const opt=el('option',label);opt.value=value;pref.append(opt);}
   pref.value=holder.skillProfiles?.[p.id]?.preference??'';
   pref.onchange=()=>{
    if(!workPreferences.some(([k])=>k===pref.value))return;
    holder.skillProfiles??={};holder.skillProfiles[p.id]={...holder.skillProfiles[p.id],preference:pref.value};
    $('skillStatus').textContent=save()?'선호를 저장했어요. 다음 편성에서 가능한 범위로 반영해요.':'이 창에는 반영했지만 브라우저에 저장하지 못했어요.';
   };
   row.append(name,field,pref,shifts);area.append(row);
  }
 }
 function rotatingStaff(){return activePeople().filter(p=>p.kind==='staff'&&!p.manager&&!p.lead);}
 function activeRegulars(){return rotatingStaff().filter(p=>holder.rotation==null||holder.rotation.includes(p.id));}
 function activeRoster(){return [...activeRegulars(),...activePeople().filter(p=>p.kind==='staff'&&(p.manager||p.lead))];}
 function monthRules(){
  return {...BRANCH_RULES,...holder.rulesByMonth?.[holder.month]};
 }
 const ruleLabels=[
  ['leave','필수 휴무 우선','등록한 날짜에는 배치하지 않아요.'],
  ['weekend','토·일 각각 직원 7~8명','고정 알바 인원은 별도예요.'],
  ['weekdayBalance','평일 직원 오픈·마감 반반','월~금 직원만 계산해 짝수는 반반, 홀수는 최대 1명 차이로 편성해요.'],
  ['busy','일·월·금·토 우선 배치','가능한 범위에서 이 요일에 더 배치해요.'],
  ['operator','오픈·마감 기계 조작 조건','각 교대에 1순위 1명 또는 2순위 2명이 필요해요.'],
  ['regular','일반 직원 주간 근무일수','직원 관리에 저장한 주 4일제·주 5일제를 적용해요.'],
  ['lead','책임 주간 근무일수','지정된 책임에게 저장한 근무일수를 적용하며, 오픈·마감 모두 배치할 수 있어요.'],
  ['manager','부장 화~금 오픈 고정','지정된 부장에게만 적용해요. 고정을 풀면 평일 오픈으로만 편성해요.'],
  ['part','고정 알바 배치','등록된 오픈·평일 마감·주말 마감 일정대로 배치해요. 끄면 고정 알바 배정을 하지 않아요.'],
  ['streak','연속 근무 제한','주·월 경계에서도 이어서 계산해요. 고정 알바는 제외예요.'],
  ['preference','직원별 휴무·근무 선호 반영','숙련도 옆에서 고른 패턴을 가능한 범위에서 우선해요.'],
  ['noQuickTurn','마감 다음 날 오픈 최소화','밤 10시 마감 뒤 다음 날 오전 7시 반 오픈을 가급적 피합니다.'],
  ['shiftMix','주 4일 직원 오픈·마감 균형','오픈 2회·마감 2회를 우선, 어려우면 3회·1회까지 허용해요. 부장·책임·고정 알바 제외.']
 ];
 function renderRules(){
  const r=monthRules(), list=$('conditionRows');list.replaceChildren();
  const title=holder.month.split('-');$('conditionMonth').textContent=title[0]+'년 '+Number(title[1])+'월';
  $('conditionCount').textContent=ruleLabels.filter(([k])=>r[k]).length+'개 적용 중';
  function change(key,value){
   holder.rulesByMonth??={};holder.rulesByMonth[holder.month]={...monthRules(),[key]:value};
   const ok=save();renderRules();updateCount();showRosterStatus();showMonthStatus();
   $('conditionStatus').textContent=ok?'저장했어요. 다음에 만드는 근무표부터 적용돼요.':'이 창에는 반영했지만 브라우저에 저장하지 못했어요.';
   $('condition-'+key).focus({preventScroll:true});
  }
  for(const [key,label,desc] of ruleLabels){
   const card=el('div',null,'condition-tile'), toggle=el('label',null,'condition-toggle'), input=el('input');
   input.type='checkbox';input.id='condition-'+key;input.checked=!!r[key];
   input.onchange=()=>change(key,input.checked);
   card.dataset.applied=r[key]?'yes':'no';
   const state=el('span',r[key]?'적용':'해제','condition-pill');state.setAttribute('aria-hidden','true');
   toggle.append(input,el('strong',label),state);card.append(toggle,el('p',desc,'quiet'));
   if(key==='streak'){
    const tools=el('div',null,'condition-controls'), maxLabel=el('label',null,'condition-limit'), limit=el('select');
    limit.id='condition-maxStreak';limit.disabled=!r.streak;maxLabel.append(el('span','최대'));
    for(const days of [3,4,5]){const o=el('option',days+'일 연속');o.value=String(days);limit.append(o);}
    limit.value=String(r.maxStreak);limit.onchange=()=>change('maxStreak',Number(limit.value));
    maxLabel.append(limit);
    const exemption=el('label'), box=el('input');box.type='checkbox';box.checked=!!r.managerExempt;box.disabled=!r.streak;
    box.id='condition-managerExempt';box.onchange=()=>change('managerExempt',box.checked);
    exemption.append(box,el('span','부장님 예외'));tools.append(maxLabel,exemption);card.append(tools);
    if(r.streak&&r.maxStreak===3&&r.manager&&!r.managerExempt&&activeRoster().some(p=>p.manager))card.append(el('p','부장 화~금 고정과 충돌해요. 부장님을 예외로 두거나 화~금 고정을 해제하세요.','summary-error'));
   }
   list.append(card);
  }
 }
 function rosterError(){
  if(activeRoster().length>BRANCH_STAFF_LIMIT)return '한 번에 편성할 수 있는 직원은 최대 '+BRANCH_STAFF_LIMIT+'명이에요.';
  return null;
 }
 function markPolicyChanged(){for(const start of monthWeeks())if(holder.weeks[start])holder.weeks[start].result=null;save();resultView();showMonthStatus();}
 function branchSettings(){
  const box=$('regularChoices'),sel=new Set(activeRegulars().map(p=>p.id));box.replaceChildren();
  for(const p of orderedSkillStaff().filter(p=>isActive(p)&&!p.manager&&!p.lead)){
   const label=el('label',null,'chip'),input=el('input');input.type='checkbox';input.checked=sel.has(p.id);
   input.setAttribute('aria-label',p.name+' 편성 포함');
   input.onchange=()=>{if(input.checked)sel.add(p.id);else sel.delete(p.id);holder.rotation=[...sel];markPolicyChanged();showRosterStatus();};
   label.append(input,wireRosterDrag(el('span',p.name),p));box.append(label);
  }
  showRosterStatus();
  const part=$('fixedPart');part.replaceChildren();
  $('partDragTray').replaceChildren(...activePeople().filter(p=>p.kind==='part').map(p=>wireRosterDrag(el('span',p.name,'chip'),p)));
  for(const [key,pattern] of Object.entries(PART_PATTERN)){
   const label=el('label'),select=el('select'),empty=el('option','담당자 선택');empty.value='';select.append(empty);
   for(const p of activePeople().filter(p=>p.kind==='part')){const o=el('option',p.name);o.value=p.id;select.append(o);}
   select.value=activePeople().some(p=>p.kind==='part'&&p.id===holder.fixedPart[key])?holder.fixedPart[key]:'';
   select.onchange=()=>{holder.fixedPart[key]=select.value;markPolicyChanged();};
   label.append(el('span',pattern.label),select);part.append(label);
  }
 }
 function showRosterStatus(){
  const e=rosterError(),status=$('regularStatus');
  status.textContent=e||'일반 직원 '+activeRegulars().length+'명 · 전체 편성 대상 직원 '+activeRoster().length+'명';
  status.className=e?'quiet summary-error':'quiet';
 }
 function needView(){
  const w=weekData(holder.active),table=$('needs');table.replaceChildren();
  const head=el('thead'),h=el('tr');h.append(el('th','구분'));DAYS.forEach((d,i)=>h.append(el('th',shownDate(i),isWeekend(weekday(holder.active,i))?'weekend':'')));head.append(h);table.append(head);
  const body=el('tbody');
  for(const [text,key,k,min,max] of [['특이건','special',0,0,0]]){
   const row=el('tr');let th=el('th',text);th.scope='row';row.append(th);
   for(let d=0;d<7;d++){const td=el('td',null,isWeekend(weekday(holder.active,d))?'weekend':''),inp=el('input');inp.setAttribute('aria-label',DAYS[weekday(holder.active,d)]+'요일 '+text);
    if(key==='special'){inp.type='text';inp.style.maxWidth='none';inp.placeholder='선택';inp.maxLength=80;inp.value=w.special[d];inp.onchange=()=>{const iso=datePlus(holder.active,d);weekFor(sunday(iso)).special[weekday(iso,0)]=inp.value.trim();invalidate();};}
    else{inp.type='number';inp.min=min;inp.max=max;inp.value=w[key][d][k];inp.onchange=()=>{inp.value=String(w[key][d][k]=Math.min(max,Math.max(min,Math.floor(+inp.value||0))));invalidate();};}
    td.append(inp);row.append(td);}
   body.append(row);
  }table.append(body);updateCount();
 }
 function weekChange(next){if(!/^\d{4}-\d{2}-\d{2}$/.test(next))return;const start=rollingStart()&&monthWeeks().includes(next)?next:sunday(next);weekFor(start);holder.active=start;$('monday').value=holder.active;save();peopleView();needView();resultView();}
 $('monday').onchange=e=>{if(rollingStart()&&!monthWeeks().includes(e.target.value)){e.target.value=holder.active;return;}weekChange(e.target.value);};
 $('resultWeek').onchange=e=>weekChange(e.target.value);
 $('demo').onclick=()=>{
  if(holder.people.length&&!confirm('현재 명단과 주간 편성을 가상 예시로 바꿀까요?'))return;
  const staff=Array.from({length:10},(_,i)=>({id:'demo-s'+i,name:i===8?'부장 예시':i===9?'책임 예시':'직원 '+String.fromCharCode(65+i),kind:'staff',roles:i===8?['open']:['open','close'],skill:i===8?['open']:['open','close'],manager:i===8,lead:i===9,max:i===9?5:4}));
  const part=[['오픈 알바 예시','am','both',5],['평일 마감 예시','pm','weekday',5],['주말 마감 예시','pm','weekend',2]].map(([name,r,group,max],i)=>({id:'demo-p'+i,name,kind:'part',roles:[r],skill:[],max,group}));
  holder.people=[...staff,...part];holder.rotation=null;holder.fixedPart={opening:'demo-p0',weekdayClose:'demo-p1',weekendClose:'demo-p2'};
  holder.weeks={};const w=weekFor(sunday(holder.active));w.off['demo-s0']=[true,false,false,false,false,false,false];w.special[6]='가상 예시';for(const date of monthWeeks())weekFor(date);save();resetEdit();peopleView();needView();resultView();showMonthStatus();
 };
 function around(d,o){return o==='weekday'?!isWeekend(d):o==='weekend'?isWeekend(d):true;}
 function adjacentStaff(start){
  const exact=holder.weeks[start]?.result?.staff;
  if(exact?.days||start===sunday(start))return exact;
  const days=Array.from({length:7},(_,i)=>{
   const iso=datePlus(start,i);
   return holder.weeks[sunday(iso)]?.result?.staff?.days?.[weekday(iso,0)];
  });
  return days.some(Boolean)?{days:days.map(day=>day??[[],[]])}:undefined;
 }
 function workedDays(staffResult){
  const map=Object.create(null);
  staffResult?.days?.forEach((line,d)=>line.flat().forEach(id=>(map[id]??=[]).push(d)));
  return map;
 }
 function calculateWeek(start,{previous,keepNext=false,nextOff=null,extended=false,variantSeed=0}={}){
  const off=weekOff(start),offset=weekday(start,0),prior=workedDays(previous??adjacentStaff(datePlus(start,-7)));
  const following=keepNext?workedDays(adjacentStaff(datePlus(start,7))):{};
  const rules=monthRules();
  const roster=activeRoster().map(p=>({...p,forcedShifts:lockedDates(p.id,start),pairedShifts:holder.skillProfiles?.[p.id]?.pairedShifts,off:rules.leave?(off[p.id]||Array(7).fill(false)):Array(7).fill(false)}));
  const cycle={first:(+asDate(start)-Date.UTC(2026,10,29+offset))%(14*utcDay)===0,nextOff:weekOff(datePlus(start,7)),nextForced:Object.fromEntries(roster.map(p=>[p.id,lockedDates(p.id,datePlus(start,7))]))};
  const activeIds=new Set(roster.map(p=>p.id));
  const missing=Array.from({length:7},(_,i)=>datePlus(start,i)).flatMap(date=>Object.keys(holder.forcedShifts?.[date]??{}).map(id=>({id,date}))).find(({id,date})=>!activeIds.has(id)&&!!forceAt(id,date));
  const staff=missing?{error:missing.date+' '+(holder.people.find(x=>x.id===missing.id)?.name??'직원')+'의 필수 교대가 있어요. 편성에 포함하거나 등록을 취소해 주세요.'}:scheduleBranch(roster.map(p=>({...p,workPreference:holder.skillProfiles?.[p.id]?.preference})),prior,following,rules,nextOff,extended?2:1,cycle,offset,variantSeed);
  const part=rules.part?scheduleFixedPart(activePeople(),holder.fixedPart,rules.leave?off:{},offset):{days:DAYS.map(()=>[[],[]]),roles:['am','pm']};
  const fixedIds=new Set(rules.part?Object.values(holder.fixedPart):[]);
  return {staff,part,policy:2,rules,roster:JSON.parse(JSON.stringify([...roster,...activePeople().filter(p=>p.kind==='part'&&fixedIds.has(p.id))]))};
 }
 function refineShifts(entries){
  if(!monthRules().noQuickTurn)return;
  let block=[];
  function finish(){
   if(!block.length)return;
   const first=block[0][0], last=block.at(-1)[0];
   const prev=adjacentStaff(datePlus(first,-7))?.days?.[6]?.[1]??[];
   const next=adjacentStaff(datePlus(last,7))?.days?.[0]?.[0]??[];
   const rows=block.flatMap(([,result])=>result.staff.days);
   const staff=block[0][1].roster.filter(p=>p.kind==='staff');
   if(monthRules().shiftMix){
    for(const [i,[,result]] of block.entries()){
     const before=i?block[i-1][1].staff.days[6][1]:prev;
     const after=i+1<block.length?block[i+1][1].staff.days[0][0]:next;
     const best=mixWeeklyShifts(result.staff.days,result.roster.filter(p=>p.kind==='staff'),{before,after,operator:monthRules().operator,weekdayBalance:monthRules().weekdayBalance,dayOffset:weekday(block[i][0],0),quick:true});
     if(best)result.staff.days=best.days;
    }
   }else{
    const locks=block.flatMap(([,result])=>DAYS.map((_,d)=>({
     open:result.roster.filter(p=>p.forcedShifts?.[d]==='open').map(p=>p.id),
     close:result.roster.filter(p=>p.forcedShifts?.[d]==='close').map(p=>p.id)
    })));
    const best=minimizeQuickTurns(rows,staff,prev,next,monthRules().operator,locks,{weekdayBalance:monthRules().weekdayBalance,dayOffset:weekday(first,0)});
    block.forEach(([,result],i)=>{result.staff.days=best.slice(i*7,(i+1)*7);});
   }
   block=[];
  }
  for(const entry of entries){if(!entry[1]?.staff.days)finish();else block.push(entry);}
  finish();
 }
 function quickTurnCount(starts){
  let total=0,previous=adjacentStaff(datePlus(starts[0],-7))?.days?.[6]?.[1]??[];
  for(const start of starts){
   const days=holder.weeks[start]?.result?.staff.days;
   if(!days){previous=[];continue;}
   for(const [open,close] of days){total+=open.filter(id=>previous.includes(id)).length;previous=close;}
  }
  const next=adjacentStaff(datePlus(starts.at(-1),7))?.days?.[0]?.[0]??[];
  return total+next.filter(id=>previous.includes(id)).length;
 }
 function showMonthStatus(){
  const all=monthWeeks(), done=all.filter(start=>{
    const r=holder.weeks[start]?.result;
    return !!(r?.policy===2&&r?.staff.days&&r?.part.days);
  });
  const errors=all.flatMap(start=>{
   const r=holder.weeks[start]?.result;
   return [r?.staff.error,r?.part.error].filter(Boolean).map(e=>start+' 주: '+e);
  });
  const current=JSON.stringify(monthRules());
  const changed=done.some(d=>JSON.stringify({...BRANCH_RULES,weekdayBalance:false,...holder.weeks[d].result.rules})!==current);
  const status=$('monthStatus');status.replaceChildren(el('span',all.length+'주 중 '+done.length+'주 편성'+(errors.length?' · 아래 주를 확인하세요.':'')));
  if(changed)status.append(el('p','기존 표는 이전 편성 조건으로 만든 결과예요. 새 조건으로 바꾸려면 근무표 만들기를 누르세요.','quiet'));
  if(done.length)status.append(el('p','현재 표의 마감 → 다음 날 오픈: '+quickTurnCount(all)+'건','quiet'));
  if(errors.length){
   const ul=el('ul');errors.forEach(e=>ul.append(el('li',e)));status.append(ul);
  }
 }
 function setMonth(month,{keepStart=false}={}){
   if(!/^\d{4}-\d{2}$/.test(month)||!Number.isFinite(+asDate(month+'-01')))return;
   resetVariant();
   holder.month=month;
   if(!keepStart||!rollingStart())delete holder.scheduleStart;
   const [year,m]=month.split('-'), years=$('scheduleYear');
   if(![...years.options].some(o=>o.value===year)){const o=el('option',year+'년');o.value=year;years.append(o);}
   years.value=year;$('scheduleMonth').value=m;
   $('scheduleStart').value=rollingStart()??'';$('useMonth').hidden=!rollingStart();
   $('scheduleTitle').textContent=rollingStart()?'5주 근무표':'월간 근무표';
   renderRules();updateCount();$('conditionStatus').textContent='';
   const weeks=monthWeeks();
   const first=asDate(month+'-01'), firstDay=DAYS[first.getUTCDay()], end=asDate(month+'-01');
   end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);
   $('periodSummary').textContent=rollingStart()?weeks[0]+' ~ '+datePlus(weeks.at(-1),6)+' · 5주 (35일)':year+'년 '+Number(m)+'월 · 1일 ('+firstDay+')~'+end.getUTCDate()+'일 · '+weeks.length+'주';
   printStart=weeks[0];$('printStart').value=printStart;$('printWeeks').value=String(weeks.length);
   const list=$('resultWeek');list.replaceChildren(...weeks.map(start=>{const o=el('option',start+' 주');o.value=start;return o;}));
   const next=weeks.includes(holder.active)?holder.active:weeks[0];
   list.value=next;weekFor(next);weekChange(next);showMonthStatus();
 }
 for(let i=Math.min(2024,Number(holder.month.slice(0,4)));i<=Math.max(2036,Number(holder.month.slice(0,4)));i++){
   const option=el('option',i+'년');option.value=String(i);$('scheduleYear').append(option);
 }
 for(let i=1;i<=12;i++){const option=el('option',i+'월');option.value=String(i).padStart(2,'0');$('scheduleMonth').append(option);}
 function setPeriod(){
   const y=Number($('scheduleYear').value),m=$('scheduleMonth').value;
   if(!Number.isInteger(y)||y<2000||y>2100||!m){$('scheduleYear').value=holder.month.split('-')[0];return;}
   setMonth(y+'-'+m);
 }
 $('scheduleYear').onchange=setPeriod;$('scheduleMonth').onchange=setPeriod;
 $('useMonth').onclick=()=>setMonth(holder.month);
 $('scheduleStart').onchange=({target})=>{
  if(!target.value){setMonth(holder.month);return;}
  if(!validStart(target.value)){target.value=rollingStart()??'';return;}
  holder.scheduleStart=target.value;setMonth(target.value.slice(0,7),{keepStart:true});
 };
 function dateInPeriod(iso,weeks){return iso>=weeks[0]&&iso<=datePlus(weeks.at(-1),6);}
 $('generate').onclick=()=>{
  if(hasPendingForce())return;
  resetVariant();
  const covered=monthWeeks();
  const pending=[...leaveDrafts.entries()].find(([k,v])=>[...v].some(iso=>dateInPeriod(iso,covered))&&holder.people.some(p=>p.id===k.slice(8)&&isActive(p,k.slice(0,7))));
  if(pending&&monthRules().leave){
   const [month,id]=pending[0].split('|'), person=holder.people.find(p=>p.id===id);
   if(month!==holder.month){
    const k=month+'|'+id, target=draftKey(person), dates=leaveDrafts.get(target)??new Set();
    for(const iso of leaveDrafts.get(k))if(dateInPeriod(iso,covered)){dates.add(iso);leaveDrafts.get(k).delete(iso);}
    if(!leaveDrafts.get(k).size)leaveDrafts.delete(k);
    leaveDrafts.set(target,dates);
   }
   $('leavePerson').value=person.id;leaveView(null,person.name+'님의 선택한 날짜를 먼저 추가해 주세요.');$('addLeave').focus();return;
  }
  const error=rosterError();
  if(error){$('monthStatus').replaceChildren(el('span',error,'summary-error'));$('staffTab').click();$('branchPanel').scrollIntoView({behavior:'smooth',block:'center'});return;}
  const all=monthWeeks();
  for(const [i,start] of all.entries())weekFor(start).result=calculateWeek(start,{keepNext:i===all.length-1});
  refineShifts(all.map(start=>[start,holder.weeks[start].result]));
  const firstInvalid=all.find(s=>{const r=holder.weeks[s].result;return !r.staff.days||!r.part.days;});
  const next=firstInvalid||all[0];$('resultWeek').value=next;weekChange(next);showMonthStatus();
  $('result').scrollIntoView({behavior:'smooth',block:'nearest'});
 };
 let alternative=null, variant=null, variantSeed=0, variantRun=0;
 const recentVariants=new Set();
 const assignmentKey=result=>JSON.stringify(['staff','part'].map(kind=>result?.[kind]?.days?.map(shifts=>shifts.map(ids=>ids.slice().sort()))??null));
 const rangeKey=entries=>JSON.stringify(entries.map(([start,res])=>[start,assignmentKey(res)]));
 function resetVariant(){
  ++variantRun;variant=null;$('variantPanel').hidden=true;$('variantStatus').textContent='';
  $('variantPreview').replaceChildren();$('applyVariant').hidden=true;$('generateVariant').disabled=false;
 }
 $('closeVariant').onclick=resetVariant;
 $('generateVariant').onclick=()=>{
  if(hasPendingForce())return;
  resetVariant();
  const token=variantRun, all=monthWeeks(), status=$('variantStatus');
  $('variantPanel').hidden=false;
  const issue=rosterError();
  if(issue){status.replaceChildren(document.createTextNode(issue+' '));const editTab=el('button','직원 관리 열기');editTab.type='button';editTab.onclick=()=>$('staffTab').click();status.append(editTab);return;}
  if(monthRules().leave&&[...leaveDrafts.values()].some(dates=>[...dates].some(iso=>dateInPeriod(iso,all)))){
   status.textContent='먼저 선택한 필수 휴무를 추가해 주세요.';return;
  }
  const source=JSON.stringify(holder), baseline=rangeKey(all.map(start=>[start,holder.weeks[start]?.result]));
  const sourceDrafts=JSON.stringify([...leaveDrafts].map(([k,v])=>[k,[...v]]));
  let tries=0, lastError='';
  $('generateVariant').disabled=true;status.textContent='같은 조건으로 다른 배치를 찾는 중이에요…';
  function attempt(){
   if(token!==variantRun)return;
   if(source!==JSON.stringify(holder)||sourceDrafts!==JSON.stringify([...leaveDrafts].map(([k,v])=>[k,[...v]]))){
    resetVariant();return;
   }
   const entries=[], seed=++variantSeed;
   for(const [i,start] of all.entries()){
    const result=calculateWeek(start,{previous:entries.at(-1)?.[1].staff,keepNext:i===all.length-1,variantSeed:seed+i*101});
    if(!weekReady(result)){lastError=result.staff.error||result.part.error||'';break;}
    entries.push([start,result]);
   }
   if(entries.length===all.length){
    refineShifts(entries);
    const signature=rangeKey(entries);
    if(signature!==baseline&&!recentVariants.has(signature)){
     if(recentVariants.size>=30)recentVariants.delete(recentVariants.values().next().value);
     recentVariants.add(signature);variant={entries,source,sourceDrafts};
     const table=el('table'),body=el('tbody'),head=el('tr');
     for(const label of ['날짜','오픈','마감','오픈 알바','마감 알바'])head.append(el('th',label));
     const header=el('thead');header.append(head);table.append(header,body);
     let changed=0;
     for(const [start,res] of entries){
      const old=holder.weeks[start]?.result, names=new Map(res.roster.map(p=>[p.id,p.name]));
      res.staff.days.forEach((shifts,d)=>{
       const arr=[...shifts,...res.part.days[d]], prior=[...(old?.staff.days?.[d]??[[],[]]),...(old?.part.days?.[d]??[[],[]])];
       if(old?.staff.days&&old?.part.days&&JSON.stringify(arr.map(x=>x.slice().sort()))===JSON.stringify(prior.map(x=>x.slice().sort())))return;
       const line=el('tr');line.append(el('th',datePlus(start,d)+' ('+DAYS[weekday(start,d)]+')'));
       for(const ids of arr)line.append(el('td',ids.map(id=>names.get(id)).join(' · ')||'—'));
       body.append(line);changed++;
      });
     }
     $('variantPreview').append(table);
     status.textContent='다른 근무표를 찾았어요. 달라지는 날짜 '+changed+'일만 보여요. 적용 전에는 기존 표가 바뀌지 않아요.';
     $('applyVariant').hidden=false;$('generateVariant').disabled=false;return;
    }
   }
   if(++tries<3){setTimeout(attempt,0);return;}
   $('generateVariant').disabled=false;
   status.textContent='같은 조건에서 다른 표를 찾지 못했어요. 기존 표는 그대로예요.'+(lastError?' '+lastError:'');
  }
  setTimeout(attempt,0);
 };
 $('applyVariant').onclick=()=>{
  if(!variant)return;
  if(variant.source!==JSON.stringify(holder)||variant.sourceDrafts!==JSON.stringify([...leaveDrafts].map(([k,v])=>[k,[...v]]))){
   resetVariant();$('variantPanel').hidden=false;$('variantStatus').textContent='편성 정보가 바뀌었어요. 다시 다른 경우의 수를 만들어 주세요.';return;
  }
  for(const [start,result] of variant.entries)weekFor(start).result=result;
  const saved=save();resetVariant();resultView();showMonthStatus();
  $('variantPanel').hidden=false;
  $('variantStatus').textContent=saved?'선택한 기간에 새 근무표를 적용했어요.':'이 화면에는 적용했지만 브라우저에 저장하지 못했어요.';
 };
 const weekReady=r=>!!(r?.staff.days&&r?.part.days);
 const labelWeek=start=>start.slice(5).replace('-','/')+'~'+datePlus(start,6).slice(5).replace('-','/');
 function clearAlternative(){
  alternative=null;$('alternativeStatus').textContent='';$('alternativePreview').replaceChildren();$('applyAlternative').hidden=true;
 }
 $('findAlternative').onclick=()=>{
  if(hasPendingForce())return;
  clearAlternative();
  const start=holder.active, all=monthWeeks(), idx=all.indexOf(start), status=$('alternativeStatus');
  if(idx<0)return;
  const issue=rosterError();if(issue){status.textContent=issue;return;}
  if(monthRules().leave&&[...leaveDrafts.values()].some(dates=>[...dates].some(iso=>dateInPeriod(iso,all)))){
   status.textContent='아직 저장하지 않은 필수 휴무가 있어요. 먼저 필수 휴무 추가를 눌러 주세요.';return;
  }
  let current=calculateWeek(start,{keepNext:true,extended:true}), changes=[];
  if(weekReady(current))changes=[[start,current]];
  else if(idx>0&&current.part.days&&monthRules().streak){
   const prev=all[idx-1], old=holder.weeks[prev]?.result;
   if(weekReady(old)){
    const retry=calculateWeek(prev,{nextOff:weekOff(start),extended:true});
    if(weekReady(retry)){
     current=calculateWeek(start,{previous:retry.staff,keepNext:true,extended:true});
     if(weekReady(current))changes=[[prev,retry],[start,current]];
    }
   }
  }
  if(!changes.length){
   status.textContent='체크된 조건을 그대로 지키는 다른 배치를 아직 찾지 못했어요. '+(current.staff.error||current.part.error||'');
   return;
  }
  refineShifts(changes);
  alternative={changes,source:JSON.stringify(holder)};
  status.textContent=changes.length===2?'앞 주와 이번 주를 함께 조정하면 조건을 유지할 수 있어요. 적용하기 전에는 기존 표가 바뀌지 않아요.':'이번 주만 바꾸는 새 배치를 찾았어요. 적용하기 전에는 기존 표가 바뀌지 않아요.';
  const list=$('alternativePreview');
  for(const [week,result] of changes){
   const detail=el('details'), tbl=el('table'), body=el('tbody');
   detail.open=week===start;
   detail.append(el('summary',labelWeek(week)+(week===start?' 새 배치':' 변경될 앞 주')));
   const head=el('tr');for(const v of ['날짜','오픈','마감'])head.append(el('th',v));body.append(head);
   const names=new Map(result.roster.map(p=>[p.id,p.name]));
   const old=holder.weeks[week]?.result?.staff?.days;
   result.staff.days.forEach((shifts,d)=>{
    if(week!==start&&JSON.stringify(shifts)===JSON.stringify(old?.[d]))return;
    const row=el('tr');row.append(el('td',datePlus(week,d).slice(5).replace('-','/')+' '+DAYS[weekday(week,d)]));
    for(const ids of shifts)row.append(el('td',ids.map(id=>names.get(id)).join(' · ')));
    body.append(row);
   });
   tbl.append(body);detail.append(tbl);list.append(detail);
  }
  $('applyAlternative').hidden=false;
 };
 $('applyAlternative').onclick=()=>{
  if(!alternative)return;
  if(alternative.source!==JSON.stringify(holder)){clearAlternative();$('alternativeStatus').textContent='편성 정보가 바뀌었어요. 다시 다른 배치를 찾아 주세요.';return;}
  const {changes}=alternative;
  for(const [week,result] of changes)weekFor(week).result=result;
  const saved=save();resultView();showMonthStatus();
  $('appliedAlternative').textContent=(saved?'다른 배치를 적용했어요. ':'이 창에 반영했지만 브라우저에 저장하지 못했어요. ')+changes.map(([week])=>labelWeek(week)).join(', ');
 };
 function scheduleRows(weekly,start){
  const res=weekly.result, roster=res.roster||holder.people, byId=id=>roster.find(p=>p.id===id);
  const possible=(k,d)=>res[k]?.days?.[d]??null;
  const fmt=(ids,role)=>ids.map(id=>{const p=byId(id);return p?{id:p.id,t:p.name,q:role?qualifiedMachineOperator(p,role):false,displayRole:visibleTitle(p)}:null;}).filter(Boolean);
  return DAYS.map((_,d)=>{
   const s=possible('staff',d),p=possible('part',d);
   const absent=(k,assigned)=>roster.filter(x=>x.kind===k&&(k==='staff'||around(weekday(start,d),x.group))&&!assigned.flat().includes(x.id)).map(x=>({id:x.id,t:x.name,q:!!weekly.off[x.id]?.[d],displayRole:visibleTitle(x)}));
   return [s?fmt(s[0],'open'):null,p?fmt(p[0]):null,s?fmt(s[1],'close'):null,p?fmt(p[1]):null,p?absent('part',p):null,s?absent('staff',s):null,weekly.special[d]?[{t:weekly.special[d]}]:[]];
  });
 }
 function resultView(){
  clearAlternative();$('appliedAlternative').textContent='';
  const w=weekData(holder.active), res=w.result;$('alternativePanel').hidden=!res||weekReady(res);$('result').hidden=!res;if(!res){printView();return;}
  const st=$('status');st.replaceChildren();if(res.policy!==2)st.append(el('p','이전 조건의 결과예요. 새 필수 조건으로 다시 편성해 주세요.','alert'));
  for(const [kind,label] of [['staff','직원'],['part','알바']])st.append(el('span',label+': '+(res[kind].error||'조건 충족'),res[kind].error?'alert':'badge'),el('br'));
  const out=$('out');out.replaceChildren();const t=el('table'),th=el('thead'),hr=el('tr');hr.append(el('th','구분'));DAYS.forEach((_,d)=>hr.append(el('th',shownDate(d),isWeekend(weekday(holder.active,d))?'weekend':'')));th.append(hr);t.append(th);const b=el('tbody');const data=scheduleRows(w,holder.active);
  labels.forEach((title,r)=>{const tr=el('tr');const head=el('th',title);head.scope='row';tr.append(head);
   data.forEach((line,d)=>{const td=el('td',null,isWeekend(weekday(holder.active,d))?'weekend':'');if(!line[r])td.textContent='미편성';else if(!line[r].length)td.textContent='—';else line[r].forEach((x,i)=>{
    if(i)td.append(document.createTextNode(' / '));
    td.append(el('span',x.t+(x.q&&(r===4||r===5)?' (필수)':''),'weekly-result-token'));
   });tr.append(td);});
   b.append(tr);
  });t.append(b);out.append(t);
  const stats=$('summary');stats.replaceChildren(el('p','(필수) 요청 휴무','quiet'));printView();
 }
 function exportableWeeks(){
  return monthWeeks().filter(start=>{
   const res=holder.weeks[start]?.result;
   return res?.policy===2&&!!res.staff.days&&!!res.part.days;
  });
 }
 function excelView(){
  const done=exportableWeeks().length,total=monthWeeks().length;
  $('csv').disabled=!done;
  $('excelStatus').textContent=!done?'근무표를 만들면 엑셀로 받을 수 있어요.':done<total?total+'주 중 '+done+'주 편성 완료. 엑셀에는 미편성 주도 표시돼요.':'';
 }
 $('csv').onclick=()=>{
  const completed=new Set(exportableWeeks()),all=monthWeeks();
  if(!completed.size)return;
  const month=holder.month;
  const dates=all.map(start=>({dates:DAYS.map((d,i)=>datePlus(start,i)),cells:completed.has(start)?scheduleRows(weekData(start),start):null}));
  const partial=completed.size<all.length;
  const range=rollingStart(),bytes=rosterXlsx(month,dates,labels,range?range+' ~ '+datePlus(range,34):null),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=el('a');a.href=url;a.download='오토스테이_천안아산점_'+(range||month)+(partial?'_부분편성':'')+'_근무표.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
 };

 function fillPrintCell(td,list,kind,allPeople=false){
  for(let i=0;i<list.length;i++){
   const {t,q,displayRole,id}=list[i];if(i)td.append(document.createTextNode(' / '));
   const name=el('span',t,q&&kind==='off'?'mandatory'+(allPeople?' requested-name-ring':''):'');
   if(q&&kind==='off'&&allPeople)name.setAttribute('aria-label',t+' 요청한 필수 휴무');
   if(id)name.classList.add('preview-worker-name');
   if(allPeople&&id)name.classList.add('all-preview-name');
   else if(displayRole){name.classList.add('role-name');colorRole(name,displayRole);}
   td.append(name);
  }
  if(list.map(x=>x.t).join(' / ').length>32)td.dataset.dense='true';
 }
 let previewPersonId='';
 function printFilter(span){
  const select=$('previewPerson'), known=new Map();
  for(let i=0;i<span;i++){
   const result=holder.weeks[datePlus(printStart,i*7)]?.result;
   if(result?.policy===2)for(const p of result.roster??[])known.set(p.id,p);
  }
  const ordered=[];
  for(const p of orderedActivePeople()){
   ordered.push(known.get(p.id)??p);known.delete(p.id);
  }
  ordered.push(...known.values());
  const counts=new Map();
  for(const p of ordered){const k=p.name+'|'+p.kind;counts.set(k,(counts.get(k)||0)+1);}
  const seen=new Map(), all=el('option','전체 근무자');all.value='';
  select.replaceChildren(all,...ordered.map(p=>{
   const k=p.name+'|'+p.kind,n=(seen.get(k)||0)+1;seen.set(k,n);
   const label=p.name+' ('+(p.kind==='staff'?'직원':'알바')+(counts.get(k)>1?' '+n:'')+')';
   const item=el('option',label);item.value=p.id;return item;
  }));
  const person=ordered.find(p=>p.id===previewPersonId);
  if(!person)previewPersonId='';
  select.value=previewPersonId;select.disabled=!ordered.length;
  return person;
 }
 $('previewPerson').onchange=e=>{previewPersonId=e.target.value;printView();};
 function printView(){
   const root=$('printSheet');if(!root)return;excelView();root.replaceChildren();
   const span=Number($('printWeeks').value)||5;root.dataset.weeks=String(span);const end=datePlus(printStart,span*7-1),person=printFilter(span);
   const stamp=rollingStart()?'5주':holder.month.replace('-','.');
   root.append(el('div','AUTOSTAY 천안아산점 · '+stamp+' 근무표'+(person?' · '+person.name:''),'print-name'));
   const details=el('div',null,'print-caption');
   details.append(el('span',printStart+' ~ '+end),el('span','빨간 동그라미는 요청한 필수 휴무'));root.append(details);
   for(let w=0;w<span;w++){
    const start=datePlus(printStart,w*7),data=weekData(start),res=data?.result;
    const table=el('table',null,'print-table'),cols=el('colgroup'),body=el('tbody');
    cols.append(el('col',null,'rowlabel'));for(let c=0;c<14;c++)cols.append(el('col'));
    table.append(cols,body);
    const head=el('tr',null,'date');head.append(el('th','일자'));
    for(let d=0;d<7;d++){
     const iso=datePlus(start,d),day=asDate(iso),monthLabel=(day.getUTCMonth()+1)+'월 ',dayLabel=String(day.getUTCDate()),tail='일 ('+DAYS[day.getUTCDay()]+')';
     const requested=person&&data?.off?.[person.id]?.[d];
     const th=el('th',requested?null:monthLabel+dayLabel+tail,isWeekend(day.getUTCDay())?'weekend':'');
     if(requested){
      const ring=el('span',dayLabel,'requested-date-ring');ring.title='요청한 필수 휴무';
      th.setAttribute('aria-label',iso+' 요청한 필수 휴무');
      th.append(document.createTextNode(monthLabel),ring,document.createTextNode(tail));
     }
     th.colSpan=2;
     const complete=person?res?.[person.kind]?.days:res?.staff.days&&res?.part.days;
     if(d===6&&(!complete||res?.policy!==2))th.append(el('small',complete&&res?.policy!==2?'이전 조건':'미편성'));
     head.append(th);
    }body.append(head);
    const rows=res?.policy===2?scheduleRows(data,start):null;
    labels.forEach((label,j)=>{
      if(person&&!(person.kind==='staff'?[0,2,5]:[1,3,4]).includes(j))return;
      const tr=el('tr',null,j===4?'part-off':j===5?'staff-off':j===6?'special':'');
      const title=el('th',label);title.scope='row';tr.append(title);
      for(let d=0;d<7;d++){
       const entries=rows?.[d]?.[j]??(j===6&&data?.special[d]?[{t:data.special[d]}]:[]);
       const list=person?entries.filter(x=>x.id===person.id):entries;
       if(j===0||j===2){
        const cut=Math.ceil(list.length/2);
        for(const group of [list.slice(0,cut),list.slice(cut)]){
         const td=el('td');fillPrintCell(td,group,'job',!person);tr.append(td);
        }
       }else{
        const td=el('td');td.colSpan=2;fillPrintCell(td,list,j===4||j===5?'off':'',!person);tr.append(td);
       }
      }body.append(tr);
    });root.append(table);
   }
 }
 $('downloadBackup').onclick=()=>{
  const doc={format:'autostay-roster-backup',version:1,exportedAt:new Date().toISOString(),data:holder,
    pendingRequiredLeave:[...leaveDrafts].map(([key,days])=>[key,[...days]])};
  const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'})),a=el('a');
  a.href=url;a.download='autostay-roster-backup-'+new Date(Date.now()+9*3600000).toISOString().slice(0,10)+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  $('backupStatus').textContent='현재 브라우저의 전체 기록을 백업 파일로 내려받았어요.';
 };
 $('restoreBackup').onchange=async e=>{
  const input=e.target, file=input.files?.[0];if(!file)return;
  const status=$('backupStatus');input.value='';
  try{
   if(file.size>15*1024*1024)throw Error('파일이 너무 커요.');
   const doc=JSON.parse(await file.text()),d=doc?.data;
   const day=/^\d{4}-\d{2}-\d{2}$/, month=/^\d{4}-\d{2}$/;
   const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)&&!Object.hasOwn(x,'__proto__');
   if(doc?.format!=='autostay-roster-backup'||doc.version!==1||!plain(d)||!Array.isArray(d.people)||!plain(d.weeks)||!day.test(d.active)||!month.test(d.month)||!plain(d.fixedPart)||
     d.people.some(p=>!plain(p)||typeof p.id!=='string'||typeof p.name!=='string'||!['staff','part'].includes(p.kind)||!Array.isArray(p.roles)||!Array.isArray(p.skill))||
     Object.entries(d.weeks).some(([date,w])=>!day.test(date)||!plain(w)||!Array.isArray(w.staff)||!Array.isArray(w.part)||!Array.isArray(w.special)||!plain(w.off)))
    throw Error('이 근무표 앱에서 내려받은 백업 파일이 아니에요.');
   if(!confirm('현재 브라우저의 명단과 근무표를 백업 파일의 기록으로 바꿀까요? 기존 기록이 필요하면 먼저 다운로드하세요.'))return;
   localStorage.setItem(store,JSON.stringify(d));
   for(const k of Object.keys(holder))delete holder[k];Object.assign(holder,d);
   leaveDrafts.clear();
   for(const entry of Array.isArray(doc.pendingRequiredLeave)?doc.pendingRequiredLeave:[]){
    if(Array.isArray(entry)&&typeof entry[0]==='string'&&Array.isArray(entry[1]))leaveDrafts.set(entry[0],new Set(entry[1].filter(s=>typeof s==='string'&&day.test(s))));
   }
   resetEdit();resetPartEdit();setMonth(holder.month,{keepStart:true});status.textContent='백업 기록을 불러왔어요.';
  }catch(err){status.textContent='백업을 불러오지 못했어요. '+err.message;}
 };
 $('printStart').value=printStart;

 $('printStart').onchange=e=>{if(!e.target.value)return;printStart=rollingStart()?e.target.value:sunday(e.target.value);e.target.value=printStart;printView();};
 $('printWeeks').onchange=printView;
 function fitPrintPage(){
   printView();
   const sheet=$('printSheet'),frame=el('iframe');
   frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
   Object.assign(frame.style,{position:'fixed',left:'-200vw',top:'0',width:'284mm',height:'196mm',visibility:'hidden',border:'0',pointerEvents:'none'});
   document.body.append(frame);
   try{
    const doc=frame.contentDocument,css=doc.createElement('style');
    const rules=[...document.styleSheets[0].cssRules];
    css.textContent=rules.filter(r=>!r.conditionText&&r.type!==6).map(r=>r.cssText).join('\n')+'\n'+rules.filter(r=>r.conditionText==='print').flatMap(r=>[...r.cssRules]).map(r=>r.cssText).join('\n');
    doc.head.append(css);
    const clone=sheet.cloneNode(true);clone.style.removeProperty('--print-fit');doc.body.append(clone);
    const h=clone.getBoundingClientRect().height, available=196*96/25.4;
    if(h>0)sheet.style.setProperty('--print-fit', String(Math.min(1, available/h)));
   }catch{sheet.style.removeProperty('--print-fit');}finally{frame.remove();}
 }
 const largePreview=$('largeRosterPreview'),largeScroll=$('largePreviewScroll');
 let largeFit=true;
 function resizeLargePreview(){
  if(!largePreview.open||!largeScroll.firstElementChild)return;
  const style=getComputedStyle(largeScroll);
  const available=Math.max(1,largeScroll.clientWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0));
  const sheet=largeScroll.firstElementChild, width=Math.max(largeFit?920:1120,available);
  sheet.style.width=width+'px';
  sheet.style.zoom=String(largeFit?Math.min(1,available/width):1);
 }
 function setLargePreviewFit(fit){
  largeFit=fit;
  $('largePreviewFit').setAttribute('aria-pressed',String(fit));
  $('largePreviewReadable').setAttribute('aria-pressed',String(!fit));
  largeScroll.scrollLeft=0;resizeLargePreview();
 }
 $('openLargePreview').onclick=()=>{
  if(largePreview.open)return;
  const sheet=$('printSheet').cloneNode(true);sheet.removeAttribute('id');sheet.style.removeProperty('--print-fit');
  largeScroll.replaceChildren(sheet);largePreview.showModal();
  largeScroll.scrollTop=0;setLargePreviewFit(true);
 };
 $('closeLargePreview').onclick=()=>largePreview.close();
 $('largePreviewFit').onclick=()=>setLargePreviewFit(true);
 $('largePreviewReadable').onclick=()=>setLargePreviewFit(false);
 largePreview.addEventListener('close',()=>{if(!largePreview.open)largeScroll.replaceChildren();});
 if(typeof ResizeObserver==='function')new ResizeObserver(resizeLargePreview).observe(largeScroll);
 window.addEventListener('resize',resizeLargePreview);
 $('printNow').onclick=()=>{
  // Print the original sheet (same selected person and date range), not the screen-scaled copy.
  largePreview.close();fitPrintPage();window.print();
 };
 window.addEventListener('beforeprint',fitPrintPage);
 setMonth(holder.month,{keepStart:true});toggleKind();

})();

