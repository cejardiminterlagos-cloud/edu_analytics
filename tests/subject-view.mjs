import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');globalThis.window={};vm.runInThisContext(html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1]);const E=window.Edu;
const r=(discipline,notes,extra={})=>({year:2026,registration:'1',name:'Teste',group:'9º Ano A',discipline,notes,...extra});
const c=[{year:2026,group:'9º Ano A',disciplines:['Arte','Língua Inglesa','Recomposição de Aprendizagem: Matemática']}];
const original=[r('ARTE - 704',[8,null,0]),r('Arte',[8,6,null]),r('LINGUA INGLESA -',[7,7,7]),r('REC APREND',[6,6,6])],before=structuredClone(original),out=E.subjectView(original,c);
assert.equal(out.length,3);assert.deepEqual(out[0].notes,[8,6,0]);assert.equal(out[2].discipline,'Recomposição de Aprendizagem: Matemática');assert(out.every(r=>!r.subjectConflict));assert.deepEqual(original,before);
const conflict=E.subjectView([r('Arte',[8,6,7]),r('ARTE - 704',[5,6,7])],c);assert.equal(conflict.length,1);assert.deepEqual(conflict[0].notes,[null,6,7]);assert(conflict[0].subjectConflict);
const locked=E.subjectView([r('Arte',[null,6,7],{manual:[true,false,false]}),r('ARTE - 704',[8,6,7])],c);assert.equal(locked[0].notes[0],null);assert(locked[0].subjectConflict);
assert.equal(E.subjectView([r('Arte',[8,8,8]),r('ARTE - 704',[6,6,6],{year:2025})],c).length,2);
assert.equal(E.subjectView([r('Arte',[8,8,8]),r('ARTE - 704',[6,6,6],{registration:'2'})],c).length,2);
assert.equal(E.overallGrade(out,'1','9º Ano A',2026,c[0].disciplines).total,3);
assert.deepEqual(E.curriculumSubjectNames([...c[0].disciplines,'REC APREND']),c[0].disciplines);
assert.equal(E.curriculumSubjectNames([...c[0].disciplines,'REC APREND','Recomposição de Aprendizagem: Língua Portuguesa']).length,5);
const recomposition='Recomposição de Aprendizagem: Língua Portuguesa';
const shortName='REC APREND LÍNGUA PORT - 6210';
const curriculum=E.curriculumSubjectNames(['Recomposição de Aprendizagem – Língua',shortName]);
assert.deepEqual(curriculum,[recomposition]);
const merged=E.subjectView([r(shortName,[6,7,8])],[{...c[0],disciplines:curriculum}]);
assert.equal(E.overallGrade(merged,'1','9º Ano A',2026,curriculum).mean,7);
assert.notEqual(E.canonicalSubject('LEITURA REC APREND LÍNGUA PORT - 6505'),recomposition);
console.log('PASS: subject aliases, protected notes, conflicts, and Portuguese recomposition in the overall grade.');
const variants=[
 ['FILOSOFIA ANALISE TEXTOS FILOS - 6551','FILOSOFIA: ANÁLISE DE TEXTOS FILOSÓFICOS'],
 ['FILOSOFIA ANÁLISE DE TEXTOS','FILOSOFIA: ANÁLISE DE TEXTOS FILOSÓFICOS'],
 ['SOCIOLOGIA GOV CID SOCIEDADE - 6552','SOCIOLOGIA: GOVERNO CIDADANIA E SOCIEDADE'],
 ['SOCIOLOGIA GOV. CID. SOCIEDADE','SOCIOLOGIA: GOVERNO CIDADANIA E SOCIEDADE'],
 ['EDUCACAO FIN','EDUCAÇÃO FINANCEIRA'],['EDUCAÇÃO FINANCEIRA - 299','EDUCAÇÃO FINANCEIRA'],
 ['REDACAO E LE','Redação e Leitura'],['Redação/Leitura','Redação e Leitura'],
 ['Português','Língua Portuguesa'],['Inglês','Língua Inglesa'],['REC APREND PORTUGUES',recomposition]
];
for(const [raw,official] of variants){
 assert.equal(E.canonicalSubject(raw),official);
 const incoming=r(raw,[0,6,8],{manual:[true,false,false]});
 const matrix=[{...c[0],disciplines:[official]}];
 const importedFirst=E.subjectView([incoming],matrix);
 assert.equal(importedFirst.length,1);assert.equal(importedFirst[0].discipline,official);assert.deepEqual(importedFirst[0].notes,[0,6,8]);
 const matrixFirst=E.reconcileSubjects([incoming],matrix,null,true).records;
 assert.equal(matrixFirst[0].discipline,official);assert.deepEqual(matrixFirst[0].notes,[0,6,8]);assert.equal(matrixFirst[0].manual[0],true);
 assert.equal(E.mergeGrades(matrixFirst,E.reconcileSubjects([r(raw,[9,7,null])],matrix,null,true).records).records.length,1);
 assert.deepEqual(incoming.notes,[0,6,8]);
}
assert.notEqual(E.canonicalSubject('Filosofia'),E.canonicalSubject(variants[0][0]));
assert.notEqual(E.canonicalSubject('Sociologia'),E.canonicalSubject(variants[2][0]));
assert.notEqual(E.canonicalSubject('Física'),E.canonicalSubject('FÍSICA II - 903'));
assert.throws(()=>E.canonicalSubject('FILOSOFIA ANALISE TEXTOS FILOS - 6552'),/divergentes/);
console.log('PASS: all audited aliases resolve before/after matrix confirmation, preserve protected zero and reject wrong codes.');
