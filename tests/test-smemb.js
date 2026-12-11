// Embroidery-only special makes (11 Dec 2026). A special make whose code is a
// plain stock garment with the customer's logo on is ticked "Embroidery only"
// on the special makes tab: it is raised without a print template or a
// marker, comes out embroidery-only with the stock code inside it as the pick,
// and the sales order comes through as for any special make.
const { chromium } = require('playwright');
const T=a=>a.join('\t');
const buf=T(['AP300503','BLACK BIB APRON','40','120','0','30','90','160','300']);
const paste=[
 T(['TIB-1','TIBARD','0000862331','1','XYAP300503LOGO','BLACK BIB APRON XY LOGO','6','2026-12-20','XY LTD','WORKS ORDER','Tibard','PO 1','XY LTD']),
 T(['TIB-2','TIBARD','0000862332','1','XYAP300503TXT','BLACK BIB APRON XY TEXT','4','2026-12-20','XY LTD','WORKS ORDER','Tibard','PO 2','XY LTD']),
 T(['TIB-3','TIBARD','0000862333','1','CT01964601','CHEF TROUSERS BLACK 32R','20','2026-11-30','KLONDYKE','WORKS ORDER','Tibard','','KLONDYKE']),
].join('\n');
const URL='file://'+require('path').join(__dirname,'..','index.html')+'?edit';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 await p.route('https://luke5446.github.io/**', r=>r.fulfill({status:404, body:''}));
 await p.goto(URL); await p.waitForTimeout(400);
 await p.evaluate(t=>{ window.confirm=()=>true; window.alert=()=>{}; document.getElementById('pasteTA').value=t; loadPaste(); }, buf);
 await p.click('#tabSpecial'); await p.waitForTimeout(150);
 await p.evaluate(t=>{ document.getElementById('smTA').value=t; smLoadPaste(); }, paste); await p.waitForTimeout(200);
 const s1=await p.evaluate(()=>{
   // the row offers the tick; ticking it fills the pick with the stock code inside the special code
   const row0=document.getElementById('smPendingList').innerHTML;
   smSetEmb(smPending[0].key, true);
   const row1=document.getElementById('smPendingList').innerHTML;
   // no template and no marker: confirm and alert must not be asked for an embroidery-only line
   let asked=0; window.confirm=()=>{ asked++; return false; }; window.alert=()=>{ asked++; };
   smCreate(smPending[0].key);
   const a=WOs.find(w=>w.items[0].code==='XYAP300503LOGO');
   // Create all: one embroidery-only with a typed pick, one plain line that still goes through the checks
   smSetEmb(smPending[0].key, true); smSetPick(smPending[0].key, ' ap300503 ');
   smPending.forEach(o=>smTick(o.key,true)); window.confirm=()=>true;
   smCreateAllShown();
   const c=WOs.find(w=>w.items[0].code==='XYAP300503TXT'), t=WOs.find(w=>w.items[0].code==='CT01964601');
   openWOModal(WOs.indexOf(a)); const meta=document.getElementById('woModalMeta').textContent.replace(/\s+/g,' '); closeWOModal();
   return {tick:/Embroidery only/.test(row0)&&!/EMB only/.test(row0), tag:/EMB only/.test(row1)&&/value="AP300503"/.test(row1), asked, n:WOs.length,
     a:a&&{emb:a.embOnly, dtf:!!a.dtf, pick:a.pickCode, so:a.sm.so, cust:a.sm.custName}, c:c&&{emb:c.embOnly, pick:c.pickCode}, t:t&&{emb:!!t.embOnly},
     meta:/Embroidery only .* pick AP300503 from stock/.test(meta), wh:whPickList().map(l=>l.it.code).sort().join(), cut:WOs.filter(cutInScope).map(w=>w.items[0].code).join()}; });
 const s2=await p.evaluate(()=>{ let html=''; window.open=()=>({document:{open(){},write(h){html+=h;},close(){}}});
   const a=WOs.find(w=>w.items[0].code==='XYAP300503LOGO'); printWOP(a.ref, 'XYAP300503LOGO', 6, a.due, a.sm, {embOnly:true, pickCode:a.pickCode, dtf:false});
   return {band:/EMBROIDERY ONLY/.test(html), pick:/Pick 6 x AP300503 from stock/.test(html), so:/Sales order<\/th><td>862331/.test(html)}; });
 console.log('create ->', JSON.stringify(s1)); console.log('print  ->', JSON.stringify(s2));
 const pass = s1.tick && s1.tag && s1.asked===0 && s1.n===3 && s1.a.emb===true && !s1.a.dtf && s1.a.pick==='AP300503' && s1.a.so==='0000862331' && s1.a.cust==='XY LTD'
   && s1.c.emb===true && s1.c.pick==='AP300503' && !s1.t.emb && s1.meta && s1.wh==='XYAP300503LOGO,XYAP300503TXT' && s1.cut===''
   && s2.band && s2.pick && s2.so;
 console.log(pass?'PASS':'FAIL'); console.log('errors:', errs.length?errs.join('\n'):'none'); await b.close();
})();
