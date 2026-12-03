// S-OH118344 (Luke, 3 Dec 2026; the codes here are made up, the real ones have markers now): a special make at a size no marker or
// costing covers never reached the cutting room - with no standard metres
// the line stayed on the Cutting review, and the works order could be
// completed uncut. Now a line with a fabric but no standard goes to the To
// cut list with the metres box empty, the cutter types the metres (no
// comment needed), and a printed works order with any line not marked cut -
// on the To cut list or never on it - cannot be completed. A line split off
// after the parent was cut counts as cut with it.
const { chromium } = require('playwright');
const T=(a)=>a.join('\t');
const buf=[T(['APP300503','BLACK BIB APRON','40','120','0','30','90','160','300']), T(['ZZNOSTD6201L','CHESHIRE JACKET TALL','0','0','0','0','0','0','0']), T(['ZZNOFAB4015','OXFORD JACKET NAVY','0','0','0','0','0','0','0'])].join('\n');
const URL='file://'+require('path').join(__dirname,'..','index.html');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const ctx=await b.newContext(); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 let store=null, sha=0;
 const enc=s=>Buffer.from(s,'utf8').toString('base64'), dec=s=>Buffer.from(s,'base64').toString('utf8');
 await p.route('https://api.github.com/**', async route=>{
   const req=route.request();
   if(req.method()==='GET'){ if(!store) return route.fulfill({status:404, contentType:'application/json', body:'{"message":"Not Found"}'}); return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify({content:enc(store), sha:'sha'+sha})}); }
   if(req.method()==='PUT'){ const body=JSON.parse(req.postData()); if(store && body.sha!=='sha'+sha) return route.fulfill({status:409, contentType:'application/json', body:'{"message":"sha mismatch"}'});
     store=dec(body.content); sha++; return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify({content:{sha:'sha'+sha}, commit:{message:body.message}})}); }
   route.fulfill({status:405, body:''}); });
 await p.route('https://luke5446.github.io/Tibard-Cutlog/**', route=>{ if(!store) return route.fulfill({status:404, body:'not found'}); route.fulfill({status:200, contentType:'application/json', body:store}); });
 const entries=()=>store?JSON.parse(store).entries:[];
 const lines=ref=>entries().filter(e=>e.ref===ref).map(e=>e.k+':'+(e.cutAt?'cut':e.cancelledAt?'withdrawn':'waiting')+':std='+e.std+':m='+e.metres);
 await p.goto(URL+'?edit'); await p.waitForTimeout(400);
 await p.evaluate(t=>{ window.now=()=>new Date('2026-12-03T10:00:00'); window.confirm=()=>true; window.__alerts=[]; window.alert=m=>window.__alerts.push(m); try{ localStorage.setItem('tibard_cutlog_token','tok-editor'); }catch(e){}
   document.getElementById('pasteTA').value=t; loadPaste(); }, buf);
 // raised the way an older works order was (since 3 Dec 2026 saveWO refuses a code with no fabric or metres on file - step 0)
 const mk=(ref,ta,fab)=>p.evaluate(([ref,ta,fab])=>{ var parts=ta.split('\t'); WOs.push(stampWO({ref:ref, start:'2026-12-03', due:'2026-12-11', items:[{code:parts[0], qty:parseInt(parts[1],10)}]})); var w=WOs.find(x=>x.ref===ref); if(fab) w.items[0].fabricCode=fab; w.sm={so:'118344',custName:'Sugar & Lime Ltd',desc:'Cheshire jacket'}; saveState(); }, [ref,ta,fab]);
 const print=ref=>p.evaluate(ref=>markWOPrinted(WOs.findIndex(w=>w.ref===ref)), ref);
 const tryComplete=ref=>p.evaluate(ref=>{ window.__alerts=[]; completeWholeWO(WOs.findIndex(w=>w.ref===ref)); return {alerts:window.__alerts.slice(), live:!!WOs.find(w=>w.ref===ref), done:completedWOs.filter(c=>c.ref===ref).length}; }, ref);
 // 0. raising a works order for a code with no fabric, or no metres, on file is refused and says why; one with usage is raised
 const raise=(ref,ta)=>p.evaluate(([ref,ta])=>{ window.__alerts=[]; document.getElementById('woRef').value=ref; document.getElementById('woStart').value='2026-12-03'; document.getElementById('woDue').value='2026-12-11'; document.getElementById('woTA').value=ta; saveWO(); return {alerts:window.__alerts.slice(), raised:!!WOs.find(w=>w.ref===ref)}; }, [ref,ta]);
 const s0={nofab:await raise('S-X1','ZZNOFAB4015\t6'), ok:await raise('S-X2','APP300503\t6')};
 await p.evaluate(()=>{ WOs.find(w=>w.ref==='S-X2').items[0].fabricCode='PC14001'; });
 // 1. a special make with a fabric but no standard: printed, it goes to the To cut list with no metres
 await mk('S-OH118344-Pt2','ZZNOSTD6201L\t4','PC14001'); await print('S-OH118344-Pt2'); await p.waitForTimeout(800);
 const s1={log:lines('S-OH118344-Pt2'), review:await p.evaluate(()=>cutReviewLines().map(l=>l.wo.ref+':'+l.why))};
 const s2=await p.evaluate(()=>{ smShowTab('cut'); return new Promise(r=>setTimeout(()=>{ var tr=[...document.querySelectorAll('#cutBody .cut-tbl tbody tr')].find(x=>/118344/.test(x.textContent)); r({row:tr?tr.textContent.replace(/\s+/g,' ').trim():'', box:tr?tr.querySelector('input[data-cutm]').placeholder:''}); },500)); });
 // 2. it cannot be completed while on the To cut list
 const s3=await tryComplete('S-OH118344-Pt2');
 // 3. marking it cut with no metres typed is refused; with metres, no comment is needed
 const s4=await p.evaluate(()=>{ window.__alerts=[]; cutMarkWO('S-OH118344-Pt2'); return window.__alerts.slice(); });
 await p.evaluate(()=>{ document.querySelector('input[data-cutm]').value='6.2'; cutMarkWO('S-OH118344-Pt2'); }); await p.waitForTimeout(800);
 const s5={log:lines('S-OH118344-Pt2'), note:entries().find(e=>e.ref==='S-OH118344-Pt2').note, adjusted:!!entries().find(e=>e.ref==='S-OH118344-Pt2').adjustedAt};
 const s6=await tryComplete('S-OH118344-Pt2');
 const s6b=await p.evaluate(()=>{ var c=completedWOs.find(c=>c.ref==='S-OH118344-Pt2'); return c&&c.fabric ? {code:c.fabric.code, actual:c.fabric.actual, std:c.fabric.std} : null; });
 // 4. a printed line with no fabric at all is never on the log: it cannot be completed either, and the card says so
 await mk('S-OH118245-Pt1','ZZNOFAB4015\t6'); await print('S-OH118245-Pt1'); await p.waitForTimeout(800);
 const s7=Object.assign(await tryComplete('S-OH118245-Pt1'), {log:lines('S-OH118245-Pt1'), never:await p.evaluate(()=>cutNeverCut(WOs.find(w=>w.ref==='S-OH118245-Pt1')).join()),
   card:await p.evaluate(()=>{ document.getElementById('woSearch').value='118245'; renderWOCards(); var c=[...document.querySelectorAll('.woc')].find(x=>/118245/.test(x.textContent)); return c?c.textContent.replace(/\s+/g,' '):''; })});
 // 5. a stock works order split after the cut: the child counts as cut with the parent and completes; split before the cut, the child has its own line and is held
 await mk('S-9001','APP300503\t20'); await print('S-9001'); await p.waitForTimeout(800);
 await p.evaluate(()=>cutMarkWO('S-9001')); await p.waitForTimeout(800);
 await p.evaluate(()=>{ window.prompt=()=>'5'; splitWO(WOs.findIndex(w=>w.ref==='S-9001')); }); await p.waitForTimeout(800);
 const child=await p.evaluate(()=>WOs.filter(w=>w.splitFrom==='S-9001').map(w=>w.ref)[0]);
 await print(child); await p.waitForTimeout(2500);   // printed: cut with the parent, no line of its own
 const s8=Object.assign(await tryComplete(child), {child, log:lines(child), held:await p.evaluate(c=>cutNeverCut(WOs.find(w=>w.ref===c)).concat(cutStillToCut(WOs.find(w=>w.ref===c))).join(), child)});
 await mk('S-9002','APP300503\t20'); await print('S-9002'); await p.waitForTimeout(800);
 await p.evaluate(()=>{ window.prompt=()=>'5'; splitWO(WOs.findIndex(w=>w.ref==='S-9002')); }); await p.waitForTimeout(2500);
 const child2=await p.evaluate(()=>WOs.filter(w=>w.splitFrom==='S-9002').map(w=>w.ref)[0]);
 await print(child2); await p.waitForTimeout(2500);   // printed before the cut: a line of its own
 const s9=Object.assign(await tryComplete(child2), {child2, log:lines(child2)});
 console.log(JSON.stringify({s0,s1,s2,s3,s4,s5,s6,s6b,s7,s8,s9},null,1));
 const pass = s0.nofab.alerts.length===1 && /cannot be raised/.test(s0.nofab.alerts[0]) && /ZZNOFAB4015: no fabric on file/.test(s0.nofab.alerts[0]) && !s0.nofab.raised && s0.ok.alerts.length===0 && s0.ok.raised
   && s1.log.join()==='S-OH118344-Pt2|ZZNOSTD6201L|PC14001:waiting:std=null:m=undefined' && s1.review.length===1 && /To cut list with no standard/.test(s1.review[0])
   && /118344/.test(s2.row) && s2.box==='type metres'
   && s3.alerts.length===1 && /To cut list/.test(s3.alerts[0]) && s3.live && s3.done===0
   && s4.length===1 && /type the metres cut/.test(s4[0])
   && s5.log.join()==='S-OH118344-Pt2|ZZNOSTD6201L|PC14001:cut:std=null:m=6.2' && s5.note==='no standard on file: metres as cut' && s5.adjusted
   && s6.alerts.length===0 && !s6.live && s6.done===1 && s6b && s6b.code==='PC14001' && s6b.actual===6.2
   && s7.alerts.length===1 && /has not been marked cut/.test(s7.alerts[0]) && s7.live && s7.log.length===0 && s7.never==='ZZNOFAB4015' && /Not on the cutting list - see Stock take review/.test(s7.card)
   && s8.alerts.length===0 && s8.done===1 && s8.held===''
   && s9.alerts.length===1 && /To cut list/.test(s9.alerts[0]) && s9.log.length===1;
 console.log(pass?'PASS':'FAIL'); console.log('errors:', errs.length?errs.join('\n'):'none'); await b.close();
})();
