// Leather hides (Luke, 10 Dec 2026): LEATHERHIDE is stocked by the whole hide,
// so a works order's standard for it is half hides rounded up, with no 3 cm
// per ply; the hide reaches the cutting log as its own line even where a
// marker or lay plan decides the main cloth; the write-off file carries whole
// hides; completed lines not yet exported are re-rated and given the hide
// line where the record was frozen without one.
const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 await p.goto('file://'+require('path').join(__dirname,'..','index.html')+'?edit'); await p.waitForTimeout(400);
 await p.evaluate(()=>{ window.now=()=>new Date('2026-12-10T10:00:00'); window.confirm=()=>true; window.alerts=[]; window.alert=(m)=>window.alerts.push(m); });
 let fails=0; const ck=(n,ok,x)=>{ console.log((ok?'PASS':'FAIL')+' '+n+(ok?'':' -> '+JSON.stringify(x))); if(!ok) fails++; };
 const r=await p.evaluate(()=>{
   const o={}; const mk=(ref,code,qty)=>{ document.getElementById('woRef').value=ref; document.getElementById('woStart').value='2026-12-10'; document.getElementById('woDue').value='2026-12-20'; document.getElementById('woTA').value=code+'\t'+qty; saveWO(); const i=WOs.findIndex(w=>w.ref===ref); return {w:WOs[i], it:WOs[i].items[0], i}; };
   const hx=(rec)=>(rec.extras||[]).find(x=>x.code==='LEATHERHIDE');
   // 50 slate grey aprons at 0.0125 a hide (80 straps a hide) = 0.63 -> 1 hide (half hides), the cocoa ties stay in metres
   let a=mk('S-H1','OHAP3005241/222CTLC',50), ra=fabricRecordFor(a.it,a.w); o.a={main:ra.code, std:ra.std, cocoa:ra.extras[0].code+'='+ra.extras[0].std, hide:hx(ra)&&hx(ra).std, cut:cutEntriesFor(a.w).filter(e=>e.fabric==='LEATHERHIDE').map(e=>e.std+'/'+e.hide+'/'+!!e.extra).join()};
   // 100 at 0.0125 = 1.25 -> 1.5 hides
   let b2=mk('S-H2','OHAP300531/222CTLC',100), rb=fabricRecordFor(b2.it,b2.w); o.b=hx(rb)&&hx(rb).std;
   // Pilot Light: the marker AP0630100 decides the navy, the leather loop still comes through at 60 x 0.0025 = 0.15 -> 0.5 hide
   let c=mk('S-H3','OHAPP063015HP1S',60), rc=fabricRecordFor(c.it,c.w); const uc=fabricUsageFor('OHAPP063015HP1S'); o.c={src:uc.source, main:rc.code+'='+rc.std, hide:hx(rc)&&hx(rc).std, per:hx(rc)&&hx(rc).perGarment, n:rc.extras.length};
   // 500 loops = 1.25 -> 1.5 hides
   let d=mk('S-H4','OHAPP0630682KP',500), rd=fabricRecordFor(d.it,d.w); o.d=hx(rd)&&hx(rd).std;
   // the leather-only strap: the hide IS the main fabric; 9 pairs at 0.033 = 0.3 -> 1 hide, no plies
   let e=mk('S-H5','OHSTRAP222/LT',9), re=fabricRecordFor(e.it,e.w); o.e={main:re.code+'='+re.std, hide:hx(re)&&hx(re).std, plies:re.plies};
   let f=mk('S-H6','OHTAB222/LT',20), rf=fabricRecordFor(f.it,f.w); o.f={main:rf.code+'='+rf.std, plies:rf.plies, extras:(rf.extras||[]).length};
   let g=mk('S-H7','OHAPP061203DEN',12), rg=fabricRecordFor(g.it,g.w); o.g={main:rg.code+'='+rg.std, hide:hx(rg)&&hx(rg).std};
   // the Knoops apron's cocoa loop is cloth, not leather: no hide line
   let k=mk('S-H8','OHKNAPP0630241/222HP2',21), rk=fabricRecordFor(k.it,k.w); o.k={hide:!!hx(rk), extras:rk.extras.map(x=>x.code).join()};
   // the panel hint and the cutting log pre-fill read in hides
   openWOModal(a.i); o.hint=document.getElementById('woModalBody').textContent.replace(/\s+/g,' ');
   // cut for 20 of the 50: 0.25 of a hide is half a hide
   const ent=cutEntriesFor(a.w).find(x=>x.fabric==='LEATHERHIDE'); o.forQty=cutMetresForQty(ent, 20);
   // write-off rows: half hides, cocoa in metres
   completeWholeWO(WOs.findIndex(w=>w.ref==='S-H1')); const c1=completedWOs.find(x=>x.ref==='S-H1');
   const rows=fabricWriteOffRows([c1]); o.rows=rows.map(r=>r[0]+':'+r[3]).join();
   // catch-up: a record frozen at the old fraction, and one with no hide line at all
   c1.fabric.extras.find(x=>x.code==='LEATHERHIDE').std=0.63;
   completedWOs.push({ref:'H-OLD', code:'OHAPP063015HP1S', desc:'', qty:250, completed:'2026-12-01', fabric:{code:'CO5015ECO', name:'', perGarment:0.65, std:12.24, actual:null, price:3}});
   completedWOs.push({ref:'H-EXP', code:'OHAPP063015HP1S', desc:'', qty:18, completed:'2026-12-01', fabricExportedAt:'2026-12-02', fabric:{code:'CO5015ECO', name:'', perGarment:0.65, std:12.24, actual:null, price:3}});
   const fixed=fabFixHides(); const old=completedWOs.find(x=>x.ref==='H-OLD'), exp=completedWOs.find(x=>x.ref==='H-EXP');
   o.fix={n:fixed, c1:c1.fabric.extras.find(x=>x.code==='LEATHERHIDE').std, old:(old.fabric.extras||[]).map(x=>x.code+'='+x.std+'/'+x.perGarment).join(), exp:(exp.fabric.extras||[]).length, again:fabFixHides()};
   o.alerts=window.alerts; return o; });
 console.log(JSON.stringify(r,null,1));
 ck('50 slate grey leather-strap aprons: cocoa at 5 m, leather 1 hide, the hide on the cutting log as an extra', r.a.main==='CO5241ECO' && r.a.cocoa==='CO5222ECO=5' && r.a.hide===1 && r.a.cut==='1/true/true', r.a);
 ck('100 navy/white: 1.25 rounds up to 1.5 hides', r.b===1.5, r.b);
 ck('Pilot Light: marker decides the navy, the leather loop comes through at half a hide for 60', /^marker/.test(r.c.src) && r.c.hide===0.5 && r.c.per===0.0025 && r.c.n===1, r.c);
 ck('500 heather green aprons: 1.25 -> 1.5 hides', r.d===1.5, r.d);
 ck('Cocoa/leather strap pair: cocoa main 1.62 m (9 plies), 0.3 -> half a hide for 9 pairs', r.e.main==='CO5222ECO=1.62' && r.e.hide===0.5 && r.e.plies===9, r.e);
 ck('Leather-only short strap: the hide is the main fabric, half a hide for 20, no plies', r.f.main==='LEATHERHIDE=0.5' && r.f.plies===undefined && r.f.extras===0, r.f);
 ck('Black denim APP0612: 12 x 0.025 = 0.3 -> 0.5 hide', r.g.hide===0.5 && r.g.main==='CO5003DEN=8.67', r.g);
 ck('Knoops apron: no hide line', r.k.hide===false && r.k.extras==='CO5222ECO', r.k);
 ck('Panel hint reads "1 hide"', /1 hide LEATHERHIDE/.test(r.hint), r.hint.match(/std.{0,120}/));
 ck('Cutting log for 20 of the 50: 0.25 -> 0.5 hide', r.forQty===0.5, r.forQty);
 ck('Write-off rows: slate grey 51.5 m, cocoa 5 m, leather 1', r.rows==='CO5241ECO:51.5,CO5222ECO:5,LEATHERHIDE:1', r.rows);
 ck('Catch-up: 0.63 back to 1, the hide line added to the frozen record (250 loops = 1 hide), the exported one untouched, idempotent', r.fix.c1===1 && r.fix.old==='LEATHERHIDE=1/0.0025' && r.fix.exp===0 && r.fix.again===0 && r.fix.n===2, r.fix);
 // the printed works order
 const [pop]=await Promise.all([p.waitForEvent('popup'), p.evaluate(()=>{ window.print=()=>{}; printWOP('WO-TEST','OHAP3005241/222CTLC',50,'2026-12-10',null); })]);
 await pop.waitForLoadState('domcontentloaded'); await pop.waitForTimeout(250);
 const t=await pop.evaluate(()=>document.body.innerText.replace(/\s+/g,' ')); await pop.close();
 ck('Print: 0.0125 of a hide (80 a hide), 1 hide, half hides', /0\.0125 of a hide \(80 a hide\) 1 hide \(half hides/.test(t), t.match(/LEATHERHIDE.{0,160}/));
 console.log(fails?'FAIL':'PASS'); console.log('errors:', errs.length?errs.join('\n'):'none'); await b.close(); process.exit(fails?1:0);
})();
