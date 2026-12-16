import {describe,expect,it} from 'vitest'
import {PerspectiveCamera,Vector3} from 'three'
import {aislePositions,cameraPresets,cameraPresetView,floorSize,isWarehouseDrag,overviewView,rackDepth,rackFrameHeight,rackView,rackWidth,rowPositions,warehouseFov,type WarehouseView} from '../src/warehouse-view'

function cameraFor(view:WarehouseView,aspect:number){
 const camera=new PerspectiveCamera(warehouseFov,aspect,.1,450)
 camera.position.set(view.position.x,view.position.y,view.position.z)
 camera.zoom=view.zoom
 camera.lookAt(view.target.x,view.target.y,view.target.z)
 camera.updateProjectionMatrix()
 camera.updateMatrixWorld(true)
 return camera
}

describe('Warehouse spacing and framing',()=>{
 it('keeps the aisles slightly wider than the original without spreading the racks too far apart',()=>{
  expect(aislePositions).toHaveLength(5)
  expect(rowPositions).toHaveLength(5)
  for(let i=1;i<aislePositions.length;i++){
   const gap=aislePositions[i]-aislePositions[i-1]
   expect(gap).toBeGreaterThan(4.5)
   expect(gap).toBeLessThan(5.1)
  }
  for(let i=1;i<rowPositions.length;i++){
   const gap=rowPositions[i]-rowPositions[i-1]
   expect(gap).toBeGreaterThan(2.5)
   expect(gap).toBeLessThan(3.7)
  }
 })

 it.each([1.8,1,.7,.35])('centers and frames the whole rack without passing through the next row at aspect %s',aspect=>{
  for(const x of aislePositions)for(const [row,z] of rowPositions.entries()){
   const view=rackView(x,row,aspect)
   expect(view.position.x).toBe(view.target.x)
   expect(view.position.y).toBe(view.target.y)
   expect(view.position.z).toBeGreaterThan(view.target.z)
   if(row+1<rowPositions.length)expect(view.position.z).toBeLessThan(rowPositions[row+1]-rackDepth/2)
   const camera=cameraFor(view,aspect)
   for(const cx of [x-rackWidth/2,x+rackWidth/2])for(const y of [0,rackFrameHeight])for(const cz of [z-rackDepth/2,z+rackDepth/2]){
    const point=new Vector3(cx,y,cz).project(camera)
    expect(Math.abs(point.x)).toBeLessThan(.9)
    expect(Math.abs(point.y)).toBeLessThan(.9)
    expect(point.z).toBeGreaterThan(-1)
    expect(point.z).toBeLessThan(1)
   }
  }
 })

 it('widens the lens on portrait screens rather than moving into the next row',()=>{
  expect(rackView(0,0,.55).zoom).toBeLessThan(rackView(0,0,1.8).zoom)
 })

 it.each([1.8,.7,.35])('fits the entire overview at aspect %s',aspect=>{
  const camera=cameraFor(overviewView(aspect),aspect)
  const edge=floorSize/2
  for(const x of [-edge,edge])for(const y of [-.25,4])for(const z of [-edge,edge]){
   const point=new Vector3(x,y,z).project(camera)
   expect(Math.abs(point.x)).toBeLessThan(1)
   expect(Math.abs(point.y)).toBeLessThan(1)
   expect(point.z).toBeLessThan(1)
  }
 })

 it('does not treat a small pointer wobble as a drag',()=>{
  expect(isWarehouseDrag({x:10,y:10},{x:14,y:14})).toBe(false)
  expect(isWarehouseDrag({x:10,y:10},{x:16,y:16})).toBe(true)
 })
})

describe('Warehouse camera shortcuts',()=>{
 it.each([1.8,.7,.35])('keeps the whole room visible in overview, front and both sides at aspect %s',aspect=>{
  for(const {key} of cameraPresets.slice(0,4)){
   const camera=cameraFor(cameraPresetView(key,aspect),aspect)
   const edge=floorSize/2
   for(const x of [-edge,edge])for(const y of [-.25,4])for(const z of [-edge,edge]){
    const p=new Vector3(x,y,z).project(camera)
    expect(Math.abs(p.x)).toBeLessThan(1)
    expect(Math.abs(p.y)).toBeLessThan(1)
    expect(Math.abs(p.z)).toBeLessThan(1)
   }
  }
 })

 it('faces the entrance or the selected side from outside the shelving',()=>{
  expect(cameraPresetView('front',1).position.x).toBe(0)
  expect(cameraPresetView('front',1).position.z).toBeGreaterThan(rowPositions[4])
  expect(cameraPresetView('left',1).position.x).toBeLessThan(aislePositions[0])
  expect(cameraPresetView('right',1).position.x).toBeGreaterThan(aislePositions[4])
 })

 it.each([1.8,.35])('jumps to the entrance rack of the actual first and last aisles at aspect %s',aspect=>{
  expect(cameraPresetView('first-aisle',aspect)).toEqual(rackView(aislePositions[0],rowPositions.length-1,aspect))
  expect(cameraPresetView('last-aisle',aspect)).toEqual(rackView(aislePositions[4],rowPositions.length-1,aspect))
 })
})
