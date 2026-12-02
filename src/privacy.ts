/** Keep credentials and addresses out of browser diagnostics and exported logs. */
export function safeLogText(value:string){
 return value
  .replace(/Bearer\s+[^\s]+/gi,'Bearer [oculto]')
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[e-mail ocultado]')
  .slice(0,400)
}
