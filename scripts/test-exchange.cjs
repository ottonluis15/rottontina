// A pasta e o perfil são exclusivos do teste. O seletor é a única interação de sistema simulada.
const {app, BrowserWindow, ipcMain} = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {registerExchange} = require('../electron/exchange.cjs');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function eventually(check, label) {
  for (let attempt=0; attempt<150; attempt++) {
    if (await check()) return;
    await delay(60);
  }
  throw Error('Tempo esgotado ao verificar '+label);
}

const root=require('node:fs').mkdtempSync(path.join(os.tmpdir(),'rot-exchange-'));
app.setPath('userData',root);
app.disableHardwareAcceleration();
async function test(){
  const folder=path.join(root,'compartilhada');
  await fs.mkdir(folder);
  await app.whenReady();
  const win=new BrowserWindow({show:false,webPreferences:{preload:path.join(__dirname,'../electron/preload.cjs'),
    partition:'teste-contrato',backgroundThrottling:false}});
  const run=expr=>win.webContents.executeJavaScript(expr);
  const wait=expr=>eventually(()=>run('Boolean('+expr+')'),expr);
  let route=null;
  ipcMain.handle('exchange:take-link',()=>{const next=route;route=null;return next;});
  registerExchange({app,ipcMain,dialog:{showOpenDialog:async()=>({canceled:false,filePaths:[folder]})}},()=>win,false);
  const me=path.join(folder,'rottontina-export.json');
  const peer=path.join(folder,'chaoscontrol-export.json');
  const month=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit'}).format(new Date());
  const fixture=JSON.stringify({contractVersion:1,app:'chaoscontrol',appVersion:'2.0.0',updatedAt:new Date().toISOString(),
    currency:'BRL',months:[{month,income:800,expense:120,savings:-20,balance:700}],savingsTotal:480,extra:true});
  await fs.writeFile(peer,fixture);
  await win.loadFile(path.resolve(__dirname,'../dist/index.html'));
  const helpers=`window.btn=t=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===t);
    window.contains=t=>document.body.innerText.includes(t);
    window.fill=(sel,v)=>{const e=document.querySelector(sel);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);
    e.dispatchEvent(new Event('input',{bubbles:true}));}; void 0;`;
  await run(helpers);
  await wait('document.querySelector(".data-table")');
  await run(`document.querySelector("[title='Abrir Configurações']").click()`);
  await wait('btn("Escolher pasta compartilhada")');
  await run('btn("Escolher pasta compartilhada").click()');
  await wait('contains("Atualizado em")');
  const readOwn=async()=>{try{return JSON.parse(await fs.readFile(me,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}};
  await eventually(async()=>(await readOwn())?.appVersion===require('../package.json').version,'primeira publicação');
  assert.equal((await readOwn()).contractVersion,1);
  // Exercita as mesmas coleções e o evento de alteração usados pelos repositórios.
  await run(`(async()=>{
    const db=await new Promise(resolve=>{const req=indexedDB.open('rottontina_local_db');req.onsuccess=()=>resolve(req.result)});
    const date=new Date().toLocaleDateString('sv-SE');
    const tx=db.transaction('entities','readwrite');
    const entities=tx.objectStore('entities');
    for(const collection of ['diary_entries','goal_fields','habits']){
      const keys=await new Promise(resolve=>{const req=entities.index('by-collection').getAllKeys(collection);req.onsuccess=()=>resolve(req.result)});
      for(const key of keys)entities.delete(key);
    }
    function put(collection,id,data){entities.put({collection,id,key:collection+':'+id,data:{id,...data}});}
    put('goal_fields','area',{name:'Estudo',items:[{done:true},{done:false}]});
    put('habits','habito',{completedDates:['2025-01-01','2025-01-02','2025-01-03']});
    put('diary_entries','dia',{date,mood:4,energy:null});
    await new Promise(resolve=>{tx.oncomplete=resolve});db.close();
    window.dispatchEvent(new CustomEvent('rottontina:colecoes-atualizadas',{detail:['diary_entries','goal_fields','habits']}));
  })()`);
  await eventually(async()=>(await readOwn()).summary.goalsDonePct===50,'resumo após edição');
  assert.deepEqual((await readOwn()).summary,{habitsStreakBest:3,moodAvgMonth:4,energyAvgMonth:0,goalsDonePct:50});
  route='calculator';win.webContents.send('exchange:link');
  await wait('btn("Adicionar Renda")');
  await run(`fill('[placeholder^="Ex.: Salário"]','Lançamento de teste');fill('[placeholder="Ex.: 1.250,00"]','12,34');btn('Adicionar Renda').click()`);
  await wait('contains("Lançamento de teste")');
  const toggle='[...document.querySelectorAll("label")].find(l=>l.textContent.includes("Usar dados do Chaos Control")).querySelector("input")';
  await run(toggle+'.click()');
  await wait('contains("Chaos Control · somente leitura") && !btn("Adicionar Renda") && contains("700,00")');
  await run(`document.querySelector('[title="Mês anterior"]').click()`);
  await wait('btn("Adicionar Renda")');
  await run(`document.querySelector('[title="Próximo mês"]').click()`);
  await wait('contains("Chaos Control · somente leitura")');
  await run('btn("Editar meta").click()');
  await run(`fill('[placeholder^="Ex.: Reserva de emergência"]','Curso');fill('[placeholder="Ex.: 5.000,00"]','960,00');btn('Salvar meta').click()`);
  await eventually(async()=>(await readOwn())?.savingsGoal.target===960,'meta publicada após edição');
  assert.equal((await readOwn()).savingsGoal.name,'Curso');
  await wait('contains("50%")');
  assert.equal(await fs.readFile(peer,'utf8'),fixture);
  for (const [bad,message] of [[null,'ausente'],['{','Falha na leitura'],[fixture.replace('"contractVersion":1','"contractVersion":2'),'desconhecida']]){
    if(bad===null)await fs.unlink(peer);else await fs.writeFile(peer,bad);
    await run('btn("Atualizar agora").click()');
    await wait('contains('+JSON.stringify(message)+') && contains("700,00")');
  }
  await fs.writeFile(peer,fixture.replace('"savingsTotal":480','"savingsTotal":240'));
  await run('window.dispatchEvent(new Event("focus"))');
  await wait('contains("25%") && !contains("desconhecida")');
  await run(toggle+'.click()');
  await wait('contains("Lançamento de teste") && btn("Adicionar Renda")');
  const oldDate=(await readOwn()).updatedAt;
  await win.loadFile(path.resolve(__dirname,'../dist/index.html'));
  await run(helpers);
  await eventually(async()=>(await readOwn()).updatedAt!==oldDate,'republicação na abertura');
  await wait('contains("240,00")');
  route='settings';win.webContents.send('exchange:link');
  await wait('btn("Desconectar pasta")');
  const files=await fs.readdir(folder);
  assert.deepEqual(files.sort(),['chaoscontrol-export.json','rottontina-export.json']);
  await run('btn("Desconectar pasta").click()');
  await wait('btn("Escolher pasta compartilhada") && !contains("240,00")');
  assert.equal(await fs.readFile(peer,'utf8'),fixture.replace('"savingsTotal":480','"savingsTotal":240'));
  console.log('OK: contrato, posse, meta, meses, modo manual, foco, reabertura e falhas de leitura.');
}
test().then(()=>app.exit(0)).catch(err=>{console.error(err);app.exit(1);});
