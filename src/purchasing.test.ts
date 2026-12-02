import {describe,expect,it} from 'vitest'
import type {Material,Movement,Offer,Supplier} from './domain'
import {calculatePurchasePlan,purchasingWindow} from './purchasing'

const material={id:'arroz',name:'Arroz 5 kg',unit:'pacote',code:'DEMO-001',quantity:6,minimum:10,location:'Prateleira A1'} as Material
const supplier={id:'mercado',name:'Empresa fictícia'} as Supplier
const friday=new Date(2026,11,4,12)

describe('planejamento de compras',()=>{
 it('na sexta cobre até quinta e só volta a comprar na sexta seguinte',()=>{
  const window=purchasingWindow(friday,'weekly')
  expect(window.days).toBe(7)
  expect([window.through.getDate(),window.through.getMonth()]).toEqual([10,11])
  expect([window.nextRun.getDate(),window.nextRun.getDay()]).toEqual([11,5])
 })
 it('ajusta o mês quando a data de origem não existe em fevereiro',()=>{
  const window=purchasingWindow(new Date(2027,0,31,12),'monthly')
  expect([window.nextRun.getFullYear(),window.nextRun.getMonth(),window.nextRun.getDate()]).toEqual([2027,1,28])
 })
 it('sem saídas sugere apenas a diferença até o mínimo e ignora cotação antiga',()=>{
  const old={id:'c1',material_id:'arroz',supplier_id:'mercado',quantity:10,price:100,quoted_at:'2026-10-01'} as Offer
  const plan=calculatePurchasePlan([material],[],[old],[supplier],'weekly',friday)
  expect(plan.lines[0]).toMatchObject({quantity:4,dailyAverage:0,offer:null,estimatedCost:null})
  expect(plan.unquoted).toBe(1)
 })
 it('considera o consumo dos últimos 30 dias e usa cotação recente por unidade',()=>{
  const movement={material_id:'arroz',kind:'saída',quantity:30,created_at:new Date(2026,11,3,12).toISOString()} as Movement
  const offer={id:'c2',material_id:'arroz',supplier_id:'mercado',quantity:10,price:100,quoted_at:'2026-12-01'} as Offer
  const plan=calculatePurchasePlan([material],[movement],[offer],[supplier],'weekly',friday)
  expect(plan.lines[0]).toMatchObject({quantity:11,dailyAverage:1,estimatedCost:110})
 })
})
