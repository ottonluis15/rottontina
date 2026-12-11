import {test,expect} from 'vitest';
import {mkdtemp,rm,writeFile,readFile,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {registerExchange} from '../../electron/exchange.cjs';
import {parsePeer} from '../../src/services/exchange';

test('ponte nativa distingue arquivo ausente, válido, corrompido e incompatível e respeita a posse',async()=>{
  const dir=await realpath(await mkdtemp(join(tmpdir(),'rot-contrato-')));
  const frame={url:'http://localhost:5173/'};
  const sender={mainFrame:frame};
  const handlers=new Map();
  const call=(name:string,arg?:unknown)=>handlers.get('exchange:'+name)({sender,senderFrame:frame},arg);
  try{
    registerExchange({app:{getPath:()=>dir},dialog:{showOpenDialog:async()=>({filePaths:[dir]})},
      ipcMain:{handle:(k:string,fn:Function)=>handlers.set(k,fn)}},()=>({webContents:sender}),true);
    await call('pick');
    expect(await call('read')).toEqual({text:null});
    const path=join(dir,'chaoscontrol-export.json');
    const json={contractVersion:1,app:'chaoscontrol',appVersion:'2.1.0',updatedAt:'2026-01-01T00:00:00Z',currency:'BRL',months:[],savingsTotal:0};
    await writeFile(path,JSON.stringify(json));
    expect(parsePeer((await call('read')).text).savingsTotal).toBe(0);
    for(const bad of ['{',JSON.stringify({...json,contractVersion:2})]){
      await writeFile(path,bad);
      const {text}=await call('read');
      expect(()=>parsePeer(text)).toThrow();
      await call('write',{folder:dir,text:JSON.stringify({app:'rottontina',contractVersion:1})});
      expect(await readFile(path,'utf8')).toBe(bad);
    }
  }finally{await rm(dir,{recursive:true,force:true})}
});
