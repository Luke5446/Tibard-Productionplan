// A stock take count is judged against the Sage figure as pasted. Luke, 23
// Dec 2026 (CO5003DEN): a paste from an earlier day asks before the count and
// marks it; a count whose fabric had a cutting file go to Sage after that
// paste is left out of the PM's export with a STOP, the others still go.
const { chromium } = require('playwright');
const path=require('path');
const T=(a)=>a.join('\t');
const URL='file://'+path.join(__dirname,'..','index.html')+'?edit';
const sheet=[
 T(['CO5003DEN','MURRAY BLACK DENIM','Metre','TIA001EU','Tiajo Comercio','TJ-DEN-3','50','0','0','10','12','50','6.71','0']),
 T(['PC14001','WHITE COOLTEX 1','Metre','TIAJO','Tiajo Textiles','TJ-CT-1','80','0','20','0','0','0','3.09','14']),
].join('\n');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 const store={}, shas={};
 const enc=s=>Buffer.from(s,'utf8').toString('base64'), dec=s=>Buffer.from(s,'base64').toString('utf8');
 await p.route('https://api.github.com/**', async route=>{
   const req=route.request(), file=req.url().split('/contents/')[1].split('?')[0];
   if(req.method()==='GET'){ if(!store[file]) return route.fulfill({status:404, contentType:'application/json', body:'{"message":"Not Found"}'}); return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify({content:enc(store[file]), sha:'sha'+(shas[file]||0)})}); }
   if(req.method()==='PUT'){ const body=JSON.parse(req.postData()); store[file]=dec(body.content); shas[file]=(shas[file]||0)+1; return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify({content:{sha:'sha'+shas[file]}, commit:{message:body.message}})}); }
   route.fulfill({status:405, body:''}); });
 await p.route('https://luke5446.github.io/**', route=>route.fulfill({status:404, body:'not found'}));
 await p.goto(URL); await p.waitForTimeout(400);
 const setDay=(d)=>p.evaluate(d=>{ window.now=()=>new Date(d+'T10:00:00'); }, d);
 await p.evaluate(()=>{ window.__confirms=[]; window.__answer=true; window.confirm=m=>{ window.__confirms.push(m); return window.__answer; }; window.__alerts=[]; window.alert=m=>window.__alerts.push(m); window.__files=[]; URL.createObjectURL=b=>{ window.__files.push(b); return 'blob:x'; }; HTMLAnchorElement.prototype.click=function(){}; localStorage.setItem('tibard_cutlog_token','tok'); });
 // Mon 1 Dec: the Sage sheet is pasted
 await setDay('2026-12-01');
 await p.evaluate(sheet=>{ document.getElementById('fabTA').value=sheet; fabLoadStockPaste(); }, sheet);
 const count=async(code,m)=>{ await p.evaluate(([code,m])=>{ stAdhoc(code); }, [code,m]); await p.waitForTimeout(500);
   await p.evaluate(([code,m])=>{ smShowTab('cut'); cutSec='stock'; cutRender(); const k=stPending().find(x=>x.code===code).k; const inp=document.querySelector('[data-stm="'+k+'"]'); if(inp) inp.value=m; stCount(k); }, [code,m]); await p.waitForTimeout(600); };
 // same day: no question asked
 await count('PC14001', 70);
 const t1=await p.evaluate(()=>({asked:window.__confirms.filter(m=>/not today/.test(m)).length, counts:stCounts().map(e=>e.code+':'+e.diff+':'+!!e.sageStale)}));
 console.log('same-day count ->', JSON.stringify(t1));
 // Wed 3 Dec: the paste is two days old - asked, declined, nothing saved; asked, accepted, marked
 await setDay('2026-12-03');
 await p.evaluate(()=>{ window.__answer=false; });
 await count('CO5003DEN', 35);
 const t2=await p.evaluate(()=>({asked:window.__confirms.filter(m=>/not today/.test(m)).length, counts:stCounts().length, q:window.__confirms.slice(-1)[0]}));
 console.log('stale, declined ->', JSON.stringify(t2));
 await p.evaluate(()=>{ window.__answer=true; });
 await count('CO5003DEN', 35);
 const t3=await p.evaluate(()=>{ smShowTab('cut'); cutSec='stock'; cutRender(); const e=stCounts().find(e=>e.code==='CO5003DEN'); return {diff:e.diff, stale:!!e.sageStale, sageAt:e.expected.sageAt, tag:/old Sage figure/.test(document.getElementById('cutBody').innerHTML)}; });
 console.log('stale, accepted ->', JSON.stringify(t3));
 // a cutting file for the denim goes to Sage on 3 Dec, after the paste; the PM ticks both counts and exports
 await p.evaluate(()=>{ document.getElementById('woRef').value='S-DEN'; document.getElementById('woStart').value='2026-12-01'; document.getElementById('woDue').value='2026-12-03'; document.getElementById('woTA').value='OHAPP061203DEN\t12'; saveWO(); completeWholeWO(WOs.findIndex(w=>w.ref==='S-DEN'));
   const c=completedWOs.find(x=>x.ref==='S-DEN'); c.fabric.code='CO5003DEN'; c.fabric.std=8.4; c.fabric.actual=null; fabTicked=[]; fabTick(completedWOs.indexOf(c), true); exportFabricWriteOff(); });
 for(const code of ['PC14001','CO5003DEN']){ await p.evaluate(c=>{ stPmOk(stCounts().find(e=>e.code===c).k, true); }, code); await p.waitForTimeout(600); }
 await p.evaluate(()=>{ window.__alerts=[]; window.__files=[]; stExport('WriteOff'); }); await p.waitForTimeout(700);
 const t4=await p.evaluate(async()=>{ const f=window.__files[0]; const txt=f?await f.text():''; return {exported:completedWOs.find(x=>x.ref==='S-DEN').fabricExportFile, moved:stMovedSince('CO5003DEN','2026-12-01'), stop:window.__alerts.find(m=>/STOP/.test(m))||'', csv:txt.split('\r\n').filter(Boolean), open:stOpenCounts().map(e=>e.code), closed:stCounts().filter(e=>e.closedAt).map(e=>e.code)}; });
 console.log('export ->', JSON.stringify(t4));
 const ok = t1.asked===0 && t1.counts.join()==='PC14001:-10:false'
   && t2.asked===1 && t2.counts===1 && /not today/.test(t2.q)
   && t3.stale===true && t3.sageAt==='2026-12-01' && t3.tag===true
   && t4.exported && t4.moved.metres===8.4 && /CO5003DEN: 8.4 m went to Sage/.test(t4.stop)
   && t4.csv.length===2 && /^PC14001,HOME,,10,Stock Take/.test(t4.csv[1]) && t4.open.join()==='CO5003DEN' && t4.closed.join()==='PC14001';
 console.log(ok?'PASS':'FAIL'); console.log('errors:', errs.length?errs.join('\n'):'none');
 await b.close(); process.exit(ok&&!errs.length?0:1);
})();
