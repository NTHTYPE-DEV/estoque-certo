import type {Material,Movement,Offer,Supplier} from './domain'

export type Cadence='weekly'|'monthly'
export type PurchaseLine={
 material:Material; quantity:number; minimum:number; stock:number; demand:number;
 dailyAverage:number; supplier:Supplier|null; offer:Offer|null; estimatedCost:number|null;
}
export type PurchasePlan={generatedAt:Date;through:Date;nextRun:Date;days:number;cadence:Cadence;lines:PurchaseLine[];estimatedTotal:number;unquoted:number}

const daysBetween=(a:Date,b:Date)=>Math.round((Date.UTC(b.getFullYear(),b.getMonth(),b.getDate())-Date.UTC(a.getFullYear(),a.getMonth(),a.getDate()))/86400000)
export function purchasingWindow(asOf:Date,cadence:Cadence){
 const start=new Date(asOf.getFullYear(),asOf.getMonth(),asOf.getDate())
 const end=cadence==='weekly'?new Date(start.getFullYear(),start.getMonth(),start.getDate()+7):new Date(start.getFullYear(),start.getMonth()+1,Math.min(start.getDate(),new Date(start.getFullYear(),start.getMonth()+2,0).getDate()))
 return {start,end,nextRun:end,through:new Date(end.getFullYear(),end.getMonth(),end.getDate()-1),days:daysBetween(start,end)}
}
export function outgoingInDays(materialId:string,movements:Movement[],days:number,asOf:Date){
 const from=asOf.getTime()-days*86400000
 return movements.reduce((total,m)=>{const at=new Date(m.created_at).getTime();return m.material_id===materialId&&m.kind==='saída'&&at>=from&&at<=asOf.getTime()?total+Number(m.quantity):total},0)
}
export function calculatePurchasePlan(materials:Material[],movements:Movement[],offers:Offer[],suppliers:Supplier[],cadence:Cadence,asOf=new Date()):PurchasePlan{
 const window=purchasingWindow(asOf,cadence)
 const supplierById=new Map(suppliers.map(s=>[s.id,s]))
 const lines=materials.flatMap(material=>{
  const stock=Number(material.quantity),minimum=Math.max(0,Number(material.minimum))
  const dailyAverage=outgoingInDays(material.id,movements,30,asOf)/30
  const demand=dailyAverage*window.days
  const quantity=Math.max(0,Math.ceil(minimum+demand-stock))
  if(!Number.isFinite(quantity)||!quantity)return []
  const valid=offers.filter(o=>o.material_id===material.id&&Number(o.quantity)>0&&Number(o.price)>=0&&supplierById.has(o.supplier_id)&&Number.isFinite(Date.parse(o.quoted_at+'T12:00:00'))&&daysBetween(new Date(o.quoted_at+'T12:00:00'),asOf)>=0&&daysBetween(new Date(o.quoted_at+'T12:00:00'),asOf)<=30)
  valid.sort((a,b)=>Number(a.price)/Number(a.quantity)-Number(b.price)/Number(b.quantity))
  const offer=valid[0]||null
  const supplier=offer?supplierById.get(offer.supplier_id)||null:null
  return [{material,quantity,minimum,stock,demand,dailyAverage,offer,supplier,estimatedCost:offer?quantity*Number(offer.price)/Number(offer.quantity):null}]
 })
 lines.sort((a,b)=>(a.stock<=a.minimum*.25?-1:0)-(b.stock<=b.minimum*.25?-1:0)||a.material.name.localeCompare(b.material.name,'pt-BR'))
 return {generatedAt:asOf,through:window.through,nextRun:window.nextRun,days:window.days,cadence,lines,estimatedTotal:lines.reduce((sum,x)=>sum+(x.estimatedCost||0),0),unquoted:lines.filter(x=>!x.offer).length}
}
