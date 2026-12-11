import { useEffect, useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { APP_VERSION } from '../config/appInfo';
import { getSettingValue, setSettingValue } from '../db/repository';
import { subscribeCollections } from '../db/changes';
import { diaryRepository } from './diaryService';
import { habitsRepo } from './habitsService';
import { goalFieldsRepo } from './lifeService';
import { loadPiggyBankGoal } from './financeService';
import { computeHabitStreaks } from '../utils/habitUtils';
import { getTodayIso } from '../utils/tableUtils';
import type { RouteKey } from '../types';

export interface ExchangeBridge {
  folder(): Promise<{folder:string}>;
  disconnect():Promise<void>;
  pick(): Promise<{folder:string}>;
  read(): Promise<{text?:string|null}>;
  write(arg:{text:string;folder:string}):Promise<void>;
  takeLink():Promise<string|null|{route?:string}>;
  onLink?(fn:()=>void):()=>void;
}
const android = registerPlugin<ExchangeBridge>('SharedExchange');
export function bridge() {
  return window.rottontinaDesktop?.exchange ?? (Capacitor.getPlatform()==='android' ? android : null);
}
interface Month {month:string; income:number; expense:number; savings:number; balance:number}
interface Peer {updatedAt:string; months:Month[]; savingsTotal:number}
const monthPattern=/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
function money(v:unknown):v is number {
  return typeof v==='number' && Number.isSafeInteger(Math.round(v*100)) && Math.round(v*100)/100===v;
}
function validDay(day:string) {
  const date = new Date(day+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===day;
}
/** Valida os campos conhecidos e descarta extensões sem misturar versões. */
export function parsePeer(text:string):Peer {
  const p=JSON.parse(text);
  if (!p || typeof p!=='object' || !('contractVersion' in p)) throw Error('Arquivo sem contrato.');
  if (p.contractVersion!==1) throw Error('Versão de contrato desconhecida.');
  if (p.app!=='chaoscontrol' || p.currency!=='BRL' || typeof p.appVersion!=='string' || !p.appVersion.trim() ||
      typeof p.updatedAt!=='string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(p.updatedAt) ||
      !Number.isFinite(Date.parse(p.updatedAt)) || !validDay(p.updatedAt.slice(0,10)) || !money(p.savingsTotal) || !Array.isArray(p.months)) throw Error('Resumo financeiro inválido.');
  const seen=new Set<string>();
  const months:Month[]=p.months.map((m:Month)=>{
    if (!m || typeof m.month!=='string' || !monthPattern.test(m.month) || seen.has(m.month) ||
        ![m.income,m.expense,m.savings,m.balance].every(money) || m.income<0 || m.expense<0 ||
        Math.round(m.balance*100)!==Math.round(m.income*100)-Math.round(m.expense*100)-Math.round(m.savings*100))
      throw Error('Valores mensais inválidos.');
    seen.add(m.month);
    return {month:m.month,income:m.income,expense:m.expense,savings:m.savings,balance:m.balance};
  });
  return {updatedAt:p.updatedAt,months,savingsTotal:p.savingsTotal};
}

export async function ownExport() {
  const [goal,habits,diary,areas]=await Promise.all([loadPiggyBankGoal(),habitsRepo.list(),diaryRepository.list(),goalFieldsRepo.list()]);
  const today=getTodayIso();
  const entries=diary.filter(d=>d.date.slice(0,7)===today.slice(0,7) && d.date<=today);
  const mean=(key:'mood'|'energy')=>{
    const vals=entries.map(d=>d[key]).filter((v):v is NonNullable<typeof v>=>v!=null);
    return vals.length ? Math.round(100*vals.reduce((a,b)=>a+b,0)/vals.length)/100 : 0;
  };
  const goals=areas.flatMap(a=>a.items);
  return {contractVersion:1,app:'rottontina',appVersion:APP_VERSION,updatedAt:new Date().toISOString(),
    savingsGoal:{name:goal.name,target:Math.round(goal.targetAmount*100)/100},
    summary:{habitsStreakBest:habits.reduce((best,h)=>Math.max(best,computeHabitStreaks(h.completedDates,today).bestStreak),0),
      moodAvgMonth:mean('mood'),energyAvgMonth:mean('energy'),goalsDonePct:goals.length?Math.round(100*goals.filter(g=>g.done).length/goals.length):0}};
}

interface State {folder:string;peer:Peer|null;readStatus:string;writeStatus:string;months:string[]}
let state:State={folder:'',peer:null,readStatus:'',writeStatus:'',months:[]};
const listeners=new Set<()=>void>();
function update(patch:Partial<State>){state={...state,...patch};listeners.forEach(fn=>fn());}
function subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};}
export const useExchange=()=>useSyncExternalStore(subscribe,()=>state);
let queue=Promise.resolve();
function enqueue(fn:()=>Promise<void>){queue=queue.then(fn).catch(e=>update({readStatus:e instanceof Error?e.message:'Pasta indisponível.'}));return queue;}
async function publish(){
  const native=bridge();
  if(!native || !state.folder)return;
  try {
    await native.write({folder:state.folder,text:JSON.stringify(await ownExport(),null,2)});
    update({writeStatus:''});
  } catch(e){update({writeStatus:e instanceof Error?e.message:'Falha ao publicar resumo.'});}
}
async function readPeer(){
  const native=bridge();
  if(!native || !state.folder)return;
  try {
    const {text}=await native.read();
    if(text==null){update({readStatus:'Arquivo do Chaos Control ausente.'});return;}
    update({peer:parsePeer(text),readStatus:''});
  }catch(e){update({readStatus:'Falha na leitura. '+(e instanceof Error?e.message:'Arquivo inválido.')});}
}
export const refreshExchange=()=>enqueue(readPeer);
async function configure(pick:boolean){
  const native=bridge();
  if(!native)return;
  const {folder}=await (pick?native.pick():native.folder());
  if(folder!==state.folder) update({folder,peer:null,readStatus:'',writeStatus:''});
  await readPeer();
  await publish();
}
export const disconnectExchange=()=>enqueue(async()=>{
  await bridge()?.disconnect();
  update({folder:'',peer:null,readStatus:'',writeStatus:''});
});
export const pickExchange=()=>enqueue(()=>configure(true));
export const chooseMonth=(month:string,on:boolean)=>enqueue(async()=>{
  const months=state.months.filter(m=>m!==month);
  if(on)months.push(month);
  await setSettingValue('exchange_months',months);
  update({months});
});
async function loadMonths(){
  const raw=await getSettingValue<unknown>('exchange_months',[]);
  update({months:Array.isArray(raw)?raw.filter(v=>typeof v==='string' && monthPattern.test(v)):[]});
}

export function useExchangeLifecycle(ready:boolean,navigate:(r:RouteKey)=>void){
  useEffect(()=>{
    if(!ready)return;
    const native=bridge();
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    const link=async()=>{
      const result=await native?.takeLink();
      const route=typeof result==='string'?result:result?.route;
      if(!active || !route)return;
      if(['calculator','settings','home','gestor','sync'].includes(route)){
        navigate(route==='sync'?'gestor':route as RouteKey);
        void refreshExchange();
      }
    };
    void enqueue(async()=>{await loadMonths();if(active){await configure(false);await link();}});
    const change=subscribeCollections(names=>{
      if(!names.some(n=>['*','finance_piggy_goal_v1','habits','goal_fields','diary_entries'].includes(n)))return;
      if(names.includes('*'))void enqueue(loadMonths);
      clearTimeout(timer);timer=setTimeout(()=>void enqueue(publish),300);
    });
    let lastDay = getTodayIso();
    const focus = () => {
      if (document.visibilityState !== 'visible') return;
      void enqueue(async () => {
        await readPeer();
        const today = getTodayIso();
        if (today !== lastDay) {
          lastDay = today;
          await publish();
        }
        await link();
      });
    };
    const routeEvent=()=>void enqueue(link);
    const stop=window.rottontinaDesktop?.exchange?.onLink?.(routeEvent);
    window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
    window.addEventListener('rottontina-link',routeEvent);
    return ()=>{active=false;clearTimeout(timer);change();stop?.();window.removeEventListener('focus',focus);
      document.removeEventListener('visibilitychange',focus);window.removeEventListener('rottontina-link',routeEvent);};
  },[ready,navigate]);
}
