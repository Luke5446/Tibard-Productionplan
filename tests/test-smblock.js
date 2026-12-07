// Order 118245 (7 Dec 2026): two navy Oxfords (lines 2 and 6) each with
// their own chest logo, name and sleeve logo; then the white jackets' block
// (stock held, not on the sheet) opened by "Solina Logo - Left Chest" at
// line 11 with the batch quantity 5 - which is also 2+3, the navy block.
//   - a group under garments that each carry their own logo lines is the
//     top of the block below, not a bottom group for the block above
//   - over garments the sheet does not show it stays shared with no works
//     order here to print it on
//   - the navy works orders carry only their own three lines each
//   - order 116105's shape (names only under each garment) is unchanged:
//     its bottom group still covers the block above (test-emb.js)
const { chromium } = require('playwright');
const T=(a)=>a.join('\t');
const NOTE='NOTE - charge or logo line';
const L=(key,seq,code,desc,qty,cat,forLine)=>T([key,'OLIVER HARVEY','0000118245',String(seq),code,desc,String(qty),'2026-12-08','Essential Cuisine Ltd',cat,cat==='WORKS ORDER'?'Oliver Harvey':'','EMB: Dunk & Robin','Essential Cuisine Ltd',forLine||'']);
const sheet=[
 L('OH-32739703',2,'OHCJSMOXFORD4015','NAVY S/S OXFORD DETACH BUTTON POLY/COTTON CHEF JACKET SZ 40"',2,'WORKS ORDER'),
 L('OH-32739598',3,'LOGOAPPLICATION','Essential Cuisine Logo - Left Chest as Worn in White',2,NOTE,'OH-32739703'),
 L('OH-32739600',4,'LOGOAPPLICATION','2 - 40" - Dunk Parsonage - Underneath Logo in White - Block New Font - Left Chest',2,NOTE,'OH-32739703'),
 L('OH-32739602',5,'LOGOAPPLICATION','Solina Logo - Right Sleeve as Worn in Orange',2,NOTE,'OH-32739703'),
 L('OH-32739604',6,'OHCJSMOXFORD4215','NAVY S/S OXFORD DETACH BUTTON POLY/COTTON CHEF JACKET SZ 42"',3,'WORKS ORDER'),
 L('OH-32739606',7,'LOGOAPPLICATION','Essential Cuisine Logo - Left Chest as Worn in White',3,NOTE,'OH-32739604'),
 L('OH-32739608',8,'LOGOAPPLICATION','3 - 42" - Robin Dudley - Underneath Logo in White - Block New Font - Left Chest',3,NOTE,'OH-32739604'),
 L('OH-32739610',9,'LOGOAPPLICATION','Solina Logo - Right Sleeve as Worn in Orange',3,NOTE,'OH-32739604'),
 L('OH-32739621',11,'LOGOAPPLICATION','Solina Logo - Left Chest as worn in Orange',5,NOTE,'OH-32739604'),
 L('OH-32739615',13,'LOGOAPPLICATION','Dunk Parsonage - Underneath Logo Left Chest in Same Blue - Block New Font Style',2,NOTE,'OH-32739613'),
 L('OH-32739619',15,'LOGOAPPLICATION','Robin Dudley - Underneath Logo Left Chest in Same Blue - Block New Font Style',3,NOTE,'OH-32739617'),
 L('OH-32739623',16,'LOGOAPPLICATION','Essential Cuisine Blue Logo - Right Sleeve as Worn (1st)',5,NOTE,'OH-32739617'),
 L('OH-32739625',17,'LOGOAPPLICATION','Zafron Foods Logo - Right Sleeve as Worn (2nd)',5,NOTE,'OH-32739617'),
 L('OH-32739627',18,'LOGOAPPLICATION','Oscar Logo in Black - (3rd)',5,NOTE,'OH-32739617'),
 L('OH-32739629',19,'LOGOAPPLICATION','Rich Sauces New Logo (Without Roundel) - In Blue (4th)',5,NOTE,'OH-32739617'),
 L('OH-32739639',21,'LOGOAPPLICATION','Rich Sauces New Logo (Without Roundel) - In Blue - Left Chest as Worn',3,NOTE,'OH-32739617'),
 L('OH-32739633',23,'LOGOAPPLICATION','Dunk Parsonage - Underneath Logo Left Chest in Same Blue - Block New Font Style',2,NOTE,'OH-32739631'),
 L('OH-32739637',25,'LOGOAPPLICATION','Robin Dudley - Underneath Logo Left Chest in Same Blue - Block New Font Style',1,NOTE,'OH-32739635'),
 L('OH-32739641',26,'LOGOAPPLICATION','Solina Logo - Right Sleeve as Worn in Orange',3,NOTE,'OH-32739635'),
 L('OH-32739644',27,'LOGOORIGINATION','New Oscar Logo - One Off Origination Charge - Approved 25.11.26',1,NOTE,'OH-32739635'),
].join('\n');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 await p.goto('file://'+require('path').join(__dirname,'..','index.html')+'?edit'); await p.waitForTimeout(400);
 await p.evaluate(()=>{ window.now=()=>new Date('2026-12-07T10:00:00'); window.confirm=()=>true; window.alert=()=>{}; smShowTab('special'); });
 const r1=await p.evaluate(t=>{ document.getElementById('smTA').value=t; smLoadPaste(); return document.getElementById('smResult').textContent.replace(/\s+/g,' ').trim(); }, sheet);
 const n=await p.evaluate(()=>{ const x=(smNotes['OH|0000118245']||[]).find(x=>x.key==='OH-32739621'); return x.shared+'|'+(x.coverKeys||['?']).length+'|'+(smNotes['OH|0000118245']||[]).filter(x=>x.shared&&x.coverKeys&&x.coverKeys.length).length; });
 const logos=await p.evaluate(()=>{ ['OH-32739703','OH-32739604'].forEach(k=>smCreate(k)); const f=r=>{ const w=WOs.find(x=>x.ref===r); return smLogoFor(w.sm, w.items[0].code).map(x=>smNoteQty(x)+'|'+x.desc.slice(0,20)).join(' ; '); }; return {p1:f('S-OH118245-Pt1'), p2:f('S-OH118245-Pt2')}; });
 console.log('paste ->', r1); console.log('shared ->', n); console.log('logos ->', JSON.stringify(logos));
 const pass = /2 lines ready/.test(r1)
   && n==='true|0|0'
   && logos.p1==='2 ×|Essential Cuisine Lo ; 2 ×|2 - 40" - Dunk Parso ; 2 ×|Solina Logo - Right '
   && logos.p2==='3 ×|Essential Cuisine Lo ; 3 ×|3 - 42" - Robin Dudl ; 3 ×|Solina Logo - Right ';
 console.log(pass?'PASS':'FAIL'); console.log('errors:', errs.length?errs.join('\n'):'none'); await b.close();
})();
