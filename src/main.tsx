import React, {useEffect,useMemo,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,NavLink,Route,Routes,useLocation,useNavigate} from 'react-router-dom'
import {LayoutDashboard,Boxes,ArrowLeftRight,ClipboardList,Truck,Scale,LogOut,Plus,Search,PackageCheck,AlertTriangle,Clock3,Menu,X,QrCode,Download,Printer,TrendingUp} from 'lucide-react'
import QRCode from 'qrcode'
import type {Session} from '@supabase/supabase-js'
import {supabase,configured} from './supabase'
import {type Material,type Supplier,type Offer,type Movement,validateMaterial,nextStock,unitPrice,need,priority,num,money} from './domain'
import './style.css'
import './login.css'

const db=supabase
const navigation=[['/', 'Visão geral',LayoutDashboard],['/materiais','Materiais',Boxes],['/movimentacoes','Movimentações',ArrowLeftRight],['/reposicao','Reposição',ClipboardList],['/fornecedores','Fornecedores',Truck],['/comparar','Comparar preços',Scale]] as const
const errorText=(e:unknown)=>e instanceof Error?e.message:typeof e==='object'&&e&&'message' in e?String(e.message):'Não foi possível concluir a operação.'
const check=(e:{message:string}|null)=>{if(e)throw e}
const field=(f:FormData,k:string)=>String(f.get(k)||'').trim()
const today=()=>new Date().toLocaleDateString('en-CA')
function App(){
 const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true)
 useEffect(()=>{if(!db){setLoading(false);return} db.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false)});const {data}=db.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>data.subscription.unsubscribe()},[])
 if(loading)return <div className="center">Carregando...</div>
 if(!configured||!db)return <div className="center"><div className="setup"><Brand/><h1>Conecte seu banco de dados</h1><p>O projeto está preparado para usar o Supabase. Configure o arquivo <code>.env</code> e execute a migração indicada no README.</p><p>Os dados não são simulados: após a configuração, o login e os registros usarão o banco conectado.</p></div></div>
 if(!session)return <Login/>
 return <BrowserRouter><Workspace session={session}/></BrowserRouter>
}
function Brand(){return <div className="brand"><span className="brand-icon"><PackageCheck size={22}/></span><span>estoque<span className="brand-accent">certo</span><small>GESTÃO INTELIGENTE</small></span></div>}
function Login(){
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[creating,setCreating]=useState(false)
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setNotice('')
  const f=new FormData(e.currentTarget),email=field(f,'email'),password=field(f,'password')
  try {
   if(creating){
    if(password.length<6) throw new Error('Use uma senha com pelo menos 6 caracteres.')
    const {data,error}=await db!.auth.signUp({email,password})
    if(error) throw error
    if(!data.session) setNotice('Cadastro solicitado. Confira seu e-mail para confirmar a conta; depois entre.')
    else setNotice('Conta criada com sucesso.')
   } else {
    const {error}=await db!.auth.signInWithPassword({email,password})
    if(error) throw error
   }
  } catch(e){setError(creating?'Não foi possível cadastrar. Confira o e-mail, a senha e se o cadastro está habilitado no Supabase.':'Não foi possível entrar. Confira seu e-mail e senha.')}
  finally{setBusy(false)}
 }
 return <div className="login-screen"><div className="login-intro"><Brand/><div><p className="eyebrow">ESTOQUE CERTO</p><h1>Decisões melhores começam com um estoque organizado.</h1><p>Controle materiais, identifique prioridades e compare fornecedores em um só lugar.</p></div><small>Projeto Integrador · IFSC</small></div><div className="login-area"><form className="login-form" onSubmit={submit}><p className="eyebrow">BEM-VINDO</p><h2>{creating?'Criar sua conta':'Entrar na sua conta'}</h2><p>{creating?'Use seu e-mail para começar a organizar seus materiais.':'Acesse o painel para acompanhar seu estoque.'}</p><label>E-mail<input name="email" type="email" required autoComplete="email" placeholder="seu@email.com"/></label><label>Senha<input name="password" type="password" required minLength={creating?6:1} autoComplete={creating?'new-password':'current-password'} placeholder="Sua senha"/></label>{error&&<div className="notice error" role="alert">{error}</div>}{notice&&<div className="notice success" role="status">{notice}</div>}<button disabled={busy} className="button primary">{busy?'Aguarde...':creating?'Criar conta':'Entrar'}</button><button className="login-switch" type="button" onClick={()=>{setCreating(!creating);setError('');setNotice('')}}>{creating?'Já tenho conta. Entrar':'Primeiro acesso? Criar conta'}</button></form></div></div>
}
function Workspace({session}:{session:Session}){
 const [materials,setMaterials]=useState<Material[]>([]),[suppliers,setSuppliers]=useState<Supplier[]>([]),[offers,setOffers]=useState<Offer[]>([]),[movements,setMovements]=useState<Movement[]>([]),[message,setMessage]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[modal,setModal]=useState(''),[editing,setEditing]=useState<Material|null>(null),[editingSupplier,setEditingSupplier]=useState<Supplier|null>(null),[menu,setMenu]=useState(false)
 const nav=useNavigate()
 async function refresh(){const results=await Promise.all([db!.from('materials').select('*').order('name'),db!.from('suppliers').select('*').order('name'),db!.from('offers').select('*').order('quoted_at',{ascending:false}),db!.from('movements').select('*').order('created_at',{ascending:false})]);results.forEach(r=>check(r.error));setMaterials((results[0].data||[]) as Material[]);setSuppliers((results[1].data||[]) as Supplier[]);setOffers((results[2].data||[]) as Offer[]);setMovements((results[3].data||[]) as Movement[])}
 useEffect(()=>{refresh().catch(e=>setErr(errorText(e)))},[])
 async function action(fn:()=>Promise<void>,success:string){setBusy(true);setErr('');setMessage('');try{await fn();await refresh();setModal('');setEditing(null);setEditingSupplier(null);setMessage(success)}catch(e){setErr(errorText(e))}finally{setBusy(false)}}
 const create=(name:string)=>{setErr('');setMessage('');setEditing(null);setEditingSupplier(null);setModal(name)}
 const materialName=(id:string)=>materials.find(m=>m.id===id)?.name||'Material indisponível'
 const supplierName=(id:string)=>suppliers.find(s=>s.id===id)?.name||'Fornecedor indisponível'
 const shortages=materials.filter(need).sort((a,b)=>Number(a.quantity)/Number(a.minimum)-Number(b.quantity)/Number(b.minimum))
 const compare=(id:string)=>{nav('/comparar?material='+encodeURIComponent(id));setMenu(false)}
 async function remove(table:'materials'|'suppliers'|'offers',id:string){if(!window.confirm('Confirma a exclusão? Essa ação não pode ser desfeita.'))return;await action(async()=>{const {error}=await db!.from(table).delete().eq('id',id);check(error)},'Registro excluído.')}
 const context={materials,suppliers,offers,movements,shortages,create,materialName,supplierName,compare,remove,setEditing,setEditingSupplier,setModal,action}
 return <div className="app"><aside className={'sidebar '+(menu?'open':'')}><Brand/><div className="nav-label">MENU PRINCIPAL</div><nav>{navigation.map(([to,label,Icon])=><NavLink key={to} end={to==='/'} to={to} onClick={()=>setMenu(false)}><Icon size={19}/>{label}</NavLink>)}</nav><div className="sidebar-bottom"><div className="avatar">{session.user.email?.slice(0,1).toUpperCase()||'U'}</div><div className="account"><strong>Minha conta</strong><span>{session.user.email}</span></div><button className="icon-btn" title="Sair" onClick={()=>db!.auth.signOut()}><LogOut size={18}/></button></div></aside><main><div className="mobile-bar"><button className="icon-btn" onClick={()=>setMenu(!menu)} aria-label="Abrir menu">{menu?<X/>:<Menu/>}</button><Brand/></div><div className="main-inner">{err&&<div className="notice error" role="alert">{err} <button onClick={()=>setErr('')}>×</button></div>}{message&&<div className="notice success" role="status">{message}<button onClick={()=>setMessage('')}>×</button></div>}<Routes><Route path="/" element={<Dashboard c={context}/>}/><Route path="/materiais" element={<Materials c={context}/>}/><Route path="/movimentacoes" element={<Movements c={context}/>}/><Route path="/reposicao" element={<Replenishment c={context}/>}/><Route path="/fornecedores" element={<Suppliers c={context}/>}/><Route path="/comparar" element={<Comparison c={context}/>}/><Route path="*" element={<Dashboard c={context}/>}/></Routes></div></main>{modal&&<Modal title={{material:editing?'Editar material':'Novo material',supplier:editingSupplier?'Editar fornecedor':'Novo fornecedor',movement:'Registrar movimentação',offer:'Nova cotação'}[modal]||''} close={()=>{setModal('');setErr('')}}>{err&&<div className="notice error" role="alert">{err}</div>}<RecordForm type={modal} editing={editing} editingSupplier={editingSupplier} materials={materials} suppliers={suppliers} busy={busy} submit={(fn,s)=>action(fn,s)} close={()=>setModal('')}/></Modal>}</div>
}
type Context={materials:Material[];suppliers:Supplier[];offers:Offer[];movements:Movement[];shortages:Material[];create:(v:string)=>void;materialName:(s:string)=>string;supplierName:(s:string)=>string;compare:(id:string)=>void;remove:(t:'materials'|'suppliers'|'offers',id:string)=>void;setEditing:(m:Material|null)=>void;setEditingSupplier:(s:Supplier|null)=>void;setModal:(s:string)=>void;action:(f:()=>Promise<void>,s:string)=>Promise<void>}
function Header({eyebrow,title,desc,button,onClick}:{eyebrow:string;title:string;desc:string;button?:string;onClick?:()=>void}){return <header className="page-head"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{desc}</p></div>{button&&<button className="button primary" onClick={onClick}><Plus size={18}/>{button}</button>}</header>}
function Empty({text}:{text:string}){return <div className="empty">{text}</div>}
function Dashboard({c}:{c:Context}){
 const urgent=c.shortages.filter(m=>priority(m)==='Urgente').length
 return <>
  <Header eyebrow="PAINEL DE CONTROLE" title="Visão geral" desc="Veja o que precisa de atenção e como o estoque está mudando."/>
  <div className="stats">
   <Stat icon={<Boxes/>} label="Materiais cadastrados" value={c.materials.length} detail="Itens no seu estoque"/>
   <Stat icon={<AlertTriangle/>} label="Abaixo do mínimo" value={c.shortages.length} detail="Precisam de reposição"/>
   <Stat icon={<Clock3/>} label="Reposição urgente" value={urgent} detail="Até 25% do mínimo"/>
   <Stat icon={<Truck/>} label="Fornecedores" value={c.suppliers.length} detail="Parceiros cadastrados"/>
  </div>
  <StockChart movements={c.movements}/>
  <div className="dashboard-grid">
   <section className="panel"><div className="panel-title"><div><h2>Prioridades de reposição</h2><p>Materiais abaixo do estoque mínimo.</p></div><NavLink to="/reposicao">Ver reposição</NavLink></div>{!c.shortages.length?<Empty text="Nenhum material abaixo do estoque mínimo."/>:c.shortages.slice(0,5).map(m=><div className="row" key={m.id}><div><strong>{m.name}</strong><small>{num(m.quantity)} de {num(m.minimum)} {m.unit}</small></div><span className={'badge '+(priority(m)==='Urgente'?'red':'amber')}>{priority(m)}</span></div>)}</section>
   <section className="panel"><div className="panel-title"><div><h2>Atividade recente</h2><p>Entradas e saídas registradas.</p></div><NavLink to="/movimentacoes">Ver histórico</NavLink></div>{!c.movements.length?<Empty text="Nenhuma movimentação registrada."/>:c.movements.slice(0,5).map(m=><div className="row" key={m.id}><div><strong>{c.materialName(m.material_id)}</strong><small>{new Date(m.created_at).toLocaleString('pt-BR')} · {m.responsible}</small></div><span className={m.kind==='entrada'?'positive':'negative'}>{m.kind==='entrada'?'+':'−'}{num(m.quantity)}</span></div>)}</section>
  </div>
 </>
}
function StockChart({movements}:{movements:Movement[]}){
 const [period,setPeriod]=useState(30),[hover,setHover]=useState<number|null>(null)
 const points=useMemo(()=>{
  const now=new Date(),days=Array.from({length:period},(_,i)=>{const date=new Date(now);date.setHours(0,0,0,0);date.setDate(date.getDate()-period+1+i);return {date,label:date.toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}),inbound:0,outbound:0}})
  for(const movement of movements){const date=new Date(movement.created_at);date.setHours(0,0,0,0);const index=Math.round((date.getTime()-days[0].date.getTime())/86400000);if(index>=0&&index<days.length)days[index][movement.kind==='entrada'?'inbound':'outbound']+=1}
  return days
 },[movements,period])
 const max=Math.max(1,...points.flatMap(p=>[p.inbound,p.outbound])),y=(v:number)=>165-(v/max)*140,x=(i:number)=>24+i*(672/Math.max(points.length-1,1)),path=(key:'inbound'|'outbound')=>points.map((p,i)=>`${i?'L':'M'} ${x(i)} ${y(p[key])}`).join(' '),active=hover===null?null:points[hover]
 return <section className="panel chart-panel"><div className="panel-title chart-heading"><div><span className="chart-kicker"><TrendingUp size={15}/> MOVIMENTAÇÕES</span><h2>Entradas e saídas</h2><p>Número de lançamentos por dia · passe sobre os pontos para ver os detalhes.</p></div><div className="period-switch" role="group" aria-label="Período do gráfico">{[7,30,90].map(value=><button key={value} className={period===value?'selected':''} onClick={()=>{setPeriod(value);setHover(null)}}>{value} dias</button>)}</div></div>
  <div className="chart-legend"><span><i className="legend-in"/> Entradas</span><span><i className="legend-out"/> Saídas</span>{active&&<strong>{active.label}: {num(active.inbound)} entradas · {num(active.outbound)} saídas</strong>}</div>
  <div className="chart-scroll"><svg className="stock-chart" viewBox="0 0 720 205" role="img" aria-label={`Gráfico de entradas e saídas nos últimos ${period} dias`}>
   {[0,1,2,3].map(n=><g key={n}><line x1="24" x2="696" y1={25+n*46} y2={25+n*46} className="grid-line"/><text x="0" y={29+n*46} className="axis-label">{num(max*(3-n)/3)}</text></g>)}
   <path d={path('inbound')} className="line-in"/><path d={path('outbound')} className="line-out"/>
   {points.map((p,i)=><g key={p.label+i} onMouseEnter={()=>setHover(i)} onFocus={()=>setHover(i)} onMouseLeave={()=>setHover(null)} tabIndex={0} role="button" aria-label={`${p.label}: ${num(p.inbound)} entradas e ${num(p.outbound)} saídas`}><circle cx={x(i)} cy={y(p.inbound)} r={hover===i?5:3.5} className="dot-in"/><circle cx={x(i)} cy={y(p.outbound)} r={hover===i?5:3.5} className="dot-out"/><title>{p.label}: {num(p.inbound)} entradas / {num(p.outbound)} saídas</title></g>)}
   {points.filter((_,i)=>i===0||i===points.length-1||i===Math.floor(points.length/2)).map((p)=>{const i=points.indexOf(p);return <text key={p.label+i} x={x(i)} y="198" textAnchor="middle" className="axis-label">{p.label}</text>})}
  </svg></div>
  {!movements.length&&<p className="chart-empty">As movimentações aparecerão aqui quando você registrar entradas ou saídas.</p>}
 </section>
}
function Stat({icon,label,value,detail}:{icon:React.ReactNode;label:string;value:number;detail:string}){return <div className="stat"><div className="stat-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><small>{detail}</small></div>}

function parseCsv(text:string){
 const delimiter=(text.split(/\r?\n/)[0]||'').includes(';')?';':','
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false
 for(let i=0;i<text.length;i++){
  const ch=text[i]
  if(ch==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
  else if(!quoted&&ch===delimiter){row.push(cell.trim());cell=''}
  else if(!quoted&&(ch==='\n'||ch==='\r')){
   if(ch==='\r'&&text[i+1]==='\n')i++
   row.push(cell.trim());if(row.some(Boolean))rows.push(row)
   row=[];cell=''
  }else cell+=ch
 }
 if(quoted)throw new Error('CSV com aspas não fechadas.')
 row.push(cell.trim());if(row.some(Boolean))rows.push(row)
 return rows
}
function BulkImport({onDone}:{onDone:()=>void}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('')
 async function importFile(file:File){
  setBusy(true);setError('');setMessage('')
  try{
   const rows=parseCsv(await file.text())
   const headers=(rows.shift()||[]).map(x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim())
   const field=(row:string[],name:string)=>row[headers.indexOf(name)]||''
   if(!headers.includes('codigo')||!headers.includes('nome')||!headers.includes('unidade'))throw new Error('A planilha precisa das colunas codigo, nome e unidade.')
   if(rows.length>1000)throw new Error('Importe até 1000 materiais por arquivo.')
   const codes=rows.map(row=>field(row,'codigo').toLocaleLowerCase('pt-BR')).filter(Boolean)
   if(new Set(codes).size!==codes.length)throw new Error('Existem códigos repetidos no arquivo. Corrija as linhas antes de importar.')
   const materiais=rows.map((row,i)=>{
    const decimal=(name:string)=>{const raw=field(row,name);return raw?Number(raw.replace(',','.')):0}
    if(!field(row,'codigo')||!field(row,'nome')||!field(row,'unidade'))throw new Error('Linha '+(i+2)+': informe código, nome e unidade.')
    if(!Number.isFinite(decimal('minimo'))||decimal('minimo')<0||!Number.isFinite(decimal('saldo_inicial'))||decimal('saldo_inicial')<0)throw new Error('Linha '+(i+2)+': saldo e mínimo devem ser positivos.')
    return {code:field(row,'codigo'),name:field(row,'nome'),unit:field(row,'unidade'),category:field(row,'categoria'),description:field(row,'descricao'),location:field(row,'localizacao'),minimum:decimal('minimo'),saldo_inicial:decimal('saldo_inicial')}
   })
   if(!materiais.length)throw new Error('Arquivo vazio.')
   const {data}=await db!.auth.getSession()
   if(!data.session)throw new Error('Entre na sua conta novamente.')
   let imported=0;const failures:string[]=[]
   for(let i=0;i<materiais.length;i+=100){
    const response=await fetch('https://estoque-certo-api.vercel.app/materiais/importacao',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({materiais:materiais.slice(i,i+100)})})
    if(!response.ok)throw new Error('API recusou a importação ('+response.status+'). Confira seu login.')
    const result=await response.json() as {importados:string[];erros:{codigo:string;motivo:string}[]}
    imported+=result.importados.length
    failures.push(...result.erros.map(e=>e.codigo+': '+e.motivo))
   }
   setMessage(imported+' materiais importados.'+(failures.length?' '+failures.length+' com erro: '+failures.slice(0,3).join('; '):''))
   if(imported)onDone()
  }catch(e){setError(e instanceof Error?e.message:'Falha ao ler o CSV.')}
  finally{setBusy(false)}
 }
 function example(){
  const csv='codigo;nome;categoria;unidade;minimo;saldo_inicial;localizacao;descricao\nCABO-001;Cabo flexível 2,5 mm²;Elétrica;metro;200;80;Prateleira A1;Exemplo de cadastro\n'
  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));link.download='modelo-estoque-certo.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 return <section className="panel" style={{marginBottom:18}}><div className="panel-title"><div><h2>Importar materiais em lote</h2><p>Planilha CSV com código, nome, unidade, mínimo e saldo inicial. Cada saldo gera uma entrada no histórico.</p></div></div><div className="quick-actions" style={{marginTop:16}}><button type="button" onClick={example}>Baixar modelo CSV</button><label className="button secondary" style={{cursor:'pointer'}}> {busy?'Importando...':'Escolher arquivo CSV'}<input type="file" accept=".csv,text/csv" disabled={busy} style={{display:'none'}} onChange={e=>{const f=e.target.files?.[0];if(f)void importFile(f);e.target.value=''}}/></label></div>{message&&<p className="notice success" role="status">{message}</p>}{error&&<p className="notice error" role="alert">{error}</p>}</section>
}

function exportMaterials(items:Material[]){const csvCell=(value:unknown)=>String(value??'').replaceAll('"','""');const rows=[['codigo','nome','categoria','unidade','saldo','minimo','localizacao'],...items.map(m=>[m.code,m.name,m.category,m.unit,m.quantity,m.minimum,m.location])];const csv='\uFEFF'+rows.map(row=>row.map(v=>'"'+csvCell(v)+'"').join(';')).join('\r\n');const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));link.download='estoque-certo-materiais.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}
function Materials({c}:{c:Context}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('todos'),[qrMaterial,setQrMaterial]=useState<Material|null>(null),[scannedId,setScannedId]=useState('')
 const route=useLocation()
 useEffect(()=>{const id=new URLSearchParams(route.search).get('item');if(!id)return;const found=c.materials.find(m=>m.id===id);if(!found)return;setScannedId(id);setQuery(found.name);setFilter('todos');window.setTimeout(()=>document.getElementById('material-'+id)?.scrollIntoView({behavior:'smooth',block:'center'}),100)},[route.search,c.materials])
 const list=c.materials.filter(m=>[m.name,m.code,m.category,m.location].join(' ').toLowerCase().includes(query.toLowerCase())&&(filter==='todos'||(filter==='baixo'&&need(m))||(filter==='ok'&&!need(m))))
 return <>
  <Header eyebrow="CONTROLE DE ESTOQUE" title="Materiais" desc="Consulte materiais, acompanhe saldos e imprima etiquetas com QR Code." button="Novo material" onClick={()=>c.create('material')}/>
  {c.materials.some(m=>m.code.startsWith('DEMO-'))&&<div className="hint"><strong>Modo de apresentação:</strong> os itens identificados como DEMO são exemplos fictícios. Itens com saldo, histórico ou cotações ficam protegidos para preservar os registros.</div>}
  <BulkImport onDone={()=>c.action(async()=>{},'Lista atualizada.')}/>
  <section className="panel"><div className="toolbar"><label className="search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome, código ou categoria"/></label><button className="button secondary export-button" type="button" onClick={()=>exportMaterials(list)} disabled={!list.length} title="Baixar somente os materiais exibidos"><Download size={16}/> Baixar lista</button><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filtrar materiais"><option value="todos">Todos os materiais</option><option value="baixo">Abaixo do mínimo</option><option value="ok">Estoque suficiente</option></select></div>
   {!list.length?<Empty text="Nenhum material encontrado."/>:<div className="table-wrap"><table><thead><tr><th>MATERIAL</th><th>CATEGORIA</th><th>DISPONÍVEL</th><th>MÍNIMO</th><th>LOCALIZAÇÃO</th><th>SITUAÇÃO</th><th>AÇÕES</th></tr></thead><tbody>{list.map(m=><tr key={m.id} id={'material-'+m.id} className={scannedId===m.id?'scanned-row':''}><td><strong>{m.name}</strong><small>{m.code||'Sem código'}</small></td><td>{m.category||'—'}</td><td>{num(m.quantity)} {m.unit}</td><td>{num(m.minimum)} {m.unit}</td><td>{m.location||'—'}</td><td><span className={'badge '+(need(m)?'amber':'green')}>{need(m)?'Repor':'Em dia'}</span></td><td className="actions"><button className="icon-action qr-action" title={'Gerar QR Code de '+m.name} aria-label={'Gerar QR Code de '+m.name} onClick={()=>setQrMaterial(m)}><QrCode size={17}/></button><button onClick={()=>{c.setEditing(m);c.setModal('material')}}>Editar</button>{Number(m.quantity)===0&&!c.movements.some(x=>x.material_id===m.id)&&!c.offers.some(x=>x.material_id===m.id)&&<button onClick={()=>c.remove('materials',m.id)}>Excluir</button>}</td></tr>)}</tbody></table></div>}
  </section>
  {qrMaterial&&<QrLabel material={qrMaterial} close={()=>setQrMaterial(null)}/>}
 </>
}
function QrLabel({material,close}:{material:Material;close:()=>void}){
 const [image,setImage]=useState(''),[error,setError]=useState('')
 const url=`${window.location.origin}/materiais?item=${encodeURIComponent(material.id)}`
 useEffect(()=>{let active=true;QRCode.toDataURL(url,{width:320,margin:2,errorCorrectionLevel:'Q',color:{dark:'#173b32',light:'#ffffff'}}).then(data=>{if(active)setImage(data)}).catch(()=>{if(active)setError('Não foi possível gerar o QR Code.')});return()=>{active=false}},[url])
 function printLabel(){if(!image)return;const safe=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));const win=window.open('','_blank','width=520,height=650');if(!win)return;win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Etiqueta ${safe(material.name)}</title><style>body{font:16px Arial,sans-serif;text-align:center;padding:24px;color:#173b32}img{width:260px;height:260px}h1{font-size:22px;margin:12px 0 4px}p{margin:4px;color:#586a62}@media print{body{padding:0}}</style></head><body><img src="${image}" alt="QR Code"><h1>${safe(material.name)}</h1><p>${safe(material.code||'Sem código')} · ${safe(material.unit)}</p><p>${safe(material.location||'Localização não informada')}</p><script>window.onload=()=>window.print()<\/script></body></html>`);win.document.close()}
 return <div className="overlay" onClick={close}><div className="modal qr-modal" role="dialog" aria-modal="true" aria-label={`QR Code de ${material.name}`} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">ETIQUETA DO MATERIAL</p><h2>{material.name}</h2></div><button className="icon-btn" onClick={close} aria-label="Fechar"><X/></button></div><p className="qr-description">Imprima e cole no produto ou na prateleira. Ao escanear, o Estoque Certo abre este material.</p><div className="qr-preview">{image?<img src={image} alt={`QR Code para ${material.name}`}/>:<span>{error||'Gerando QR Code…'}</span>}</div><div className="qr-meta"><span><strong>Código</strong>{material.code||'Sem código'}</span><span><strong>Unidade</strong>{material.unit}</span><span><strong>Localização</strong>{material.location||'Não informada'}</span></div><div className="qr-url">{url}</div><div className="modal-actions"><button className="button secondary" onClick={close}>Fechar</button><a className="button secondary" href={image} download={`estoque-certo-${material.code||material.id}-qr.png`} aria-disabled={!image}><Download size={17}/> Baixar PNG</a><button className="button primary" onClick={printLabel} disabled={!image}><Printer size={17}/> Imprimir etiqueta</button></div></div></div>
}
function Movements({c}:{c:Context}){return <><Header eyebrow="HISTÓRICO DE ESTOQUE" title="Movimentações" desc="Registre entradas e saídas e acompanhe o histórico." button="Registrar movimentação" onClick={()=>c.create('movement')}/><section className="panel">{!c.movements.length?<Empty text="Nenhuma movimentação registrada."/>:<div className="table-wrap"><table><thead><tr><th>DATA</th><th>MATERIAL</th><th>TIPO</th><th>QUANTIDADE</th><th>RESPONSÁVEL</th><th>OBSERVAÇÃO</th></tr></thead><tbody>{c.movements.map(m=><tr key={m.id}><td>{new Date(m.created_at).toLocaleString('pt-BR')}</td><td><strong>{c.materialName(m.material_id)}</strong></td><td><span className={'badge '+(m.kind==='entrada'?'green':'amber')}>{m.kind}</span></td><td>{num(m.quantity)} {c.materials.find(x=>x.id===m.material_id)?.unit}</td><td>{m.responsible}</td><td>{m.note||'—'}</td></tr>)}</tbody></table></div>}</section></>}
function Replenishment({c}:{c:Context}){return <><Header eyebrow="PLANEJAMENTO DE COMPRAS" title="Reposição" desc="Materiais abaixo do mínimo, ordenados pelos mais críticos."/><div className="hint">Prioridade urgente: saldo até 25% do mínimo. A quantidade sugerida completa o estoque mínimo.</div><section className="panel">{!c.shortages.length?<Empty text="Tudo certo! Nenhum material precisa de reposição."/>:<div className="table-wrap"><table><thead><tr><th>PRIORIDADE</th><th>MATERIAL</th><th>DISPONÍVEL</th><th>MÍNIMO</th><th>SUGESTÃO</th><th>SITUAÇÃO</th><th>FORNECEDORES</th></tr></thead><tbody>{c.shortages.map(m=><tr key={m.id}><td><span className={'badge '+(priority(m)==='Urgente'?'red':'amber')}>{priority(m)}</span></td><td><strong>{m.name}</strong></td><td>{num(m.quantity)} {m.unit}</td><td>{num(m.minimum)} {m.unit}</td><td>{num(Number(m.minimum)-Number(m.quantity))} {m.unit}</td><td><select aria-label={'Situação de '+m.name} value={m.replenishment_status} onChange={e=>c.action(async()=>{const {error}=await db!.from('materials').update({replenishment_status:e.target.value}).eq('id',m.id);check(error)},'Situação atualizada.')}><option>pendente</option><option>em cotação</option><option>compra planejada</option></select></td><td><button className="link" onClick={()=>c.compare(m.id)}>Ver cotações ({c.offers.filter(o=>o.material_id===m.id).length})</button></td></tr>)}</tbody></table></div>}</section></>}
function Suppliers({c}:{c:Context}){return <><Header eyebrow="REDE DE FORNECIMENTO" title="Fornecedores" desc="Organize seus contatos e os materiais oferecidos." button="Novo fornecedor" onClick={()=>c.create('supplier')}/><section className="panel">{!c.suppliers.length?<Empty text="Nenhum fornecedor cadastrado."/>:<div className="table-wrap"><table><thead><tr><th>FORNECEDOR</th><th>CONTATO</th><th>TELEFONE</th><th>E-MAIL</th><th>MATERIAIS COTADOS</th><th>AÇÕES</th></tr></thead><tbody>{c.suppliers.map(s=><tr key={s.id}><td><strong>{s.name}</strong></td><td>{s.contact||'—'}</td><td>{s.phone||'—'}</td><td>{s.email||'—'}</td><td>{[...new Set(c.offers.filter(o=>o.supplier_id===s.id).map(o=>c.materialName(o.material_id)))].join(', ')||'—'}</td><td className="actions"><button onClick={()=>{c.setEditingSupplier(s);c.setModal('supplier')}}>Editar</button>{!c.offers.some(o=>o.supplier_id===s.id)&&<button onClick={()=>c.remove('suppliers',s.id)}>Excluir</button>}</td></tr>)}</tbody></table></div>}</section></>}
function Comparison({c}:{c:Context}){const route=useLocation();const [selected,setSelected]=useState(()=>new URLSearchParams(location.search).get('material')||'');useEffect(()=>{setSelected(new URLSearchParams(location.search).get('material')||'')},[route.search]);const material=c.materials.find(m=>m.id===selected);const list=c.offers.filter(o=>o.material_id===selected).sort((a,b)=>unitPrice(Number(a.price),Number(a.quantity))-unitPrice(Number(b.price),Number(b.quantity)));return <><Header eyebrow="APOIO À DECISÃO" title="Comparar preços" desc="Compare ofertas do mesmo material pelo custo por unidade." button="Nova cotação" onClick={()=>c.create('offer')}/><div className="hint">Cadastre materiais separados para especificações diferentes. As cotações são informadas manualmente e não têm atualização automática.</div><section className="panel"><div className="comparison-select"><label>Selecione o material<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Escolha um material</option>{c.materials.map(m=><option key={m.id} value={m.id}>{m.name} {m.code?`(${m.code})`:''}</option>)}</select></label>{material&&<p>Unidade de referência: <strong>{material.unit}</strong></p>}</div>{!selected?<Empty text="Selecione um material para consultar suas cotações."/>:!list.length?<Empty text="Ainda não há cotações para este material."/>:<div className="table-wrap"><table><thead><tr><th>FORNECEDOR</th><th>EMBALAGEM</th><th>QUANTIDADE EQUIVALENTE</th><th>PREÇO TOTAL</th><th>PREÇO POR {material?.unit.toUpperCase()}</th><th>DATA DA COTAÇÃO</th><th></th></tr></thead><tbody>{list.map((o,i)=><tr key={o.id}><td><strong>{c.supplierName(o.supplier_id)}</strong>{i===0&&<span className="badge green best">Menor custo</span>}</td><td>{o.package_description||'—'}</td><td>{num(o.quantity)} {material?.unit}</td><td>{money(Number(o.price))}</td><td><strong>{money(unitPrice(Number(o.price),Number(o.quantity)))}</strong></td><td>{o.quoted_at.split('-').reverse().join('/')}</td><td><button className="link" onClick={()=>c.remove('offers',o.id)}>Excluir</button></td></tr>)}</tbody></table></div>}<p className="fine-print">O menor custo unitário não inclui frete, prazo ou quantidade mínima de compra.</p></section></>}
function Modal({title,children,close}:{title:string;children:React.ReactNode;close:()=>void}){return <div className="overlay" onClick={close}><div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={close} aria-label="Fechar"><X/></button></div>{children}</div></div>}
function RecordForm({type,editing,editingSupplier,materials,suppliers,busy,submit,close}:{type:string;editing:Material|null;editingSupplier:Supplier|null;materials:Material[];suppliers:Supplier[];busy:boolean;submit:(f:()=>Promise<void>,s:string)=>void;close:()=>void}){const [formError,setFormError]=useState(''),[selected,setSelected]=useState('');const m=materials.find(x=>x.id===selected)
 function send(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setFormError('');try{
 if(type==='material'){const data={name:field(f,'name'),description:field(f,'description'),category:field(f,'category'),unit:field(f,'unit'),minimum:Number(field(f,'minimum')),location:field(f,'location'),code:field(f,'code')};const problem=validateMaterial(data.name,data.unit,data.minimum);if(problem)throw Error(problem);submit(async()=>{const result=editing?await db!.from('materials').update(data).eq('id',editing.id):await db!.from('materials').insert(data);check(result.error)},editing?'Material atualizado.':'Material cadastrado. Registre uma entrada para informar o saldo inicial.')}
 if(type==='supplier'){const data={name:field(f,'name'),contact:field(f,'contact'),phone:field(f,'phone'),email:field(f,'email')};if(!data.name)throw Error('Informe o nome do fornecedor.');submit(async()=>{const result=editingSupplier?await db!.from('suppliers').update(data).eq('id',editingSupplier.id):await db!.from('suppliers').insert(data);check(result.error)},editingSupplier?'Fornecedor atualizado.':'Fornecedor cadastrado.')}
 if(type==='movement'){if(!m)throw Error('Selecione um material.');const amount=Number(field(f,'quantity')),kind=field(f,'kind') as 'entrada'|'saída';nextStock(Number(m.quantity),kind,amount);const responsible=field(f,'responsible');if(!responsible)throw Error('Informe o responsável.');submit(async()=>{const {error}=await db!.rpc('registrar_movimentacao',{p_material:m.id,p_kind:kind,p_quantity:amount,p_responsible:responsible,p_note:field(f,'note')});check(error)},'Movimentação registrada.')}
 if(type==='offer'){if(!m)throw Error('Selecione um material.');const quantity=Number(field(f,'quantity')),price=Number(field(f,'price'));unitPrice(price,quantity);const data={material_id:m.id,supplier_id:field(f,'supplier_id'),package_description:field(f,'package_description'),quantity,price,quoted_at:field(f,'quoted_at')};submit(async()=>{const {error}=await db!.from('offers').insert(data);check(error)},'Cotação cadastrada.')}
 }catch(e){setFormError(errorText(e))}}
 return <form onSubmit={send}><div className="form-grid">{type==='material'&&<><label className="wide">Nome do material *<input name="name" defaultValue={editing?.name} required maxLength={150} placeholder="Ex.: Cabo flexível 2,5 mm²"/></label><label className="wide">Descrição / especificação<input name="description" defaultValue={editing?.description} placeholder="Detalhes para identificar o material"/></label><label>Categoria<input name="category" defaultValue={editing?.category}/></label><label>Unidade de medida *<input name="unit" defaultValue={editing?.unit} required placeholder="Ex.: metro, kg, unidade"/></label><label>Estoque mínimo *<input name="minimum" type="number" min="0" step="0.001" defaultValue={editing?.minimum??0} required/></label><label>Código de identificação<input name="code" defaultValue={editing?.code}/></label><label className="wide">Localização<input name="location" defaultValue={editing?.location} placeholder="Ex.: Prateleira A, caixa 2"/></label>{!editing&&<p className="form-note wide">O saldo começa em zero. Registre uma entrada para informar o estoque inicial.</p>}</>}
 {type==='supplier'&&<><label className="wide">Nome do fornecedor *<input name="name" defaultValue={editingSupplier?.name} required/></label><label>Nome do contato<input name="contact" defaultValue={editingSupplier?.contact}/></label><label>Telefone<input name="phone" type="tel" defaultValue={editingSupplier?.phone}/></label><label className="wide">E-mail<input name="email" type="email" defaultValue={editingSupplier?.email}/></label><p className="form-note wide">Os materiais fornecidos são associados ao cadastrar cotações.</p></>}
 {(type==='movement'||type==='offer')&&<><label className="wide">Material *<select value={selected} onChange={e=>setSelected(e.target.value)} required><option value="">Selecione</option>{materials.map(a=><option key={a.id} value={a.id}>{a.name} {a.code?`(${a.code})`:''}</option>)}</select></label>{type==='movement'?<><label>Tipo *<select name="kind"><option value="entrada">Entrada</option><option value="saída">Saída</option></select></label><label>Quantidade {m?`(${m.unit})`:''} *<input name="quantity" type="number" min="0.001" step="0.001" required/></label><p className="form-note wide">Saldo disponível: {m?`${num(m.quantity)} ${m.unit}`:'selecione um material'}</p><label className="wide">Responsável *<input name="responsible" required/></label><label className="wide">Observação<input name="note"/></label></>:<><label className="wide">Fornecedor *<select name="supplier_id" required><option value="">Selecione</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="wide">Descrição da embalagem<input name="package_description" placeholder="Ex.: rolo de 100 metros"/></label><label>Quantidade em {m?.unit||'unidades base'} *<input name="quantity" type="number" min="0.001" step="0.001" required/></label><label>Preço total (R$) *<input name="price" type="number" min="0" step="0.01" required/></label><label>Data da cotação *<input name="quoted_at" type="date" defaultValue={today()} required/></label><p className="form-note wide">Informe a quantidade total da embalagem na mesma unidade de referência do material.</p></>}</>}
 </div>{formError&&<div className="notice error" role="alert">{formError}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={close}>Cancelar</button><button className="button primary" disabled={busy}>{busy?'Salvando...':'Salvar'}</button></div></form>}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)

