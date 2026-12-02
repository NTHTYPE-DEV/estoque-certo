import {describe,expect,it} from 'vitest'
import {safeLogText} from '../src/privacy'

describe('Proteção dos registros técnicos',()=>{
 it('oculta token Bearer e e-mail antes de exibir ou exportar',()=>{
  const sanitized=safeLogText('Falha com Bearer abc.def-123 para airton+teste@exemplo.com.br')
  expect(sanitized).toBe('Falha com Bearer [oculto] para [e-mail ocultado]')
 })
 it('limita o tamanho das mensagens',()=>expect(safeLogText('x'.repeat(600))).toHaveLength(400))
})
