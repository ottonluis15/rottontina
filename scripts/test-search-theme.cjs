// Teste de integração do build de produção em uma sessão isolada e volátil do Electron.
const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');

app.setPath('userData', mkdtempSync(path.join(tmpdir(), 'rottontina-teste-')));
app.disableHardwareAcceleration();

async function verificar() {
  const win = new BrowserWindow({ show: false, width: 1152, height: 800,
    webPreferences: { partition: 'teste-etapa-12', sandbox: true, backgroundThrottling: false } });
  const run = code => win.webContents.executeJavaScript(code);
  const load = () => win.loadFile(path.join(__dirname, '../dist/index.html'));
  async function until(expression) {
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      if (await run('Boolean(' + expression + ')')) return;
      await delay(50);
    }
    throw new Error('Condição não atendida: ' + expression + ' · ' +
      await run('[document.querySelector(".topbar-title")?.textContent,document.activeElement.className,document.querySelector(".search-status")?.textContent].join(" · ")'));
  }

  await load();
  await until('document.querySelector(".data-table")');
  await run(`(async () => {
    const db = await new Promise(resolve => {
      const req = indexedDB.open('rottontina_local_db'); req.onsuccess = () => resolve(req.result);
    });
    const now = new Date().toISOString();
    const tx = db.transaction(['entities','trash','kv'], 'readwrite');
    function put(collection, id, fields) {
      const data = {id, createdAt: now, updatedAt: now, ...fields};
      tx.objectStore('entities').put({key: collection + ':' + id, collection, id, updatedAt: now, data});
    }
    put('weekly_tasks','task',{weekKey:'2024-06-03',day:'seg',text:'Ação semanal',done:false});
    put('weekly_archives','archive',{weekKey:'2024-05-06',rangeLabel:'Maio',archivedAt:now,
      totalTasks:1,completedTasks:1,tasks:[{id:'old',day:'ter',text:'Ação arquivada',done:true}]});
    put('diary_entries','2024-06-04',{date:'2024-06-04',title:'Ação no diário',coverImageId:null,
      mood:null,energy:null,blocks:[{id:'b',type:'paragraph',html:'<b>Jabuticaba</b>'}]});
    put('goal_fields','field',{name:'Aprender',color:'#57aabb',items:[{id:'goal',text:'Ação objetivo',done:false}]});
    put('bucket_list','bucket',{text:'Ação experiência',note:'Roteiro',done:false,completedDate:null,memoryMediaId:null});
    put('time_capsules','capsule',{title:'Ação lacrada',unlockDate:'2099-01-01',content:'segredo-interno',openedAt:null,mediaId:null});
    put('time_capsules','available',{title:'Carta disponível',unlockDate:'2020-01-01',content:'Carta aberta',openedAt:null,mediaId:null});
    put('hobbies','hobby',{name:'Ação coleção',icon:'📖',template:'livros',notesBlocks:[{id:'nota',type:'paragraph',html:'Biblioteca pessoal'}],coverImageId:null});
    put('tables','books',{name:'Livros',scope:'hobby:hobby',fields:[{id:'name',name:'Título',type:'text'}]});
    for (const [id, tableId, name] of [['book','books','Ação leitura'],['event','upcoming_default','Ação evento']]) {
      put('table_rows',id,{tableId,values:{name},reminderAt:null});
    }
    tx.objectStore('trash').put({id:'discarded',collection:'bucket_list',label:'Ação removida',deletedAt:now,
      data:{id:'former',text:'Ação removida',note:'',done:false,createdAt:now,updatedAt:now}});
    tx.objectStore('kv').put({key:'theme_config',value:{bgColor:'#121416',textColor:'#fafafa',accentColor:'#abcdef',fontSize:17}});
    await new Promise((ok,fail) => { tx.oncomplete=ok; tx.onerror=fail; }); db.close();
  })()`);
  await load();
  await until('document.documentElement.style.getPropertyValue("--bg-base") === "#121416"');
  await until('document.querySelector(".search-trigger")');
  await run(`window.testKey = (key, ctrlKey=false) => document.activeElement.dispatchEvent(
    new KeyboardEvent('keydown', {key,ctrlKey,bubbles:true,cancelable:true}));
    window.testInput = (selector, value) => {
      const el = document.querySelector(selector);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el,value);
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input',{bubbles:true}));
    }; void 0;`);
  async function search(term, expected) {
    if (!await run("Boolean(document.querySelector('.search-dialog[open]'))")) await run("testKey('k',true)");
    await until('document.activeElement.getAttribute("role") === "combobox"');
    await run('testInput(".search-heading input",' + JSON.stringify(term) + ')');
    const status = expected === 0 ? 'Nenhum resultado encontrado.' : expected === 1 ? '1 resultado' : expected + ' resultados';
    await until('document.querySelector(".search-status").textContent === ' + JSON.stringify(status));
    assert.equal(await run('document.querySelectorAll("#search-results [role=option]").length'), expected);
  }
  async function visit(query, destination) {
    await search(query, 1);
    await run("testKey('Enter')");
    await until(destination);
  }
  await search('acao', 10);
  assert.equal(await run('document.querySelectorAll("#search-results [role=group]").length'), 9);
  await run("testKey('ArrowDown')");
  await until('document.querySelector("[aria-activedescendant]").getAttribute("aria-activedescendant") === "search-hit-1"');
  await run("testKey('ArrowUp'); testKey('Escape')");
  await until('!document.querySelector("dialog[open]")');
  await visit('semanal', 'document.activeElement.querySelector(".task-text")?.value === "Ação semanal"');
  await visit('arquivada', 'document.activeElement.matches("[data-search-anchor]") && document.activeElement.textContent.includes("Ação arquivada")');
  await visit('jabuticaba', 'document.querySelector("main input[value=\'Ação no diário\']")');
  await visit('objetivo', 'document.activeElement.querySelector("input[value=\'Ação objetivo\']")');
  await run('testInput("[data-search-anchor] .table-cell-input","Objetivo renomeado")');
  await search('renomeado', 1);
  await search('acao objetivo', 0);
  await visit('evento', 'document.querySelector(".modal-box input[value=\'Ação evento\']")');
  await visit('biblioteca pessoal', 'document.querySelector("input[value=\'Ação coleção\']")');
  await visit('leitura', 'document.querySelector(".modal-box input[value=\'Ação leitura\']")');
  await visit('roteiro', 'document.activeElement.querySelector("input[value=\'Ação experiência\']")');
  await visit('lacrada', 'document.activeElement.matches(".capsule-card.is-locked")');
  await search('segredo-interno', 0);
  await visit('disponivel', 'document.querySelector(".capsule-letter-body")?.textContent === "Carta aberta"');
  await visit('removida', 'document.activeElement.matches(".trash-item-row")');
  await run('Array.from(document.querySelectorAll(".trash-item-row button")).find(b=>b.textContent.includes("Restaurar")).click()');
  await until('!document.querySelector(".trash-item-row")');
  await visit('removida', 'document.activeElement.querySelector("input[value=\'Ação removida\']")');
  console.log('Busca: nove tipos, arquivo, teclado, edição, abertura e restauração aprovados.');

  await run('document.querySelector("[title=\'Abrir Configurações\']").click()');
  await until('document.querySelectorAll(".theme-choice").length === 5');
  for (const [i, bg] of ['#191919','#fafafa','#f4ecd8','#000000','#2e3440'].entries()) {
    await run('document.querySelectorAll(".theme-choice")[' + i + '].click()');
    await until('document.documentElement.style.getPropertyValue("--bg-base") === ' + JSON.stringify(bg));
  }
  await run('testInput(".theme-controls select","compact"); testInput(".theme-controls input","20")');
  await until('document.documentElement.dataset.density === "compact" && getComputedStyle(document.documentElement).fontSize === "20px"');
  await load();
  await until('document.documentElement.dataset.density === "compact" && getComputedStyle(document.documentElement).fontSize === "20px"');
  await run('document.querySelector("[title=\'Abrir Configurações\']").click()');
  await until('document.querySelector(".theme-choice[aria-pressed=true]")?.textContent.includes("Nord")');
  await run('Array.from(document.querySelectorAll("main button")).find(b=>b.textContent.includes("Restaurar padrão")).click()');
  await until('document.querySelector(".modal-box .btn-primary")');
  await run('document.querySelector(".modal-box .btn-primary").click()');
  await until('document.documentElement.dataset.density === "comfortable" && getComputedStyle(document.documentElement).fontSize === "15px" && document.documentElement.style.getPropertyValue("--bg-base") === "#191919"');
  win.setContentSize(360, 740);
  await until('window.innerWidth <= 400');
  await run('document.querySelector(".search-trigger").click()');
  await until('document.querySelector("dialog[open]")');
  assert.equal(await run('document.querySelector(".search-dialog").getBoundingClientRect().right <= innerWidth'), true);
  console.log('Aparência: tema antigo, cinco presets, densidade, fonte, persistência, restauração e lupa móvel aprovados.');

  // Reinicia a sessão de teste com um bloqueio do Diário já configurado.
  await run(`(async () => {
    const db = await new Promise(ok => { const r=indexedDB.open('rottontina_local_db');r.onsuccess=()=>ok(r.result); });
    const tx=db.transaction('kv','readwrite'); tx.objectStore('kv').put({key:'security_lock_config_v1',
      value:{scope:'diary',pinHash:'hash-teste',pinSalt:'salt-teste'}});
    await new Promise(ok=>tx.oncomplete=ok); db.close();
  })()`);
  await load();
  await until('document.querySelector(".search-trigger")');
  await run('document.querySelector(".search-trigger").click()');
  await run(`const el=document.querySelector('.search-heading input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'jabuticaba');
    el.dispatchEvent(new Event('input',{bubbles:true}));`);
  await until('document.querySelector(".search-status").textContent === "Nenhum resultado encontrado."');
  console.log('Diário bloqueado oculto na busca.');
  win.destroy();
}

app.whenReady().then(verificar).then(() => app.exit(0)).catch(err => { console.error(err); app.exit(1); });
