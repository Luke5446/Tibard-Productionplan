// A product code renamed after its record and works orders existed (CODE_RENAMES: CT0001 -> CT0001S,
// 17 Dec 2026). A browser copy saved under the old code must come back under the new one: the style
// record, its size chart, its standard cost, the works order history, and the retired BULK trim code.
const { chromium } = require('playwright');
const path = require('path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 const url='file://'+path.join(__dirname,'..','index.html')+'?edit';
 await p.goto(url); await p.waitForTimeout(300);
 await p.evaluate(()=>{
   const st={savedAt:'2026-12-01T10:00:00.000Z', rows:[], WOs:[{ref:'WO-9001',code:'CT0001',qty:5,due:'2026-12-20'}],
     completedWOs:[{ref:'S-TIB870132-Pt1',code:'CT0001',qty:275,completed:'2026-09-30'}],
     smMade:[{key:'TIB-1',ref:'S-TIB870132-Pt1',code:'CT0001',qty:275}],
     styleEdits:{'CT0001':{code:'CT0001',name:'Chef trousers — Clean Linen',chart:'CT0001-MEAS',fabrics:[],
       trims:[['','BLACK ELASTICATED/DRAWSTRING CHEFS TROUSERS SZ SML (26-28)','1','BULKCT3082SS03',3.45048],['','THREAD','4','CMP-THR-EP80-09700-03',0.00071]],
       mfg:['Double turn hem'],fin:['Check'],oneSize:true,sr:'SR0003',customer:'Clean Linen',editedAt:'2026-09-15',importedAt:'2026-09-11'}},
     chartEdits:{'CT0001-MEAS':[['Inside leg length in cm','74']]}, chartColEdits:{'CT0001-MEAS':['Measurement','Value']},
     stdCosts:{costs:{'CT0001':11.3775,'CT3082SS03':3.4251},pastedAt:'2026-12-01'}};
   localStorage.setItem('tibard_production', JSON.stringify(st));
 });
 await p.goto(url); await p.waitForTimeout(500);
 const r=await p.evaluate(()=>({
   oldKey:!!styleEdits['CT0001'], newKey:!!styleEdits['CT0001S'], code:styleEdits['CT0001S']&&styleEdits['CT0001S'].code,
   chart:styleEdits['CT0001S']&&styleEdits['CT0001S'].chart, trim:styleEdits['CT0001S']&&styleEdits['CT0001S'].trims[0][3],
   chartRows:(chartEdits['CT0001S-MEAS']||[]).length, oldChart:!!chartEdits['CT0001-MEAS'], chartCols:chartColEdits['CT0001S-MEAS'],
   std:stdCostFor('CT0001S'), oldStd:stdCostFor('CT0001'),
   wo:WOs.map(w=>w.code).join(','), done:completedWOs.map(w=>w.code).join(','), made:smMade.map(w=>w.code).join(','),
   printable:smPrintable('CT0001S'), resolves:!!styleForCode('CT0001S')}));
 console.log('renamed state:', JSON.stringify(r));
 const ok=!r.oldKey&&r.newKey&&r.code==='CT0001S'&&r.chart==='CT0001S-MEAS'&&r.trim==='CT3082SS03'&&r.chartRows===1&&!r.oldChart
   &&r.std===11.3775&&r.oldStd===null&&r.wo==='CT0001S'&&r.done==='CT0001S'&&r.made==='CT0001S'&&r.printable&&r.resolves;
 console.log(ok?'PASS':'FAIL', 'errors:', errs.length?errs.join(' | '):'none');
 await b.close(); process.exit(ok&&!errs.length?0:1);
})();
