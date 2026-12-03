const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {pathToFileURL}=require('url');
(async()=>{
 const app=path.resolve(__dirname,'../index.html'),html=fs.readFileSync(app,'utf8');
 const seed=JSON.parse(html.match(/<script id="initial-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 seed.referenceYear=2026;
 seed.students=[{id:'s1',registration:'1234567',name:'Aluno Teste',rosterYear:'2026',group:'8º Ano B',status:'Matriculado',series:'8EF',documents:{},history:[],sources:{}}];
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**',r=>r.abort());
  await page.addInitScript(seed=>{if(!sessionStorage.seeded){localStorage.setItem('eduanalytics_db_v1',JSON.stringify(seed));sessionStorage.seeded='1';}},seed);
  await page.goto(pathToFileURL(app).href+'#importar');await page.locator('[data-action=cloud-local-only]').click();
  await page.getByRole('link',{name:'Importar e cruzar',exact:true}).click();
  const head='CGM;Nome;Turma;Aulas dadas;Faltas;Mês;MOV;Turno\n';
  await page.locator('#batch-input').setInputFiles([
   {name:'frequencia-manha.csv',mimeType:'text/csv',buffer:Buffer.from(head+'1234567;Aluno Teste;8º Ano A;100;0;2026-11;Rema;Manhã')},
   {name:'frequencia-tarde.csv',mimeType:'text/csv',buffer:Buffer.from(head+'1234567;Aluno Abreviado;8º Ano B;100;12;2026-11;S/Fre;Tarde')}
  ]);
  await page.locator('[data-action=batch-preview]').click();
  assert.equal(await page.locator('[data-action=batch-apply]').isEnabled(),true,await page.locator('.batch-preview').innerText());
  assert.match(await page.locator('.batch-preview').innerText(),/Nome diferente.*CGM/);
  assert.equal(await page.locator('#batch-accept-warnings').count(),0);
  await page.locator('[data-action=batch-apply]').click();
  await page.waitForFunction(()=>EduApp.getState().students[0].frequencies?.['2026-11']?.absences===12);
  const state=await page.evaluate(()=>EduApp.getState());
  assert.equal(state.students[0].group,'8º Ano B');assert.equal(state.students[0].status,'Matriculado');
  assert.equal(state.students[0].name,'Aluno Teste');
  assert.equal(state.imports.flatMap(r=>r.frequencyNameWarnings||[]).length,1);
  assert.equal(state.students[0].frequencies['2026-11'].movement,'S/Fre');
  assert.equal(state.imports.flatMap(r=>r.frequencyMovements||[]).length,1);
  assert.equal(state.pendingImports.length,0);
  await page.reload();await page.locator('[data-action=cloud-local-only]').click();
  assert.equal(await page.evaluate(()=>EduApp.getState().students[0].frequencies['2026-11'].absences),12);
  assert.deepEqual(errors,[]);
  console.log('PASS: cross-file movement selects current group, retains S/Fre totals and provenance, persists without changing enrollment.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
