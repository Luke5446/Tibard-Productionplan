// Raising a special make with no print template: the pending list tags the
// line, the raise asks first (and nothing moves when the answer is no), a DTF
// code is never asked, and the manual Add works order form asks the same.
const { chromium } = require('playwright');
const T=a=>a.join('\t');
const paste=[
 T(['OH-1','OLIVER HARVEY','0000118341','1','OHAPB0003','OLIVE BIB APRON + DEARIE LOGO','39','2026-12-18','Oliver Harvey Proforma','WORKS ORDER','Oliver Harvey']),
 T(['OH-2','OLIVER HARVEY','0000114816','3','OHCJSCUMBRIA3603','CUMBRIA CHEF JACKET 36','6','2026-12-11','MALDON SALT','WORKS ORDER','Oliver Harvey']),
 T(['TIB-1','TIBARD','0000862331','1','TRGAP300503SHARP','DTF APRON','10','2026-12-11','SHARP SOLUTIONS','WORKS ORDER','Tibard']),
].join('\n');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 await p.goto('file://'+require('path').join(__dirname,'..','index.html')+'?edit'); await p.waitForTimeout(400);
 await p.click('#tabSpecial'); await p.waitForTimeout(150);
 await p.evaluate(t=>{document.getElementById('smTA').value=t; smLoadPaste();},paste); await p.waitForTimeout(200);
 const tags=await p.evaluate(()=>[...document.querySelectorAll('#smPendingList .sm-tbl tbody tr')].filter(tr=>tr.querySelector('strong')).map(tr=>
   tr.querySelector('strong').textContent+':'+[...tr.querySelectorAll('.sm-tag.ok,.sm-tag.warn')].map(e=>e.textContent).join('/')));
 const tagsOk=tags.sort().join('|')==='OHAPB0003:no print template|OHCJSCUMBRIA3603:prints|TRGAP300503SHARP:';
 console.log('tags   ->', tags.join(' | '), tagsOk?'PASS':'FAIL');
 const no=await p.evaluate(()=>{ let q=[]; window.confirm=m=>{q.push(m);return false;}; smCreate('OH-1'); return {asked:q, pend:smPending.length, wos:WOs.length}; });
 const noOk=no.asked.length===1 && /OHAPB0003/.test(no.asked[0]) && no.pend===3 && no.wos===0;
 console.log('no     ->', JSON.stringify(no).slice(0,160), noOk?'PASS':'FAIL');
 const yes=await p.evaluate(()=>{ let q=[]; window.confirm=m=>{q.push(m);return true;}; smCreate('OH-1'); smCreate('OH-2'); smCreate('TIB-1');
   return {asked:q.length, wos:WOs.map(w=>w.ref+' '+w.items[0].code)}; });
 const yesOk=yes.asked===1 && yes.wos.length===3;
 console.log('yes    ->', JSON.stringify(yes), yesOk?'PASS':'FAIL');
 // bulk: both a template-less and a templated line ticked - one combined ask after the usual one, and both raised
 await p.evaluate(t=>{document.getElementById('smTA').value=t.replace(/OH-1/,'OH-9').replace(/OH-2/,'OH-8').replace(/0000118341/,'0000118399').replace(/0000114816/,'0000114899'); smLoadPaste();},paste); await p.waitForTimeout(200);
 const bulk=await p.evaluate(()=>{ let q=[]; window.confirm=m=>{q.push(m);return true;}; smTick('OH-9',true); smTick('OH-8',true); smCreateAllShown();
   return {asked:q.map(m=>m.replace(/\n+/g,' ').slice(0,60)), wos:WOs.length, pend:smPending.length}; });
 const bulkOk=bulk.asked.length===2 && /OHAPB0003/.test(bulk.asked[1]) && bulk.wos===5;
 console.log('bulk   ->', JSON.stringify(bulk), bulkOk?'PASS':'FAIL');
 // manual form
 await p.click('#tabBuffer'); await p.waitForTimeout(100);
 const man=await p.evaluate(()=>{ let q=[]; window.confirm=m=>{q.push(m);return false;}; window.alert=()=>{};
   showWOForm(); document.getElementById('woRef').value='S-TEST1'; document.getElementById('woDue').value='2026-12-18';
   document.getElementById('woTA').value='OHAPB0003\t5'; saveWO(); const a=WOs.length;
   window.confirm=()=>true; saveWO(); return {asked:q.length, before:a, after:WOs.length}; });
 const manOk=man.asked===1 && man.before===5 && man.after===6;
 console.log('manual ->', JSON.stringify(man), manOk?'PASS':'FAIL');
 console.log(tagsOk&&noOk&&yesOk&&bulkOk&&manOk?'PASS':'FAIL');
 console.log('errors:', errs.length?errs.join('\n'):'none');
 await b.close();
})();
