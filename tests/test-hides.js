// Leather hides (Luke, 10 and 23 Dec 2026): LEATHERHIDE is stocked by the hide.
// A line's standard is the fraction of a hide its garments take (rating x
// quantity, no ply allowance); the hide reaches the cutting log as its own
// line even where a marker decides the main cloth; the write-off file carries
// a RUNNING TOTAL - another half hide only once the halves already written
// off are used up - and the marks that keep the total travel with the line
// through an undone export or completion, so nothing counts twice.
const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 await p.goto('file://'+require('path').join(__dirname,'..','index.html')+'?edit'); await p.waitForTimeout(400);
 await p.evaluate(()=>{ window.now=()=>new Date('2026-12-23T16:00:00'); window.confirm=()=>true; window.alerts=[]; window.alert=(m)=>window.alerts.push(m); });
 let fails=0; const ck=(n,ok,x)=>{ console.log((ok?'PASS':'FAIL')+' '+n+(ok?'':' -> '+JSON.stringify(x))); if(!ok) fails++; };
 const r=await p.evaluate(()=>{
   const o={}; const mk=(ref,code,qty)=>{ document.getElementById('woRef').value=ref; document.getElementById('woStart').value='2026-12-23'; document.getElementById('woDue').value='2026-12-30'; document.getElementById('woTA').value=code+'\t'+qty; saveWO(); const i=WOs.findIndex(w=>w.ref===ref); return {w:WOs[i], it:WOs[i].items[0], i}; };
   const hx=(rec)=>(rec.extras||[]).find(x=>x.code==='LEATHERHIDE');
   // standards are fractions of a hide
   let a=mk('S-H1','OHAP3005241/222CTLC',50), ra=fabricRecordFor(a.it,a.w); o.a={main:ra.code, std:ra.std, cocoa:ra.extras[0].code+'='+ra.extras[0].std, hide:hx(ra)&&hx(ra).std, cut:cutEntriesFor(a.w).filter(e=>e.fabric==='LEATHERHIDE').map(e=>e.std+'/'+e.hide+'/'+!!e.extra).join()};
   let c=mk('S-H3','OHAPP063015HP1S',60), rc=fabricRecordFor(c.it,c.w); const uc=fabricUsageFor('OHAPP063015HP1S'); o.c={src:uc.source, main:rc.code+'='+rc.std, hide:hx(rc)&&hx(rc).std, per:hx(rc)&&hx(rc).perGarment, n:rc.extras.length};
   let e=mk('S-H5','OHSTRAP222/LT',9), re=fabricRecordFor(e.it,e.w); o.e={main:re.code+'='+re.std, hide:hx(re)&&hx(re).std, plies:re.plies};
   let f=mk('S-H6','OHTAB222/LT',20), rf=fabricRecordFor(f.it,f.w); o.f={main:rf.code+'='+rf.std, plies:rf.plies, extras:(rf.extras||[]).length};
   let g=mk('S-H7','OHAPP061203DEN',12), rg=fabricRecordFor(g.it,g.w); o.g={main:rg.code+'='+rg.std, hide:hx(rg)&&hx(rg).std};
   let k=mk('S-H8','OHKNAPP0630241/222HP2',21), rk=fabricRecordFor(k.it,k.w); o.k={hide:!!hx(rk), extras:rk.extras.map(x=>x.code).join()};
   openWOModal(a.i); o.hint=document.getElementById('woModalBody').textContent.replace(/\s+/g,' ');
   const ent=cutEntriesFor(a.w).find(x=>x.fabric==='LEATHERHIDE'); o.forQty=cutMetresForQty(ent, 20);
   // ---- the running total, from an empty pool (nothing exported since the count)
   o.pool0=hidePool('LEATHERHIDE');
   const done=(ref)=>{ completeWholeWO(WOs.findIndex(w=>w.ref===ref)); return completedWOs.find(x=>x.ref===ref); };
   const c6=done('S-H6');            // 20 loops = 0.05: first file takes half a hide
   const rows1=fabricWriteOffRows([c6]); o.rows1=rows1.map(r=>r[0]+':'+r[3]+':'+r[5]).join();
   hideMarksApply(hideFileRows([c6])); c6.fabricExportedAt='2026-12-23'; c6.fabricExportFile='F1';
   o.pool1=hidePool('LEATHERHIDE'); o.m6={used:c6.hideUsed, file:c6.hideFile};
   const c1=done('S-H1');            // 50 straps = 0.625: 0.675 used vs 0.5 written -> another half (0.175 -> 0.5)
   const c5=done('S-H5');            // 9 pairs = 0.297: in the same file -> need 0.472 -> 0.5 still; one row against the first order
   const rows2=fabricWriteOffRows([c1,c5]); o.rows2=rows2.filter(r=>r[0]==='LEATHERHIDE').map(r=>r[3]+':'+r[5]).join()+'|'+rows2.length;
   hideMarksApply(hideFileRows([c1,c5])); [c1,c5].forEach(x=>{ x.fabricExportedAt='2026-12-23'; x.fabricExportFile='F2'; });
   o.pool2=hidePool('LEATHERHIDE'); o.m1={used:c1.hideUsed, file:c1.hideFile}; o.m5={used:c5.hideUsed, file:c5.hideFile};
   const c7=done('S-H7');            // 12 denim = 0.3: 1.272 used vs 1.0 written -> 0.272 -> another 0.5
   const c3=done('S-H3');            // 60 loops = 0.15 on its own first: 1.122 vs 1.0 -> 0.5
   const rows3=fabricWriteOffRows([c3]); o.rows3=rows3.filter(r=>r[0]==='LEATHERHIDE').map(r=>r[3]).join();
   hideMarksApply(hideFileRows([c3])); c3.fabricExportedAt='2026-12-23'; c3.fabricExportFile='F3';
   // c7 now: 1.422 used vs 1.5 written -> covered, no leather row, no file mark
   const rows4=fabricWriteOffRows([c7]); o.rows4={leather:rows4.filter(r=>r[0]==='LEATHERHIDE').length, denim:rows4.filter(r=>r[0]==='CO5003DEN').length};
   hideMarksApply(hideFileRows([c7])); c7.fabricExportedAt='2026-12-23'; c7.fabricExportFile='F4';
   o.pool4=hidePool('LEATHERHIDE'); o.m7={used:c7.hideUsed, file:c7.hideFile};
   // undo the export of F3: its use and its half come out, the next file wants them back
   fabUndoExport(completedWOs.indexOf(c3)); o.pool5=hidePool('LEATHERHIDE'); o.m3={used:c3.hideUsed, file:c3.hideFile, exp:c3.fabricExportedAt};
   const rows5=fabricWriteOffRows([c3]); o.rows5=rows5.filter(r=>r[0]==='LEATHERHIDE').map(r=>r[3]).join();
   hideMarksApply(hideFileRows([c3])); c3.fabricExportedAt='2026-12-23'; c3.fabricExportFile='F5'; o.pool6=hidePool('LEATHERHIDE');
   // undo the completion of S-H1 (exported, carrying half a hide): the marks ride on the live line, the pool does not move; complete it again and they come back
   undoCompleted(completedWOs.indexOf(c1)); const w1=WOs.find(w=>w.ref==='S-H1'); o.undo={pool:hidePool('LEATHERHIDE'), item:JSON.stringify([w1.items[0].hideUsed, w1.items[0].hideFile, w1.items[0].fabricExportedAt])};
   completeWholeWO(WOs.indexOf(w1)); const c1b=completedWOs.find(x=>x.ref==='S-H1'); o.redo={pool:hidePool('LEATHERHIDE'), rec:JSON.stringify([c1b.hideUsed, c1b.hideFile, c1b.fabricExportedAt])};
   // the Fabric tab tile
   smShowTab('fabric'); fabRender(); o.tile=document.getElementById('fabBody').textContent.replace(/\s+/g,' ').match(/Leather[^|]{0,200}/)[0];
   // catch-up: a record frozen at the old half-hide figure, and one with no hide line at all
   completedWOs.push({ref:'H-OLD', code:'OHAPP063015HP1S', desc:'', qty:250, completed:'2026-12-22', fabric:{code:'CO5015ECO', name:'', perGarment:0.65, std:12.24, actual:null, price:3}});
   completedWOs.push({ref:'H-HALF', code:'OHTAB222/LT', desc:'', qty:12, completed:'2026-12-22', fabric:{code:'LEATHERHIDE', name:'', perGarment:0.0025, std:0.5, actual:null, price:222.75}});
   completedWOs.push({ref:'H-EXP', code:'OHTAB222/LT', desc:'', qty:12, completed:'2026-12-15', fabricExportedAt:'2026-12-15', fabric:{code:'LEATHERHIDE', name:'', perGarment:0.0025, std:0.5, actual:null, price:222.75}});
   const fixed=fabFixHides(); const old=completedWOs.find(x=>x.ref==='H-OLD'), half=completedWOs.find(x=>x.ref==='H-HALF'), exp=completedWOs.find(x=>x.ref==='H-EXP');
   o.fix={n:fixed, old:(old.fabric.extras||[]).map(x=>x.code+'='+x.std+'/'+x.perGarment).join(), half:half.fabric.std, exp:exp.fabric.std, again:fabFixHides()};
   o.alerts=window.alerts; return o; });
 console.log(JSON.stringify(r,null,1));
 ck('50 slate grey leather-strap aprons: cocoa 5 m, leather 0.625 of a hide, the hide on the cutting log as an extra', r.a.main==='CO5241ECO' && r.a.cocoa==='CO5222ECO=5' && r.a.hide===0.625 && r.a.cut==='0.625/true/true', r.a);
 ck('Pilot Light: marker decides the navy, the leather loop comes through at 0.15 for 60', /^marker/.test(r.c.src) && r.c.hide===0.15 && r.c.per===0.0025 && r.c.n===1, r.c);
 ck('Cocoa/leather strap pair: cocoa main 1.62 m (9 plies), 0.297 of a hide for 9 pairs', r.e.main==='CO5222ECO=1.62' && r.e.hide===0.297 && r.e.plies===9, r.e);
 ck('Leather-only short strap: the hide is the main fabric, 0.05 for 20, no plies', r.f.main==='LEATHERHIDE=0.05' && r.f.plies===undefined && r.f.extras===0, r.f);
 ck('Black denim APP0612: 12 x 0.025 = 0.3', r.g.hide===0.3 && r.g.main==='CO5003DEN=8.67', r.g);
 ck('Knoops apron: no hide line', r.k.hide===false && r.k.extras==='CO5222ECO', r.k);
 ck('Panel hint reads "0.625 of a hide"', /0\.625 of a hide LEATHERHIDE/.test(r.hint), r.hint.match(/std.{0,120}/));
 ck('Cutting log for 20 of the 50: 0.25 of a hide', r.forQty===0.25, r.forQty);
 ck('Pool starts empty', r.pool0.used===0 && r.pool0.wrote===0, r.pool0);
 ck('First file: 20 loops (0.05) take half a hide against S-H6; marks used 0.05, file 0.5', r.rows1==='LEATHERHIDE:0.5:S-H6' && r.pool1.used===0.05 && r.pool1.wrote===0.5 && r.pool1.left===0.45 && JSON.stringify(r.m6)==='{"used":{"LEATHERHIDE":0.05},"file":{"LEATHERHIDE":0.5}}', [r.rows1,r.pool1,r.m6]);
 ck('Second file: 0.625 + 0.297 against 0.45 in hand -> one row of 0.5 on the first order; cloth rows as before', r.rows2==='0.5:S-H1|4' && r.pool2.used===0.972 && r.pool2.wrote===1 && r.m1.file.LEATHERHIDE===0.5 && r.m5.file===undefined && r.m5.used.LEATHERHIDE===0.297, [r.rows2,r.pool2,r.m1,r.m5]);
 ck('Third file: 0.15 more -> 1.122 used vs 1.0 -> another half', r.rows3==='0.5', r.rows3);
 ck('Fourth file: 0.3 more -> 1.422 used vs 1.5: covered, denim row only, no leather row and no file mark', r.rows4.leather===0 && r.rows4.denim===1 && r.pool4.used===1.422 && r.pool4.wrote===1.5 && r.m7.file===undefined && r.m7.used.LEATHERHIDE===0.3, [r.rows4,r.pool4,r.m7]);
 ck('Undo of the third export takes its 0.15 and its half out; exporting again wants the half back', r.pool5.used===1.272 && r.pool5.wrote===1 && r.m3.used===undefined && r.m3.file===undefined && r.m3.exp===undefined && r.rows5==='0.5' && r.pool6.used===1.422 && r.pool6.wrote===1.5, [r.pool5,r.m3,r.rows5,r.pool6]);
 ck('Undo of an exported completion keeps the marks on the live line and the pool still; completing again brings them back', r.undo.pool.used===1.422 && r.undo.pool.wrote===1.5 && r.undo.item==='[{"LEATHERHIDE":0.625},{"LEATHERHIDE":0.5},"2026-12-23"]' && r.redo.pool.used===1.422 && r.redo.pool.wrote===1.5 && r.redo.rec==='[{"LEATHERHIDE":0.625},{"LEATHERHIDE":0.5},"2026-12-23"]', [r.undo,r.redo]);
 ck('Fabric tab tile: 1.42 used, 1.5 written off, 0.08 in hand', /1\.42 of a hide used ?1\.5 written off in half hides · 0\.08 in hand/.test(r.tile), r.tile);
 ck('Catch-up: the hide line added at 0.625 for 250 loops, an old half-hide figure re-rated to 0.03, an exported one untouched, idempotent', r.fix.old==='LEATHERHIDE=0.625/0.0025' && r.fix.half===0.03 && r.fix.exp===0.5 && r.fix.again===0 && r.fix.n===2, r.fix);
 ck('no alerts', r.alerts.length===0, r.alerts);
 const [pop]=await Promise.all([p.waitForEvent('popup'), p.evaluate(()=>{ window.print=()=>{}; printWOP('WO-TEST','OHAP3005241/222CTLC',50,'2026-12-23',null); })]);
 await pop.waitForLoadState('domcontentloaded'); await pop.waitForTimeout(250);
 const t=await pop.evaluate(()=>document.body.innerText.replace(/\s+/g,' ')); await pop.close();
 ck('Print: 0.0125 of a hide (80 a hide), 0.625 of a hide, half hides as the running total fills', /0\.0125 of a hide \(80 a hide\) 0\.625 of a hide \(Sage is written off in half hides as the running total fills\)/.test(t), t.match(/LEATHERHIDE.{0,200}/));
 console.log(fails?'FAIL':'PASS'); console.log('errors:', errs.length?errs.join('\n'):'none'); await b.close(); process.exit(fails?1:0);
})();
