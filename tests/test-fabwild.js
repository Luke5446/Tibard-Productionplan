const { chromium } = require('playwright');
const URL='file://'+require('path').join(__dirname,'..','index.html')+'?edit';
// A slipped decimal point on the cutting room's figure (S-TIB877144-Pt2, 1449 for
// 14.49, 10 Dec 2026): held off the bulk Accept, confirmed with the numbers one
// at a time, asked about again at export; a merely odd line behaves as before.
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 await p.goto(URL); await p.waitForTimeout(400);
 await p.evaluate(()=>{ window.__confirms=[]; window.__answer=true; window.confirm=m=>{ window.__confirms.push(m); return window.__answer; }; window.__alerts=[]; window.alert=m=>window.__alerts.push(m); window.now=()=>new Date('2026-12-10T10:00:00'); });
 const mk=(ref,ta)=>p.evaluate(([ref,ta])=>{ document.getElementById('woRef').value=ref; document.getElementById('woStart').value='2026-12-10'; document.getElementById('woDue').value='2026-12-10'; document.getElementById('woTA').value=ta; saveWO(); completeWholeWO(WOs.findIndex(w=>w.ref===ref)); }, [ref,ta]);
 await mk('S-WILD','OHCJMCHESHIRE3201\t5');   // 7.05 m PC14001 standard
 await mk('A-ODD','OHCJMCHESHIRE3201\t5');
 const t1=await p.evaluate(()=>{ smShowTab('fabric');
   const iw=completedWOs.findIndex(x=>x.ref==='S-WILD'), io=completedWOs.findIndex(x=>x.ref==='A-ODD');
   fabSetActual(iw,'705'); fabSetActual(io,'14');
   const lw=fabLines().find(l=>l.ref==='S-WILD'), lo=fabLines().find(l=>l.ref==='A-ODD');
   return {wildStd:lw.std, wild:fabVarWild(lw.std,lw.actual), wildOdd:lw.odd, wildExportable:lw.exportable, odd:fabVarOdd(lo.std,lo.actual), oddWild:fabVarWild(lo.std,lo.actual), review:fabOddLines().map(l=>l.ref).sort()}; });
 console.log('flags          ->', JSON.stringify(t1));
 // Accept all takes the odd one and leaves the wild one, saying so
 const t2=await p.evaluate(()=>{ window.__confirms=[]; fabVarAcceptAll(); const cw=completedWOs.find(x=>x.ref==='S-WILD'), co=completedWOs.find(x=>x.ref==='A-ODD');
   return {oddOK:!!co.fabric.varOK, wildOK:!!cw.fabric.varOK, msg:window.__confirms[0], left:fabOddLines().map(l=>l.ref)}; });
 console.log('accept all     ->', JSON.stringify(t2));
 // Accept all with only the wild one left: refused with an alert. Accept on the line: no, then yes, with the numbers
 const t3=await p.evaluate(()=>{ window.__alerts=[]; window.__confirms=[]; fabVarAcceptAll(); const a=window.__alerts.slice();
   const iw=completedWOs.findIndex(x=>x.ref==='S-WILD'); window.__answer=false; fabVarAccept(iw); const no=!!completedWOs[iw].fabric.varOK; const q=window.__confirms.slice(-1)[0];
   window.__answer=true; fabVarAccept(iw); const yes=!!completedWOs[iw].fabric.varOK;
   return {alert:a[0], no, q, yes, exportable:fabLines().find(l=>l.ref==='S-WILD').exportable}; });
 console.log('accept one     ->', JSON.stringify(t3));
 // export: the wild line is asked about again; no -> nothing exported, yes -> the file goes with 705 m
 const t4=await p.evaluate(async()=>{ let blob=null; URL.createObjectURL=b=>{blob=b; return 'blob:x';}; HTMLAnchorElement.prototype.click=function(){};
   fabTickAll(true); window.__confirms=[]; window.__answer=false; exportFabricWriteOff(); const q=window.__confirms.slice(-1)[0]; const cw=completedWOs.find(x=>x.ref==='S-WILD'); const s1=fabState(cw), s1o=fabState(completedWOs.find(x=>x.ref==='A-ODD'));
   window.__answer=true; exportFabricWriteOff(); const text=blob ? await blob.text() : ''; return {q, s1, s1o, s2:fabState(cw), csv:text.split('\r\n').filter(Boolean)}; });
 console.log('export         ->', JSON.stringify(t4));
 // a later correction on the cutting log reaches an open line whose actual came from the log, not a typed one or an exported one
 await p.evaluate(()=>{ cutLog.entries.push({ref:'A-LOG', code:'OHCJMCHESHIRE3201', k:cutKey('A-LOG','OHCJMCHESHIRE3201','PC14001'), fabric:'PC14001', std:7.2, cutAt:'2026-12-10', metres:1449, adjustedAt:'2026-12-10T09:00:00Z', note:'14.49 used'}); });
 await mk('A-LOG','OHCJMCHESHIRE3201\t5');
 const t5=await p.evaluate(()=>{ const c=completedWOs.find(x=>x.ref==='A-LOG'); const before={actual:c.fabric.actual, log:c.fabric.logMetres, wild:fabVarWild(c.fabric.std,c.fabric.actual)};
   c.fabric.varOK=true; const e=cutLog.entries.find(x=>x.ref==='A-LOG'); e.metres=14.49; e.note='Used 14.49m'; e.adjustedAt='2026-12-10T12:03:00Z'; const n=fabRefreshFromLog();
   const after={actual:c.fabric.actual, log:c.fabric.logMetres, note:c.fabric.cutNote, varOK:!!c.fabric.varOK};
   // a typed figure stands
   c.fabric.actual=9; e.metres=8; const n2=fabRefreshFromLog(); const typed=c.fabric.actual;
   return {before, n, after, n2, typed}; });
 console.log('log correction ->', JSON.stringify(t5));
 const ok = t1.wild && t1.wildOdd && !t1.wildExportable && t1.odd && !t1.oddWild
   && t2.oddOK && !t2.wildOK && /NOT included/.test(t2.msg) && t2.left.join()==='S-WILD'
   && /one at a time/.test(t3.alert) && !t3.no && /705\.00 m cut against a standard of 7\.20 m/.test(t3.q) && t3.yes && t3.exportable
   && /STOP/.test(t4.q) && t4.s1==='open' && t4.s1o==='open' && t4.s2==='exported' && t4.csv.some(r=>/^PC14001,HOME,,705,Cutting,S-WILD/.test(r))
   && t5.before.actual===1449 && t5.before.log===1449 && t5.before.wild && t5.n===1 && t5.after.actual===14.49 && t5.after.log===14.49 && t5.after.note==='Used 14.49m' && !t5.after.varOK && t5.n2===0 && t5.typed===9
   && !errs.length;
 console.log(errs.join('\n')); console.log(ok?'PASS':'FAIL'); await b.close(); process.exit(ok?0:1);
})();
