const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
 const origin='https://eduanalytics-seven.vercel.app',html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8'),seed=JSON.parse(html.match(/<script id="initial-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 seed.referenceYear=2026;seed.students=[{id:'s',registration:'123',name:'Aluno Teste',group:'2 EM A',series:'2EM',status:'Matriculado',rosterStudent:true,documents:{rg:'PENDENTE'},history:[{source:'original'}],sources:{}}];seed.grades=[{year:2026,registration:'123',name:'Aluno Teste',group:'2 EM A',discipline:'Arte',notes:[0,null,8],manual:[true,true,false]}];seed.gradeCurricula=[{year:2026,group:'2 EM A',disciplines:['Arte']}];seed.charges=[{id:'c',studentId:'s',date:'2026-12-04',year:2026,documents:['rg'],status:'Agendado',nextDate:'2026-12-05',nextAction:'Conferir',history:[{note:'Contato'}]}];seed.imports=[];seed.pendingImports=[];
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(origin)?r.fulfill({body:html,contentType:'text/html; charset=utf-8'}):r.abort());
  await page.addInitScript(seed=>{if(!sessionStorage.seeded){localStorage.setItem('eduanalytics_db_v1',JSON.stringify(seed));sessionStorage.seeded='1';}},seed);await page.goto(origin+'/#importar');await page.locator('[data-action=cloud-local-only]').click();await page.locator('#restore-file').waitFor();page.on('dialog',d=>d.accept());
  const before=await page.evaluate(()=>EduApp.getState());
  const backupWait=page.waitForEvent('download');await page.locator('#view [data-action=backup]').click();const exported=JSON.parse(fs.readFileSync(await(await backupWait).path(),'utf8'));assert.deepEqual(exported,before);
  const imported=structuredClone(before);imported.students[0].name='Importado';imported.students[0].phone='999';imported.imports=[{id:'r',file:'lote.csv',date:'2026-12-04',added:0,updated:1,skipped:0}];
  imported.importUndo=await page.evaluate(({before,imported})=>[{id:'op',label:'lote.csv',date:'2026-12-04',reportIds:['r'],changes:Edu.importChanges(before,imported)}],{before,imported});
  imported.students[0].phone='Manual posterior';
  async function restore(value){await page.locator('#restore-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(typeof value==='string'?value:JSON.stringify(value))});}
  await restore(imported);await page.waitForFunction(()=>EduApp.getState().students[0].name==='Importado');assert.equal((await page.evaluate(()=>EduApp.getState())).students[0].phone,'Manual posterior');
  await page.locator('[data-action=undo-import]').click();await page.waitForFunction(()=>EduApp.getState().importUndo[0].undoneAt);let state=await page.evaluate(()=>EduApp.getState());assert.equal(state.students[0].name,before.students[0].name);assert.equal(state.students[0].phone,'Manual posterior');assert.equal(state.importUndo[0].skipped.length,1);assert.equal(state.importUndo[0].restored.length,1);
  await restore(exported);await page.waitForFunction(()=>!EduApp.getState().importUndo);assert.deepEqual(await page.evaluate(()=>EduApp.getState()),before);
  await restore('{bad json');await page.waitForFunction(()=>!document.querySelector('#notice').hidden);assert.deepEqual(await page.evaluate(()=>EduApp.getState()),before);
  const invalid=structuredClone(before);invalid.grades[0].notes[0]=99;await restore(invalid);await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Nota'));assert.deepEqual(await page.evaluate(()=>EduApp.getState()),before);
  await page.evaluate(()=>{window.originalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key==='eduanalytics_db_v1')throw new DOMException('Quota simulada','QuotaExceededError');return window.originalPut.call(this,value,key);};});
  await restore(imported);await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Quota simulada'));assert.deepEqual(await page.evaluate(()=>EduApp.getState()),before);await page.evaluate(()=>IDBObjectStore.prototype.put=window.originalPut);
  await page.reload();await page.locator('[data-action=cloud-local-only]').click();assert.deepEqual(await page.evaluate(()=>EduApp.getState()),before);
  await restore(imported);await page.waitForFunction(()=>EduApp.getState().students[0].name==='Importado');await page.locator('[data-action=recover-backup]').click();await page.waitForFunction(()=>!EduApp.getState().importUndo);assert.deepEqual(await page.evaluate(()=>EduApp.getState()),before);
  assert.deepEqual(errors,[]);console.log('PASS: full backup roundtrip, protected zero/blank, contacts/matrices/history, undo with later edits, recovery, invalid JSON/grades and quota failure preserve state after reload.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
