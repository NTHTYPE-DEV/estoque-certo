export const rowPositions=[-12.5,-6.25,0,6.25,12.5] as const
export const aislePositions=[-11.6,-5.8,0,5.8,11.6] as const
export const rackWidth=3
export const rackDepth=1.12
export const rackFrameHeight=3.12
export const floorSize=32
export const warehouseFov=43

const tangent=Math.tan(warehouseFov*Math.PI/360)
const framePadding=1.18

// The largest aspect-aware frame that still keeps the lens between this
// shelf and the row in front. Portrait screens widen the lens as needed.
export type Point3 = {x:number;y:number;z:number}
export type WarehouseView = {target:Point3;position:Point3;zoom:number}

export function rackView(x:number,row:number,aspect:number):WarehouseView{
 const z=rowPositions[row]
 const safeAspect=Math.max(.05,aspect)
 const halfDepth=rackDepth/2
 const halfFrame=Math.max(rackFrameHeight/2,rackWidth/2/safeAspect)*framePadding
 const gap=(rowPositions[row+1]??(z+rowPositions[1]-rowPositions[0]))-z
 const maxDistance=gap-halfDepth-.35
 const distance=Math.min(halfFrame/tangent+halfDepth,maxDistance)
 const zoom=Math.min(1,(distance-halfDepth)*tangent/halfFrame)
 return {target:{x,y:rackFrameHeight/2,z},position:{x,y:rackFrameHeight/2,z:z+distance},zoom}
}

const dot=(a:Point3,b:Point3)=>a.x*b.x+a.y*b.y+a.z*b.z
const normalized=(v:Point3)=>{const length=Math.hypot(v.x,v.y,v.z);return {x:v.x/length,y:v.y/length,z:v.z/length}}
const cross=(a:Point3,b:Point3)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x})

export function overviewView(aspect:number):WarehouseView{
 const target={x:0,y:1.5,z:0}
 const back=normalized({x:.58,y:.55,z:.84})
 const right=normalized(cross({x:0,y:1,z:0},back))
 const up=cross(back,right)
 const edge=floorSize/2
 let distance=0
 for(const x of [-edge,edge])for(const y of [-.25,4])for(const z of [-edge,edge]){
  const point={x,y:y-target.y,z}
  const frame=Math.max(Math.abs(dot(point,right))/Math.max(.05,aspect),Math.abs(dot(point,up)))
  distance=Math.max(distance,dot(point,back)+1.08*frame/tangent)
 }
 return {target,position:{x:back.x*distance,y:target.y+back.y*distance,z:back.z*distance},zoom:1}
}

export function isWarehouseDrag(start:{x:number;y:number},end:{x:number;y:number}){
 return Math.hypot(end.x-start.x,end.y-start.y)>7
}
