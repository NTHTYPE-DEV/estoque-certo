import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {describe,expect,it} from 'vitest'
import {MovementAnalysis} from '../src/MovementAnalysis'
import type {Material,Movement} from '../src/domain'

const material=(id:string,name:string,unit:string):Material=>({id,name,unit,description:'',category:'',quantity:20,minimum:2,location:'A1',code:id,replenishment_status:'',created_at:''})
const withdrawal=(id:string,quantity:number,daysAgo=1,kind:Movement['kind']='saída'):Movement=>({id:id+daysAgo+kind,material_id:id,kind,quantity,responsible:'',note:'',created_at:new Date(Date.now()-daysAgo*86400000).toISOString()})
const render=(materials:Material[],movements:Movement[])=>renderToStaticMarkup(<MemoryRouter><MovementAnalysis materials={materials} movements={movements}/></MemoryRouter>)

describe('resumo de saídas',()=>{
 it('separa totais por unidade e mantém gráficos de contagem separados dos volumes',()=>{
  const html=render([material('a','Cabo','metro'),material('b','Fio','METRO'),material('c','Trava','pacote'),material('d','Suporte','peça')],[withdrawal('a',7),withdrawal('b',3),withdrawal('c',5),withdrawal('c',40,32),withdrawal('d',10,2,'entrada')])
  expect(html).toContain('<span>metro</span><strong>10</strong>')
  expect(html).toContain('<span>pacote</span><strong>5</strong>')
  expect(html).toContain('<span>Com saída</span><strong>3</strong>')
  expect(html).toContain('<span>Sem saída</span><strong>1</strong>')
  expect(html).toContain('aria-label="Detalhar produtos por movimentação"')
  expect((html.match(/<button[^>]*class="movement-legend-option[^>]*aria-pressed="false"/g)??[]).length).toBe(2)
  expect(html).toContain('Mais saídas')
  expect(html).toContain('Menos saídas')
 })
 it('não sugere que todos tiveram saídas quando não há material cadastrado',()=>{
  const html=render([],[])
  expect(html).toContain('Nenhum produto cadastrado para analisar.')
  expect(html).not.toContain('Todos os produtos tiveram saídas.')
  expect(html).not.toContain('movement-ring-part')
 })
 it('mostra produtos sem retirada sem inventar quantidade retirada',()=>{
  const html=render([material('a','Cabo','metro')],[])
  expect(html).toContain('<span>Sem saída</span><strong>1</strong>')
  expect(html).toContain('Nenhuma retirada registrada neste período.')
  expect(html).not.toContain('movement-ring-part is-with"')
 })
})
