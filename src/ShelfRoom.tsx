import {useState} from 'react'
import {Boxes,MapPin,Package,ArrowRight} from 'lucide-react'
import {NavLink} from 'react-router-dom'
import {makeShelves} from './shelves'
import {type Material,need,num} from './domain'
import './shelf-room.css'

export function ShelfRoom({materials}:{materials:Material[]}){
 const [selected,setSelected]=useState<string|null>(null)
 const {racks,unlocated}=makeShelves(materials)
 const active=racks.find(shelf=>shelf.key===selected)
 const occupied=racks.filter(shelf=>shelf.materials.length).length
 const groups=[0,1,2,3].map(index=>({title:`Corredor ${'ABCD'[index]}`,racks:racks.slice(index*4,index*4+4)}))
 if(racks.length>16)groups.push({title:'Outras localizações',racks:racks.slice(16)})
 return <>
  <header className="page-head"><div><p className="eyebrow">MAPA DO ALMOXARIFADO</p><h1>Prateleiras em 3D</h1><p>Veja onde cada material está guardado. Selecione uma prateleira para consultar os itens.</p></div></header>
  <div className="shelf-summary" aria-label="Resumo das prateleiras"><div><Boxes aria-hidden="true"/><strong>{racks.length}</strong><span>prateleiras visíveis</span></div><div><Package aria-hidden="true"/><strong>{occupied}</strong><span>com materiais</span></div><div><MapPin aria-hidden="true"/><strong>{unlocated.length}</strong><span>itens sem localização</span></div></div>
  <div className="warehouse-scene"><div className="warehouse-heading"><span className="warehouse-dot" aria-hidden="true"/> ALMOXARIFADO <span className="warehouse-note">Dados da sua conta</span></div>
   {groups.map(group=><section className="shelf-aisle" key={group.title} aria-label={group.title}><h2>{group.title}</h2><div className="rack-grid">{group.racks.map(shelf=>{
    const low=shelf.materials.filter(need).length
    return <button type="button" key={shelf.key} className={'rack '+(selected===shelf.key?'rack-selected ':'')+(low?'rack-alert':'')} aria-pressed={selected===shelf.key} aria-label={`${shelf.label}: ${shelf.materials.length} materiais${low?`, ${low} para repor`:''}`} onClick={()=>setSelected(selected===shelf.key?null:shelf.key)}>
     <span className="rack-head"><strong>{shelf.label}</strong><small>{shelf.materials.length} {shelf.materials.length===1?'item':'itens'}</small></span>
     <span className="rack-levels" aria-hidden="true">{[0,1,2].map(index=><span className="rack-level" key={index}>{shelf.materials[index]?<span className="rack-box" title={shelf.materials[index].name}>{shelf.materials[index].name}</span>:null}</span>)}</span>
     <span className="rack-foot">{low?`${low} para repor`:shelf.materials.length>3?`+ ${shelf.materials.length-3} outros`:shelf.materials.length?'Em dia':'Disponível'}</span>
    </button>
   })}</div></section>)}
  </div>
  <section className="panel shelf-detail" aria-live="polite"><div className="panel-title"><div><h2>{active?active.label:'Escolha uma prateleira'}</h2><p>{active?`${active.materials.length} materiais nesta localização`:'Clique ou use Tab para selecionar uma das prateleiras acima.'}</p></div></div>
   {active?.materials.length?<ul className="shelf-materials">{active.materials.map(item=><li key={item.id}><div><strong>{item.name}</strong><small>{num(item.quantity)} {item.unit} disponíveis · {need(item)?'Abaixo do mínimo':'Estoque em dia'}</small></div><NavLink to={`/materiais?item=${encodeURIComponent(item.id)}`}>Abrir material <ArrowRight size={16} aria-hidden="true"/></NavLink></li>)}</ul>:<p className="shelf-empty">{active?'Prateleira vazia. Informe esta localização no cadastro de um material.':'As prateleiras mostram apenas os materiais cadastrados na sua conta.'}</p>}
  </section>
  {unlocated.length>0&&<section className="panel shelf-unlocated"><div className="panel-title"><div><h2>Sem localização</h2><p>Estes materiais ainda precisam de uma prateleira no cadastro.</p></div></div><ul className="shelf-materials">{unlocated.map(item=><li key={item.id}><strong>{item.name}</strong><NavLink to={`/materiais?item=${encodeURIComponent(item.id)}`}>Localizar <ArrowRight size={16} aria-hidden="true"/></NavLink></li>)}</ul></section>}
 </>
}
