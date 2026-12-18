// Alterations (Alts) works orders (18 Dec 2026). CT0001S is CT3082SS03 cut
// down to a short leg: the line is ticked Alterations on the special makes
// tab (or the Add works order form), the base garment on the trims list is
// the pick, no marker is asked for, the full works order prints with an
// ALTERATION banner, the warehouse picks it and hands it to production, the
// PM completes it from the card, and the warehouse books it in with the two
// Sage files (base written off, altered code added). Never the embroidery
// room's, never the cutting room's.
const { chromium } = require('playwright');
const T=a=>a.join('\t');
const buf=[T(['CT3082SS03','BLACK CHEFS ELASTICATED DRAWSTRING TROUSERS SZ SML','400','391','0','60','180','360','700']), T(['APP300503','BLACK BIB APRON','40','120','0','30','90','160','300'])].join('\n');
const paste=[
 T(['TIB-1','TIBARD','0000877001','1','CT0001S','BLACK CHEFS TROUSERS SZ SMALL SHORT','44','2027-01-22','CLEAN LINEN','WORKS ORDER','Tibard','PO104025','Clean Linen Services Ltd']),
 T(['TIB-2','TIBARD','0000877001','2','CT0001M','BLACK CHEFS TROUSERS SZ MEDIUM SHORT','20','2027-01-22','CLEAN LINEN','WORKS ORDER','Tibard','PO104025','Clean Linen Services Ltd']),
].join('\n');
const URL='file://'+require('path').join(__dirname,'..','index.html');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
 const ctx=await b.newContext(); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
 const files={}, shas={};
 const enc=s=>Buffer.from(s,'utf8').toString('base64'), dec=s=>Buffer.from(s,'base64').toString('utf8');
 await p.route('https://api.github.com/repos/Luke5446/Tibard-Cutlog/contents/**', async route=>{ const req=route.request(); const file=req.url().split('/contents/')[1].split('?')[0];
   if(req.method()==='GET'){ if(!files[file]) return route.fulfill({status:404, contentType:'application/json', body:'{"message":"Not Found"}'}); return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify({content:enc(files[file]), sha:'sha'+(shas[file]||0)})}); }
   if(req.method()==='PUT'){ const body=JSON.parse(req.postData()); if(files[file] && body.sha!=='sha'+(shas[file]||0)) return route.fulfill({status:409, body:'{}'}); files[file]=dec(body.content); shas[file]=(shas[file]||0)+1; return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify({content:{sha:'sha'+shas[file]}})}); }
   route.fulfill({status:405, body:''}); });
 await p.route('https://luke5446.github.io/**', route=>{ const u=route.request().url(); if(u.indexOf('/Tibard-Cutlog/')>=0){ const file=u.split('/Tibard-Cutlog/')[1].split('?')[0]; if(files[file]) return route.fulfill({status:200, contentType:'application/json', body:files[file]}); } route.fulfill({status:404, body:''}); });
 const entries=f=>files[f]?JSON.parse(files[f]).entries:[];
 const open=async(q, token)=>{ await p.goto(URL+q); await p.waitForTimeout(400); await p.evaluate(tok=>{ window.now=()=>new Date('2026-12-18T10:00:00'); window.confirm=()=>true; window.__alerts=[]; window.alert=m=>window.__alerts.push(m); try{ if(tok) localStorage.setItem('tibard_cutlog_token',tok); else localStorage.removeItem('tibard_cutlog_token'); }catch(e){} }, token); };

 await open('?edit','tok-editor');
 // the CT0001S template: no fabric, the base trousers on the trims list, the alteration in the manufacturing lines
 await p.evaluate(t=>{ document.getElementById('pasteTA').value=t; loadPaste();
   styleEdits['CT0001S']={code:'CT0001S', name:'Chef trousers - Clean Linen', desc:'BLACK CHEFS TROUSERS SZ SML CUT DOWN TO 29" SHORT LEG', lectra:'', variant:'', chart:'', fabrics:[], trims:[['','BLACK CHEFS TROUSERS SZ SML','1','CT3082SS03',3.45],['','BLACK THREAD','4','CMP-THR-EP80-09700-03',0.0007]], mfg:['CUTTING ROOM - cut down leg length by 4.5cm','Re-hem'], fin:['Fold and bag'], machMins:null, finMins:null, cutBatch:1, cutMins:0};
   saveState(); }, buf);
 await p.click('#tabSpecial'); await p.waitForTimeout(150);
 await p.evaluate(t=>{ document.getElementById('smTA').value=t; smLoadPaste(); }, paste); await p.waitForTimeout(200);
 // 1. the special makes tab: the Alts tick under the line, the pick from the trims list, raised with no marker asked for
 const s1=await p.evaluate(()=>{
   const row0=document.getElementById('smPendingList').innerHTML;
   smSetEmb(smPending[0].key, true); smSetAlt(smPending[0].key, true);   // Alts after Embroidery: one or the other
   const o=smPending[0], row1=document.getElementById('smPendingList').innerHTML;
   let asked=0; window.confirm=()=>{ asked++; return false; }; window.alert=()=>{ asked++; };
   smCreate(smPending[0].key);
   window.confirm=()=>true; window.alert=m=>window.__alerts.push(m);
   const a=WOs.find(w=>w.items[0].code==='CT0001S');
   // the second size through the Add works order form, the pick typed
   document.getElementById('woRef').value='A-CT1'; document.getElementById('woDue').value='2027-01-20'; document.getElementById('woTA').value='CT0001M\t20';
   document.getElementById('woAltOnly').checked=true; document.getElementById('woPickCode').value='ct3082sm03'; saveWO();
   const m=WOs.find(w=>w.ref==='A-CT1');
   const card=[...document.querySelectorAll('.woc')].find(c=>/CT0001S/.test(c.textContent));
   return {tick:/Alterations \(Alts\)/.test(row0), tag:/>ALT</.test(row1), emb:!!o.embOnly, alt:!!o.alt, pick:o.pickCode, asked, n:WOs.length,
     a:a&&{alt:!!a.alt, emb:!!a.embOnly, pick:a.pickCode, so:a.sm.so, cust:a.sm.custName, scope:cutInScope(Object.assign({printed:true}, a))},
     m:m&&{alt:!!m.alt, emb:!!m.embOnly, pick:m.pickCode}, tickReset:!document.getElementById('woAltOnly').checked,
     badge:!!(card&&card.querySelector('.woc-alt')), complete:!!(card&&/Complete whole WO/.test(card.textContent)), note:/warehouse picks CT3082SS03, production alters/.test(card?card.textContent:''), base:altBaseFor('CT0001S')+'|'+altBaseFor('CT0001M')}; });
 // 2. the print: full works order, ALTERATION banner on page one, manufacturing page still there
 const s2=await p.evaluate(()=>{ let html=''; window.open=()=>({document:{open(){},write(h){html+=h;},close(){}}}); const i=WOs.findIndex(w=>w.items[0].code==='CT0001S'); printWOPTracked(i, 'CT0001S', 44, true);
   const w=WOs[i]; openWOModal(i); const meta=document.getElementById('woModalMeta').textContent.replace(/\s+/g,' '); closeWOModal();
   return {pages:(html.match(/<div class="page">/g)||[]).length, banner:/ALTERATION.*pick 44 x CT3082SS03 from stock and hand to production/.test(html), mfg:/MANUFACTURING &amp; TIMES/.test(html) && /cut down leg length/.test(html), printed:!!w.printed, meta:/Alteration .* picks CT3082SS03 .* hands it to production/.test(meta), completeBtn:document.getElementById('woModalCompleteAll').style.display!=='none'}; });
 // 3. the warehouse: on the pick list with the ALT tag, never on the embroidery queue; picked
 const s3=await p.evaluate(()=>{ smShowTab('wh'); return new Promise(r=>setTimeout(()=>r({rows:[...document.querySelectorAll('#whPickBody tr')].map(tr=>tr.textContent.replace(/\s+/g,' ').trim()), hdr:document.querySelector('#whPickBodyWrap').previousElementSibling.textContent.replace(/\s+/g,' ').trim(), emb:embQueue().length, badge:document.getElementById('whTabCount').textContent}),900)); });
 await p.evaluate(()=>{ const tr=[...document.querySelectorAll('#whPickBody tr')].find(t=>/CT0001S/.test(t.textContent)); tr.querySelector('button[onclick^="whMarkPicked"]').click(); }); await p.waitForTimeout(900);
 const picked=entries('warehouse.json').filter(e=>e.kind==='pick').map(e=>e.k+':'+e.pickCode+':'+e.qty+':'+(e.alt?'alt':'emb'));
 const s4=await p.evaluate(()=>({emb:embQueue().length, embTab:(()=>{ smShowTab('emb'); return [...document.querySelectorAll('#embQueueTbl tbody tr')].filter(t=>/CT0001/.test(t.textContent)).length; })(), pick:document.querySelectorAll('#whPickBody tr').length}));
 // 4. production completes it from the card; it goes to EMB / alterations to book in, not Production to book in
 await p.evaluate(()=>{ smShowTab('wh'); const i=WOs.findIndex(w=>w.items[0].code==='CT0001S'); completeWholeWO(i); whRender(); }); await p.waitForTimeout(900);
 const s5=await p.evaluate(()=>{ const c=completedWOs.find(x=>x.code==='CT0001S'); window.__dls=[]; window.downloadCsv=(n,t)=>window.__dls.push({n,t});
   return {c:c&&{alt:!!c.alt, pick:c.pickCode, fabric:c.fabric===undefined?'nofabric':'fabric'}, pending:whPendingList().map(x=>x.code).join(), toBook:embToBook().map(l=>l.code+':'+l.pickCode+':'+(l.alt?'alt':'emb')+':'+(l.fromCard?'card':'')).join(), rows:[...document.querySelectorAll('#whEmbBody tr')].map(tr=>tr.textContent.replace(/\s+/g,' ').trim()), hdr:document.querySelector('#whEmbBodyWrap').previousElementSibling.textContent.replace(/\s+/g,' ').trim(), files:embBookFiles(embToBook()).map(f=>f.name+'\n'+f.text), embHist:embHistory().length}; });
 await p.evaluate(()=>{ document.querySelector('#whEmbBody button[onclick^="embBookIn"]').click(); }); await p.waitForTimeout(900);
 const booked=entries('warehouse.json').filter(e=>e.kind==='embbook').map(e=>e.k+':'+e.baseCode+':'+e.qty+':'+(e.alt?'alt':'emb')+':'+(e.files||[]).join('/'));
 const s6=await p.evaluate(()=>({dls:window.__dls.map(d=>d.n), toBook:embToBook().length, bookedAt:(completedWOs.find(x=>x.code==='CT0001S')||{}).embBookedAt, hist:[...document.querySelectorAll('#whBookedBody tr.booked-row')].map(tr=>tr.textContent.replace(/\s+/g,' ').trim()).join(' | '), whAll:whBookedAll().map(x=>x.code).join()}));
 console.log('raise   ->', JSON.stringify(s1)); console.log('print   ->', JSON.stringify(s2)); console.log('pick    ->', JSON.stringify(s3), JSON.stringify(picked), JSON.stringify(s4)); console.log('book    ->', JSON.stringify(s5)); console.log('booked  ->', JSON.stringify(s6), JSON.stringify(booked));
 const pass = s1.tick && s1.tag && !s1.emb && s1.alt && s1.pick==='CT3082SS03' && s1.asked===0 && s1.n===2 && s1.a.alt && !s1.a.emb && s1.a.pick==='CT3082SS03' && s1.a.so==='0000877001' && /Clean Linen/.test(s1.a.cust) && s1.a.scope===false
   && s1.m.alt && !s1.m.emb && s1.m.pick==='CT3082SM03' && s1.tickReset && s1.badge && s1.complete && s1.note && s1.base==='CT3082SS03|'
   && s2.pages>=2 && s2.banner && s2.mfg && s2.printed && s2.meta && s2.completeBtn
   && s3.rows.length===2 && s3.rows.some(r=>/CT3082SS03.*CT0001S.*ALT → production.*Clean Linen.*44/.test(r)) && /alterations/.test(s3.hdr) && s3.emb===0 && s3.badge==='2' && /CT3082SM03 not a stock code.*CT0001M.*ALT/.test(s3.rows[0])
   && picked.join()==='pick|S-TIB877001-Pt1|CT0001S:CT3082SS03:44:alt' && s4.emb===0 && s4.embTab===0 && s4.pick===1
   && s5.c.alt && s5.c.pick==='CT3082SS03' && s5.c.fabric==='nofabric' && s5.pending==='' && s5.toBook==='CT0001S:CT3082SS03:alt:' && s5.rows.length===1 && /ALT.*S-TIB877001-Pt1.*CT3082SS03.*CT0001S.*44/.test(s5.rows[0]) && !/completed from the card/.test(s5.rows[0]) && /alterations to book in/.test(s5.hdr)
   && /^ALT_WriteOff_/.test(s5.files[0]) && /CT3082SS03,HOME,,44,Alteration,S-TIB877001-Pt1/.test(s5.files[0]) && /^ALT_BookIn_/.test(s5.files[1]) && /CT0001S,Home,,44,,ALT S-TIB877001-Pt1/.test(s5.files[1]) && s5.embHist===0
   && s6.dls.length===2 && s6.toBook===0 && !!s6.bookedAt && /alteration.*CT0001S/.test(s6.hist) && s6.whAll==='CT0001S' && booked.length===1 && /:alt:ALT_WriteOff/.test(booked[0])
   && errs.length===0;
 console.log(pass?'PASS':'FAIL', errs.join(' ')); await b.close(); process.exit(pass?0:1);
})();
