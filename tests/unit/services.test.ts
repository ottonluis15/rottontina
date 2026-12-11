import {expect,test,vi} from 'vitest';
import {parsePeer} from '../../src/services/exchange';
import {parseChaosBackupJsonText} from '../../src/utils/chaosControlParser';
import {computeHabitStreaks,parseTimeLabelToMinutes} from '../../src/utils/habitUtils';
import {hashPinWithSalt,verifySecurityPin,DEFAULT_SECURITY_CONFIG} from '../../src/services/securityService';
import {createRecurringRuleAndMaterialize,loadWeekTasksWithRecurring} from '../../src/services/weeklyService';
import {createRepository} from '../../src/db/repository';
import {restoreTrashEntry} from '../../src/services/trashService';
import {inspectBackupZip,applyBackupZip} from '../../src/services/backupService';
import {zipSync,strToU8} from 'fflate';

const peer={app:'chaoscontrol',appVersion:'2.1.0',contractVersion:1,currency:'BRL',updatedAt:'2026-12-01T00:00:00Z',months:[{month:'2026-12',income:20,expense:5,savings:2,balance:13}],savingsTotal:2};
test('contrato válido aceita campos de extensão',()=>expect(parsePeer(JSON.stringify({...peer,extra:true})).months).toEqual(peer.months));
test.each(['{',JSON.stringify({...peer,contractVersion:2}),JSON.stringify({...peer,months:[...peer.months,...peer.months]})])('contrato inválido é rejeitado',text=>expect(()=>parsePeer(text)).toThrow());
test('parser distingue backup nativo de JSON corrompido',()=>{
  expect(parseChaosBackupJsonText(JSON.stringify({Version:1,Movements:[],Pockets:[],Transfers:[]}),'teste','id').ok).toBe(true);
  expect(parseChaosBackupJsonText('{','teste','id').ok).toBe(false);
});
test('horário inválido com sufixo não entra na rotina',()=>{
  expect(parseTimeLabelToMinutes('07:30')).toBe(450);
  expect(parseTimeLabelToMinutes('07:309')).toBeNull();
});
test('streak atravessa fevereiro bissexto e ignora dias duplicados',()=>{
  expect(computeHabitStreaks(['2024-02-28','2024-02-29','2024-02-29','2024-03-01'],'2024-03-02')).toMatchObject({currentStreak:3,bestStreak:3});
});
test('PIN correto e incorreto com o mesmo salt',async()=>{
 const salt='0123456789abcdef';
 const cfg={...DEFAULT_SECURITY_CONFIG,pinSalt:salt,pinHash:await hashPinWithSalt('1234',salt)};
 expect(await verifySecurityPin('1234',cfg)).toBe(true);
 expect(await verifySecurityPin('4321',cfg)).toBe(false);
});
test('recorrência respeita início, dias e materialização única',async()=>{
 await createRecurringRuleAndMaterialize({text:'Revisão',days:['seg','sex'],startWeekKey:'2026-12-07'});
 expect((await loadWeekTasksWithRecurring('2026-11-30')).tasks).toHaveLength(0);
 for(let i=0;i<2;i++)expect((await loadWeekTasksWithRecurring('2026-12-14')).tasks.map(t=>t.day).sort()).toEqual(['seg','sex']);
});
test('restauração da lixeira conserva o item original',async()=>{
 const repo=createRepository('exemplo');
 const item=await repo.save({id:'a',createdAt:'2026-01-01',updatedAt:''});
 const trash=await repo.softDelete(item.id,'Exemplo');
 expect(await repo.getById(item.id)).toBeNull();
 expect(await restoreTrashEntry(trash!)).toBe(true);
 expect((await repo.getById(item.id))?.id).toBe(item.id);
});
test('backup rejeita ZIP inválido e recupera preferências no merge',async()=>{
 await expect(inspectBackupZip(new File(['erro'],'ruim.zip'))).rejects.toThrow();
 const payload={format:'rottontina-backup',schemaVersion:1,entities:[],kv:[{key:'cor-teste',value:'azul',updatedAt:new Date().toISOString()}],trash:[],mediaIndex:[]};
 const bytes=zipSync({'backup.json':strToU8(JSON.stringify(payload))});
 const info=await inspectBackupZip(new File([bytes],'teste.zip'));
 await applyBackupZip(info,'merge');
 const {getSettingValue}=await import('../../src/db/repository');
 expect(await getSettingValue('cor-teste','')).toBe('azul');
});
test('busca encontra tarefa sem acento e encaminha ao item',async()=>{
 const repo=createRepository('weekly_tasks');
 await repo.save({id:'busca',text:'Revisão',weekKey:'2026-12-07',day:'seg',createdAt:'2026-12-07',updatedAt:''} as any);
 const postMessage=vi.fn();const worker={postMessage,onmessage:null as any};
 vi.stubGlobal('self',worker);
 await import('../../src/search/index.worker');
 worker.onmessage({data:{type:'start',diaryLocked:true}});
 await vi.waitFor(()=>expect(postMessage).toHaveBeenCalled());
 worker.onmessage({data:{type:'query',query:'revisao',limit:10}});
 expect(postMessage.mock.lastCall?.[0].hits.some((h:any)=>h.title==='Revisão' && h.target.id==='busca')).toBe(true);
});
