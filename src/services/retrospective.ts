import { getSettingValue } from '../db/repository';
import { diaryRepository } from './diaryService';
import { habitsRepo } from './habitsService';
import { loadGoalsData, bucketListRepo } from './lifeService';
import { listFinanceEntries, loadPiggyBankGoal } from './financeService';
import { computeHabitStreaks } from '../utils/habitUtils';
import { formatCurrencyBRL } from '../utils/currency';
import type { GoalFieldEntity } from '../types';
import type { useExchange } from './exchange';

export async function loadAnnualData(year:number, locked:boolean) {
  const [diary, habits, goals, archive, bucket, entries, goal] = await Promise.all([
    locked ? Promise.resolve([]) : diaryRepository.list(), habitsRepo.list(), loadGoalsData(),
    getSettingValue<GoalFieldEntity[] | null>('retrospectiva_objetivos_'+year,null),
    bucketListRepo.list(), listFinanceEntries(), loadPiggyBankGoal()
  ]);
  return {diary, habits, fields: goals.year===year ? goals.fields : archive, bucket, entries, goal};
}

export interface AnnualSection {
  title:string;
  notes:string[];
  columns:string[];
  rows:string[][];
  memories?:{label:string;mediaId:string}[];
}
export interface AnnualReport {
  year:number;
  sections:AnnualSection[];
  ratings:{month:string;mood:number|null;energy:number|null}[];
}

function mean(values:(number|null)[]) {
  const valid=values.filter((n):n is number=>typeof n==='number');
  return valid.length ? valid.reduce((a,b)=>a+b,0)/valid.length : null;
}

const decimal=(v:number|null)=>v===null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:2});
const percent=(done:number,total:number)=>total ? decimal(done*100/total)+'%' : '—';
const brl=(value:number|null)=>value===null?'—':formatCurrencyBRL(value/100);
const daysBetween=(start:string,end:string)=>1+(Date.parse(end)-Date.parse(start))/86400000;

export function buildAnnualReport(year:number,today:string,data:Awaited<ReturnType<typeof loadAnnualData>>,
  exchange:ReturnType<typeof useExchange>,locked:boolean):AnnualReport {
  const start=year+'-01-01';
  const end=today<year+'-12-31'?today:year+'-12-31';
  const within=(day:string)=>day>=start && day<=end;
  const months=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0'));
  const labels=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const pages=locked?[]:data.diary.filter(d=>within(d.date));
  const ratings=months.map((key,i)=>{
    const group=pages.filter(d=>d.date.startsWith(key));
    return {month:labels[i],mood:mean(group.map(d=>d.mood)),energy:mean(group.map(d=>d.energy))};
  });
  const sections:AnnualSection[]=[];
  const written=pages.filter(d=>d.title.trim() || d.coverImageId || d.blocks.some(b=>b.mediaId ||
    b.html.replace(/<[^>]*>|&nbsp;|\u00a0/g,' ').trim()));
  const days=new Set(written.map(d=>d.date)).size;
  sections.push({title:'Diário',notes:locked?['Desbloqueie o Diário para incluir estes indicadores.']:
    [days+(days===1?' dia escrito de ':' dias escritos de ')+daysBetween(start,year+'-12-31')+' dias no ano.',pages.length+' páginas registradas no período.'],columns:[],rows:[]});
  const sleepMean = mean(pages.map(d=>d.sleepHours ?? null));
  const waterMean = mean(pages.map(d=>d.waterLiters ?? null));
  const healthSummary = sleepMean !== null || waterMean !== null
    ? ['Sono médio: ' + (sleepMean !== null ? decimal(sleepMean) + 'h' : '—') + ' · Água média: ' + (waterMean !== null ? decimal(waterMean) + 'L' : '—')]
    : [];
  sections.push({title:'Humor e energia',notes:locked?['Diário bloqueado.']:[
    'Média anual de humor: '+decimal(mean(pages.map(d=>d.mood)))+' · Energia: '+decimal(mean(pages.map(d=>d.energy))),
    ...healthSummary,
    'Escala de 1 a 5. Meses sem avaliação aparecem com travessão.'],
    columns:locked?[]:['Mês','Humor','Energia'],rows:locked?[]:ratings.map(r=>[r.month,decimal(r.mood),decimal(r.energy)])});

  const habits=data.habits.flatMap(h=>{
    const dates=[...new Set(h.completedDates.filter(within))].sort();
    const created=new Date(h.createdAt).toLocaleDateString('sv-SE');
    const first=[created,dates[0]??created].sort()[0];
    const eligible=daysBetween(first>start?first:start,end);
    if(!(eligible>0))return [];
    return [{name:h.name,done:dates.length,eligible,streak:computeHabitStreaks(dates,end).bestStreak}];
  }).sort((a,b)=>b.done/b.eligible-a.done/a.eligible || b.streak-a.streak || a.name.localeCompare(b.name,'pt-BR'));
  const best=habits[0];
  const tied=best?.done ? habits.filter(h=>h.done*best.eligible===best.done*h.eligible).map(h=>h.name) : [];
  sections.push({title:'Hábitos',notes:['Constância geral: '+percent(habits.reduce((n,h)=>n+h.done,0),habits.reduce((n,h)=>n+h.eligible,0)),
    'Hábito mais constante: '+(tied.join(', ')||'sem conclusões no ano'),
    'A constância considera os dias elegíveis de cada hábito cadastrado, até o fim do período.'],
    columns:['Hábito','Dias concluídos / elegíveis','Constância','Melhor sequência'],rows:habits.map(h=>[h.name,h.done+' / '+h.eligible,percent(h.done,h.eligible),h.streak+' dias'])});
  const fields=data.fields??[];
  const goals=fields.flatMap(f=>f.items);
  sections.push({title:'Objetivos',notes:[data.fields?'Conclusão geral: '+goals.filter(g=>g.done).length+' de '+goals.length+' ('+percent(goals.filter(g=>g.done).length,goals.length)+')':'Sem histórico de objetivos para este ano.'],
    columns:['Campo','Concluídos / total','Conclusão'],rows:fields.map(f=>{
      const done=f.items.filter(i=>i.done).length;return [f.name,done+' / '+f.items.length,percent(done,f.items.length)];
    })});
  const memories=data.bucket.filter(b=>b.done && b.completedDate && within(b.completedDate)).sort((a,b)=>a.completedDate!.localeCompare(b.completedDate!));
  sections.push({title:'Antes de morrer',notes:[memories.length+' itens concluídos.'],columns:['Data','Conquista','Memória'],rows:memories.map(b=>[b.completedDate!.split('-').reverse().join('/'),b.text,b.note]),
    memories:memories.flatMap(b=>b.memoryMediaId?[{label:b.text,mediaId:b.memoryMediaId}]:[])});

  const movement=new Map<string,number>();
  const balance=new Map<string,number>();
  const peer=exchange.peer;
  if(exchange.folder && peer){
    for(const m of peer.months)movement.set(m.month,Math.round(m.savings*100));
    // Recua a partir do saldo publicado somente enquanto todos os fluxos intermediários são conhecidos.
    const cut=new Date(peer.updatedAt);
    cut.setDate(1);
    let sum=Math.round(peer.savingsTotal*100);
    while(cut.getFullYear()>=year){
      const key=cut.getFullYear()+'-'+String(cut.getMonth()+1).padStart(2,'0');
      balance.set(key,sum);
      const flow=movement.get(key);
      if(flow===undefined)break;
      sum-=flow;cut.setMonth(cut.getMonth()-1);
    }
  }else if(!exchange.folder){
    let sum=0;
    for(const e of data.entries.filter(e=>e.type==='cofrinho')){
      const cents=Math.round(e.amount*100);
      if(e.monthKey<months[0])sum+=cents;
      movement.set(e.monthKey,(movement.get(e.monthKey)??0)+cents);
    }
    for(const key of months){sum+=movement.get(key)??0;balance.set(key,sum);}
  }
  const target=data.goal.targetAmount;
  const notes=[exchange.folder?'Fonte: Chaos Control'+(peer?' · atualizado em '+new Date(peer.updatedAt).toLocaleString('pt-BR'):' · aguardando publicação'):'Fonte: lançamentos manuais do Rottontina.',
    'Meta atual: '+data.goal.name+' · '+formatCurrencyBRL(target),'Travessão indica valor indisponível.'];
  if(exchange.folder && exchange.readStatus)notes.push(exchange.readStatus);
  sections.push({title:'Evolução do cofrinho',notes,columns:['Mês','Variação','Saldo acumulado','% da meta atual'],
    rows:months.map((key,i)=>{
      const elapsed=key<=today.slice(0,7);
      const total=elapsed?balance.get(key)??null:null;
      const flow=elapsed?movement.get(key)??(exchange.folder?null:0):null;
      return [labels[i],brl(flow),brl(total),total===null?'—':percent(total,target*100)];
    })});
  return {year,sections,ratings:locked?[]:ratings};
}
