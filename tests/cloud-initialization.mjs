import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=['syncCloudNow','handleCloudSession'].map(name=>html.match(new RegExp('  async function '+name+'\\(.*[^\\r\\n]+'))[0]).join('\n')+'\n'+html.slice(html.indexOf('  async function reconcileCloud()'),html.indexOf('  function queueCloudSave('));
for(const mode of ['empty','conflict','retry','pending']){
 let reads=0,uploads=0,activations=0,conflicts=0;
 const local={students:['conflict','pending'].includes(mode)?[{id:'local'}]:[],grades:[]},remote={revision:7,payload:{students:[{id:'remote'}],grades:[]}};
 const env={storageError:'',savingLocal:false,cloudUser:{id:'u',email:'school@test'},CLOUD_EMAIL:'school@test',cloudConflict:null,cloudAuthPromise:null,cloudQueue:Promise.resolve(),cloudBase:null,cloudRevision:null,cloudReady:false,db:local,
  safetyRecord:async()=>null,CLOUD_WORKSPACE:'test',hashDB:async v=>JSON.stringify(v),readCloudMeta:()=>mode==='pending'?{revision:7,hash:'older'}:null,clone:structuredClone,validateDB:v=>v,blankDB:v=>!v.students.length,
  fetchCloudRow:async()=>{reads++;if(mode==='retry'&&reads===1)throw Error('Read failed');return remote;},
  uploadLocal:async()=>{uploads++;return true;},activateCloud:async()=>{activations++;},enterCloudConflict:()=>{conflicts++;},notify:()=>{},showCloudGate:()=>{},cloudStatus:()=>{},render:()=>{},
  CLOUD_LOCK:'lock',cloudBlocked:false,localStorage:{removeItem(){}},hideCloudGate(){}};
 const context=vm.createContext(env);vm.runInContext(source,context);await vm.runInContext('syncCloudNow()',context);
 if(mode==='retry'){assert.equal(activations,0);await vm.runInContext('syncCloudNow()',context);}
 assert.equal(uploads,0);assert.equal(activations,['conflict','pending'].includes(mode)?0:1);assert.equal(conflicts,mode==='conflict'?1:0);
 if(mode==='pending'){
  assert.equal(context.db,local);assert.equal(context.cloudReady,true);assert.equal(context.cloudBlocked,true);
  await vm.runInContext('syncCloudNow()',context);assert.equal(uploads,1);assert.equal(reads,1);
 }
}
console.log('PASS: unknown cloud revision hydrates or requests reconciliation; read failure can retry without deleting remote students.');
const conflictSource=html.slice(html.indexOf('  function enterCloudConflict('),html.indexOf('  async function uploadLocal('));
const nodes=new Map();
const conflictContext=vm.createContext({
 db:{students:[{id:'local',name:'Local'}]},cloudBase:null,E:{mergeSnapshots:()=>({merged:{},conflicts:[{path:['students','local','name'],local:'<Local>',remote:'<Remoto>'}]})},cloudConflict:null,cloudReady:true,cloudBlocked:false,clone:structuredClone,
 $:selector=>{if(!nodes.has(selector))nodes.set(selector,{});return nodes.get(selector);},
 h:value=>String(value).replaceAll('<','&lt;'),
 cloudChanges:()=>({p_students:[{id:'remote'}],p_removed_students:['local'],p_grades:[{}],p_removed_grades:[],p_fields:{enrollment:{}},p_removed_fields:[]}),
 showCloudGate:()=>{},cloudStatus:()=>{}
});
vm.runInContext(conflictSource+"\nenterCloudConflict({revision:7,payload:{students:[{id:'remote',name:'<Remoto>'}]}},{students:[{id:'local',name:'Local'}]});",conflictContext);
assert.match(nodes.get('#cloud-conflict-summary').innerHTML,/1 diferença.*data-merge-choice/);
assert.match(nodes.get('#cloud-conflict-summary').innerHTML,/&lt;Local>.*&lt;Remoto>/);
assert.equal(conflictContext.cloudBlocked,true);
const compactSource=html.slice(html.indexOf('  function compactStudentChanges('),html.indexOf('  async function fetchCloudRow('));
const compactContext=vm.createContext({stableJSON:JSON.stringify});
vm.runInContext(compactSource,compactContext);
const history=Array.from({length:150},(_,i)=>({date:String(i),source:'synthetic'}));
const before=[{id:'1',name:'Antes',phone:'remover',history},{id:'2',history}];
const after=[{id:'1',name:'Depois',history:[...history,{date:'151'}]},{id:'2',history:history.slice(1)},{id:'3',name:'Novo',history:[]}];
const compact=JSON.parse(JSON.stringify(compactContext.compactStudentChanges(after,before)));
assert.deepEqual(compact.p_student_patches[0],{id:'1',set:{name:'Depois'},remove:['phone'],appendHistory:[{date:'151'}]});
assert.deepEqual(compact.p_students.at(-1),after.at(-1));
for(const student of after){
 const patch=compact.p_student_patches.find(p=>p.id===student.id);
 const reconstructed=patch?{...before.find(s=>s.id===student.id),...patch.set}:compact.p_students.find(s=>s.id===student.id);
 if(patch?.appendHistory)reconstructed.history=[...reconstructed.history,...patch.appendHistory];
 for(const key of patch?.remove||[])delete reconstructed[key];
 assert.deepEqual(reconstructed,student);
}
assert.ok(JSON.stringify(compact).length<JSON.stringify(after).length);
