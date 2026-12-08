import {useMemo,useState} from 'react'
import {NavLink} from 'react-router-dom'
import {ArrowDownRight,ArrowUpRight,BarChart3,CircleAlert,PackageOpen} from 'lucide-react'
import type {Material,Movement} from './domain'
import {num} from './domain'
import {outgoingInDays} from './purchasing'
import './movement-analysis.css'

type MovementGroup = 'with'|'without'
const groupLabels:Record<MovementGroup,string> = {with:'Com saída',without:'Sem saída'}

export function MovementAnalysis({materials,movements}:{materials:Material[];movements:Movement[]}){
 const [days,setDays]=useState<7|30>(30)
 const [selection,setSelection]=useState<MovementGroup|null>(null)
 const analysis=useMemo(()=>{
  const now=new Date()
  const rows=materials.map(material=>({material,quantity:outgoingInDays(material.id,movements,days,now)}))
  const ranked=rows.filter(x=>x.quantity>0).sort((a,b)=>b.quantity-a.quantity||a.material.name.localeCompare(b.material.name,'pt-BR'))
  const amounts=new Map<string,{label:string;quantity:number}>()
  for(const {material,quantity} of ranked){
   const label=material.unit.trim()||'Unidade não informada'
   const key=label.toLocaleLowerCase('pt-BR')
   const current=amounts.get(key)
   amounts.set(key,{label:current?.label??label,quantity:(current?.quantity??0)+quantity})
  }
  return {ranked,none:rows.filter(x=>x.quantity===0),amounts:[...amounts.values()].sort((a,b)=>a.label.localeCompare(b.label,'pt-BR'))}
 },[materials,movements,days])
 const maximum=analysis.ranked[0]?.quantity||1
 const slowest=[...analysis.ranked].reverse().slice(0,5)
 const counts={with:analysis.ranked.length,without:analysis.none.length}
 const total=counts.with+counts.without
 const share=total?counts.with/total*100:0
 const active=selection&&counts[selection]>0?selection:null
 function toggle(group:MovementGroup){
  if(counts[group]>0)setSelection(current=>current===group?null:group)
 }
 return <>
  <header className="page-head"><div><p className="eyebrow">ANÁLISE DE MOVIMENTAÇÃO</p><h1>Giro dos produtos</h1><p>Veja quais itens tiveram mais e menos saídas registradas.</p></div></header>
  <div className="analytics-toolbar"><div className="period-switch" role="group" aria-label="Período de análise">{([7,30] as const).map(n=><button key={n} type="button" className={days===n?'selected':''} aria-pressed={days===n} onClick={()=>{setDays(n);setSelection(null)}}>{n} dias</button>)}</div><strong className="movement-warning"><CircleAlert size={16} aria-hidden="true"/>Saída registrada não significa necessariamente venda.</strong></div>

  <div className="movement-overview">
   <section className="panel movement-panel" aria-labelledby="movement-distribution">
    <div className="panel-title"><div><h2 id="movement-distribution">Produtos por movimentação</h2><p>Toque numa parte do gráfico ou selecione uma opção na legenda.</p></div><BarChart3 size={20} aria-hidden="true"/></div>
    {total>0?<div className="movement-distribution">
     <div className="movement-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
       <circle cx="60" cy="60" r="47" className="movement-ring-track"/>
       {counts.without>0&&<circle cx="60" cy="60" r="47" pathLength="100" transform="rotate(-90 60 60)" strokeDasharray={counts.with>0?`${100-share} ${share}`:undefined} strokeDashoffset={counts.with>0?-share:0} className={'movement-ring-part is-without'+(active==='with'?' is-muted':'')} onClick={()=>toggle('without')}/>}
       {counts.with>0&&<circle cx="60" cy="60" r="47" pathLength="100" transform="rotate(-90 60 60)" strokeDasharray={counts.without>0?`${share} ${100-share}`:undefined} className={'movement-ring-part is-with'+(active==='without'?' is-muted':'')} onClick={()=>toggle('with')}/>}
      </svg>
      <div className="movement-ring-label" aria-live="polite" aria-atomic="true"><strong>{num(active?counts[active]:total)}</strong><small>{active?groupLabels[active]:total===1?'Produto':'Produtos'}</small></div>
     </div>
     <div className="movement-ring-legend" role="group" aria-label="Detalhar produtos por movimentação">
      {(['with','without'] as const).map(group=><button type="button" key={group} className={'movement-legend-option is-'+group} aria-pressed={active===group} disabled={!counts[group]} onClick={()=>toggle(group)}>
       <span className="movement-legend-key" aria-hidden="true"/>
       <span>{groupLabels[group]}</span><strong>{num(counts[group])}</strong>
      </button>)}
     </div>
    </div>:<p className="empty">Nenhum produto cadastrado para analisar.</p>}
   </section>
   <section className="panel movement-panel" aria-labelledby="movement-volume">
    <div className="panel-title"><div><h2 id="movement-volume">Quantidade retirada</h2><p>Totais separados por unidade de medida.</p></div><PackageOpen size={20} aria-hidden="true"/></div>
    {analysis.amounts.length>0?<ul className="movement-amounts">{analysis.amounts.map(({label,quantity})=><li key={label}><span>{label}</span><strong>{num(quantity)}</strong></li>)}</ul>:<p className="empty">Nenhuma retirada registrada neste período.</p>}
   </section>
  </div>

  <div className="analytics-grid">
   <section className="panel"><div className="panel-title"><div><h2>Mais saídas</h2><p>Quantidade retirada do estoque no período escolhido.</p></div><ArrowUpRight size={20} aria-hidden="true"/></div>{!analysis.ranked.length?<div className="empty">Nenhuma saída registrada neste período.</div>:analysis.ranked.slice(0,8).map((entry,index)=><NavLink className="rank-row" to={'/materiais?item='+encodeURIComponent(entry.material.id)} key={entry.material.id}><span className="rank-number">{String(index+1).padStart(2,'0')}</span><span className="rank-content"><strong>{entry.material.name}</strong><small>{entry.material.location||'Local não informado'}</small><span className="rank-track" aria-hidden="true"><i style={{width:Math.max(3,entry.quantity/maximum*100)+'%'}}/></span></span><b>{num(entry.quantity)} <small>{entry.material.unit}</small></b></NavLink>)}</section>
   <div className="analytics-side"><section className="panel"><div className="panel-title"><div><h2>Menos saídas</h2><p>Itens com movimentação, ordenados pelo menor volume.</p></div><ArrowDownRight size={20} aria-hidden="true"/></div>{!slowest.length?<div className="empty">Ainda não há saídas para comparar.</div>:slowest.map(entry=><div className="row" key={entry.material.id}><div><strong>{entry.material.name}</strong><small>{entry.material.location||'Local não informado'}</small></div><span className="badge amber">{num(entry.quantity)} {entry.material.unit}</span></div>)}</section>
   <section className="panel"><div className="panel-title"><div><h2>Sem saída registrada</h2><p>Sem histórico de retirada neste período. <strong>Verifique o cadastro antes de concluir que há baixo giro.</strong></p></div></div><div className="no-movement-list">{analysis.none.slice(0,9).map(entry=><span key={entry.material.id}>{entry.material.name}</span>)}{analysis.none.length>9&&<small>+ {analysis.none.length-9} outros produtos</small>}{!analysis.none.length&&<span>{total?'Todos os produtos tiveram saídas.':'Nenhum produto cadastrado.'}</span>}</div></section></div>
  </div>
 </>
}
