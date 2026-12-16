import {createClient} from '@supabase/supabase-js'
import {describe,expect,it,vi} from 'vitest'
import {describeLoginError,limitLoginFetch,loginTimeoutMarker} from '../src/login-feedback'

const endpoint='https://auth-lab.example'
const credentials={email:'qa@example.com',password:'local-test-only'}
const post={method:'POST'}
const passwordUrl=endpoint+'/auth/v1/token?grant_type=password'

function authLab(fetcher:typeof fetch, timeout=1000){
 return createClient(endpoint,'fake-public-key',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:limitLoginFetch(fetcher,timeout)}})
}

describe('mensagens de login e cadastro',()=>{
 it.each([
  [400,'invalid_credentials','E-mail ou senha incorretos'],
  [400,'email_not_confirmed','E-mail não confirmado'],
  [429,'over_request_rate_limit','Muitas tentativas'],
  [503,'unexpected_failure','Servidor indisponível no momento']
 ])('trata HTTP %i e %s sem mostrar resposta interna',async(status,code,title)=>{
  const simulated=vi.fn<typeof fetch>(async()=>Response.json({code,message:'detalhe interno'}, {status,headers:{'X-Supabase-Api-Version':'2024-01-01'}}))
  const {error}=await authLab(simulated).auth.signInWithPassword(credentials)
  expect(describeLoginError(error).title).toBe(title)
  expect(simulated).toHaveBeenCalledTimes(1)
 })
 it('mantém a mensagem de credenciais no formato anterior do serviço',async()=>{
  const mock:typeof fetch=async()=>Response.json({error_code:'invalid_credentials',msg:'detalhe interno'},{status:400})
  const {error}=await authLab(mock).auth.signInWithPassword(credentials)
  expect(describeLoginError(error).title).toBe('E-mail ou senha incorretos')
 })
 it('indica o campo só quando o servidor o identifica',()=>{
  expect(describeLoginError({code:'weak_password'},true).field).toBe('password')
  expect(describeLoginError({code:'email_address_invalid'},true).field).toBe('email')
  expect(describeLoginError({code:'invalid_credentials'}).field).toBeUndefined()
 })
 it('trata perda de conexão sem reenviar as credenciais',async()=>{
  const simulated=vi.fn<typeof fetch>(async()=>{throw new TypeError('Failed to fetch')})
  const {error}=await authLab(simulated).auth.signInWithPassword(credentials)
  expect(describeLoginError(error).title).toBe('Não foi possível conectar')
  expect(simulated).toHaveBeenCalledTimes(1)
 })
 it('aborta uma tentativa lenta, e a tentativa seguinte funciona',async()=>{
  let stalled=true
  const simulated=vi.fn<typeof fetch>(async(_input,init)=>{
   if(stalled)return new Promise((_resolve,reject)=>init?.signal?.addEventListener('abort',()=>reject(init.signal?.reason),{once:true}))
   return Response.json({access_token:'simulado',refresh_token:'simulado',token_type:'bearer',expires_in:3600,user:{id:'teste',email:'qa@example.com'}})
  })
  const client=authLab(simulated,25)
  const timed=await client.auth.signInWithPassword(credentials)
  expect(describeLoginError(timed.error).title).toBe('O servidor demorou para responder')
  stalled=false
  const retry=await client.auth.signInWithPassword(credentials)
  expect(retry.error).toBeNull()
  expect(retry.data.session?.user.id).toBe('teste')
  expect(simulated).toHaveBeenCalledTimes(2)
 })
 it('limita também a espera pelo corpo da resposta',async()=>{
  const simulated:typeof fetch=async(_input,init)=>new Response(new ReadableStream({
   start(stream){init?.signal?.addEventListener('abort',()=>stream.error(init.signal?.reason),{once:true})}
  }))
  await expect(limitLoginFetch(simulated,25)(passwordUrl,post)).rejects.toThrow(loginTimeoutMarker)
 })
 it('não afeta atualizações de sessão nem consultas ao estoque',async()=>{
  const simulated=vi.fn<typeof fetch>(async()=>Response.json({ok:true}))
  const bounded=limitLoginFetch(simulated,0)
  const refresh=endpoint+'/auth/v1/token?grant_type=refresh_token'
  const stock=endpoint+'/rest/v1/materials'
  await bounded(refresh,post)
  await bounded(stock)
  expect(simulated.mock.calls).toEqual([[refresh,post],[stock,undefined]])
 })
})
