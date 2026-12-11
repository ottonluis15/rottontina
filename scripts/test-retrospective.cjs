// O perfil isolado impede que o teste leia ou altere os dados pessoais.
const {app, BrowserWindow} = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {tmpdir} = require('node:os');
const {setTimeout:delay} = require('node:timers/promises');
app.setPath('userData',fs.mkdtempSync(path.join(tmpdir(),'rot-ano-')));
app.disableHardwareAcceleration();

async function test(){
  const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,partition:'ano',backgroundThrottling:false}});
  const run=code=>win.webContents.executeJavaScript(code);
  async function wait(code){
    for(let i=0;i<180;i++){if(await run('Boolean('+code+')'))return;await delay(50);}
    throw Error('Condição não atendida: '+code);
  }
  await win.loadFile(path.resolve(__dirname,'../dist/index.html'));
  await wait('document.querySelector(".data-table")');
  await run(`(async()=>{
    const db=await new Promise(ok=>{const r=indexedDB.open('rottontina_local_db');r.onsuccess=()=>ok(r.result)});
    const tx=db.transaction(['entities','kv'],'readwrite');
    const put=(collection,id,data)=>tx.objectStore('entities').put({key:collection+':'+id,id,collection,data:{id,createdAt:'2024-12-30T12:00:00Z',...data}});
    put('habits','h',{name:'Estudar',completedDates:['2024-12-30','2024-12-31','2025-01-01']});
    put('diary_entries','d',{date:'2024-12-30',title:'Dia de estudo',blocks:[],mood:5,energy:null});
    put('diary_entries','e',{date:'2025-01-01',title:'Outro ano',blocks:[],mood:2,energy:3});
    put('bucket_list','b',{text:'Visitar o museu',done:true,completedDate:'2024-12-31',note:'Passeio'});
    put('finance_entries','f',{monthKey:'2023-10',amount:100,type:'cofrinho'});
    put('finance_entries','g',{monthKey:'2024-02',amount:50,type:'cofrinho'});
    tx.objectStore('kv').put({key:'retrospectiva_objetivos_2024',value:[{name:'Estudos',items:[{done:true},{done:false}]}]});
    await new Promise(ok=>tx.oncomplete=ok);db.close();
    window.btn=t=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===t);
    window.report=()=>document.querySelector('.annual')?.innerText||'';
    window.setYear=y=>{const e=document.querySelector('.annual select');e.value=y;e.dispatchEvent(new Event('change',{bubbles:true}))};
  })()`);
  await run('btn("VIDA EM RESUMO").click()');
  await wait('btn("Abrir retrospectiva")');
  await run('btn("Abrir retrospectiva").click()');
  await wait('document.querySelector(".annual select")');
  await run('setYear(2024)');
  await wait('report().includes("Visitar o museu")');
  const screen=await run('report()');
  for(const text of ['1 dia escrito de 366','Média anual de humor: 5','2 dias','100%','1 de 2 (50%)','150,00'])assert.ok(screen.includes(text),text);
  await run(`const create=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.saved=b;return create(b)};
    HTMLAnchorElement.prototype.click=function(){};
    window.rottontinaDesktop={exportHtmlToPdf:async p=>{window.pdf=p;return {ok:true}}};btn('Exportar Markdown').click()`);
  await wait('window.saved');
  const md=await run('saved.text()');
  assert.ok(md.includes('Retrospectiva do Ano · 2024') && md.includes('Visitar o museu') && md.includes('150,00'));
  await run('btn("Exportar PDF").click()');
  await wait('window.pdf');
  const pdf=await run('window.pdf');
  assert.ok(pdf.html.includes('Visitar o museu'));
  const printer=new BrowserWindow({show:false});
  await printer.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(pdf.html));
  const bytes=await printer.webContents.printToPDF({});
  assert.equal(bytes.subarray(0,4).toString(),'%PDF');
  await run('setYear(2025)');
  await wait('report().includes("Média anual de humor: 2")');
  assert.ok(!(await run('report()')).includes('Visitar o museu'));
  await run(`window.rottontinaDesktop.exchange={
    pick:async()=>({folder:'teste'}),read:async()=>({text:JSON.stringify({
    contractVersion:1,app:'chaoscontrol',appVersion:'2.1.0',currency:'BRL',updatedAt:'2024-12-31T12:00:00Z',
    savingsTotal:844,months:[{month:'2024-12',income:0,expense:0,savings:44,balance:-44}]
    })}),write:async()=>{}};
    document.querySelector("[title='Abrir Configurações']").click()`);
  await wait('btn("Escolher pasta compartilhada")');
  await run('btn("Escolher pasta compartilhada").click()');
  await wait('document.body.innerText.includes("Atualizado em")');
  await run('btn("Retrospectiva do Ano").click()');
  await wait('document.querySelector(".annual select")');
  await run('setYear(2024)');
  await wait('report().includes("844,00")');
  assert.ok((await run('report()')).includes('Fonte: Chaos Control'));
  assert.ok(!(await run('report()')).includes('150,00'));
  await run(`(async()=>{
    const db=await new Promise(ok=>{const r=indexedDB.open('rottontina_local_db');r.onsuccess=()=>ok(r.result)});
    const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put({key:'security_lock_config_v1',value:{scope:'diary',pinHash:'teste',pinSalt:'teste'}});
    await new Promise(ok=>tx.oncomplete=ok);db.close();
  })()`);
  await win.loadFile(path.resolve(__dirname,'../dist/index.html'));
  await wait('document.querySelector(".data-table")');
  await run('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Retrospectiva do Ano").click()');
  await wait('document.querySelector(".annual")?.innerText.includes("Diário bloqueado")');
  assert.ok(!(await run('document.querySelector(".annual").innerText')).includes('Média anual de humor'));
  console.log('OK: ano bissexto, mudança de ano, médias, hábitos, objetivos, cofrinho, memórias e exportações.');
}
app.whenReady().then(test).then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
