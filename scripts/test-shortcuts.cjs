// Dados fictícios e permissões isoladas do aplicativo de uso diário.
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { unzipSync, strFromU8 } = require('fflate');
const { registerShortcuts } = require('../electron/shortcuts.cjs');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'rot-atalhos-'));
app.setPath('userData', profile);
app.disableHardwareAcceleration();

async function check() {
  const win = new BrowserWindow({show:false, webPreferences:{
    preload:path.join(__dirname,'../electron/preload.cjs'), partition:'teste-atalhos', backgroundThrottling:false
  }});
  const visited = [];
  let approvals = 0;
  const executable = process.platform === 'win32' ? path.join(process.env.SystemRoot,'System32','where.exe') : '/usr/bin/true';
  registerShortcuts({
    app:{ getPath:() => profile, getApplicationNameForProtocol:url => url === 'treino://' ? 'Treino' : '' }, ipcMain,
    dialog:{ showMessageBox:async () => { approvals++; return {response:1}; }, showOpenDialog:async () => ({canceled:false,filePaths:[executable]}) },
    shell:{openExternal:async url => visited.push(url)}
  }, () => win, false);
  const run = code => win.webContents.executeJavaScript(code);
  async function wait(condition) {
    for (let i=0;i<180;i++) {
      if (await run('Boolean(' + condition + ')')) return;
      await new Promise(ok=>setTimeout(ok,50));
    }
    throw Error('Condição não atendida: '+condition);
  }
  await win.loadFile(path.join(__dirname,'../dist/index.html'));
  await wait('document.querySelector(".data-table")');
  assert.equal(await run('rottontinaDesktop.openShortcut(' + JSON.stringify(executable) + ')'), false);
  assert.equal(await run("rottontinaDesktop.openShortcut('treino:')"), true);
  assert.equal(await run("rottontinaDesktop.openShortcut('treino:')"), true);
  assert.equal(await run("rottontinaDesktop.openShortcut('treino://acao')"), false);
  assert.equal(approvals, 1);
  assert.deepEqual(visited.splice(0), ['treino:', 'treino:']);
  const picked = await run('rottontinaDesktop.pickShortcut()');
  assert.equal(await run('rottontinaDesktop.openShortcut('+JSON.stringify(picked)+')'), true);
  assert.equal(await run('rottontinaDesktop.openShortcut('+JSON.stringify(picked+' --help')+')'), false);

  await run(`window.btn = text => [...document.querySelectorAll('button')].find(el=>el.textContent.trim()===text);
    window.fill = (sel, value) => { const input=document.querySelector(sel);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,value);
      input.dispatchEvent(new Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));
    };
    // Horário fixo para selecionar o bloco atual em qualquer fuso.
    const Original=Date;
    window.Date=class extends Original { constructor(...args){super(...(args.length?args:[2026,11,10,10,15]))} };
    document.querySelectorAll('nav button').forEach(el=>{if(el.textContent.trim()==='Hábitos') el.click()});`);
  await wait('document.querySelector(".routine-now-cell")');
  await run('document.querySelector(".routine-now-cell").click();');
  await wait('btn("Novo atalho")');
  await run('btn("Novo atalho").click()');
  await wait('document.querySelector("#shortcut-heading")');
  await run(`fill('[placeholder="Duolingo"]','Idiomas');fill('[placeholder="com.duolingo"]','com.duolingo');
    fill('[placeholder="spotify: ou steam://"]','spotify:');fill('[placeholder="https://www.duolingo.com"]','https://example.org/');
    const dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jS1kAAAAASUVORK5CYII='),c=>c.charCodeAt(0))],'icone.png',{type:'image/png'}));
    const f=document.querySelector('dialog[open] input[type=file]');f.files=dt.files;f.dispatchEvent(new Event('change',{bubbles:true}));
    btn('Salvar atalho').click();`);
  await wait('document.querySelector(".routine-now-cell [aria-label=\'Abrir Idiomas\'] img")');
  await run('document.querySelector(".routine-now-cell button").click()');
  await wait('document.body.textContent.includes("Abrindo o destino web de reserva")');
  assert.deepEqual(visited,['https://example.org/']);
  await run('btn("Rastreador de hábitos").click()');
  await wait('document.querySelector("option") && [...document.querySelectorAll("select option")].some(o=>o.textContent==="Idiomas")');
  await run(`const select=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Idiomas'));
    select.value=[...select.options].find(o=>o.textContent==='Idiomas').value; select.dispatchEvent(new Event('change',{bubbles:true}));`);
  await wait('document.querySelector("main [aria-label=\'Abrir Idiomas\']")');
  await run('document.querySelector("[title=\'Abrir Configurações\']").click()');
  await wait('btn("Exportar backup (.zip)")');
  await run(`const create=URL.createObjectURL.bind(URL);
    URL.createObjectURL=b=>{if(b.type==='application/zip') window.savedZip=b;return create(b)};
    HTMLAnchorElement.prototype.click=function(){};
    btn('Exportar backup (.zip)').click();`);
  await wait('window.savedZip');
  const bytes=await run('savedZip.arrayBuffer().then(b=>Array.from(new Uint8Array(b)))');
  const archive=unzipSync(Uint8Array.from(bytes));
  const payload=JSON.parse(strFromU8(archive['backup.json']));
  const s=payload.entities.find(r=>r.collection==='app_shortcuts').data;
  assert.equal(s.android,'com.duolingo');
  assert.ok(archive[payload.mediaIndex.find(m=>m.id===s.mediaId).zipPath]);
  assert.ok(payload.entities.some(r=>r.collection==='habits' && r.data.shortcutId===s.id));
  assert.ok(payload.entities.some(r=>r.collection==='routine_tables' && r.data.rows.some(row=>Object.values(row.cells).some(c=>c.shortcutId===s.id))));
  await run('btn("Atalhos").click()');
  await wait('btn("Excluir")');
  await run('btn("Excluir").click()');
  await wait('document.querySelector(".modal-box .btn-danger")');
  await run('document.querySelector(".modal-box .btn-danger").click()');
  await wait('document.body.textContent.includes("Nenhum aplicativo cadastrado")');
  await run('document.querySelector("main button").click()');
  await wait('document.querySelector("input[accept*=zip]")');
  await run(`const backup=new DataTransfer();backup.items.add(new File([savedZip],'teste.zip',{type:'application/zip'}));
    const picker=document.querySelector('input[accept*=zip]');picker.files=backup.files;picker.dispatchEvent(new Event('change',{bubbles:true}));`);
  await wait('btn("Confirmar e mesclar") || btn("Confirmar e substituir tudo")');
  await run(`const radio=[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Substituir tudo') && l.querySelector('input[type=radio]'));radio.click();`);
  await wait('btn("Confirmar e substituir tudo")');
  await run('btn("Confirmar e substituir tudo").click()');
  await wait('document.querySelector(".modal-box .btn-danger")');
  await run('document.querySelector(".modal-box .btn-danger").click()');
  await wait('document.body.textContent.includes("Backup importado")');
  await run('document.querySelector("[title=\'Abrir Configurações\']").click()');
  await wait('btn("Atalhos")');
  await run('btn("Atalhos").click()');
  await wait('document.querySelector("main [aria-label=\'Abrir Idiomas\'] img")');
  console.log('OK: permissões nativas, criação rápida, rotina, hábito, reserva web e restauração do ZIP com imagem.');
}
app.whenReady().then(check).then(()=>app.exit(0)).catch(err=>{console.error(err);app.exit(1)});
