import {useMemo,useState} from 'react'
import {NavLink} from 'react-router-dom'
import {ArrowDownRight,ArrowUpRight,BarChart3,PackageX} from 'lucide-react'
import type {Material,Movement} from './domain'
import {num} from './domain'
import {outgoingInDays} from './purchasing'

export function MovementAnalysis({materials,movements}:{materials:Material[];movements:Movement[]}){
 const [days,setDays]=useState<7|30>(30)
 const analysis=useMemo(()=>{
  const now=new Date()
  const rows=materials.map(material=>({material,quantity:outgoingInDays(material.id,movements,days,now)}))
  const ranked=rows.filter(x=>x.quantity>0).sort((a,b)=>b.quantity-a.quantity||a.material.name.localeCompare(b.material.name,'pt-BR'))
  return {ranked,none:rows.filter(x=>x.quantity===0),total:ranked.reduce((sum,x)=>sum+x.quantity,0)}
 },[materials,movements,days])
 const maximum=analysis.ranked[0]?.quantity||1
 const slowest=[...analysis.ranked].reverse().slice(0,5)
 return <>
  <header className="page-head"><div><p className="eyebrow">ANÁLISE DE MOVIMENTAÇÃO</p><h1>Giro dos produtos</h1><p>Veja quais itens tiveram mais e menos saídas registradas.</p></div></header>
  <div className="analytics-toolbar"><div className="period-switch" role="group" aria-label="Período de análise">{([7,30] as const).map(n=><button key={n} type="button" className={days===n?'selected':''} aria-pressed={days===n} onClick={()=>setDays(n)}>{n} dias</button>)}</div><span>Saída registrada não significa necessariamente venda.</span></div>
  <div className="analytics-summary"><div className="panel"><BarChart3 size={21}/><strong>{num(analysis.total)}</strong><span>unidades retiradas</span></div><div className="panel"><ArrowUpRight size={21}/><strong>{analysis.ranked.length}</strong><span>produtos com saída</span></div><div className="panel"><PackageX size={21}/><strong>{analysis.none.length}</strong><span>sem saída registrada</span></div></div>
  <div className="analytics-grid">
   <section className="panel"><div className="panel-title"><div><h2>Mais saídas</h2><p>Quantidade retirada do estoque no período escolhido.</p></div><ArrowUpRight size={20}/></div>{!analysis.ranked.length?<div className="empty">Nenhuma saída registrada neste período.</div>:analysis.ranked.slice(0,8).map((entry,index)=><NavLink className="rank-row" to={'/materiais?item='+encodeURIComponent(entry.material.id)} key={entry.material.id}><span className="rank-number">{String(index+1).padStart(2,'0')}</span><span className="rank-content"><strong>{entry.material.name}</strong><small>{entry.material.location||'Local não informado'}</small><span className="rank-track"><i style={{width:Math.max(3,entry.quantity/maximum*100)+'%'}}/></span></span><b>{num(entry.quantity)} <small>{entry.material.unit}</small></b></NavLink>)}</section>
   <div className="analytics-side"><section className="panel"><div className="panel-title"><div><h2>Menos saídas</h2><p>Itens com movimentação, ordenados pelo menor volume.</p></div><ArrowDownRight size={20}/></div>{!slowest.length?<div className="empty">Ainda não há saídas para comparar.</div>:slowest.map(entry=><div className="row" key={entry.material.id}><div><strong>{entry.material.name}</strong><small>{entry.material.location||'Local não informado'}</small></div><span className="badge amber">{num(entry.quantity)} {entry.material.unit}</span></div>)}</section>
   <section className="panel"><div className="panel-title"><div><h2>Sem saída registrada</h2><p>Sem histórico de retirada neste período; verifique o cadastro antes de concluir que há baixo giro.</p></div></div><div className="no-movement-list">{analysis.none.slice(0,9).map(entry=><span key={entry.material.id}>{entry.material.name}</span>)}{analysis.none.length>9&&<small>+ {analysis.none.length-9} outros produtos</small>}{!analysis.none.length&&<span>Todos os produtos tiveram saídas.</span>}</div></section></div>
  </div>
 </>
}
