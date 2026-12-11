import { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { subscribeCollections } from '../db/changes';
import { useExchange } from '../services/exchange';
import { buildAnnualReport, loadAnnualData } from '../services/retrospective';
import { exportAnnualReport, type ExportFileFormat } from '../services/exportService';
import { LazyMediaImage } from '../components/media/LazyMediaImage';
import { getTodayIso } from '../utils/tableUtils';
import './retrospective.css';

export default function RetrospectivePage(){
  const {isDiaryLocked,setRoute}=useApp();
  const exchange=useExchange();
  const today=getTodayIso();
  const current=Number(today.slice(0,4));
  const [year,setYear]=useState(current);
  const [revision,setRevision]=useState(0);
  const [loaded,setLoaded]=useState<{year:number;locked:boolean;data:Awaited<ReturnType<typeof loadAnnualData>>}|null>(null);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>subscribeCollections(()=>setRevision(n=>n+1)),[]);
  useEffect(()=>{
    let active=true;
    setError('');setStatus('');
    loadAnnualData(year,isDiaryLocked).then(data=>{
      if(active)setLoaded({data,year,locked:isDiaryLocked});
    }).catch(()=>{if(active)setError('Não foi possível carregar a retrospectiva.');});
    return ()=>{active=false;};
  },[year,isDiaryLocked,revision]);
  const report=loaded?.year===year && loaded.locked===isDiaryLocked && !error
    ? buildAnnualReport(year,today,loaded.data,exchange,isDiaryLocked):null;
  async function download(format:ExportFileFormat){
    if(!report)return;
    setBusy(true);
    try{setStatus((await exportAnnualReport(report,format)).message);}
    catch(e){setStatus(e instanceof Error ? e.message : 'Falha ao exportar a retrospectiva.');}
    finally{setBusy(false);}
  }
  return <main className="page-container narrow stack-lg annual">
    <header className="stack-sm"><h1>Retrospectiva do Ano</h1>
      <div className="flex-row flex-wrap"><label>Ano <select className="input" value={year} onChange={e=>setYear(Number(e.target.value))}>
        {Array.from({length:current-1900+1},(_,i)=>current-i).map(y=><option key={y}>{y}</option>)}</select></label>
        <button className="btn" disabled={!report||busy} onClick={()=>download('pdf')}>Exportar PDF</button>
        <button className="btn" disabled={!report||busy} onClick={()=>download('md')}>Exportar Markdown</button></div>
      <span role="status">{error||status||(!report?'Carregando…':'')}</span></header>
    {error && <button className="btn" onClick={()=>setRevision(n=>n+1)}>Tentar novamente</button>}
    {report?.sections.map(s=><section key={s.title} className="card stack-sm"><h2>{s.title}</h2>
      {s.notes.map(note=><p key={note}>{note}</p>)}
      {s.title==='Diário' && isDiaryLocked && <button className="btn" onClick={()=>setRoute('diary')}>Abrir Diário</button>}
      {s.title==='Humor e energia' && report.ratings.length>0 && <div className="annual-chart" aria-hidden="true">
        {report.ratings.map(r=><div key={r.month}><div className="annual-bars">
          <i style={{height:(r.mood??0)*20+'%'}}/><i style={{height:(r.energy??0)*20+'%'}}/></div><small>{r.month}</small></div>)}
      </div>}
      {s.title==='Humor e energia' && report.ratings.length>0 && <small>Violeta · Humor &nbsp; Verde · Energia</small>}
      {s.rows.length>0 && <div className="annual-scroll"><table><thead><tr>{s.columns.map(c=><th key={c}>{c}</th>)}</tr></thead>
        <tbody>{s.rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>}
      {!!s.memories?.length && <div className="annual-gallery">{s.memories.map((m,i)=><figure key={i}>
        <LazyMediaImage mediaId={m.mediaId} alt={m.label}/><figcaption>{m.label}</figcaption></figure>)}</div>}
    </section>)}
  </main>;
}
