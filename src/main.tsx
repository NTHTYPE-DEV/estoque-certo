import React, {useEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,NavLink,Route,Routes,useLocation,useNavigate} from 'react-router-dom'
import {LayoutDashboard,Boxes,ArrowLeftRight,ClipboardList,Truck,Scale,LogOut,Plus,Search,PackageCheck,AlertTriangle,ArrowDownRight,CircleAlert,Check,Menu,X,QrCode,Download,Printer,TrendingUp,ScanLine,Camera,CameraOff,Activity,FileDown,Trash2,ShoppingCart,BarChart3,MapPinned} from 'lucide-react'
import QRCode from 'qrcode'
import type {Session} from '@supabase/supabase-js'
import {supabase,configured} from './supabase'
import {safeLogText} from './privacy'
import {describeLoginError,loginSlowMs,loginTimeoutMs} from './login-feedback'
import {type Material,type Supplier,type Offer,type Movement,validateMaterial,nextStock,unitPrice,need,priority,num,money,estimateConsumption} from './domain'
import {PurchasingPage} from './PurchasingPage'
import {OrdersPage} from './OrdersPage'
import {MovementAnalysis} from './MovementAnalysis'
import './style.css'
const loginPhoto = '/estoque-antes-depois-separado.webp'
import './login-refresh.css'

const visualPreviewCss = ".login-intro{position:relative;overflow:hidden;gap:24px;background:radial-gradient(ellipse at 65% 65%,#31735b,#12342b 73%)}.login-intro>.brand,.login-intro>div,.login-intro>small{position:relative;z-index:1}.login-intro .eyebrow{color:#a5f2cb!important}.login-visual{max-width:400px;width:100%;border:1px solid #bcf6d76b;border-radius:22px;background:#184b3cdf;backdrop-filter:blur(14px);box-shadow:0 18px 55px #09241968;padding:10px}.login-visual svg{display:block;width:100%;height:auto}.mobile-bar{display:flex;align-items:center;gap:12px;min-height:60px;padding:0 24px;background:#f7faf8ed;color:#223b31;border-bottom:1px solid #d9e8df;backdrop-filter:blur(14px)}.mobile-bar .brand{color:#153c32}.mobile-bar .brand-accent{color:#287a55}.mobile-bar .icon-btn{color:#194936}.mobile-bar .panel-label{font-weight:700}.mobile-toggle,.mobile-brand,.menu-shade{display:none!important}.sidebar{background:#18382fea;backdrop-filter:blur(14px);border-right:1px solid #ffffff26}.sidebar nav{min-height:0;overflow:auto;overflow-x:hidden}.sidebar nav a.active,.sidebar nav a:hover{background:#31594b}.sidebar nav a.active{box-shadow:inset 3px 0 #9ce6b7}.sidebar nav a svg,.sidebar .brand-icon{flex:none}.sidebar .brand-icon,.mobile-bar .brand-icon{background:#c6f2d4;color:#185236}.sidebar .brand-accent{color:#a9ebbd}@media(min-width:761px){.app.rail .sidebar{width:76px;padding-inline:12px}.app.rail main{margin-left:76px}.app.rail .sidebar .brand>span:nth-child(2),.app.rail .sidebar .nav-label,.app.rail .sidebar .nav-section-title,.app.rail .sidebar .account,.app.rail .sidebar .avatar{display:none}.app.rail .sidebar nav a{justify-content:center;padding-inline:0}.app.rail .sidebar-bottom{justify-content:center}}@media(max-width:760px){.login-visual,.login-intro>div:not(.brand),.desktop-toggle,.panel-label{display:none!important}.login-intro{min-height:0;padding:21px 24px}.mobile-toggle,.mobile-brand{display:revert!important}.sidebar:not(.open){visibility:hidden}.menu-shade{display:block!important;position:fixed;inset:0;z-index:9;border:0;background:#112c24a6}.mobile-bar{height:58px;padding:0 17px}.mobile-brand>.brand{display:flex}}";
import './login.css'
import './features.css'
import './theme.css'
import './overview-status.css'

const db=supabase
const navigation=[
 {title:null,items:[['/','Visão geral',LayoutDashboard]]},
 {title:'ESTOQUE',items:[['/materiais','Materiais',Boxes],['/scanner','Ler código',ScanLine],['/movimentacoes','Movimentações',ArrowLeftRight],['/analise','Análise de saídas',BarChart3],['/almoxarifado','Almoxarifado 3D',MapPinned]]},
 {title:'COMPRAS',items:[['/reposicao','Reposição',ClipboardList],['/compras','Compra automática',ShoppingCart],['/pedidos','Pedidos',PackageCheck],['/fornecedores','Fornecedores',Truck],['/comparar','Comparar preços',Scale]]}
] as const
const Warehouse3D=React.lazy(()=>import('./Warehouse3D').then(module=>({default:module.Warehouse3D})))
const errorText=(e:unknown)=>e instanceof Error?e.message:typeof e==='object'&&e&&'message' in e?String(e.message):'Não foi possível concluir a operação.'
const check=(e:{message:string}|null)=>{if(e)throw e}
const field=(f:FormData,k:string)=>String(f.get(k)||'').trim()
const today=()=>new Date().toLocaleDateString('en-CA')
type AppLog={id:string;at:string;level:'info'|'error';message:string}
function readAppLogs(userId:string):AppLog[]{try{const value=JSON.parse(localStorage.getItem('estoque-certo:logs:'+userId)||'[]');return Array.isArray(value)?value.filter(x=>x&&typeof x.id==='string'&&typeof x.at==='string'&&(x.level==='info'||x.level==='error')&&typeof x.message==='string').slice(0,100).map(x=>({...x,message:safeLogText(x.message)})):[]}catch{return []}}
function useOnlineStatus(){
 const [online,setOnline]=useState(()=>navigator.onLine)
 useEffect(()=>{
  const update=()=>setOnline(navigator.onLine)
  window.addEventListener('online',update)
  window.addEventListener('offline',update)
  update()
  return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}
 },[])
 return online
}
function OfflineNotice(){
 const online=useOnlineStatus()
 return <div className="connection-status" role="status" aria-live="polite">{!online&&<div className="connection-notice"><strong>Sem conexão com a internet</strong><span>Confira o Wi-Fi ou os dados móveis e tente novamente ao reconectar.</span></div>}</div>
}
function LoginSkeleton(){
 return <div className="login-loading" role="status" aria-label="Carregando sua sessão">
  <div className="login-skeleton" aria-hidden="true">
   <span className="skeleton-brand"/><span className="skeleton-title"/><span className="skeleton-copy"/>
   <span className="skeleton-label"/><span className="skeleton-field"/>
   <span className="skeleton-label"/><span className="skeleton-field"/><span className="skeleton-submit"/>
  </div>
 </div>
}
function App(){
 const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true)
 const [sessionIssue,setSessionIssue]=useState(false)
 useEffect(()=>{
  if(!db){setLoading(false);return}
  let mounted=true,initialEventSeen=false
  const timer=window.setTimeout(()=>{if(mounted)setSessionIssue(true)},loginTimeoutMs)
  const {data:listener}=db.auth.onAuthStateChange((_event,next)=>{
   if(!mounted)return
   initialEventSeen=true
   setSession(next);setLoading(false);setSessionIssue(false);window.clearTimeout(timer)
  })
  void db.auth.getSession().then(({data,error})=>{
   if(!mounted||initialEventSeen)return
   window.clearTimeout(timer)
   if(error){setSessionIssue(true);return}
   setSession(data.session);setLoading(false);setSessionIssue(false)
  }).catch(()=>{if(mounted&&!initialEventSeen){window.clearTimeout(timer);setSessionIssue(true)}})
  return()=>{mounted=false;window.clearTimeout(timer);listener.subscription.unsubscribe()}
 },[])
 if(loading)return <><OfflineNotice/>{sessionIssue?<div className="center"><div className="setup"><h1>Não foi possível abrir sua sessão</h1><p>Confira a conexão e tente novamente.</p><button type="button" className="button primary" onClick={()=>window.location.reload()}>Tentar novamente</button></div></div>:<LoginSkeleton/>}</>
 if(!configured||!db)return <div className="center"><div className="setup"><Brand/><h1>Conecte seu banco de dados</h1><p>O projeto está preparado para usar o Supabase. Configure o arquivo <code>.env</code> e execute a migração indicada no README.</p><p>Os dados não são simulados: após a configuração, o login e os registros usarão o banco conectado.</p></div></div>
 return <><OfflineNotice/>{session?<BrowserRouter><Workspace session={session}/></BrowserRouter>:<Login/>}</>
}
function Brand(){return <div className="brand"><span className="brand-icon"><PackageCheck size={22}/></span><span>estoque<span className="brand-accent">certo</span><small>GESTÃO INTELIGENTE</small></span></div>}
function Login(){
 const [toast,setToast]=useState<{title:string;detail?:string;kind:'error'|'success'}|null>(null)
 const [invalid,setInvalid]=useState<'email'|'password'|null>(null)
 const [busy,setBusy]=useState(false),[creating,setCreating]=useState(false)
 const [slow,setSlow]=useState(false)
 const pending=useRef(false)
 const emailRef=useRef<HTMLInputElement>(null),passwordRef=useRef<HTMLInputElement>(null)
 function clearFeedback(){setToast(null);setInvalid(null)}
 function invalidField(field:'email'|'password', title:string){
  setInvalid(field);setToast({kind:'error',title})
  ;(field==='email'?emailRef:passwordRef).current?.focus()
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(pending.current)return
  clearFeedback()
  const emailInput=emailRef.current,passwordInput=passwordRef.current
  const email=emailInput?.value.trim()??'',password=passwordInput?.value??''
  if(!email)return invalidField('email','Digite seu e-mail.')
  if(emailInput?.validity.typeMismatch)return invalidField('email','Digite um e-mail válido.')
  if(!password)return invalidField('password','Digite sua senha.')
  if(creating&&password.length<6)return invalidField('password','Use pelo menos 6 caracteres na senha.')
  if(!navigator.onLine)return
  pending.current=true;setBusy(true);setSlow(false)
  const slowTimer=window.setTimeout(()=>setSlow(true),loginSlowMs)
  try {
   if(creating){
    const {data,error}=await db!.auth.signUp({email,password})
    if(error)throw error
    if(!data.session)setToast({kind:'success',title:'Confira seu e-mail',detail:'Confirme o cadastro antes de entrar.'})
   }else{
    const {error}=await db!.auth.signInWithPassword({email,password})
    if(error)throw error
   }
  }catch(error){
   if(!navigator.onLine)return
   const feedback=describeLoginError(error,creating)
   if(feedback.field)invalidField(feedback.field,feedback.title)
   else setToast({kind:'error',title:feedback.title,detail:feedback.detail})
  }finally{window.clearTimeout(slowTimer);pending.current=false;setBusy(false);setSlow(false)}
 }
 const headline=creating?'Criar sua conta':'Entrar na sua conta'
 return <div className="login-screen">
  <div className="login-photo" aria-hidden="true">
   <picture><source media="(min-width: 800px) and (min-aspect-ratio: 1/1)" srcSet={loginPhoto}/><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="" fetchPriority="high"/></picture>
   {new URLSearchParams(window.location.search).get('preview')==='tablet'&&
    <div className="login-tablet-preview">
     <span>ESTOQUE CERTO</span>
     <strong>Pedido pronto</strong>
     <small>Fechadura F01 · Prateleira A13</small>
    </div>}
  </div>
  <div className="login-area">
   <form className="login-form" noValidate onSubmit={submit}>
    <Brand/><p className="eyebrow">BEM-VINDO</p><h2 className="login-lettering" key={headline} aria-label={headline}>{headline.split(' ').map((word,index)=><React.Fragment key={index}>{index>0?' ':null}<span aria-hidden="true" style={{animationDelay:`${90+index*115}ms`}}>{word}</span></React.Fragment>)}</h2>
    <p>{creating?'Use seu e-mail para começar a organizar seus materiais.':'Acesse o painel para acompanhar seu estoque.'}</p>
    <label>E-mail<input ref={emailRef} id="login-email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required placeholder="seu@email.com" aria-invalid={invalid==='email'||undefined} aria-describedby={invalid==='email'?'login-feedback':undefined} onChange={clearFeedback}/></label>
    <label>Senha<input ref={passwordRef} key={creating?'signup':'signin'} id="login-password" name="password" type="password" required autoComplete={creating?'new-password':'current-password'} placeholder="Sua senha" aria-invalid={invalid==='password'||undefined} aria-describedby={invalid==='password'?'login-feedback':undefined} onChange={clearFeedback}/></label>
    <button disabled={busy} className="button primary" aria-live="polite">{busy?(slow?'A conexão está demorando…':'Aguarde...'):creating?'Criar conta':'Entrar'}</button>
    <button disabled={busy} className="login-switch" type="button" onClick={()=>{setCreating(!creating);clearFeedback()}}>{creating?'Já tenho conta. Entrar':'Primeiro acesso? Criar conta'}</button>
   </form>
  </div>
  <div className="login-toast-region" aria-live="polite" aria-atomic="true">{toast&&<div className={'login-toast login-toast--'+toast.kind}>
   <span className="login-toast-icon" aria-hidden="true">{toast.kind==='error'?<CircleAlert size={19}/>:<Check size={19}/>}</span>
   <div id="login-feedback"><strong>{toast.title}</strong>{toast.detail&&<p>{toast.detail}</p>}</div>
   <button type="button" aria-label="Fechar aviso" onClick={clearFeedback}><X size={17}/></button>
  </div>}</div>
 </div>
}
function Workspace({session}:{session:Session}){
 const [materials,setMaterials]=useState<Material[]>([]),[suppliers,setSuppliers]=useState<Supplier[]>([]),[offers,setOffers]=useState<Offer[]>([]),[movements,setMovements]=useState<Movement[]>([]),[message,setMessage]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[modal,setModal]=useState(''),[editing,setEditing]=useState<Material|null>(null),[editingSupplier,setEditingSupplier]=useState<Supplier|null>(null),[modalMaterialId,setModalMaterialId]=useState(''),[modalCode,setModalCode]=useState(''),[menu,setMenu]=useState(false),[rail,setRail]=useState(false),[logs,setLogs]=useState<AppLog[]>(()=>readAppLogs(session.user.id))
 const nav=useNavigate()
 useEffect(()=>{if(!menu)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setMenu(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[menu])
 const addLog=(level:'info'|'error',message:string)=>setLogs(current=>[{id:globalThis.crypto?.randomUUID?.()||String(Date.now()+Math.random()),at:new Date().toISOString(),level,message:safeLogText(message)},...current].slice(0,100))
 const clearLogs=()=>setLogs([])
 useEffect(()=>{try{localStorage.setItem('estoque-certo:logs:'+session.user.id,JSON.stringify(logs.slice(0,100)))}catch{}},[logs,session.user.id])
 useEffect(()=>{addLog('info','Sessão autenticada');const onError=(event:ErrorEvent)=>addLog('error','Erro de interface: '+event.message);const onReject=(event:PromiseRejectionEvent)=>addLog('error','Falha inesperada: '+errorText(event.reason));window.addEventListener('error',onError);window.addEventListener('unhandledrejection',onReject);return()=>{window.removeEventListener('error',onError);window.removeEventListener('unhandledrejection',onReject)}},[session.user.id])
 async function refresh(){const results=await Promise.all([db!.from('materials').select('*').order('name'),db!.from('suppliers').select('*').order('name'),db!.from('offers').select('*').order('quoted_at',{ascending:false}),db!.from('movements').select('*').order('created_at',{ascending:false})]);results.forEach(r=>check(r.error));setMaterials((results[0].data||[]) as Material[]);setSuppliers((results[1].data||[]) as Supplier[]);setOffers((results[2].data||[]) as Offer[]);setMovements((results[3].data||[]) as Movement[])}
 useEffect(()=>{refresh().catch(e=>{const detail=errorText(e);setErr(detail);addLog('error','Falha ao carregar dados: '+detail)})},[])
 useEffect(()=>{const update=()=>{if(!document.hidden)void refresh().catch(e=>addLog('error','Falha na atualização: '+errorText(e)))};const timer=window.setInterval(update,60000);document.addEventListener('visibilitychange',update);return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',update)}},[session.user.id])
 async function action(fn:()=>Promise<void>,success:string){setBusy(true);setErr('');setMessage('');try{await fn();await refresh();setModal('');setEditing(null);setEditingSupplier(null);setMessage(success);addLog('info',success)}catch(e){const detail=errorText(e);setErr(detail);addLog('error','Falha na operação: '+detail)}finally{setBusy(false)}}
 const create=(name:string,materialId='',code='')=>{setErr('');setMessage('');setEditing(null);setEditingSupplier(null);setModalMaterialId(materialId);setModalCode(code);setModal(name)}
 const materialName=(id:string)=>materials.find(m=>m.id===id)?.name||'Material indisponível'
 const supplierName=(id:string)=>suppliers.find(s=>s.id===id)?.name||'Fornecedor indisponível'
 const shortages=materials.filter(need).sort((a,b)=>Number(a.quantity)/Number(a.minimum)-Number(b.quantity)/Number(b.minimum))
 const compare=(id:string)=>{nav('/comparar?material='+encodeURIComponent(id));setMenu(false)}
 async function remove(table:'materials'|'suppliers'|'offers',id:string){if(!window.confirm('Confirma a exclusão? Essa ação não pode ser desfeita.'))return;await action(async()=>{const {error}=await db!.from(table).delete().eq('id',id);check(error)},'Registro excluído.')}
 const context={materials,suppliers,offers,movements,shortages,logs,log:addLog,create,materialName,supplierName,compare,remove,setEditing,setEditingSupplier,setModal,setModalMaterialId,setModalCode,action,clearLogs}
 return <div className={'app '+(rail?'rail':'')}><style>{visualPreviewCss}</style>{menu&&<button className="menu-shade" aria-label="Fechar menu" onClick={()=>setMenu(false)}/>}<aside id="primary-sidebar" className={'sidebar '+(menu?'open':'')}><Brand/><nav aria-label="Navegação principal">{navigation.map(section=><div className="nav-section" key={section.title||'overview'}>{section.title&&<p className="nav-section-title">{section.title}</p>}{section.items.map(([to,label,Icon])=><NavLink key={to} end={to==='/'} to={to} title={label} aria-label={label} onClick={()=>setMenu(false)}><Icon size={19}/><span className="nav-label">{label}</span></NavLink>)}</div>)}</nav><div className="sidebar-bottom"><div className="avatar">{session.user.email?.slice(0,1).toUpperCase()||'U'}</div><div className="account"><strong>Minha conta</strong><span>{session.user.email}</span></div><button className="icon-btn" title="Sair" onClick={()=>db!.auth.signOut()}><LogOut size={18}/></button></div></aside><main><div className="mobile-bar"><button type="button" className="icon-btn desktop-toggle" aria-controls="primary-sidebar" aria-expanded={!rail} aria-label={rail?'Expandir menu':'Recolher menu'} onClick={()=>setRail(!rail)}><Menu size={20}/></button><button type="button" className="icon-btn mobile-toggle" aria-controls="primary-sidebar" aria-expanded={menu} onClick={()=>setMenu(!menu)} aria-label={menu?'Fechar menu':'Abrir menu'}>{menu?<X size={20}/>:<Menu size={20}/>}</button><span className="panel-label">Estoque Certo</span><div className="mobile-brand"><Brand/></div></div><div className="main-inner">{err&&<div className="notice error" role="alert">{err} <button onClick={()=>setErr('')}>×</button></div>}{message&&<div className="notice success" role="status">{message}<button onClick={()=>setMessage('')}>×</button></div>}<Routes><Route path="/" element={<Dashboard c={context}/>}/><Route path="/materiais" element={<Materials c={context}/>}/><Route path="/scanner" element={<Scanner c={context}/>}/><Route path="/movimentacoes" element={<Movements c={context}/>}/><Route path="/reposicao" element={<Replenishment c={context}/>}/><Route path="/compras" element={<PurchasingPage materials={materials} movements={movements} offers={offers} suppliers={suppliers} log={addLog}/>}/><Route path="/pedidos" element={<OrdersPage materials={materials} suppliers={suppliers} log={addLog} onUpdated={refresh}/>}/><Route path="/analise" element={<MovementAnalysis materials={materials} movements={movements}/>}/><Route path="/almoxarifado" element={<React.Suspense fallback={<div className="center">Carregando sala 3D...</div>}><Warehouse3D materials={materials}/></React.Suspense>}/><Route path="/fornecedores" element={<Suppliers c={context}/>}/><Route path="/comparar" element={<Comparison c={context}/>}/><Route path="/tecnico/logs" element={<LogsPage c={context}/>}/><Route path="*" element={<Dashboard c={context}/>}/></Routes></div></main>{modal&&<Modal title={{material:editing?'Editar material':'Novo material',supplier:editingSupplier?'Editar fornecedor':'Novo fornecedor',movement:'Registrar movimentação',offer:'Nova cotação'}[modal]||''} close={()=>{setModal('');setErr('')}}>{err&&<div className="notice error" role="alert">{err}</div>}<RecordForm type={modal} editing={editing} editingSupplier={editingSupplier} materials={materials} suppliers={suppliers} busy={busy} submit={(fn,s)=>action(fn,s)} close={()=>setModal('')} initialMaterialId={modalMaterialId} initialCode={modalCode}/></Modal>}</div>
}
type Context={materials:Material[];suppliers:Supplier[];offers:Offer[];movements:Movement[];shortages:Material[];logs:AppLog[];log:(level:'info'|'error',message:string)=>void;clearLogs:()=>void;create:(v:string,materialId?:string,code?:string)=>void;materialName:(s:string)=>string;supplierName:(s:string)=>string;compare:(id:string)=>void;remove:(t:'materials'|'suppliers'|'offers',id:string)=>void;setEditing:(m:Material|null)=>void;setEditingSupplier:(s:Supplier|null)=>void;setModal:(s:string)=>void;setModalMaterialId:(s:string)=>void;setModalCode:(s:string)=>void;action:(f:()=>Promise<void>,s:string)=>Promise<void>}
function Header({eyebrow,title,desc,button,onClick}:{eyebrow:string;title:string;desc:string;button?:string;onClick?:()=>void}){return <header className="page-head"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{desc}</p></div>{button&&<button className="button add-action" onClick={onClick}><Plus size={18}/>{button}</button>}</header>}
function Empty({text}:{text:string}){return <div className="empty">{text}</div>}
function LogsPage({c}:{c:Context}){const [filter,setFilter]=useState('all');const entries=c.logs.filter(x=>filter==='all'||x.level===filter);const errors=c.logs.filter(x=>x.level==='error').length;function download(){const blob=new Blob([JSON.stringify(c.logs,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='estoque-certo-logs.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}return <><Header eyebrow="DIAGNÓSTICO" title="Logs da aplicação" desc="Consulte ações concluídas e erros recentes para explicar ou investigar o sistema."/><div className="log-summary"><div><Activity size={19}/><strong>{c.logs.length}</strong><span>eventos recentes</span></div><div className={errors?'log-error':''}><AlertTriangle size={19}/><strong>{errors}</strong><span>erros registrados</span></div></div><section className="panel"><div className="panel-title log-panel-title"><div><h2>Registro técnico do navegador</h2><p>Até 100 eventos, guardados neste navegador e não enviados ao banco.</p></div><div className="log-actions"><button className="button secondary" onClick={download} disabled={!c.logs.length}><FileDown size={16}/>Exportar JSON</button><button className="button secondary" onClick={()=>{if(window.confirm('Apagar os logs salvos neste navegador?'))c.clearLogs()}} disabled={!c.logs.length}><Trash2 size={16}/>Limpar</button></div></div><div className="toolbar log-toolbar"><span>As mensagens ocultam e-mails e tokens.</span><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filtrar logs"><option value="all">Todos os eventos</option><option value="error">Somente erros</option><option value="info">Somente informações</option></select></div>{!entries.length?<Empty text={c.logs.length?'Nenhum evento nesse filtro.':'Ainda não há eventos registrados nesta sessão.'}/>:<div className="table-wrap"><table><thead><tr><th>TIPO</th><th>DATA E HORA</th><th>EVENTO / MENSAGEM</th></tr></thead><tbody>{entries.map(entry=><tr key={entry.id}><td><span className={'badge '+(entry.level==='error'?'red':'green')}>{entry.level==='error'?'Erro':'Informação'}</span></td><td>{new Date(entry.at).toLocaleString('pt-BR')}</td><td className="log-message">{entry.message}</td></tr>)}</tbody></table></div>}</section></>}

function Dashboard({c}:{c:Context}){
 const urgent=c.shortages.filter(m=>priority(m)==='Urgente').length
 return <>
  <Header eyebrow="PAINEL DE CONTROLE" title="Visão geral" desc="Veja o que precisa de atenção e como o estoque está mudando."/>
  <div className="stats overview-stats">
   <Stat to="/materiais" icon={<Boxes/>} label="Materiais cadastrados" value={c.materials.length} detail="Abrir lista de produtos"/>
   <Stat to="/reposicao" icon={<ArrowDownRight/>} label="Abaixo do mínimo" value={c.shortages.length} detail="Ver itens para repor" severity="shortage"/>
   <Stat to="/reposicao" icon={<CircleAlert/>} label="Reposição urgente" value={urgent} detail="Ver prioridades urgentes" severity="urgent"/>
   <Stat to="/fornecedores" icon={<Truck/>} label="Fornecedores" value={c.suppliers.length} detail="Abrir fornecedores"/>
  </div>
  <section className="value-section" aria-labelledby="value-title">
   <div className="value-heading"><div><p className="eyebrow">NA PRÁTICA</p><h2 id="value-title">O que o Estoque Certo resolve</h2><p>Estoque, compras e localização conectados no mesmo painel.</p></div></div>
   <div className="value-grid">
    <NavLink className="value-card" to="/compras"><i><ShoppingCart size={19}/></i><strong>Planeja compras em um clique</strong><span>Calcula o que comprar para o próximo ciclo semanal ou mensal, usando saldo e saídas recentes.</span><small>Gerar rascunho</small></NavLink>
    <NavLink className="value-card" to="/analise"><i><BarChart3 size={19}/></i><strong>Mostra o giro dos produtos</strong><span>Destaca os itens com mais e menos saídas registradas nos últimos 7 ou 30 dias.</span><small>Ver análise</small></NavLink>
    <NavLink className="value-card" to="/almoxarifado"><i><MapPinned size={19}/></i><strong>Mostra onde está cada item</strong><span>Explore os corredores e prateleiras em 3D e consulte corredor, prateleira e saldo.</span><small>Abrir sala 3D</small></NavLink>
    <NavLink className="value-card" to="/reposicao"><i><AlertTriangle size={19}/></i><strong>Ajuda a decidir o que repor</strong><span>Mostra itens abaixo do mínimo e estima os dias até acabar quando há saídas registradas.</span><small>Ver reposição <b>→</b></small></NavLink>
    <NavLink className="value-card" to="/comparar"><i><Scale size={19}/></i><strong>Compara cotações por unidade</strong><span>Encontra o menor custo por pacote ou unidade, para comparar propostas em bases equivalentes.</span><small>Comparar preços <b>→</b></small></NavLink>
    <NavLink className="value-card" to="/scanner"><i><ScanLine size={19}/></i><strong>Localiza produto pelo código</strong><span>Leia um código de barras para buscar o item e use QR Codes nas etiquetas do próprio estoque.</span><small>Abrir leitor <b>→</b></small></NavLink>
    <NavLink className="value-card" to="/movimentacoes"><i><ArrowLeftRight size={19}/></i><strong>Deixa um histórico consultável</strong><span>Registra entradas e saídas com quantidade, data e responsável para conferir alterações.</span><small>Ver movimentações <b>→</b></small></NavLink>
   </div>
  </section>
  <StockChart movements={c.movements}/>
  <div className="dashboard-grid">
   <section className="panel"><div className="panel-title"><div><h2>Prioridades de reposição</h2><p>Materiais abaixo do estoque mínimo.</p></div><NavLink to="/reposicao">Ver reposição</NavLink></div>{!c.shortages.length?<Empty text="Nenhum material abaixo do estoque mínimo."/>:c.shortages.slice(0,5).map(m=>{
    const level=priority(m),urgent=level==='Urgente'
    return <div className="row" key={m.id}><div><strong>{m.name}</strong><small>{num(m.quantity)} de {num(m.minimum)} {m.unit}</small></div><span className={'badge overview-badge '+(urgent?'red':'amber')}>{urgent?<CircleAlert size={14} aria-hidden="true"/>:<AlertTriangle size={14} aria-hidden="true"/>}{level}</span></div>
   })}</section>
   <section className="panel"><div className="panel-title"><div><h2>Atividade recente</h2><p>Entradas e saídas registradas.</p></div><NavLink to="/movimentacoes">Ver histórico</NavLink></div>{!c.movements.length?<Empty text="Nenhuma movimentação registrada."/>:c.movements.slice(0,5).map(m=><div className="row" key={m.id}><div><strong>{c.materialName(m.material_id)}</strong><small>{new Date(m.created_at).toLocaleString('pt-BR')} · {m.responsible}</small></div><span className={m.kind==='entrada'?'positive':'negative'}>{m.kind==='entrada'?'+':'−'}{num(m.quantity)}</span></div>)}</section>
  </div>
 <ProgressPanel c={c}/>
 </>
}
function ProgressPanel({c}:{c:Context}){const compared=Math.max(0,...c.materials.map(m=>c.offers.filter(o=>o.material_id===m.id).length));const milestones=[{title:'Primeiro material',description:'Comece organizando os itens do almoxarifado.',value:c.materials.length,target:1},{title:'Histórico ativo',description:'Registre cinco movimentações para acompanhar o estoque.',value:c.movements.length,target:5},{title:'Cotações comparadas',description:'Cadastre duas ofertas do mesmo material.',value:compared,target:2}];return <section className="panel progress-panel"><div className="panel-title"><div><h2>Marcos da organização</h2><p>Etapas calculadas a partir dos dados reais da sua conta.</p></div></div><div className="milestone-grid">{milestones.map(item=>{const percent=Math.min(100,item.value/item.target*100),done=percent>=100;return <div className="milestone" key={item.title}><div className="milestone-top"><strong>{item.title}</strong><span className={'badge overview-badge '+(done?'green':'overview-progress')}>{done?<><Check size={14} aria-hidden="true"/>Concluído</>:num(Math.min(item.value,item.target))+'/'+item.target}</span></div><p>{item.description}</p><div className="progress-track"><span style={{width:percent+'%'}}/></div></div>})}</div></section>}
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
function Stat({to,icon,label,value,detail,severity}:{to:string;icon:React.ReactNode;label:string;value:number;detail:string;severity?:'shortage'|'urgent'}){
 const tone=value>0&&severity?severity:'neutral'
 return <NavLink to={to} className="stat stat-link" data-severity={tone} aria-label={`${label}: ${value}. ${detail}`}><div className="stat-top"><span>{label}</span><i aria-hidden="true">{icon}</i></div><strong>{value}</strong><small>{detail}<span className="stat-arrow" aria-hidden="true"> ↗</span></small></NavLink>
}

function codeKey(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'')}
function Scanner({c}:{c:Context}){
 const video=useRef<HTMLVideoElement|null>(null),controls=useRef<{stop:()=>void}|null>(null),handled=useRef(false)
 const [active,setActive]=useState(false),[error,setError]=useState(''),[raw,setRaw]=useState(''),[manual,setManual]=useState('')
 const nav=useNavigate()
 const itemId=(value:string)=>{try{const url=new URL(value);return url.searchParams.get('item')||''}catch{return ''}}
 const found=(()=>{const id=itemId(raw);if(id){const item=c.materials.find(m=>m.id===id);if(item)return item}const key=codeKey(raw);return key&&c.materials.find(m=>m.code&&(codeKey(m.code)===key||(/[0-9]{8,14}/.test(raw.replace(/\D/g,''))&&raw.replace(/\D/g,'')===m.code.replace(/\D/g,''))))||null})()
 function stop(){controls.current?.stop();controls.current=null;setActive(false)}
 async function start(){setError('');setRaw('');handled.current=false;if(!window.isSecureContext){const detail='A câmera exige HTTPS ou localhost.';setError('A câmera exige uma conexão segura (HTTPS). Abra a versão publicada do Estoque Certo.');c.log('error',detail);return}if(!navigator.mediaDevices?.getUserMedia){const detail='Navegador sem acesso à câmera.';setError('Este navegador não disponibiliza acesso à câmera. Você ainda pode digitar o código abaixo.');c.log('error',detail);return}setActive(true);try{const {BrowserMultiFormatReader}=await import('@zxing/browser');const reader=new BrowserMultiFormatReader();let deviceId:string|undefined;try{const devices=await BrowserMultiFormatReader.listVideoInputDevices();deviceId=devices.find(d=>/back|rear|environment|traseira/i.test(d.label))?.deviceId||devices.at(-1)?.deviceId}catch{}if(!video.current)throw new Error('Não foi possível abrir a área da câmera.');controls.current=await reader.decodeFromVideoDevice(deviceId,video.current,(result)=>{if(!result||handled.current)return;handled.current=true;const value=result.getText();setRaw(value);stop()})}catch(e){stop();const message=e instanceof Error?e.message:'';const detail=message.toLowerCase().includes('permission')||message.toLowerCase().includes('notallowed')?'Permita o acesso à câmera nas configurações do navegador e tente novamente.':'Não foi possível iniciar a câmera. Confira a permissão e tente novamente; você também pode digitar o código.';setError(detail);c.log('error','Falha no leitor de código: '+detail)}}
 useEffect(()=>()=>{controls.current?.stop()},[])
 function findCode(e:React.FormEvent){e.preventDefault();setRaw(manual.trim())}
 return <><Header eyebrow="IDENTIFICAÇÃO DE MATERIAIS" title="Ler código" desc="Escaneie um QR Code do Estoque Certo ou o código de barras de um material cadastrado."/><section className="scanner-layout"><div className="panel scanner-camera"><div className={'scanner-frame '+(active?'is-active':'')}><video ref={video} muted playsInline aria-label="Visualização da câmera"/>{!active&&<div className="scanner-placeholder"><ScanLine size={42}/><strong>Aponte para o QR Code ou código de barras</strong><span>A câmera só liga quando você tocar no botão.</span></div>}{active&&<div className="scan-target" aria-hidden="true"/>}</div><div className="scanner-controls">{active?<button className="button secondary" onClick={stop}><CameraOff size={17}/>Desligar câmera</button>:<button className="button primary" onClick={()=>void start()}><Camera size={17}/>Ativar câmera</button>}<span>Compatível com QR Code, EAN e Code 128.</span></div></div><div className="panel scanner-info"><p className="eyebrow">CONSULTA LOCAL</p><h2>Encontre o item pelo código</h2><p>O leitor procura apenas nos materiais da sua conta. Se não encontrar, você pode cadastrar o item com o código lido, sem inventar nome ou especificação.</p><form className="scanner-manual" onSubmit={findCode}><label htmlFor="manual-code">Ou digite o código</label><input id="manual-code" value={manual} onChange={e=>setManual(e.target.value)} placeholder="Código do material"/><button className="button secondary" disabled={!manual.trim()}>Pesquisar código</button></form><div className="scan-result" aria-live="polite">{raw&&found?<><span className="badge green">Material encontrado</span><h3>{found.name}</h3><p>Código: {found.code||'—'} · Saldo: {num(found.quantity)} {found.unit}</p><p>Localização: {found.location||'Não informada'}</p><div className="quick-actions"><button onClick={()=>nav('/materiais?item='+encodeURIComponent(found.id))}>Abrir material</button><button onClick={()=>c.create('movement',found.id)}>Registrar movimentação</button></div></>:raw?<><span className="badge amber">Código não cadastrado</span><h3>{raw}</h3><p>Cadastre o material para associar este código à descrição correta.</p><button className="button primary" onClick={()=>c.create('material','',raw)}>Cadastrar material com este código</button></>:!error?<p className="scan-empty">O resultado da leitura ou pesquisa aparece aqui.</p>:null}</div></div></section>{error&&<div className="notice error scanner-error" role="alert">{error}</div>}</>
}
function Materials({c}:{c:Context}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('todos'),[qrMaterial,setQrMaterial]=useState<Material|null>(null),[scannedId,setScannedId]=useState('')
 const route=useLocation()
 useEffect(()=>{const id=new URLSearchParams(route.search).get('item');if(!id)return;const found=c.materials.find(m=>m.id===id);if(!found)return;setScannedId(id);setQuery(found.name);setFilter('todos');window.setTimeout(()=>document.getElementById('material-'+id)?.scrollIntoView({behavior:'smooth',block:'center'}),100)},[route.search,c.materials])
 const list=c.materials.filter(m=>[m.name,m.code,m.category,m.location].join(' ').toLowerCase().includes(query.toLowerCase())&&(filter==='todos'||(filter==='baixo'&&need(m))||(filter==='ok'&&!need(m))))
 return <>
  <Header eyebrow="CONTROLE DE ESTOQUE" title="Materiais" desc="Consulte materiais, acompanhe saldos e imprima etiquetas com QR Code." button="Novo material" onClick={()=>c.create('material')}/>
  <section className="panel"><div className="toolbar"><label className="search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome, código ou categoria"/></label><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filtrar materiais"><option value="todos">Todos os materiais</option><option value="baixo">Abaixo do mínimo</option><option value="ok">Estoque suficiente</option></select></div>
   {!list.length?<Empty text="Nenhum material encontrado."/>:<div className="table-wrap"><table><thead><tr><th>MATERIAL</th><th>CATEGORIA</th><th>DISPONÍVEL</th><th>MÍNIMO</th><th>LOCALIZAÇÃO</th><th>SITUAÇÃO</th><th>AÇÕES</th></tr></thead><tbody>{list.map(m=><tr key={m.id} id={'material-'+m.id} className={scannedId===m.id?'scanned-row':''}><td><strong>{m.name}</strong><small>{m.code||'Sem código'}</small></td><td>{m.category||'—'}</td><td>{num(m.quantity)} {m.unit}</td><td>{num(m.minimum)} {m.unit}</td><td>{m.location||'—'}</td><td><span className={'badge '+(need(m)?'amber':'green')}>{need(m)?'Repor':'Em dia'}</span></td><td className="actions"><button className="icon-action qr-action" title={'Gerar QR Code de '+m.name} aria-label={'Gerar QR Code de '+m.name} onClick={()=>setQrMaterial(m)}><QrCode size={17}/></button><button onClick={()=>{c.setEditing(m);c.setModal('material')}}>Editar</button>{Number(m.quantity)===0&&!c.movements.some(x=>x.material_id===m.id)&&!c.offers.some(x=>x.material_id===m.id)&&<button className="danger-action" onClick={()=>c.remove('materials',m.id)}>Excluir</button>}</td></tr>)}</tbody></table></div>}
  </section>
  {qrMaterial&&<QrLabel material={qrMaterial} close={()=>setQrMaterial(null)}/>}
 </>
}
function QrLabel({material,close}:{material:Material;close:()=>void}){
 const [image,setImage]=useState(''),[error,setError]=useState('')
 const url=`${window.location.origin}/materiais?item=${encodeURIComponent(material.id)}`
 useEffect(()=>{let active=true;QRCode.toDataURL(url,{width:320,margin:2,errorCorrectionLevel:'Q',color:{dark:'#40272b',light:'#ffffff'}}).then(data=>{if(active)setImage(data)}).catch(()=>{if(active)setError('Não foi possível gerar o QR Code.')});return()=>{active=false}},[url])
 function printLabel(){if(!image)return;const safe=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));const win=window.open('','_blank','width=520,height=650');if(!win)return;win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Etiqueta ${safe(material.name)}</title><style>body{font:16px Arial,sans-serif;text-align:center;padding:24px;color:#40272b}img{width:260px;height:260px}h1{font-size:22px;margin:12px 0 4px}p{margin:4px;color:#586a62}@media print{body{padding:0}}</style></head><body><img src="${image}" alt="QR Code"><h1>${safe(material.name)}</h1><p>${safe(material.code||'Sem código')} · ${safe(material.unit)}</p><p>${safe(material.location||'Localização não informada')}</p><script>window.onload=()=>window.print()<\/script></body></html>`);win.document.close()}
 return <div className="overlay" onClick={close}><div className="modal qr-modal" role="dialog" aria-modal="true" aria-label={`QR Code de ${material.name}`} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">ETIQUETA DO MATERIAL</p><h2>{material.name}</h2></div><button className="icon-btn" onClick={close} aria-label="Fechar"><X/></button></div><p className="qr-description">Imprima e cole no produto ou na prateleira. Ao escanear, o Estoque Certo abre este material.</p><div className="qr-preview">{image?<img src={image} alt={`QR Code para ${material.name}`}/>:<span>{error||'Gerando QR Code…'}</span>}</div><div className="qr-meta"><span><strong>Código</strong>{material.code||'Sem código'}</span><span><strong>Unidade</strong>{material.unit}</span><span><strong>Localização</strong>{material.location||'Não informada'}</span></div><div className="qr-url">{url}</div><div className="modal-actions"><button className="button secondary" onClick={close}>Fechar</button><a className="button secondary" href={image} download={`estoque-certo-${material.code||material.id}-qr.png`} aria-disabled={!image}><Download size={17}/> Baixar PNG</a><button className="button primary" onClick={printLabel} disabled={!image}><Printer size={17}/> Imprimir etiqueta</button></div></div></div>
}
function Movements({c}:{c:Context}){return <><Header eyebrow="HISTÓRICO DE ESTOQUE" title="Movimentações" desc="Registre entradas e saídas e acompanhe o histórico." button="Registrar movimentação" onClick={()=>c.create('movement')}/><section className="panel">{!c.movements.length?<Empty text="Nenhuma movimentação registrada."/>:<div className="table-wrap"><table><thead><tr><th>DATA</th><th>MATERIAL</th><th>TIPO</th><th>QUANTIDADE</th><th>RESPONSÁVEL</th><th>OBSERVAÇÃO</th></tr></thead><tbody>{c.movements.map(m=><tr key={m.id}><td>{new Date(m.created_at).toLocaleString('pt-BR')}</td><td><strong>{c.materialName(m.material_id)}</strong></td><td><span className={'badge '+(m.kind==='entrada'?'green':'amber')}>{m.kind}</span></td><td>{num(m.quantity)} {c.materials.find(x=>x.id===m.material_id)?.unit}</td><td>{m.responsible}</td><td>{m.note||'—'}</td></tr>)}</tbody></table></div>}</section></>}
function Replenishment({c}:{c:Context}){return <><Header eyebrow="PLANEJAMENTO DE COMPRAS" title="Reposição" desc="Priorize materiais baixos considerando também o consumo recente."/><div className="status-guide"><strong>Situação dos itens:</strong> <span><b>Pendente</b> — precisa de providência.</span> <span><b>Em cotação</b> — falta preço de um distribuidor.</span> <span><b>Compra planejada</b> — pedido preparado ou a caminho.</span></div><div className="hint"><strong>Como ler a projeção:</strong> o consumo médio é calculado pelas saídas dos últimos 30 dias. Dias até zerar = saldo atual ÷ consumo diário médio. É uma estimativa histórica; não inclui prazo de entrega do fornecedor.</div><div className="hint"><strong>Situações:</strong> Pendente = reposição ainda não encaminhada. Em cotação = buscando preço com distribuidores. Compra planejada = etapa marcada manualmente; consulte Pedidos para confirmar se um pedido foi criado, enviado ou recebido.</div><section className="panel">{!c.shortages.length?<Empty text="Tudo certo! Nenhum material precisa de reposição."/>:<div className="table-wrap"><table><thead><tr><th>PRIORIDADE</th><th>MATERIAL</th><th>DISPONÍVEL</th><th>MÍNIMO</th><th>SUGESTÃO</th><th>CONSUMO MÉDIO / DIA</th><th>DIAS ATÉ ZERAR</th><th>SITUAÇÃO</th><th>FORNECEDORES</th></tr></thead><tbody>{c.shortages.map(m=>{const forecast=estimateConsumption(m,c.movements);return <tr key={m.id}><td><span className={'badge '+(priority(m)==='Urgente'?'red':'amber')}>{priority(m)}</span></td><td><strong>{m.name}</strong><small>Saídas em 30 dias: {num(forecast.consumed)} {m.unit}</small></td><td>{num(m.quantity)} {m.unit}</td><td>{num(m.minimum)} {m.unit}</td><td>{num(Math.max(0,Number(m.minimum)-Number(m.quantity)))} {m.unit}</td><td>{num(forecast.dailyAverage)} {m.unit}/dia</td><td>{forecast.daysUntilEmpty===null?'Sem histórico de saída':forecast.daysUntilEmpty<=0?'Agora':Math.ceil(forecast.daysUntilEmpty)+' dias'}</td><td><select aria-label={'Situação de '+m.name} value={m.replenishment_status} onChange={e=>c.action(async()=>{const {error}=await db!.from('materials').update({replenishment_status:e.target.value}).eq('id',m.id);check(error)},'Situação atualizada.')}><option>pendente</option><option>em cotação</option><option>compra planejada</option></select></td><td><button className="link" onClick={()=>c.compare(m.id)}>Ver cotações ({c.offers.filter(o=>o.material_id===m.id).length})</button></td></tr>})}</tbody></table></div>}</section></>}
function Suppliers({c}:{c:Context}){return <><Header eyebrow="REDE DE FORNECIMENTO" title="Fornecedores" desc="Organize seus contatos e os materiais oferecidos." button="Novo fornecedor" onClick={()=>c.create('supplier')}/><section className="panel">{!c.suppliers.length?<Empty text="Nenhum fornecedor cadastrado."/>:<div className="table-wrap"><table><thead><tr><th>FORNECEDOR</th><th>CONTATO</th><th>TELEFONE</th><th>E-MAIL</th><th>MATERIAIS COTADOS</th><th>AÇÕES</th></tr></thead><tbody>{c.suppliers.map(s=><tr key={s.id}><td><strong>{s.name}</strong></td><td>{s.contact||'—'}</td><td>{s.phone||'—'}</td><td>{s.email||'—'}</td><td>{[...new Set(c.offers.filter(o=>o.supplier_id===s.id).map(o=>c.materialName(o.material_id)))].join(', ')||'—'}</td><td className="actions"><button onClick={()=>{c.setEditingSupplier(s);c.setModal('supplier')}}>Editar</button>{!c.offers.some(o=>o.supplier_id===s.id)&&<button className="danger-action" onClick={()=>c.remove('suppliers',s.id)}>Excluir</button>}</td></tr>)}</tbody></table></div>}</section></>}
function Comparison({c}:{c:Context}){const route=useLocation();const [selected,setSelected]=useState(()=>new URLSearchParams(location.search).get('material')||'');useEffect(()=>{setSelected(new URLSearchParams(location.search).get('material')||'')},[route.search]);const material=c.materials.find(m=>m.id===selected);const list=c.offers.filter(o=>o.material_id===selected).sort((a,b)=>unitPrice(Number(a.price),Number(a.quantity))-unitPrice(Number(b.price),Number(b.quantity)));return <><Header eyebrow="APOIO À DECISÃO" title="Comparar preços" desc="Compare ofertas do mesmo material pelo custo por unidade." button="Nova cotação" onClick={()=>c.create('offer')}/><div className="hint">Cadastre materiais separados para especificações diferentes. As cotações são informadas manualmente e não têm atualização automática.</div><section className="panel"><div className="comparison-select"><label>Selecione o material<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Escolha um material</option>{c.materials.map(m=><option key={m.id} value={m.id}>{m.name} {m.code?`(${m.code})`:''}</option>)}</select></label>{material&&<p>Unidade de referência: <strong>{material.unit}</strong></p>}</div>{!selected?<Empty text="Selecione um material para consultar suas cotações."/>:!list.length?<Empty text="Ainda não há cotações para este material."/>:<div className="table-wrap"><table><thead><tr><th>FORNECEDOR</th><th>EMBALAGEM</th><th>QUANTIDADE EQUIVALENTE</th><th>PREÇO TOTAL</th><th>PREÇO POR {material?.unit.toUpperCase()}</th><th>DATA DA COTAÇÃO</th><th></th></tr></thead><tbody>{list.map((o,i)=><tr key={o.id}><td><strong>{c.supplierName(o.supplier_id)}</strong>{i===0&&<span className="badge green best">Menor custo</span>}</td><td>{o.package_description||'—'}</td><td>{num(o.quantity)} {material?.unit}</td><td>{money(Number(o.price))}</td><td><strong>{money(unitPrice(Number(o.price),Number(o.quantity)))}</strong></td><td>{o.quoted_at.split('-').reverse().join('/')}</td><td><button className="danger-action" onClick={()=>c.remove('offers',o.id)}>Excluir</button></td></tr>)}</tbody></table></div>}<p className="fine-print">O menor custo unitário não inclui frete, prazo ou quantidade mínima de compra.</p></section></>}
function Modal({title,children,close}:{title:string;children:React.ReactNode;close:()=>void}){return <div className="overlay" onClick={close}><div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={close} aria-label="Fechar"><X/></button></div>{children}</div></div>}
function RecordForm({type,editing,editingSupplier,materials,suppliers,busy,submit,close,initialMaterialId='',initialCode=''}:{type:string;editing:Material|null;editingSupplier:Supplier|null;materials:Material[];suppliers:Supplier[];busy:boolean;submit:(f:()=>Promise<void>,s:string)=>void;close:()=>void;initialMaterialId?:string;initialCode?:string}){const [formError,setFormError]=useState(''),[selected,setSelected]=useState(initialMaterialId);const m=materials.find(x=>x.id===selected);const newCode=()=>`EC-${(globalThis.crypto?.randomUUID?.().replaceAll('-','')||Math.random().toString(16).slice(2).padEnd(8,'0')).slice(0,8).toUpperCase()}`
 function send(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setFormError('');try{
 if(type==='material'){const data={name:field(f,'name'),description:field(f,'description'),category:field(f,'category'),unit:field(f,'unit'),minimum:Number(field(f,'minimum')),location:field(f,'location'),code:field(f,'code')};const problem=validateMaterial(data.name,data.unit,data.minimum);if(problem)throw Error(problem);submit(async()=>{const result=editing?await db!.from('materials').update(data).eq('id',editing.id):await db!.from('materials').insert(data);check(result.error)},editing?'Material atualizado.':'Material cadastrado. Registre uma entrada para informar o saldo inicial.')}
 if(type==='supplier'){const data={name:field(f,'name'),contact:field(f,'contact'),phone:field(f,'phone'),email:field(f,'email')};if(!data.name)throw Error('Informe o nome do fornecedor.');submit(async()=>{const result=editingSupplier?await db!.from('suppliers').update(data).eq('id',editingSupplier.id):await db!.from('suppliers').insert(data);check(result.error)},editingSupplier?'Fornecedor atualizado.':'Fornecedor cadastrado.')}
 if(type==='movement'){if(!m)throw Error('Selecione um material.');const amount=Number(field(f,'quantity')),kind=field(f,'kind') as 'entrada'|'saída';nextStock(Number(m.quantity),kind,amount);const responsible=field(f,'responsible');if(!responsible)throw Error('Informe o responsável.');submit(async()=>{const {error}=await db!.rpc('registrar_movimentacao',{p_material:m.id,p_kind:kind,p_quantity:amount,p_responsible:responsible,p_note:field(f,'note')});check(error)},'Movimentação registrada.')}
 if(type==='offer'){if(!m)throw Error('Selecione um material.');const quantity=Number(field(f,'quantity')),price=Number(field(f,'price'));unitPrice(price,quantity);const data={material_id:m.id,supplier_id:field(f,'supplier_id'),package_description:field(f,'package_description'),quantity,price,quoted_at:field(f,'quoted_at')};submit(async()=>{const {error}=await db!.from('offers').insert(data);check(error)},'Cotação cadastrada.')}
 }catch(e){setFormError(errorText(e))}}
 return <form onSubmit={send}><div className="form-grid">{type==='material'&&<><label className="wide">Nome do material *<input name="name" defaultValue={editing?.name} required maxLength={150} placeholder="Ex.: Cabo flexível 2,5 mm²"/></label><label className="wide">Descrição / especificação<input name="description" defaultValue={editing?.description} placeholder="Detalhes para identificar o material"/></label><label>Categoria<input name="category" defaultValue={editing?.category}/></label><label>Unidade de medida *<input name="unit" defaultValue={editing?.unit} required placeholder="Ex.: metro, kg, unidade"/></label><label>Estoque mínimo *<input name="minimum" type="number" min="0" step="0.001" defaultValue={editing?.minimum??0} required/></label><label>Código de identificação<input name="code" defaultValue={editing?.code||initialCode||(!editing?newCode():'')} placeholder="EC-XXXXXXXX ou código de barras"/></label><p className="form-note wide">O código interno segue o padrão EC-XXXXXXXX. Você também pode usar o código de barras do fabricante. O saldo começa em zero; registre uma entrada para informar o estoque inicial.</p><label className="wide">Localização<input name="location" defaultValue={editing?.location} placeholder="Ex.: Prateleira A, caixa 2"/></label></>}
 {type==='supplier'&&<><label className="wide">Nome do fornecedor *<input name="name" defaultValue={editingSupplier?.name} required/></label><label>Nome do contato<input name="contact" defaultValue={editingSupplier?.contact}/></label><label>Telefone<input name="phone" type="tel" defaultValue={editingSupplier?.phone}/></label><label className="wide">E-mail<input name="email" type="email" defaultValue={editingSupplier?.email}/></label><p className="form-note wide">Os materiais fornecidos são associados ao cadastrar cotações.</p></>}
 {(type==='movement'||type==='offer')&&<><label className="wide">Material *<select value={selected} onChange={e=>setSelected(e.target.value)} required><option value="">Selecione</option>{materials.map(a=><option key={a.id} value={a.id}>{a.name} {a.code?`(${a.code})`:''}</option>)}</select></label>{type==='movement'?<><label>Tipo *<select name="kind"><option value="entrada">Entrada</option><option value="saída">Saída</option></select></label><label>Quantidade {m?`(${m.unit})`:''} *<input name="quantity" type="number" min="0.001" step="0.001" required/></label><p className="form-note wide">Saldo disponível: {m?`${num(m.quantity)} ${m.unit}`:'selecione um material'}</p><label className="wide">Responsável *<input name="responsible" autoComplete="section-movimentacao name" required/></label><label className="wide">Observação<input name="note"/></label></>:<><label className="wide">Fornecedor *<select name="supplier_id" required><option value="">Selecione</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="wide">Descrição da embalagem<input name="package_description" placeholder="Ex.: rolo de 100 metros"/></label><label>Quantidade em {m?.unit||'unidades base'} *<input name="quantity" type="number" min="0.001" step="0.001" required/></label><label>Preço total (R$) *<input name="price" type="number" min="0" step="0.01" required/></label><label>Data da cotação *<input name="quoted_at" type="date" defaultValue={today()} required/></label><p className="form-note wide">Informe a quantidade total da embalagem na mesma unidade de referência do material.</p></>}</>}
 </div>{formError&&<div className="notice error" role="alert">{formError}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={close}>Cancelar</button><button className="button primary" disabled={busy}>{busy?'Salvando...':'Salvar'}</button></div></form>}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)

