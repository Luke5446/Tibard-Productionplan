// Bulk (untissued) stock on the BULK codes, 14 Dec 2026: the buffer sheet's
// column S (StockBulk) is taken out of In stock, shown as "bulk N" under it,
// and a Clockwork code's WOP REC is the finishing it needs, capped at the
// bulk on the shelf. The Finishing only tick is on by default in Create WOs.
const { chromium } = require('playwright');
const T=(a)=>a.join('\t');
// A..I the nine old columns, J cat, K mfr, L acct, M name, N clockwork, O lead, P min, Q home, R other, S bulk, T OH
const row=(code,inStock,onSOP,s6m,cw,bulk)=>T([code,'DESC '+code,String(inStock),String(onSOP),'0','0','0',String(s6m),'0','Aprons','','CLO003','Clockwork',cw,'0','0',String(inStock-bulk),'0',String(bulk),'0']);
const buf=[
 row('OHAP300515',1000,900,600,'Y',800),   // 200 tissued, 900 on SOP: short, 800 bulk to finish
 row('OHAP300583',500,10,60,'Y',490),      // 10 tissued, 10 on SOP, slow seller
 row('OHAP3005248',960,0,0,'Y',960),       // no sales: nothing recommended
 row('CJ0193MM01',300,50,600,'N',0),       // Tibard code, no bulk: unchanged
 T(['OLDSHEET01','OLD NINE COLUMN PASTE','40','10','0','30','90','160','300']),
].join('\n');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 await p.goto('file://'+require('path').join(__dirname,'..','index.html')+'?edit'); await p.waitForTimeout(400);
 await p.evaluate(()=>{ window.now=()=>new Date('2026-12-14T10:00:00'); window.confirm=()=>true; window.alert=()=>{}; containers=[]; });
 await p.evaluate(t=>{ document.getElementById('pasteTA').value=t; loadPaste(); }, buf);
 const r=await p.evaluate(()=>{ document.getElementById('sfilt').value=''; renderTable();
   const f=rows.map(r=>[r.code,r.inStock,r.bulkStock||0,r.available,r.status,r.wopRec].join(':')).join(' ');
   const td=code=>{ const tr=document.querySelector('#row-'+sid(code)); return tr.children[3].textContent.replace(/\s+/g,' ').trim(); };
   const out={f, cell515:td('OHAP300515'), cellCJ:td('CJ0193MM01'), weeks:bufWeeks};
   // runway pop-out names the bulk
   openRWModal('OHAP300515'); out.runway=/Bulk \(untissued\): <strong>800/.test(document.getElementById('rwContent').innerHTML);
   // Create WOs: finishing tick offered and on by default for the Clockwork code
   toggleIncl('OHAP300515',true); showCreateWO();
   out.finShown=document.getElementById('createFinWrap').style.display; out.finChecked=document.getElementById('createFinishing').checked;
   document.getElementById('createStart').value='2026-12-14'; document.getElementById('createDue').value='2026-12-18'; doCreateWOs();
   out.wo=WOs.map(w=>w.items.map(i=>i.code+'x'+i.qty).join()+(w.finishing?' FIN':'')).join(' ');
   return out; });
 console.log(JSON.stringify(r,null,1));
 const days=r.weeks*7;
 // OHAP300515: tissued 200, SOP 900 -> available -700; daily 600/182.5=3.29; need = 3.29*days + 700, capped at 800
 const w515=rows515(r.weeks);
 function rows515(wk){ const daily=600/182.5; const need=daily*wk*7-(-700); return Math.min(Math.ceil(need),800); }
 const pass = r.f.split(' ')[0]===`OHAP300515:200:800:-700:critical:${w515}`
   && r.f.split(' ')[1].startsWith('OHAP300583:10:490:0:')
   && r.f.split(' ')[2]==='OHAP3005248:0:960:0:healthy:0'
   && r.f.split(' ')[3].startsWith('CJ0193MM01:300:0:250:')
   && r.f.split(' ')[4].startsWith('OLDSHEET01:40:0:30:')
   && r.cell515==='200📦 bulk 800' && r.cellCJ==='300'
   && r.runway===true && r.finShown==='flex' && r.finChecked===true
   && r.wo===`OHAP300515x${w515} FIN`;
 console.log(pass?'PASS':'FAIL'); console.log('errors:', errs.length?errs.join('\n'):'none'); await b.close();
})();
