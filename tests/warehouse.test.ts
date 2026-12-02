import {describe,expect,it} from 'vitest'
import type {Material} from '../src/domain'
import {spotFor} from '../src/Warehouse3D'

const material=(location:string)=>({location} as Material)

describe('localizações no almoxarifado 3D',()=>{
 it('aceita até trinta posições por corredor, sem sobrepor a última fileira',()=>{
  expect(spotFor(material('Prateleira A30'))).toMatchObject({aisle:'A',number:30})
  expect(spotFor(material('Prateleira A31'))).toBeNull()
 })
 it('aceita cinco posições de geladeira e rejeita endereços fora da sala',()=>{
  expect(spotFor(material('Geladeira 5'))).toMatchObject({aisle:'E',number:5})
  expect(spotFor(material('Geladeira 6'))).toBeNull()
 })
})
