export const loginSlowMs=4000
export const loginTimeoutMs=12000
export const loginTimeoutMarker='ESTOQUE_LOGIN_TIMEOUT'
export type LoginFeedback={title:string;detail?:string;field?:'email'|'password'}

// Only user-triggered password login and signup are bounded here. Other
// Supabase operations, including session refresh, keep their normal behavior.
export function limitLoginFetch(fetcher:typeof fetch, timeout=loginTimeoutMs):typeof fetch {
 return async(input,init)=>{
  const request=typeof Request!=='undefined'&&input instanceof Request?input:null
  const method=(init?.method??request?.method??'GET').toUpperCase()
  if(method!=='POST')return fetcher(input,init)
  let url:URL
  try{url=new URL(request?request.url:String(input))}catch{return fetcher(input,init)}
  const passwordLogin=url.pathname.endsWith('/auth/v1/token')&&url.searchParams.get('grant_type')==='password'
  const signup=url.pathname.endsWith('/auth/v1/signup')
  if(!passwordLogin&&!signup)return fetcher(input,init)
  const upstream=init?.signal??request?.signal
  const controller=new AbortController()
  const abort=()=>controller.abort(upstream?.reason)
  if(upstream?.aborted)abort()
  else upstream?.addEventListener('abort',abort,{once:true})
  let timedOut=false
  const timer=globalThis.setTimeout(()=>{timedOut=true;controller.abort()},timeout)
  try{
   const response=await fetcher(input,{...init,signal:controller.signal})
   // Include the small JSON response body, not just the response headers.
   if(response.body)await response.clone().arrayBuffer()
   return response
  }catch(error){
   if(timedOut)throw new Error(loginTimeoutMarker)
   throw error
  }finally{
   globalThis.clearTimeout(timer)
   upstream?.removeEventListener('abort',abort)
  }
 }
}

export function describeLoginError(error:unknown, creating=false):LoginFeedback{
 const auth=typeof error==='object'&&error!==null?error as {code?:string;name?:string;status?:number;message?:string}:{}
 if(auth.message?.includes(loginTimeoutMarker))return{title:'O servidor demorou para responder',detail:creating?'Confira se o e-mail de confirmação chegou antes de tentar novamente.':'Tente entrar novamente. Não é preciso digitar os dados de novo.'}
 if(auth.code==='email_address_invalid')return{field:'email',title:'Confira o e-mail informado.'}
 if(auth.code==='weak_password')return{field:'password',title:'Escolha uma senha mais forte.'}
 if(auth.code==='invalid_credentials')return{title:'E-mail ou senha incorretos',detail:'Confira os dois campos e tente novamente.'}
 if(auth.code==='email_not_confirmed')return{title:'E-mail não confirmado',detail:'Abra o link de confirmação enviado para sua caixa de entrada.'}
 if(auth.status===429||auth.code==='over_request_rate_limit'||auth.code==='over_email_send_rate_limit')return{title:'Muitas tentativas',detail:'Aguarde alguns minutos e tente de novo.'}
 if((auth.status??0)>=500)return{title:'Servidor indisponível no momento',detail:'Tente novamente em instantes.'}
 if(auth.name==='AuthRetryableFetchError'||auth.name==='TypeError')return{title:'Não foi possível conectar',detail:'Confira o Wi-Fi ou os dados móveis e tente de novo.'}
 return{title:creating?'Não foi possível cadastrar':'Não foi possível entrar',detail:'Tente de novo em instantes.'}
}
