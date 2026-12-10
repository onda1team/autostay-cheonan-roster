
/* Generate the program's downloadable OOXML workbook without a network service. */
function rosterXlsx(month,weeks,labels,range=null){
  const esc=t=>String(t??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
  const col=n=>String.fromCharCode(65+n);
  const merges=['A1:O1'];let rows='',i=0;
  const c=(r,k,t,s)=>'<c r="'+col(k)+r+'" t="inlineStr" s="'+s+'"><is><t xml:space="preserve">'+esc(t)+'</t></is></c>';
  function row(items,height){i++;rows+='<row r="'+i+'" ht="'+height+'" customHeight="1">'+items.map(([k,t,s])=>c(i,k,t,s)).join('')+'</row>';}
  const [yr,mo]=month.split('-'),complete=weeks.filter(w=>w.cells).length,partial=complete<weeks.length;
  const title=range?range+' 5주 근무표':yr+'년 '+Number(mo)+'월 근무표';
  row([[0,'AUTOSTAY 천안아산점 · '+title+(partial?' · 부분 편성 '+complete+'/'+weeks.length+'주':''),1]],25);
  for(const w of weeks){
    const r=i+1,head=[[0,'일자',2]];
    for(let d=0;d<7;d++){
      const l=1+2*d,h=l+1,parts=w.dates[d].split('-');
      merges.push(col(l)+r+':'+col(h)+r);head.push([l,Number(parts[1])+'월 '+Number(parts[2])+'일',BRANCH_WEEKEND(new Date(w.dates[d]+'T00:00:00Z').getUTCDay())?3:2],[h,'',2]);
    }
    row(head,22);
    if(!w.cells){
      row([[0,'미편성: 이 주에는 확정된 배정이 없습니다.',6]],24);
      merges.push('A'+i+':O'+i);
      row([],7);
      continue;
    }
    labels.forEach((label,j)=>{
      const line=[[0,label,j===4||j===5?5:j===6?6:4]],r=i+1;
      for(let d=0;d<7;d++){
        const l=1+d*2,h=l+1,list=w.cells[d][j]||[],style=j===4||j===5?5:j===6?6:4;
        if(j===0||j===2){
          const left=list.slice(0,Math.ceil(list.length/2)), right=list.slice(Math.ceil(list.length/2));
          for(const [k,a] of [[l,left],[h,right]])line.push([k,a.map(x=>x.t+(x.q?' ✓':'')).join(' / '),style]);
        }else{
          merges.push(col(l)+r+':'+col(h)+r);
          line.push([l,list.map(x=>x.t+(x.q?' (필수)':'')).join(' / '),style],[h,'',style]);
        }
      }
      row(line,j===5||j===6?29:24);
    });
    row([],7);
  }
  row([[0,'✓ 기계 조작 가능 · (필수) 요청 휴무 · 오픈/마감의 두 표시 칸은 같은 교대 기준',0]],18);
  merges.push('A'+i+':O'+i);
  let sheet=header+'<worksheet xmlns="'+main+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:O'+i+'"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><cols><col min="1" max="1" width="13" customWidth="1"/><col min="2" max="15" width="13" customWidth="1"/></cols><sheetData>'+rows+'</sheetData><mergeCells count="'+merges.length+'">'+merges.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells><pageMargins left="0.25" right="0.25" top="0.35" bottom="0.35" header="0.1" footer="0.1"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="1"/></worksheet>';
  const fills=['','', 'BF580D','FFF7C8','FFFFFF','DCE8F1','FBEBDD'];
  const st=header+'<styleSheet xmlns="'+main+'"><fonts count="4"><font><sz val="10"/><name val="Malgun Gothic"/></font><font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Malgun Gothic"/></font><font><b/><sz val="10"/><name val="Malgun Gothic"/></font><font><b/><sz val="10"/><color rgb="FFC00000"/><name val="Malgun Gothic"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fills.slice(2).map(x=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+x+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>'+['left','right','top','bottom'].map(x=>'<'+x+' style="thin"><color rgb="FF99A9A2"/></'+x+'>').join('')+'<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">'+[[0,0,0],[1,2,0],[2,3,1],[3,3,1],[0,4,1],[0,5,1],[0,6,1]].map(([font,fill,border])=>'<xf numFmtId="0" fontId="'+font+'" fillId="'+fill+'" borderId="'+border+'" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>').join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const files={
   '[Content_Types].xml':header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
   '_rels/.rels':header+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
   'xl/workbook.xml':header+'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="'+(range?'5주 근무표':Number(mo)+'월 근무표')+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
   'xl/_rels/workbook.xml.rels':header+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
   'xl/styles.xml':st,'xl/worksheets/sheet1.xml':sheet};
  return packXlsx(files);
}
function packXlsx(files){
 const encode=new TextEncoder(), bytes=[], central=[];
 const write=(a,n,len)=>{for(let j=0;j<len;j++)a.push(n>>>(8*j)&255);};
 const w=(a,n)=>write(a,n,2),d=(a,n)=>write(a,n,4);
 function crc32(a){let c=-1;for(const b of a){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^(-(c&1)&0xedb88320);}return (c^-1)>>>0;}
 for(const [name,body] of Object.entries(files)){
  const path=encode.encode(name),data=encode.encode(body),hash=crc32(data),offset=bytes.length;
  d(bytes,0x04034b50);[20,0,0,0,33].forEach(v=>w(bytes,v));[hash,data.length,data.length].forEach(v=>d(bytes,v));w(bytes,path.length);w(bytes,0);for(const v of path)bytes.push(v);for(const v of data)bytes.push(v);
  d(central,0x02014b50);[20,20,0,0,0,33].forEach(v=>w(central,v));[hash,data.length,data.length].forEach(v=>d(central,v));[path.length,0,0,0,0].forEach(v=>w(central,v));d(central,0);d(central,offset);for(const v of path)central.push(v);
 }
 const offset=bytes.length;for(const v of central)bytes.push(v);d(bytes,0x06054b50);[0,0,Object.keys(files).length,Object.keys(files).length].forEach(v=>w(bytes,v));d(bytes,central.length);d(bytes,offset);w(bytes,0);return Uint8Array.from(bytes);
}

