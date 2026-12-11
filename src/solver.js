
"use strict";
const DAYS=['일','월','화','수','목','금','토'];
function schedule(people,need,kind,prior={}) {
  const roles=kind==='staff'?['open','close']:['am','pm'];
  const fixed=kind==='staff', title=fixed?'직원':'알바';
  if(!people.length)return {error:title+'을 등록해 주세요.'};
  const relevant=(p,d,r)=>!p.off[d]&&p.roles.includes(r)&&(!p.days||p.days[d]);
  const cap=people.map(p=>fixed?4:p.max);
  const total=need.flat().reduce((x,y)=>x+y,0), capTotal=cap.reduce((x,y)=>x+y,0);
  if(fixed&&total!==capTotal)return {error:'직원 근무 칸이 '+total+'개예요. 직원 '+people.length+'명 × 주 4일 = '+capTotal+'칸이 되도록 요일별 필요 인원을 맞춰 주세요.'};
  const feasibleDay=(d,r)=>people.filter(p=>relevant(p,d,r));
  for(let d=0;d<7;d++){
    for(let j=0;j<roles.length;j++){
      if(!need[d][j])continue;
      const r=roles[j], options=feasibleDay(d,r);
      const label=({open:'오픈',mid:'중간',close:'마감',am:'오전 알바',pm:'오후 알바'})[r];
      if(fixed&&r!=='mid'&&!options.some(p=>p.skill.includes(r)))return {error:DAYS[d]+'요일 '+label+'에 기계 조작 가능자가 없어요.'};
      if(options.length<need[d][j])return {error:DAYS[d]+'요일 '+label+'에 배치할 사람이 부족해요.'};
    }
    if(fixed)for(const [j,role] of [[0,'오픈'],[1,'마감']])if(!need[d][j])return {error:DAYS[d]+'요일 '+role+'은 최소 1명이 필요해요.'};
  }
  if(!fixed&&total>capTotal)return {error:'알바는 주 '+total+'칸이 필요하지만 등록한 주간 최대 근무일 합계는 '+capTotal+'일이에요.'};
  const allowed=people.map((p)=>need.map((line,d)=>roles.some((r,j)=>line[j]&&relevant(p,d,r))));
  if(fixed)for(let i=0;i<people.length;i++)if(allowed[i].filter(Boolean).length<4)return {error:people[i].name+'님의 이번 주 근무 가능일이 4일 미만이에요.'};
  const order=need.map((row,d)=>{
    let weight=0;row.forEach((num,j)=>{if(num)weight+=(feasibleDay(d,roles[j]).length-num);});
    return {d,weight};
  }).sort((a,b)=>a.weight-b.weight||a.d-b.d).map(v=>v.d);
  const out=Array(7), left=cap.slice(), memo=new Set();let ticks=0, limited=false;
  const maxTicks=450000;
  function day(t){
    if(++ticks>maxTicks){limited=true;return false;}
    if(t===7)return !fixed||left.every(n=>n===0);
    if(fixed&&left.some((n,i)=>n>order.slice(t).filter(d=>allowed[i][d]).length))return false;
    const key=t+':'+left.join(',');
    if(memo.has(key))return false;
    const d=order[t], done=new Set(), rows=roles.map(()=>[]);
    function shift(j){
      if(++ticks>maxTicks){limited=true;return false;}
      if(j===roles.length){out[d]=rows.map(a=>a.slice());return day(t+1);}
      const role=roles[j], needCount=need[d][j], mustOp=fixed&&role!=='mid'&&needCount>0;
      const peopleHere=people.map((p,i)=>({p,i,score:(prior[p.id]?.includes(d)?9:0)-left[i]*2}))
        .filter(({i,p})=>left[i]>0&&!done.has(i)&&relevant(p,d,role)).sort((a,b)=>a.score-b.score||a.i-b.i);
      function pick(at,op){
        if(++ticks>maxTicks){limited=true;return false;}
        const row=rows[j];
        if(row.length===needCount)return (!mustOp||op)&&shift(j+1);
        if(peopleHere.length-at<needCount-row.length||(!op&&mustOp&&!peopleHere.slice(at).some(({p})=>p.skill.includes(role))))return false;
        for(let k=at;k<peopleHere.length&&!limited;k++){
          const {p,i}=peopleHere[k];
          row.push(p.id);done.add(i);left[i]--;
          if(pick(k+1,op||p.skill?.includes(role)))return true;
          left[i]++;done.delete(i);row.pop();
        }
        return false;
      }
      return pick(0,false);
    }
    if(shift(0))return true;
    memo.add(key);return false;
  }
  if(day(0))return {days:out,roles};
  return {error:limited?'조합이 너무 많아 편성을 마치지 못했어요. 근무 가능 요일이나 교대 범위를 좁혀 다시 시도해 주세요.':'필수 휴무, 교대 가능 시간, 인원 조건을 동시에 만족할 수 없어요. 다른 조건을 바꾸기 전에 휴무가 겹치는 날과 오픈·마감 가능자를 확인해 주세요.'};
}
if(typeof module!=='undefined')module.exports={schedule,DAYS};

const BRANCH_MANAGER_DAYS=[2,3,4,5];
const BRANCH_WEEKEND=d=>d===0||d===6;
const PART_PATTERN={opening:{days:[0,1,2,4,5],slot:0,label:'수·토 제외 오픈'},weekdayClose:{days:[1,2,3,4,5],slot:1,label:'평일 마감'},weekendClose:{days:[0,6],slot:1,label:'주말 마감'}};
// Old rosters marked independent operators by shift, but had no tier field.
function machineRank(p){
 const n=p?.skillRank;
 return Number.isInteger(n)&&n>=0&&n<=3?n:p?.skill?.length?1:0;
}
function qualifiedMachineOperator(p,role){
 return machineRank(p)===1&&p.skill?.includes(role);
}
function pairedMachineOperator(p,role){
 return machineRank(p)===2&&(!Array.isArray(p.pairedShifts)||p.pairedShifts.includes(role));
}
function coversMachineShift(team, solo, paired){
 const pool=team&paired;
 return !!(team&solo)||!!(pool&(pool-1)); // A second distinct set bit means two eligible coworkers.
}
const BRANCH_STAFF_LIMIT=16;
const weekdaySplitRequired=(enabled,offset,d)=>enabled&&!BRANCH_WEEKEND((offset+d)%7);
const BRANCH_BUSY=d=>[0,1,5,6].includes(d);
const BRANCH_RULES=Object.freeze({leave:true,weekend:true,weekdayBalance:true,busy:true,operator:true,regular:true,lead:true,manager:true,part:true,streak:true,maxStreak:4,managerExempt:false,preference:true,noQuickTurn:true,shiftMix:true});
function matchesShiftPreference(pref,week,before,after){
 const at=d=>d<0?(before?before.includes(d+7):null):d>6?(after?after.includes(d-7):null):!!(week&(1<<d));
 if(pref==='off3'||pref==='work3'){
  const want=pref==='work3';
  for(let d=-2;d<=6;d++)if(at(d)===want&&at(d+1)===want&&at(d+2)===want)return true;
 }
 if(pref==='off2split'){
  for(let d=-3;d<=6;d++){
   if(at(d)!==false||at(d+1)!==false||at(d+2)!==true)continue;
   let firstOff=d+3;
   while(firstOff<=9&&at(firstOff)===true)firstOff++;
   if(firstOff>=0&&firstOff<=9&&at(firstOff)===false)return true;
  }
 }
 return false;
}
function countTwoDayLeaveBlocks(bits,days=14){
 let total=0,run=0;
 for(let d=0;d<=days;d++){
  if(d<days&&!(bits&(1<<d))){run++;continue;}
  if(run===2)total++;
  run=0;
 }
 return total;
}
function requiredShiftMasks(staff,day){
 return staff.reduce((m,p,i)=>{
  const role=p.forcedShifts?.[day];
  if(role==='open')m.open|=1<<i;
  if(role==='close')m.close|=1<<i;
  return m;
 },{open:0,close:0});
}
function mixWeeklyShifts(rows,staff,options={}){
 const names=staff.map(p=>p.id), indices=new Map(names.map((id,i)=>[id,i]));
 const bits=ids=>ids.reduce((m,id)=>indices.has(id)?m|(1<<indices.get(id)):m,0);
 const pc=m=>{let n=0;for(;m;m&=m-1)n++;return n;};
 const closeBefore=bits(options.before??[]), openAfter=bits(options.after??[]);
 const full=names.map((id,i)=>rows.filter(r=>r.flat().includes(id)).length);
 let both=0,o=0,c=0,so=0,sc=0,po=0,pc2=0;
 for(const [i,p] of staff.entries()){
  const b=1<<i;
  if(p.roles.includes('open')){o|=b;if(qualifiedMachineOperator(p,'open'))so|=b;else if(pairedMachineOperator(p,'open'))po|=b;}
  if(!p.manager&&p.roles.includes('close')){c|=b;if(qualifiedMachineOperator(p,'close'))sc|=b;else if(pairedMachineOperator(p,'close'))pc2|=b;}
  if(!p.manager&&!p.lead&&full[i]===4&&p.roles.includes('open')&&p.roles.includes('close'))both|=b;
 }
 if(!both)return {days:rows,uneven:0};
 const cover=(m,s,p)=>options.operator===false?!!m:coversMachineShift(m,s,p);
 const pool=rows.map((pair,d)=>{
  const locked=requiredShiftMasks(staff,d);
  const initial=bits(pair[0]),team=initial|bits(pair[1]),available=team&o,forced=team&~c,candidates=[];
  for(let am=available;am;am=(am-1)&available){
   const pm=team^am;
   if((am&forced)!==forced||(am&locked.open)!==locked.open||(pm&locked.close)!==locked.close||!cover(am,so,po)||!cover(pm,sc,pc2))continue;
   if(weekdaySplitRequired(options.weekdayBalance,options.dayOffset??0,d)&&Math.abs(pc(am)-pc(pm))>1)continue;
   candidates.push({am,pm,cost:2*Math.abs(pc(am)-pc(pm))+Number(am!==initial)});
  }
  return candidates.sort((a,b)=>a.cost-b.cost);
 });
 if(pool.some(x=>!x.length))return null;
 const seats=names.map((_,i)=>1<<i).filter(b=>both&b);
 const remaining=rows.map((_,d)=>seats.map(bit=>{
  let canOpen=0,canClose=0;
  for(let j=d;j<rows.length;j++){
   if(pool[j].some(k=>k.am&bit))canOpen++;
   if(pool[j].some(k=>k.pm&bit))canClose++;
  }
  return [canOpen,canClose];
 }));
 function find(low,high,limit){
  let best=null,bestCost=Infinity,n=0;const chosen=[],opens=new Int8Array(seats.length),closes=new Int8Array(seats.length);
  const q=options.quick?100:0;
  const baseline=rows.map((pair,d)=>pool[d].find(p=>p.am===bits(pair[0])));
  if(baseline.every(Boolean)){
   const distribution=seats.map(b=>baseline.filter(p=>p.am&b).length);
   if(distribution.every(n=>n>=low&&n<=high)){
    const uneven=distribution.filter(n=>n!==2).length;
    best={selected:baseline,uneven};bestCost=uneven*10000;
    bestCost+=baseline.reduce((cost,p,i)=>cost+p.cost+pc(p.am&(i?baseline[i-1].pm:closeBefore))*q,0)+pc(baseline.at(-1).pm&openAfter)*q;
    if(options.firstOnly)return best;
   }
  }
  function dfs(d,prev,cost){
   if(n>=limit||cost>=bestCost)return;
   if(d===rows.length){
    if(opens.some(x=>x<low||x>high))return;
    const uneven=opens.reduce((a,x)=>a+Number(x!==2),0), total=cost+uneven*10000+pc(prev&openAfter)*q;
    if(total<bestCost){bestCost=total;best={selected:chosen.slice(),uneven};}
    return;
   }
   if(remaining[d].some(([x,y],i)=>opens[i]+x<low||closes[i]+y<low))return;
   let optionsHere=pool[d];
   if(q&&prev)optionsHere=optionsHere.map(p=>({p,cost:p.cost+pc(prev&p.am)*q})).sort((a,b)=>a.cost-b.cost).map(x=>x.p);
   for(const p of optionsHere){
    if(++n>limit)break;
    if(seats.some((b,i)=>(p.am&b&&opens[i]>=high)||(p.pm&b&&closes[i]>=high)))continue;
    seats.forEach((b,i)=>{if(p.am&b)opens[i]++;if(p.pm&b)closes[i]++;});
    chosen.push(p);dfs(d+1,p.pm,cost+p.cost+pc(prev&p.am)*q);chosen.pop();
    seats.forEach((b,i)=>{if(p.am&b)opens[i]--;if(p.pm&b)closes[i]--;});
    if(best&&options.firstOnly)return;
   }
  }
  dfs(0,closeBefore,0);return best;
 }
 const best=find(2,2,options.exactBudget??16000)||(options.exactOnly?null:find(1,3,options.relaxBudget??32000));
 if(!best)return null;
 return {uneven:best.uneven,days:best.selected.map(({am,pm})=>[names.filter((_,i)=>am&(1<<i)),names.filter((_,i)=>pm&(1<<i))])};
}
function displayTitleFor(p,custom){return p?.kind==='part'?'알바':(['대표','실장','책임','부장','선임','주임','프로'].includes(custom)?custom:p?.manager?'부장':p?.lead?'책임':'');}
function weeklyDaysFor(p){return p?.manager?4:([4,5].includes(p?.weeklyDays)?p.weeklyDays:p?.lead?5:4);}
function scheduleBranch(staff,prior={},following={},settings={},nextOff=null,searchScale=1,prefCycle=null,dayOffset=0,variantSeed=0){
 const weekday=d=>(d+dayOffset)%7, dayName=d=>DAYS[weekday(d)];
 const rules={...BRANCH_RULES,...settings};
 if(staff.length>BRANCH_STAFF_LIMIT)return {error:'한 번에 편성할 수 있는 직원은 최대 '+BRANCH_STAFF_LIMIT+'명이에요.'};
 const managers=staff.reduce((mask,p,i)=>p.manager?mask|(1<<i):mask,0);
 const days=rules.manager&&managers?BRANCH_MANAGER_DAYS.map(d=>(d+7-dayOffset)%7):[];
 const quota=staff.map(p=>p.manager&&rules.manager?4:!p.manager&&p.lead?(rules.lead?weeklyDaysFor(p):null):rules.regular?weeklyDaysFor(p):null);
 const maxStreak=[3,4,5].includes(rules.maxStreak)?rules.maxStreak:4;
 if(rules.streak&&maxStreak===3&&days.length&&!rules.managerExempt)return {error:'부장 화~금 고정 근무와 최대 3일 연속 조건이 충돌해요. 부장님을 예외로 두거나 화~금 고정을 끄세요.'};
 const enforceWeekend=d=>rules.weekend&&BRANCH_WEEKEND(weekday(d));
 const cover=(team,solo,pair)=>rules.operator?coversMachineShift(team,solo,pair):!!team;
 for(const d of days)for(const p of staff)if(p.manager&&rules.leave&&p.off[d])return {error:p.name+'님의 '+dayName(d)+'요일 필수 휴무가 고정 오픈과 겹쳐요.'};
 const locked=DAYS.map((_,d)=>requiredShiftMasks(staff,d));
 for(let d=0;d<7;d++)for(const p of staff){
  const role=p.forcedShifts?.[d];
  if(role!=='open'&&role!=='close')continue;
  const title=dayName(d)+'요일 '+p.name+'님 필수 '+(role==='open'?'오픈':'마감');
  if(rules.leave&&p.off[d])return {error:title+'이 필수 휴무와 겹쳐요.'};
  if(!p.roles.includes(role)||(p.manager&&(role==='close'||(rules.manager?!days.includes(d):BRANCH_WEEKEND(weekday(d))))))return {error:title+'을 가능 근무 조건과 함께 배치할 수 없어요.'};
 }
 const masks=DAYS.map((_,d)=>{
   let o=0,c=0,to=0,tc=0,po=0,pc=0;staff.forEach((p,i)=>{
    if((rules.leave&&p.off[d])||(p.manager&&(rules.manager?!days.includes(d):BRANCH_WEEKEND(weekday(d)))))return;
    const b=1<<i,lock=p.forcedShifts?.[d];if(p.roles.includes('open')&&lock!=='close'){o|=b;if(qualifiedMachineOperator(p,'open'))to|=b;else if(pairedMachineOperator(p,'open'))po|=b;}
    if(!p.manager&&p.roles.includes('close')&&lock!=='open'){c|=b;if(qualifiedMachineOperator(p,'close'))tc|=b;else if(pairedMachineOperator(p,'close'))pc|=b;}
   });return {o,c,to,tc,po,pc,any:o|c};
 });
 const pc=new Uint8Array(1<<staff.length);
 for(let i=1;i<pc.length;i++)pc[i]=pc[i&(i-1)]+1;
 for(let d=0;d<7;d++){
  const m=masks[d];
  if(enforceWeekend(d)&&pc[m.any]<7)return {error:dayName(d)+'요일 직원이 '+pc[m.any]+'명만 가능해 주말 7~8명 기준을 못 맞춰요.'};
  for(const [role,team,solo,paired] of [['오픈',m.o,m.to,m.po],['마감',m.c,m.tc,m.pc]]){
   if(!cover(team,solo,paired))return {error:dayName(d)+'요일 '+role+(rules.operator?'에 해당 교대의 1순위 1명 또는 2순위 2명이 필요해요.':'에 배치할 직원이 필요해요.')};
  }
 }
 for(let i=0;i<staff.length;i++){
  if(quota[i]!=null&&locked.filter(m=>(m.open|m.close)&(1<<i)).length>quota[i])return {error:staff[i].name+'님의 필수 교대 날짜가 주 '+quota[i]+'일 근무 기준보다 많아요.'};
  if(quota[i]!=null&&masks.filter(m=>m.any&(1<<i)).length<quota[i])return {error:staff[i].name+'님은 필수 휴무와 가능 교대를 반영하면 주 '+quota[i]+'일을 채울 수 없어요.'};
 }
 const dayCount=bits=>{let n=0;for(;bits;bits&=bits-1)n++;return n;};
 function patternsFor(available,required){
  const list=[];
  for(let w=available;;w=(w-1)&available){
   if(required==null||dayCount(w)===required)list.push(w);
   if(!w)return list;
  }
 }
 function tooLong(bits,startMask){
  let starts=bits;
  for(let d=1;d<=maxStreak;d++)starts&=bits>>d;
  return !!(starts&startMask);
 }
 const workPatterns=staff.map((p,i)=>{
  const available=masks.reduce((bits,m,d)=>bits|((m.any&(1<<i))?1<<d:0),0);
  const nextNeeded=(prefCycle?.nextForced?.[p.id]??[]).reduce((mask,role,d)=>role?mask|(1<<d):mask,0);
  const needed=locked.reduce((mask,m,d)=>mask|(((m.open|m.close)&(1<<i))?1<<d:0),0);
  const current=patternsFor(available,quota[i]).filter(w=>(w&needed)===needed);
  const check=rules.streak&&!(p.manager&&rules.managerExempt);
  if(!check)return current;
  const before=(prior[p.id]??[]).filter(d=>d>=2&&d<=6).reduce((bits,d)=>bits|(1<<(d-2)),0);
  const after=(following[p.id]??[]).filter(d=>d>=0&&d<=4).reduce((bits,d)=>bits|(1<<(d+12)),0);
  const mask=0xfff&~((1<<(5-maxStreak))-1);
  let possibleNext=null;
  if(nextOff){
   const nextAvailability=DAYS.reduce((bits,_,d)=>{
    if((rules.leave&&nextOff[p.id]?.[d])||(p.manager&&(rules.manager?!days.includes(d):BRANCH_WEEKEND(weekday(d)))))return bits;
    if(!p.roles.includes('open')&&(p.manager||!p.roles.includes('close')))return bits;
    return bits|(1<<d);
   },0);
   possibleNext=patternsFor(nextAvailability,quota[i]).filter(w=>(w&nextNeeded)===nextNeeded&&!tooLong(w,127));
   if(!possibleNext.length)return []; // There is no way to meet the following week's own quota.
  }
  return current.filter(w=>!tooLong(before|(w<<5)|after,mask)&&
    (!possibleNext||possibleNext.some(n=>!tooLong(w|(n<<7),127))));
 });
 const hasPrior=Object.keys(prior).length>0,hasFollowing=Object.keys(following).length>0;
 const preferredPatterns=workPatterns.map((list,i)=>{
  const p=staff[i], pref=p.workPreference;
  if(!rules.preference||!pref||!list.length)return [];
  if(pref!=='off2x3')return list.filter(w=>matchesShiftPreference(pref,w,hasPrior?(prior[p.id]??[]):null,hasFollowing?(following[p.id]??[]):null));
  const workedMask=days=>days.reduce((bits,d)=>bits|(1<<d),0);
  const atStart=prefCycle?.first!==false;
  const useStreak=rules.streak&&!(p.manager&&rules.managerExempt);
  if(!atStart&&!hasPrior)return list.filter(w=>countTwoDayLeaveBlocks(w,7)>0);
  let paired;
  if(!atStart)paired=[workedMask(prior[p.id]??[])];
  else if(hasFollowing)paired=[workedMask(following[p.id]??[])];
  else{
   const off=prefCycle?.nextOff?.[p.id];
   const availability=DAYS.reduce((bits,_,d)=>{
    if((rules.leave&&off?.[d])||(p.manager&&(rules.manager?!days.includes(d):BRANCH_WEEKEND(weekday(d)))))return bits;
    if(!p.roles.includes('open')&&(p.manager||!p.roles.includes('close')))return bits;
    return bits|(1<<d);
   },0);
   paired=patternsFor(availability,quota[i]);
  }
  let best=0;const prefer=[];
  for(const w of list){
   let score=0;
   for(const other of paired){
    const joined=atStart?w|(other<<7):other|(w<<7);
    if(useStreak&&tooLong(joined,0x3fff))continue;
    score=Math.max(score,countTwoDayLeaveBlocks(joined));
    if(score>=3)break;
   }
   if(score>best){best=score;prefer.length=0;}
   if(score===best&&score>0)prefer.push(w);
  }
  return prefer;
 });
 const preferCount=preferredPatterns.filter(list=>list.length).length;
 const blocked=workPatterns.findIndex(x=>!x.length);
 if(blocked>=0)return {error:staff[blocked].name+'님은 앞뒤 주 근무와 필수 휴무를 고려하면 최대 '+maxStreak+'일 연속 근무를 지키면서 주 '+quota[blocked]+'일을 채울 수 없어요.'};
 const total=quota.reduce((a,b,i)=>a+(b??weeklyDaysFor(staff[i])),0);
 const targetMid=Math.max(2,Math.round((total-16)/6)), targetBusy=Math.max(2,(total-16-targetMid*3)/2);
 const targetEven=rules.weekend?(total-16)/5:total/7;
 const goal=d=>enforceWeekend(d)?8:rules.busy?(BRANCH_WEEKEND(weekday(d))?8:BRANCH_BUSY(weekday(d))?targetBusy:targetMid):Math.max(2,targetEven);
 const choices=DAYS.map((_,d)=>{
  const {o,c,to,tc,po,pc:pairedClose,any}=masks[d], forced=(days.includes(d)?managers:0)|locked[d].open, required=forced|locked[d].close, rows=[], target=goal(d);
  for(let set=any;set;set=(set-1)&any){
   const n=pc[set];if(n<2||(enforceWeekend(d)&&(n<7||n>8))||((set&required)!==required))continue;
   const avail=o&set,must=(set&~c)|forced;
   if(!cover(avail,to,po)||!cover(c&set&~forced,tc,pairedClose))continue;
   let pair=null,dist=Infinity;
   for(let op=avail;op;op=(op-1)&avail){
    if((op&must)!==must||!cover(op,to,po))continue;
    const cl=set^op;if(!cover(cl,tc,pairedClose))continue;
    const balance=Math.abs(pc[op]-pc[cl]);
    if(weekdaySplitRequired(rules.weekdayBalance,dayOffset,d)&&balance>1)continue;
    if(balance<dist){dist=balance;pair=[op,cl];if(balance===n%2)break;}
   }
   if(pair){
    const ids=staff.map((_,i)=>i).filter(i=>set&(1<<i));
    // Keep headcount targets dominant; explore different team choices within those targets.
    let variation=0;
    if(variantSeed){
     let hash=Math.imul(set^(d+1)*2654435761^variantSeed,2246822519);
     hash=Math.imul(hash^(hash>>>13),3266489917);
     variation=((hash^(hash>>>16))>>>0)%1000/250;
    }
    rows.push({ids,pair,rank:Math.abs(target-n)*20+dist+2*ids.filter(i=>prior[staff[i].id]?.includes(d)).length+variation});
   }
  }return rows.sort((a,b)=>a.rank-b.rank);
 });
 for(let d=0;d<7;d++)if(!choices[d].length)return {error:dayName(d)+'요일의 필수 인원과 오픈·마감 조건'+(weekdaySplitRequired(rules.weekdayBalance,dayOffset,d)?' (직원 인원 차이 최대 1명)':'')+'을 함께 맞출 수 없어요.'};
 let mixChecks=0,anyBalancedFallback=null;
 function search(options,maxTries,maxMiss=null){
  if(options.some(x=>!x.length))return {};
  const order=DAYS.map((_,d)=>d).sort((a,b)=>options[a].length-options[b].length||(rules.busy?Number(BRANCH_BUSY(weekday(b)))-Number(BRANCH_BUSY(weekday(a))):a-b));
  const left=quota.map(n=>n??7),out=Array(7),mask=Array(staff.length).fill(0);let bestMix=null;
  let prefix=0;
  const prefs=[];
  const possible=order.map(d=>{prefix|=1<<d;if(maxMiss!=null)prefs.push(preferredPatterns.map(list=>list.length?new Set(list.map(w=>w&prefix)):null));return workPatterns.map(list=>new Set(list.map(w=>w&prefix)));});
  const tails=order.map((_,t)=>staff.map((p,i)=>order.slice(t).filter(d=>masks[d].any&(1<<i)).length));
  const limits=order.map((_,t)=>order.slice(t).reduce(([lo,hi],d)=>[lo+Math.min(...options[d].map(x=>x.ids.length)),hi+Math.max(...options[d].map(x=>x.ids.length))],[0,0]));
  let tries=0,stop=false;
  function dfs(t){
   if(t===7){
    if(!left.every((n,i)=>quota[i]==null||!n))return false;
    if(!rules.shiftMix)return true;
    if(++mixChecks>32){stop=true;return false;}
    const proposal=mixWeeklyShifts(out,staff,{operator:rules.operator,weekdayBalance:rules.weekdayBalance,dayOffset,firstOnly:true,exactBudget:6000,relaxBudget:12000});
    if(!proposal)return false;
    if(!proposal.uneven){bestMix=proposal;return true;}
    if(!anyBalancedFallback||proposal.uneven<anyBalancedFallback.uneven)anyBalancedFallback=proposal;
    // Look beyond the first feasible team assignment before accepting uneven shifts.
    if(mixChecks>=8){bestMix=anyBalancedFallback;return true;}
    return false;
   }
   if(quota.every(n=>n!=null)){
    const n=left.reduce((a,b)=>a+b,0);if(n<limits[t][0]||n>limits[t][1])return false;
   }
   if(left.some((x,i)=>quota[i]!=null&&x>tails[t][i]))return false;
   const d=order[t],bit=1<<d;
   for(const x of options[order[t]]){
    if(++tries>maxTries){stop=true;return false;}
    if(x.ids.some(i=>!left[i]))continue;
    x.ids.forEach(i=>{left[i]--;mask[i]|=bit;});
    out[d]=x.pair.map(m=>staff.filter((p,i)=>m&(1<<i)).map(p=>p.id));
    if(mask.every((m,i)=>possible[t][i].has(m))&&(maxMiss==null||mask.filter((m,i)=>prefs[t][i]&&!prefs[t][i].has(m)).length<=maxMiss)&&dfs(t+1))return true;
    x.ids.forEach(i=>{left[i]++;mask[i]&=~bit;});if(stop)return false;
   }
   return false;
  }
  return dfs(0)?{days:bestMix?.days??out}:{stop};
 }
 const desired=(d,n)=>n>=Math.floor(goal(d))&&n<=Math.ceil(goal(d));
 const flexible=(d,n)=>enforceWeekend(d)?n>=7:Math.abs(n-goal(d))<=1.5;
 const targetRows=choices.map((rows,d)=>rows.filter(x=>desired(d,x.ids.length)));
 const nearRows=choices.map((rows,d)=>rows.filter(x=>flexible(d,x.ids.length)));
 let found={};
 if(preferCount){
  found=search(targetRows,45000*searchScale,0);
  if(!found.days)found=search(nearRows,50000*searchScale,0);
  if(!found.days&&preferCount>1)found=search(nearRows,50000*searchScale,Math.floor(preferCount/2));
 }
 if(!found.days)found=search(targetRows,100000*searchScale);
 if(!found.days)found=search(nearRows,120000*searchScale);
 if(!found.days)found=search(choices,650000*searchScale);
 if(!found.days&&anyBalancedFallback)found={days:anyBalancedFallback.days};
 return found.days?{days:found.days,roles:['open','close']}:{error:found.stop?'계산 한도에 도달했어요. 필수 휴무, 조작 가능자, 오픈·마감 균형 조건을 확인해 주세요.':'체크된 편성 조건을 모두 만족하는 배정을 찾지 못했어요. 필수 휴무, 주간 근무일수, 연속 근무 제한'+(rules.weekdayBalance?', 평일 오픈·마감 인원 균형':'')+'을 확인해 주세요.'};
}
// Optimize all contiguous days together for the chosen daily rosters.
function minimizeQuickTurns(rows,staff,before=[],after=[],operator=true,locks=null,options={}){
 if(!rows.length||!staff.length||staff.length>BRANCH_STAFF_LIMIT)return rows;
 const length=1<<staff.length, byId=new Map(staff.map((p,i)=>[p.id,1<<i]));
 const mask=ids=>ids.reduce((b,id)=>b|(byId.get(id)??0),0);
 const names=b=>staff.filter((_,i)=>b&(1<<i)).map(p=>p.id);
 const count=new Uint8Array(length);for(let i=1;i<length;i++)count[i]=count[i&(i-1)]+1;
 let open=0,close=0,soloO=0,soloC=0,pairO=0,pairC=0;
 staff.forEach((p,i)=>{
  const b=1<<i;if(p.roles.includes('open')){open|=b;if(qualifiedMachineOperator(p,'open'))soloO|=b;else if(pairedMachineOperator(p,'open'))pairO|=b;}
  if(!p.manager&&p.roles.includes('close')){close|=b;if(qualifiedMachineOperator(p,'close'))soloC|=b;else if(pairedMachineOperator(p,'close'))pairC|=b;}
 });
 const cover=(m,s,p)=>operator?coversMachineShift(m,s,p):!!m;
 const weight=10000, layers=[];
 for(const [d,original] of rows.entries()){
  const locked=locks?{open:mask(locks[d]?.open??[]),close:mask(locks[d]?.close??[])}:requiredShiftMasks(staff,d);
  const old=mask(original[0]), team=old|mask(original[1]), avail=team&open, forced=team&~close;
  const last=layers.at(-1), trace=[];
  const costs=new Float64Array(length).fill(Infinity), from=new Int32Array(length).fill(-1);
  if(last){
   for(const [i,pair] of last.entries()){costs[pair.c]=pair.cost;from[pair.c]=i;}
   // For every possible opening mask, minimize preceding cost plus the number of overlapping closers.
   for(let b=1;b<length;b*=2)for(let base=0;base<length;base+=2*b)for(let j=base;j<base+b;j++){
    const k=j+b,x=costs[j],y=costs[k],i=from[j],l=from[k];
    if(y<x){costs[j]=y;from[j]=l;}
    if(x<=y+weight){costs[k]=x;from[k]=i;}else costs[k]=y+weight;
   }
  }
  for(let o=avail;o;o=(o-1)&avail){
   const c=team^o;if((o&forced)!==forced||(o&locked.open)!==locked.open||(c&locked.close)!==locked.close||!cover(o,soloO,pairO)||!cover(c,soloC,pairC))continue;
   if(weekdaySplitRequired(options.weekdayBalance,options.dayOffset??0,d)&&Math.abs(count[o]-count[c])>1)continue;
   const incoming=last?costs[o]:count[mask(before)&o]*weight;
   trace.push({o,c,from:last?from[o]:-1,cost:incoming+2*Math.abs(count[o]-count[c])+Number(o!==old)});
  }
  if(!trace.length)return rows;
  layers.push(trace);
 }
 const next=mask(after);let idx=-1,best=Infinity;
 for(const [i,p] of layers.at(-1).entries()){const c=p.cost+count[p.c&next]*weight;if(c<best){best=c;idx=i;}}
 if(idx<0)return rows;
 const result=rows.slice();
 for(let d=layers.length-1;d>=0;d--){const p=layers[d][idx];result[d]=[names(p.o),names(p.c)];idx=p.from;}
 return result;
}
function scheduleFixedPart(people,fixed,off,dayOffset=0){
 const out=DAYS.map(()=>[[],[]]), errors=[];
 for(const [key,s] of Object.entries(PART_PATTERN)){
  const p=people.find(x=>x.id===fixed[key]&&x.kind==='part');
  if(!p){errors.push(s.label+' 담당자를 지정해 주세요.');continue;}
  for(const day of s.days){
   const d=(day+7-dayOffset)%7;
   if(off[p.id]?.[d]){errors.push(DAYS[day]+'요일 '+p.name+'님 휴무와 '+s.label+'이 겹쳐요.');continue;}
   if(out[d].flat().includes(p.id)){errors.push(DAYS[day]+'요일 '+p.name+'님 알바 교대가 중복돼요.');continue;}
   out[d][s.slot].push(p.id);
  }
 }
 return errors.length?{error:errors.join(' ')}:{days:out,roles:['am','pm']};
}
if(typeof module!=='undefined'){Object.assign(module.exports,{scheduleBranch,scheduleFixedPart,machineRank,qualifiedMachineOperator,pairedMachineOperator,coversMachineShift,BRANCH_STAFF_LIMIT,BRANCH_RULES,matchesShiftPreference,minimizeQuickTurns,countTwoDayLeaveBlocks,mixWeeklyShifts});}

