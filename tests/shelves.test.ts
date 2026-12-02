import {describe,expect,it} from 'vitest'
import {makeShelves} from '../src/shelves'
import type {Material} from '../src/domain'

function item(name:string,location:string):Material{return {id:name,name,location,description:'',category:'',unit:'un',quantity:1,minimum:2,code:'',replenishment_status:'pendente',created_at:''}}

describe('Mapa do almoxarifado',()=>{
 it('mantém dezesseis posições visíveis e agrupa códigos equivalentes',()=>{
  const {racks}=makeShelves([item('Arroz','Prateleira A1'),item('Feijão','a-01')])
  expect(racks).toHaveLength(16)
  expect(racks[0].materials.map(m=>m.name)).toEqual(['Arroz','Feijão'])
 })
 it('mostra localizações adicionais sem perder materiais sem endereço',()=>{
  const {racks,unlocated}=makeShelves([item('Leite','Depósito extra'),item('Café','')])
  expect(racks).toHaveLength(17)
  expect(racks[16].label).toBe('Depósito extra')
  expect(unlocated.map(m=>m.name)).toEqual(['Café'])
 })
})
