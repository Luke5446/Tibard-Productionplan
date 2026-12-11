// 4 Dec 2026: works orders raised or completed on the other editor PC are taken
// from the published data.json (absorbPublishedWOs), numbers used twice are
// sorted out, and the number sequence never falls below the published high mark.
const { chromium } = require('playwright');
const URL='file://'+require('path').join(__dirname,'..','index.html')+'?edit';
const row=c=>({code:c,desc:c,inStock:5,onSOP:0,onPOP:0,s1m:1,s3m:3,s6m:6,s12m:12,dailyUsage:0.1,available:5,daysOfStock:50,status:'ok',onWOP:0,pipeline:0,wopRec:0,actWop:0,included:false,manAdj:false});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const errs=[], alerts=[];
 const p=await b.newPage(); p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message)); p.on('dialog',async d=>{ alerts.push(d.message()); await d.accept(); });
 await p.goto(URL); await p.waitForTimeout(300);
 await p.evaluate(()=>{ try{ localStorage.clear(); }catch(e){} });
 // This PC: WO-2131 (same on both), WO-2132 raised here for EGO on 3 Dec, WO-2140 raised here (not yet published)
 const r1=await p.evaluate(rows4=>{
   rows=rows4;
   WOs=[{ref:'WO-2131',start:'2026-12-02',due:'2026-12-10',items:[{code:'A1',qty:5}],createdAt:'2026-12-02'},
        {ref:'WO-2132',start:'2026-12-03',due:'2026-12-17',items:[{code:'EGOCICJ01935201',qty:12}],createdAt:'2026-12-03',embOnly:true},
        {ref:'WO-2140',start:'2026-12-03',due:'2026-12-20',items:[{code:'OHCJSMOXFORD4001',qty:4}],createdAt:'2026-12-03'}];
   completedWOs=[]; stateReady=true; woSeq=0;
   const pub={savedAt:'2026-12-04T10:00:00.000Z', woSeq:2163,
     WOs:[{ref:'WO-2131',start:'2026-12-02',due:'2026-12-10',items:[{code:'A1',qty:5}],createdAt:'2026-12-02'},     // same on both
          {ref:'WO-2132',start:'2026-12-01',due:'2026-12-14',items:[{code:'OHAP052031',qty:50}],createdAt:'2026-12-01'},   // the other PC's split took the number
          {ref:'WO-2157',start:'2026-12-03',due:'2026-12-17',items:[{code:'EGOCICJ01935201',qty:12}],createdAt:'2026-12-03',embOnly:true,recoveredFrom:'WO-2132'}, // the EGO one, renumbered in the repo
          {ref:'WO-2140',start:'2026-12-03',due:'2026-12-21',items:[{code:'A1',qty:7}],createdAt:'2026-12-03'},   // a different WO-2140 raised on the other PC
          {ref:'WO-2150',start:'2026-12-03',due:'2026-12-14',items:[{code:'OHCJSMOXFORD4001',qty:9}],createdAt:'2026-12-03'},   // raised on the other PC
          {ref:'WO-1900',start:'2026-11-01',due:'2026-11-14',items:[{code:'A1',qty:1}],createdAt:'2026-11-01'},   // old: removed here on purpose (base set below)
          {ref:'WO-1901',start:'2026-11-01',due:'2026-11-14',items:[{code:'A1',qty:2}],createdAt:'2026-11-01',recoveredAt:'2026-12-04'}],   // old, but put back into the repo since the base: taken
     completedWOs:[{ref:'WO-2131',code:'A1',desc:'A1',qty:5,start:'2026-12-02',due:'2026-12-10',completed:'2026-12-04',createdAt:'2026-12-02'}]};  // completed on the other PC
   pubBaseNote('2026-12-03T13:00:00.000Z');
   const r=absorbPublishedWOs(pub);
   const nxt=nextWORef();
   return {r, refs:WOs.map(w=>w.ref+':'+w.items.map(i=>i.code+'x'+i.qty).join(',')), completed:completedWOs.map(c=>c.ref+':'+c.code), woSeq, nxt, base:pubBaseAt()};
 }, ['OHAP052031','EGOCICJ01935201','OHCJSMOXFORD4001','A1'].map(row));
 console.log('merge            ->', JSON.stringify(r1));
 // run again with nothing new published: nothing changes, no alert
 const r2=await p.evaluate(()=>{ const r=absorbPublishedWOs({savedAt:'2026-12-04T10:00:00.000Z',WOs:[],completedWOs:[]}); return {r, n:WOs.length}; });
 console.log('again            ->', JSON.stringify(r2));
 // the sequence and the uid survive a save and reload of the browser state
 await p.evaluate(()=>{ saveState(); });
 const r3=await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('tibard_production')); const w=stampWO({ref:nextWORef(),items:[]}); return {woSeq:s.woSeq, uid:!!w.uid, newRef:w.ref}; });
 console.log('saved            ->', JSON.stringify(r3));
 await p.close();
 const refs=r1.refs.join('|');
 const pass = r1.r.renumbered.length===2 && /WO-2132 → WO-2157/.test(r1.r.renumbered[0]) && /WO-2140 → WO-2164/.test(r1.r.renumbered[1])
   && r1.r.added.length===4 && r1.r.completed.length===1
   && refs.includes('WO-2157:EGOCICJ01935201x12') && refs.includes('WO-2164:OHCJSMOXFORD4001x4') && refs.includes('WO-2132:OHAP052031x50') && refs.includes('WO-2140:A1x7') && refs.includes('WO-2150:')
   && !refs.includes('WO-2131') && !refs.includes('WO-1900') && refs.includes('WO-1901:A1x2') && r1.completed.join()==='WO-2131:A1'
   && r1.woSeq===2165 && r1.nxt==='WO-2165' && r1.base==='2026-12-04T10:00:00.000Z'
   && r2.r===null && r2.n===6 && r3.woSeq===2165 && r3.uid && r3.newRef==='WO-2166' && alerts.length===1 && /Taken from the planner published/.test(alerts[0]);
 console.log('alert:', alerts.length, (alerts[0]||'').slice(0,400).replace(/\n/g,' / '));
 console.log(pass?'PASS':'FAIL'); console.log('errors:', errs.length?errs.join('\n'):'none'); await b.close();
})();
