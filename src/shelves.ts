import type {Material} from './domain'

export type Shelf={key:string;label:string;materials:Material[]}
const defaultKeys='ABCD'.split('').flatMap(aisle=>[1,2,3,4].map(number=>`${aisle}${number}`))

function shelfKey(location:string){
 const value=location.trim()
 const match=/^(?:prateleira\s+)?([a-z])\s*-?\s*(\d{1,2})$/i.exec(value)
 return match?`${match[1].toUpperCase()}${Number(match[2])}`:value
}

export function makeShelves(materials:Material[]){
 const grouped=new Map<string,{label:string;materials:Material[]}>()
 const unlocated:Material[]=[]
 for(const material of materials){
  const location=material.location?.trim()||''
  if(!location){unlocated.push(material);continue}
  const key=shelfKey(location),group=grouped.get(key)
  if(group)group.materials.push(material)
  else grouped.set(key,{label:location,materials:[material]})
 }
 const racks:Shelf[]=defaultKeys.map(key=>({key,label:`Prateleira ${key}`,materials:grouped.get(key)?.materials||[]}))
 const extra=[...grouped.entries()].filter(([key])=>!defaultKeys.includes(key)).sort(([a],[b])=>a.localeCompare(b,'pt-BR',{numeric:true}))
 racks.push(...extra.map(([key,group])=>({key,label:group.label,materials:group.materials})))
 return {racks,unlocated}
}
