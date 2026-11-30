// Order 118344 (30 Nov 2026): a 5-unit stock jacket at line 1 (not on the
// sheet - stock held) with its two "5 x" lines under it, then the 4-unit
// Cheshire special make at line 4 with its own three lines. The two lines
// for the stock jacket landed on the Cheshire works order as "each garment"
// because 5 was within one of the block's 4.
//   - a line whose quantity is OVER its block is not shared with it
//   - "5 x 52'' - Alan Mercer" reads as a name line like "2 - 42" - Rees"
//   - the Cheshire works order carries only its own three lines
// Customer logos on a special make (same date):
//   - the PM uploads a logo image on the Contents panel after the works
//     order is raised; it is shrunk, kept against the customer (custLogos),
//     on the card, the print and the Embroidery tab, and survives a reload
//   - a second works order for the same customer is offered the saved logo
//     with one click; another customer is not
//   - take off, forget, published in data.json; the viewer sees the image
//     and no controls
const { chromium } = require('playwright');
const T=(a)=>a.join('\t');
const NOTE='NOTE - charge or logo line';
const L=(key,seq,code,desc,qty,cat,forLine,cust)=>T([key,'OLIVER HARVEY','0000118344',String(seq),code,desc,String(qty),'2026-12-11',cust||'Sugar & Lime Ltd',cat,cat==='WORKS ORDER'?'Oliver Harvey':'','EMB: PO: 63008 - Jean Luc',cust||'Sugar & Lime Ltd',forLine||'']);
const sheet=[
 L('OH-32761864',2,'TEXTAPPLICATION',"5 x 52'' - Alan Mercer - Left Chest As Worn - Evening News Font In Black",5,NOTE,'OH-32761862'),
 L('OH-32761866',3,'LOGOAPPLICATION','Man City Logo - Right Chest As Worn',5,NOTE,'OH-32761862'),
 L('OH-32761904',4,'OHCJSMCHESHIRE6201L','WHITE S/S CHESHIRE PRESS STUD POLY/COTTON CHEF JACKET SZ 62" - LONG',4,'WORKS ORDER'),
 L('OH-32761870',5,'TEXTAPPLICATION','Head Chef (1st Line) Jean-Luc Venard (2nd Line) - Left Chest As Worn - Evening News Font In Black',4,NOTE,'OH-32761904'),
 L('OH-32761872',6,'LOGOAPPLICATION','Man City Logo - Right Chest As Worn',4,NOTE,'OH-32761904'),
 L('OH-32761874',7,'LOGOAPPLICATION','Sugar & Lime Logo - Right Sleeve As Worn',4,NOTE,'OH-32761904'),
 L('OH-32761910',8,'OHCJSMCHESHIRE4001','WHITE S/S CHESHIRE PRESS STUD POLY/COTTON CHEF JACKET SZ 40"',2,'WORKS ORDER'),
 L('OH-32761920',9,'OHCJSMCHESHIRE4201','WHITE S/S CHESHIRE PRESS STUD POLY/COTTON CHEF JACKET SZ 42"',1,'WORKS ORDER','', 'Somebody Else Ltd'),
].join('\n');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 const url='file://'+require('path').join(__dirname,'..','index.html');
 await p.goto(url+'?edit'); await p.waitForTimeout(400);
 await p.evaluate(()=>{ window.now=()=>new Date('2026-11-30T10:00:00'); window.confirm=()=>true; window.alert=()=>{}; smShowTab('special'); });
 const r1=await p.evaluate(t=>{ document.getElementById('smTA').value=t; smLoadPaste(); return document.getElementById('smResult').textContent.replace(/\s+/g,' ').trim(); }, sheet);
 const n=await p.evaluate(()=>(smNotes['OH|0000118344']||[]).map(x=>x.key.slice(-2)+(x.shared?'*['+x.covers.join('-')+']':'>'+(x.forKey||'-').slice(-2))).join(' '));
 const made=await p.evaluate(()=>{ ['OH-32761904','OH-32761910','OH-32761920'].forEach(k=>smCreate(k)); return WOs.filter(w=>w.sm).map(w=>w.ref+':'+w.items[0].code).join(' '); });
 const logos=await p.evaluate(()=>{ const w=WOs.find(x=>x.ref==='S-OH118344-Pt1'); return smLogoFor(w.sm, w.items[0].code).map(x=>smNoteQty(x)+'|'+x.desc.slice(0,18)).join(' ; '); });
 // the PM opens the Contents panel: no logo yet, an upload control; uploads a 900px red square
 const up=await p.evaluate(async()=>{ const i=WOs.findIndex(x=>x.ref==='S-OH118344-Pt1'); openWOModal(i);
   const out={}; const box=()=>document.getElementById('woModalLogos'); out.before=/No logo image/.test(box().textContent) && !!document.getElementById('smLogoFile') && !/Saved for/.test(box().textContent);
   const c=document.createElement('canvas'); c.width=900; c.height=600; const cx=c.getContext('2d'); cx.fillStyle='#c00'; cx.fillRect(0,0,900,600);
   const blob=await new Promise(r=>c.toBlob(r,'image/png')); const f=new File([blob],'sugar.png',{type:'image/png'});
   const dt=new DataTransfer(); dt.items.add(f); const inp=document.getElementById('smLogoFile'); inp.files=dt.files; document.getElementById('smLogoName').value='Sugar & Lime sleeve logo';
   smLogoUpload(inp,'S-OH118344-Pt1'); await new Promise(r=>setTimeout(r,600));
   const l=custLogos[0]||{}; out.lib=custLogos.length+'|'+l.cust+'|'+l.name+'|'+l.addedAt+'|'+(l.file||'').slice(0,15);
   const im=new Image(); im.src=l.file; await new Promise(r=>{ im.onload=r; }); out.size=im.width+'x'+im.height+'|'+(l.file.length<60000);
   const w=WOs[i]; out.onWo=(w.sm.logoIds||[]).join(',')===l.id;
   out.panel=box().querySelectorAll('img').length===1 && /Sugar & Lime sleeve logo/.test(box().textContent) && !/Saved for/.test(box().textContent);
   out.card=document.querySelector('#woCards .sm-logoimgs img')?.getAttribute('title');
   let cap=''; window.open=function(){ return {document:{open(){},write:h=>{cap+=h;},close(){}}, focus(){}, print(){}, close(){}}; };
   printWOP(w.ref, w.items[0].code, w.items[0].qty, w.due, w.sm); out.print=/<th>Customer artwork<\/th><td[^>]*><span[^>]*><img src="data:image/.test(cap) && /Sugar &amp; Lime sleeve logo/.test(cap);
   out.pub=(JSON.parse(publishState()).custLogos||[]).length;
   // the second Cheshire for the same customer is offered the logo; the other customer's is not
   openWOModal(WOs.findIndex(x=>x.ref==='S-OH118344-Pt2')); out.offer=/Saved for Sugar & Lime Ltd/.test(box().textContent) && box().querySelectorAll('img').length===1 && /No logo image/.test(box().textContent);
   smLogoAttach('S-OH118344-Pt2', l.id); out.added=(WOs.find(x=>x.ref==='S-OH118344-Pt2').sm.logoIds||[]).length===1 && !/Saved for/.test(box().textContent);
   openWOModal(WOs.findIndex(x=>x.ref==='S-OH118344-Pt3')); out.other=!/Saved for/.test(box().textContent) && box().querySelectorAll('img').length===0;
   // taken off Pt2: offered again; forgotten: gone from the library but still on Pt1
   smLogoDetach('S-OH118344-Pt2', l.id); openWOModal(WOs.findIndex(x=>x.ref==='S-OH118344-Pt2')); out.detached=!WOs.find(x=>x.ref==='S-OH118344-Pt2').sm.logoIds && /Saved for/.test(box().textContent);
   closeWOModal(); return out; });
 // the Embroidery tab shows the thumbnail with the words; a reload keeps the library
 const tab=await p.evaluate(()=>{ smShowTab('emb'); const i=document.getElementById('embQ'); i.value='118344'; i.dispatchEvent(new Event('input'));
   const tr=document.querySelector('#embBody .emb-tbl tbody tr'); return {rows:document.querySelectorAll('#embBody .emb-tbl tbody tr').length, words:[...tr.querySelectorAll('.emb-txt')].map(e=>e.textContent.trim().slice(0,12)).join('|'), img:!!tr.querySelector('.sm-logoimgs img')}; });
 await p.reload(); await p.waitForTimeout(600);
 const re=await p.evaluate(()=>({lib:custLogos.length, on:(WOs.find(x=>x.ref==='S-OH118344-Pt1').sm.logoIds||[]).length}));
 const forgot=await p.evaluate(()=>{ window.confirm=()=>true; smLogoForget(custLogos[0].id); return {lib:custLogos.length, still:(WOs.find(x=>x.ref==='S-OH118344-Pt1').sm.logoIds||[]).length, imgs:smLogoImgs(WOs.find(x=>x.ref==='S-OH118344-Pt1').sm).length}; });
 // the viewer (reads the published copy, so the state is put in by hand): the image on the card and the panel, no upload, no links
 const pubd=await p.evaluate(()=>{ custLogos.push({id:'Lx',cust:'Sugar & Lime Ltd',name:'Viewer logo',place:'',file:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',addedAt:'2026-11-30'}); WOs.find(x=>x.ref==='S-OH118344-Pt1').sm.logoIds=['Lx']; return publishState(); });
 await p.goto(url); await p.waitForTimeout(600);
 const v=await p.evaluate(j=>{ const s=JSON.parse(j); rows=s.rows; WOs=s.WOs; custLogos=s.custLogos; smNotes=s.smNotes; renderWOCards(); const i=WOs.findIndex(x=>x.ref==='S-OH118344-Pt1'); openWOModal(i); const box=document.getElementById('woModalLogos');
   return {card:!!document.querySelector('#woCards .sm-logoimgs img'), panel:!!box && box.querySelectorAll('img').length===1, upload:!!document.getElementById('smLogoFile'), links:box?box.querySelectorAll('a').length:-1}; }, pubd);
 console.log('paste   ->', r1); console.log('notes   ->', n); console.log('made    ->', made); console.log('logos   ->', logos);
 console.log('upload  ->', JSON.stringify(up)); console.log('tab     ->', JSON.stringify(tab)); console.log('reload  ->', JSON.stringify(re)); console.log('forgot  ->', JSON.stringify(forgot)); console.log('viewer  ->', JSON.stringify(v));
 const pass = /3 lines ready/.test(r1)
   && n==='64>62 66>62 70>04 72>04 74>04'
   && made==='S-OH118344-Pt1:OHCJSMCHESHIRE6201L S-OH118344-Pt2:OHCJSMCHESHIRE4001 S-OH118344-Pt3:OHCJSMCHESHIRE4201'
   && logos==='4 ×|Head Chef (1st Lin ; 4 ×|Man City Logo - Ri ; 4 ×|Sugar & Lime Logo '
   && up.before && /^1\|Sugar & Lime Ltd\|Sugar & Lime sleeve logo\|2026-11-30\|data:image\/png/.test(up.lib) && up.size==='360x240|true'
   && up.onWo && up.panel && up.card==='Sugar & Lime sleeve logo' && up.print && up.pub===1 && up.offer && up.added && up.other && up.detached
   && tab.rows===1 && tab.words==='4 × Head Che' && tab.img
   && re.lib===1 && re.on===1 && forgot.lib===0 && forgot.still===1 && forgot.imgs===0
   && v.card && v.panel && !v.upload && v.links===0;
 console.log(pass?'PASS':'FAIL'); console.log('errors:', errs.length?errs.join('\n'):'none'); await b.close();
})();
