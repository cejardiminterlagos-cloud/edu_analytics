import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const extract=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end));
const sync=extract('  async function syncCloudNow(', '  async function useCloudVersion(');
const activate=extract('  async function activateCloud(', '  function enterCloudConflict(');
const save=extract(' async function save(next)', '  function cloudStatus(');
const old={students:[{id:'1',name:'Antes'}],grades:[]},edited={students:[{id:'1',name:'Edição local'}],grades:[]};
const remote={revision:2,payload:{students:[{id:'1',name:'Nuvem'}],grades:[]}};
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function environment(){
 const env={E:{importChanges:()=>[],uid:()=> 'journal'},suppressImportJournal:false,db:structuredClone(old),storageError:'',savingLocal:false,cloudUser:{email:'test'},cloudReady:true,cloudBlocked:false,cloudRevision:1,cloudBase:old,cloudConflict:null,cloudAuthPromise:null,cloudQueue:Promise.resolve(),
  clone:structuredClone,validateDB:v=>v,readCloudMeta:()=>({revision:1,hash:'old'}),hashDB:async()=> 'old',fetchCloudRow:async()=>structuredClone(remote),
  notify(){},cloudStatus(){},showCloudGate(){},hideCloudGate(){},render(){},recoverNames:async()=>{},storeCloudMeta:async()=>{},localStorage:{removeItem(){}},CLOUD_LOCK:'test',
  persistLocal:async next=>{env.persisted=structuredClone(next);},queueCloudSave(){},enterCloudConflict(){env.conflicted=true;}};
 vm.createContext(env);vm.runInContext(sync+activate+save,env);return env;
}
{
 const env=environment(),paused=deferred(),started=deferred();let calls=0;
 env.hashDB=async()=>{if(++calls===2){started.resolve();await paused.promise;}return 'old';};
 const running=env.syncCloudNow();await started.promise;await env.save(edited);paused.resolve();await running;
 assert.deepEqual(env.db,edited);assert.deepEqual(env.persisted,edited);assert.equal(env.cloudBlocked,true);
}
{
 const env=environment(),paused=deferred(),started=deferred();
 env.persistLocal=async next=>{started.resolve();await paused.promise;env.persisted=structuredClone(next);};
 const running=env.activateCloud(remote);await started.promise;
 await assert.rejects(env.save(edited),/Aguarde/);paused.resolve();await running;
 assert.deepEqual(env.db,remote.payload);assert.equal(env.savingLocal,false);
}
{
 const env=environment();env.persistLocal=async()=>{throw Error('quota');};
 await assert.rejects(env.activateCloud(remote),/quota/);assert.equal(env.savingLocal,false);assert.deepEqual(env.db,old);
}
console.log('PASS: edits during cloud hash survive; cloud activation serializes local saves and releases lock on storage failure.');
