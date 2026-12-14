import { useApp } from '../../store/AppContext';
import { bridge, disconnectExchange, pickExchange, refreshExchange, useExchange } from '../../services/exchange';
import { getTodayIso } from '../../utils/tableUtils';
import { formatCurrencyBRL } from '../../utils/currency';

export function ExchangePanel({settings=false}:{settings?:boolean}){
  useApp(); // Garante re-render imediato ao alternar o Modo Privacidade (esconder valores)
  const {folder,peer,readStatus,writeStatus}=useExchange();
  if(!settings && !folder)return null;
  const month=getTodayIso().slice(0,7);
  const row=peer?.months.find(m=>m.month===month);
  return <section className="card stack-sm" aria-label="Integração com o Chaos Control">
    <div className="flex-between flex-wrap"><strong>Chaos Control · pasta compartilhada</strong>
      {folder && <button className="btn btn-sm" onClick={refreshExchange}>Atualizar agora</button>}</div>
    {settings && (bridge()?<div className="stack-sm"><span style={{overflowWrap:'anywhere'}}>{folder || 'Escolha a mesma pasta nos dois aplicativos.'}</span>
      <button className="btn" onClick={pickExchange}>{folder?'Trocar pasta':'Escolher pasta compartilhada'}</button>
      {folder && <button className="btn btn-sm" onClick={disconnectExchange}>Desconectar pasta</button>}</div>:
      <span>A seleção de pasta está disponível no aplicativo para PC ou Android. Na web, use a importação manual no Gestor.</span>)}
    {peer && <><small>Atualizado em {new Date(peer.updatedAt).toLocaleString('pt-BR')}{readStatus?' · última leitura válida':''}</small>
      <div>Caixinhas acumuladas: <strong>{formatCurrencyBRL(peer.savingsTotal)}</strong></div>
      {row?<div>Saldo disponível do mês ({month}): <strong>{formatCurrencyBRL(row.balance)}</strong></div>:<small>Mês atual sem resumo publicado.</small>}</>}
    {readStatus && <small role="status">{readStatus}</small>}{writeStatus && <small role="status">{writeStatus}</small>}
  </section>;
}
