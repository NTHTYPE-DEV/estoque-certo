import {useEffect,useState} from 'react'
import {NavLink} from 'react-router-dom'
import {CalendarDays,RefreshCw,ShoppingCart,AlertTriangle,Clock3} from 'lucide-react'
import type {Material,Movement,Offer,Supplier} from './domain'
import {money,num} from './domain'
import {calculatePurchasePlan,type Cadence,type PurchasePlan} from './purchasing'
import {supabase} from './supabase'

type Props={materials:Material[];movements:Movement[];offers:Offer[];suppliers:Supplier[];log:(level:'info'|'error',message:string)=>void}
const date=(value:Date)=>value.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'})
export function PurchasingPage({materials,movements,offers,suppliers,log}:Props){
 const [cadence,setCadence]=useState<Cadence>('weekly')
 const [plan,setPlan]=useState<PurchasePlan|null>(null)
 const [scheduled,setScheduled]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 useEffect(()=>{let active=true;supabase?.from('purchase_batches').select('scheduled_at').eq('status','scheduled').maybeSingle().then(({data})=>{if(active)setScheduled(data?.scheduled_at||null)});return()=>{active=false}},[])
 function generate(){const next=calculatePurchasePlan(materials,movements,offers,suppliers,cadence);setPlan(next);log('info','Plano de compra '+(cadence==='weekly'?'semanal':'mensal')+' gerado: '+next.lines.length+' itens')}
 async function schedule(){if(!supabase)return;setBusy(true);setError('');setNotice('');try{const {error:rpcError}=await supabase.rpc('schedule_purchase',{p_cadence:cadence});if(rpcError)throw rpcError;const {data,error:readError}=await supabase.from('purchase_batches').select('scheduled_at').eq('status','scheduled').single();if(readError)throw readError;setScheduled(data.scheduled_at);setNotice('Agendamento confirmado. O banco gerará os pedidos para os itens baixos após uma hora.');log('info','Compra '+(cadence==='weekly'?'semanal':'mensal')+' agendada para '+data.scheduled_at)}catch(e){const msg=e instanceof Error?e.message:'Não foi possível agendar.';setError(msg);log('error',msg)}finally{setBusy(false)}}
 return <>
  <header className="page-head"><div><p className="eyebrow">COMPRA AUTOMÁTICA</p><h1>Plano de compra</h1><p>Confira a previsão e programe a geração dos pedidos para daqui a uma hora.</p></div></header>
  <div className="purchase-layout">
   <section className="panel">
    <div className="panel-title"><div><h2>Escolha o ciclo</h2><p>A quantidade cobre o próximo ciclo e preserva o estoque mínimo.</p></div><ShoppingCart size={22}/></div>
    <div className="purchase-options" role="group" aria-label="Ciclo de compras">
     <button type="button" className={cadence==='weekly'?'purchase-option selected':'purchase-option'} aria-pressed={cadence==='weekly'} onClick={()=>{setCadence('weekly');setPlan(null)}}><strong>Semanal</strong><span>7 dias a partir da geração. Se gerar na sexta, cobre até a quinta seguinte.</span></button>
     <button type="button" className={cadence==='monthly'?'purchase-option selected':'purchase-option'} aria-pressed={cadence==='monthly'} onClick={()=>{setCadence('monthly');setPlan(null)}}><strong>Mensal</strong><span>Até a véspera do mesmo dia no próximo mês, com ajuste para meses mais curtos.</span></button>
    </div>
    <button type="button" className="button secondary purchase-generate" onClick={generate}><RefreshCw size={17}/>{plan?'Recalcular previsão':'Visualizar previsão'}</button>
    <button type="button" className="button primary purchase-generate" disabled={busy||!!scheduled||!materials.some(m=>Number(m.minimum)>0&&Number(m.quantity)<Number(m.minimum))} onClick={schedule}><Clock3 size={17}/>{busy?'Agendando...':'Agendar pedidos para daqui a 1 hora'}</button>
    {scheduled&&<p className="purchase-scheduled">Compra já agendada para {new Date(scheduled).toLocaleString('pt-BR')}. <NavLink to="/pedidos">Acompanhar ou cancelar</NavLink></p>}
    {error&&<div className="notice error" role="alert">{error}</div>}{notice&&<div className="notice success" role="status">{notice}</div>}
    <p className="purchase-note">Regra: comprar = máximo entre zero e (estoque mínimo + consumo médio diário × dias do ciclo − saldo atual). Saídas dos últimos 30 dias formam a média; sem saídas, o cálculo usa só o mínimo.</p>
   </section>
   <aside className="panel purchase-info"><div className="stat-top"><span>Como funciona</span><i><CalendarDays size={19}/></i></div><h2>Uma hora para revisar</h2><p>Ao completar uma hora, o banco consulta novamente os saldos: somente itens abaixo do mínimo entram em pedidos internos, agrupados por distribuidor. Pedidos já abertos contam como produtos a caminho.</p><div className="hint"><AlertTriangle size={17}/> O envio ao distribuidor é manual. O estoque só aumenta após confirmar o recebimento em Pedidos.</div></aside>
  </div>
  {plan&&<section className="panel purchase-results" aria-live="polite"><div className="panel-title"><div><h2>Previsão {plan.cadence==='weekly'?'semanal':'mensal'}</h2><p>Gerado em {date(plan.generatedAt)} · cobre até {date(plan.through)} · próximo ciclo em {date(plan.nextRun)} ({plan.days} dias)</p></div><NavLink className="button secondary" to="/pedidos">Ver pedidos</NavLink></div>
   <div className="purchase-summary"><span><strong>{plan.lines.length}</strong> itens sugeridos</span><span><strong>{plan.unquoted}</strong> sem cotação recente</span><span><strong>{money(plan.estimatedTotal)}</strong> valor parcial estimado</span></div>
   {!plan.lines.length?<div className="empty">O saldo atual cobre o período escolhido e o estoque mínimo.</div>:<div className="table-wrap"><table><thead><tr><th>PRODUTO / LOCAL</th><th>SALDO</th><th>SAÍDAS / DIA</th><th>COMPRAR</th><th>FORNECEDOR SUGERIDO</th><th>CUSTO ESTIMADO</th></tr></thead><tbody>{plan.lines.map(line=><tr key={line.material.id}><td><strong>{line.material.name}</strong><small>{line.material.location||'Local não informado'} · {line.material.code||'Sem código'}</small></td><td>{num(line.stock)} {line.material.unit}</td><td>{num(line.dailyAverage)}</td><td><strong>{num(line.quantity)} {line.material.unit}</strong></td><td>{line.supplier?.name||<span className="badge amber">Pedir cotação</span>}</td><td>{line.estimatedCost===null?'A definir':money(line.estimatedCost)}</td></tr>)}</tbody></table></div>}
   <p className="fine-print">Estimativa visual: itens sem cotação não entram no valor. Ao executar, o banco recalcula o saldo e gera pedidos apenas para produtos abaixo do mínimo; o resultado pode diferir desta previsão.</p>
  </section>}
 </>
}
