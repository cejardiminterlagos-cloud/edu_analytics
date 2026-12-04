const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url');
(async()=>{
 const app=path.resolve(__dirname,'../index.html'),html=fs.readFileSync(app,'utf8'),seed=JSON.parse(html.match(/<script id="initial-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,now=new Date(),today=iso(now),year=now.getFullYear(),day=n=>{const d=new Date(now);d.setDate(d.getDate()+n);return iso(d);};
 const base={status:'Matriculado',rosterStudent:true,series:'8EF',documents:{rg:'PENDENTE'},sources:{},history:[]};
 seed.referenceYear=year;seed.students=[{...base,id:'1',registration:'001',name:'Ana Teste',group:'8º Ano A',classes:100,absences:30,period:`${year}-11`,frequencies:{[`${year}-11`]:{classes:100,absences:30}}},{...base,id:'2',registration:'002',name:'Bia Teste',group:'8º Ano B'},{...base,id:'3',registration:'003',name:'Transferido Teste',group:'8º Ano A',status:'Transferido'},{...base,id:'4',registration:'004',name:'Caio Teste',group:'8º Ano A'}];
 seed.charges=[{id:'old',studentId:'1',date:day(-4),year,documents:['rg'],status:'Aguardando retorno',channel:'Telefone',nextDate:day(-1),history:[{date:day(-4),note:'Primeiro contato'}]},{id:'future',studentId:'2',date:today,year,documents:['rg'],status:'Agendado',channel:'WhatsApp',nextDate:day(2),history:[{date:today,note:'Retorno futuro'}]}];
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**',r=>r.abort());
  await page.addInitScript(seed=>{if(!sessionStorage.seeded){localStorage.setItem('eduanalytics_db_v1',JSON.stringify(seed));sessionStorage.seeded='1';}},seed);
  await page.goto(pathToFileURL(app).href);await page.locator('[data-action=cloud-local-only]').click();
  await page.getByRole('heading',{name:'Fila de acompanhamento'}).waitFor();const rows=()=>page.locator('#view tbody tr');assert.equal(await rows().count(),3);
  assert(!await page.locator('#view').innerText().then(t=>t.includes('Transferido Teste')||t.includes('Bia Teste')));
  await page.screenshot({path:path.resolve(__dirname,'../../tmp/work-queue-desktop.png'),fullPage:true});
  const frequency=rows().filter({hasText:'Frequência'});await frequency.getByRole('button',{name:'Ver evidência'}).click();assert.equal(await page.locator('[data-dossier-panel=attendance]').isVisible(),true);await page.locator('[data-action=close-student]').click();
  await frequency.getByRole('button',{name:'Registrar contato'}).click();assert.equal(await page.locator('#charge-reason').inputValue(),'frequency');assert.equal(await page.locator('[data-charge-documents]').isVisible(),false);
  await page.locator('#charge-notes').fill('Contato <img src=x onerror=alert(1)> registrado.');await page.locator('#charge-next-date').fill(day(1));await page.locator('#charge-next-action').fill('Ligar à família');await page.locator('#charge-form button[type=submit]').click();
  await page.waitForFunction(()=>EduApp.getState().charges.length===3);await page.locator('[data-action=close-student]').click();assert.equal(await rows().count(),2);
  await page.locator('#work-filters [name=mode]').selectOption('open');await page.locator('#work-filters button').click();assert.equal(await rows().count(),4);
  await page.locator('#work-filters [name=reason]').selectOption('frequency');await page.locator('#work-filters button').click();assert.equal(await rows().count(),1);assert.match(await rows().innerText(),/Ligar à família/);assert.equal(await rows().locator('img').count(),0);
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'Exportar fila CSV'}).click();const csv=fs.readFileSync(await(await download).path(),'utf8');assert(csv.includes('Ana Teste'));assert(!csv.includes('Bia Teste'));
  await rows().getByRole('button',{name:'Registrar contato'}).click();const update=page.locator('.charge-update').filter({has:page.locator('[name=nextAction][value="Ligar à família"]')});
  await update.locator('[name=status]').selectOption('Concluído');await update.locator('[name=note]').fill('Atendimento concluído');await update.getByRole('button',{name:'Registrar acompanhamento'}).click();await page.waitForFunction(()=>EduApp.getState().charges.some(c=>c.reason==='frequency'&&c.status==='Concluído'));
  await page.locator('[data-action=close-student]').click();await page.locator('#work-filters [name=mode]').selectOption('closed');await page.locator('#work-filters button').click();assert.equal(await rows().count(),1);
  await rows().getByRole('button',{name:'Registrar contato'}).click();const reopened=page.locator('.charge-update').filter({has:page.locator('[name=nextAction][value="Ligar à família"]')});
  await reopened.locator('[name=status]').selectOption('Agendado');await reopened.locator('[name=nextDate]').fill(today);await reopened.locator('[name=nextAction]').fill('Conferir retorno');await reopened.locator('[name=note]').fill('Reaberto para retorno');await reopened.getByRole('button',{name:'Registrar acompanhamento'}).click();await page.waitForFunction(()=>EduApp.getState().charges.some(c=>c.reason==='frequency'&&c.history.length===3));
  await page.locator('[data-action=close-student]').click();await page.reload();await page.locator('[data-action=cloud-local-only]').click();assert.equal(await rows().count(),3);
  const state=await page.evaluate(()=>EduApp.getState());assert.equal(state.charges.length,3);assert.equal(state.charges.find(c=>c.reason==='frequency').documents.length,0);assert.equal(state.charges.find(c=>c.reason==='frequency').nextAction,'Conferir retorno');
  const invalid=await page.evaluate(()=>{const s=EduApp.getState();s.charges[0].nextDate='data inválida';try{EduApp.validateDB(s);return false;}catch{return true;}});assert(invalid);
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.resolve(__dirname,'../../tmp/work-queue-mobile.png'),fullPage:true});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);
  console.log('PASS: queue evidence, contact/schedule, filtered CSV, completion/reopening, history, reload, validation and mobile layout.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
