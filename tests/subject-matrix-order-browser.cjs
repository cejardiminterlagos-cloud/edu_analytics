const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url');
(async()=>{
 const app=path.resolve(__dirname,'../index.html'),html=fs.readFileSync(app,'utf8'),seed=JSON.parse(html.match(/<script id="initial-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 const official=['Filosofia','FILOSOFIA: ANÁLISE DE TEXTOS FILOSÓFICOS','Sociologia','SOCIOLOGIA: GOVERNO CIDADANIA E SOCIEDADE'];
 const raw=['Filosofia','FILOSOFIA ANALISE TEXTOS FILOS - 6551','Sociologia','SOCIOLOGIA GOV CID SOCIEDADE - 6552'];
 seed.referenceYear=2026;seed.gradeCurricula=[];seed.students=[{id:'s',registration:'123',name:'Estudante Teste',group:'2º EM A',series:'2EM',status:'Matriculado',rosterStudent:true,documents:{},history:[],sources:{}}];
 seed.grades=raw.map(discipline=>({year:2026,registration:'123',name:'Estudante Teste',group:'2º EM A',discipline,notes:[0,6,8],manual:[true,false,false]}));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**',r=>r.abort());
  await page.addInitScript(seed=>{if(!sessionStorage.seeded){localStorage.setItem('eduanalytics_db_v1',JSON.stringify(seed));sessionStorage.seeded='1';}},seed);
  await page.goto(pathToFileURL(app).href+'#seliga');await page.locator('[data-action=cloud-local-only]').click();await page.locator('#grades-group').selectOption('2º EM A');
  await page.getByRole('button',{name:'Matriz curricular',exact:true}).click();await page.locator('#grade-curriculum-subjects').fill(official.join('\n'));
  await page.locator('[data-matrix-target][value="2º EM A"]').check();await page.locator('#grade-curriculum input[required]').check();await page.locator('#grade-curriculum button[type=submit]').click();
  await page.waitForFunction(()=>EduApp.getState().gradeCurricula.length===1);
  assert.equal(await page.locator('section.panel > .table-wrap tbody tr').count(),4);
  assert.equal(await page.locator('#grades-discipline option').count(),5);
  assert.deepEqual(await page.evaluate(()=>EduApp.getState().grades),seed.grades);
  await page.reload();await page.locator('[data-action=cloud-local-only]').click();await page.locator('#grades-group').selectOption('2º EM A');
  assert.equal(await page.locator('section.panel > .table-wrap tbody tr').count(),4);assert.deepEqual(errors,[]);
  console.log('PASS: matrix confirmed after imported coded subjects yields four distinct components, no duplicate empty rows, original protected notes preserved.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
