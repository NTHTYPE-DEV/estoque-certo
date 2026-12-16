import {useEffect,useRef,useState} from 'react'
import {NavLink} from 'react-router-dom'
import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {Camera,MousePointer2,PackageSearch} from 'lucide-react'
import type {Material} from './domain'
import {need,num} from './domain'
import './warehouse-3d.css'
import {aislePositions,cameraPresets,cameraPresetView,floorSize,isWarehouseDrag,rackView,rackWidth,rowPositions,warehouseFov,type CameraPreset} from './warehouse-view'

type Spot={aisle:'A'|'B'|'C'|'D'|'E';number:number;label:string}
const slotsPerRow=6
const aisles=[
 {key:'A',name:'Mercearia',x:aislePositions[0],trim:0x508878},{key:'B',name:'Bebidas',x:aislePositions[1],trim:0x49739a},
 {key:'C',name:'Higiene e limpeza',x:aislePositions[2],trim:0x8180a3},{key:'D',name:'Padaria',x:aislePositions[3],trim:0xa78966},
 {key:'E',name:'Geladeiras',x:aislePositions[4],trim:0x4d8e9b}
] as const
export function spotFor(material:Material):Spot|null{
 const fridge=/geladeira\s*(\d+)/i.exec(material.location||'')
 if(fridge){const number=Number(fridge[1]);return number>=1&&number<=rowPositions.length?{aisle:'E',number,label:'Geladeira '+number}:null}
 const shelf=/\b([ABCD])(\d+)\b/i.exec(material.location||'')
 if(!shelf)return null
 const number=Number(shelf[2])
 return number>=1&&number<=rowPositions.length*slotsPerRow?{aisle:shelf[1].toUpperCase() as Spot['aisle'],number,label:'Prateleira '+shelf[1].toUpperCase()+number}:null
}
function aisleLabel(text:string,aisleSign=false){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128
 const ctx=canvas.getContext('2d')
 if(ctx){
  const width=canvas.width,height=canvas.height
  ctx.fillStyle=aisleSign?'#204633':'#f0f6f1';ctx.fillRect(0,0,width,height)
  ctx.lineWidth=8;ctx.strokeStyle=aisleSign?'#b0d5ba':'#427a59';ctx.strokeRect(7,7,width-14,height-14)
  ctx.fillStyle=aisleSign?'#f7fcf8':'#204633'
  ctx.font='bold 55px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(text,width/2,height/2+3,width-70)
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4
 return texture
}
export function Warehouse3D({materials}:{materials:Material[]}){
 const mount=useRef<HTMLDivElement>(null)
 const viewPanel=useRef<HTMLElement>(null)
 const meshes=useRef(new Map<string,THREE.Mesh>())
 const renderScene=useRef<()=>void>(()=>{})
 const setCamera=useRef<(preset:CameraPreset)=>void>(()=>{})
 const [activeCamera,setActiveCamera]=useState<CameraPreset|null>('overview')
 const focusProduct=useRef<(id:string)=>boolean>(()=>false)
 const [selected,setSelected]=useState('')
 const [error,setError]=useState('')
 const located=materials.map(material=>({material,spot:spotFor(material)}))
 const unlocated=located.filter(x=>!x.spot).length
 const current=materials.find(m=>m.id===selected)||null
 useEffect(()=>{
  const host=mount.current;if(!host)return
  let renderer:THREE.WebGLRenderer
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false})}catch{setError('Este aparelho não oferece WebGL. Consulte as localizações na lista abaixo.');return}
  setError('')
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
  renderer.outputColorSpace=THREE.SRGBColorSpace
  renderer.setClearColor(0xf8f6f5)
  host.appendChild(renderer.domElement)
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xf8f6f5)
  const camera=new THREE.PerspectiveCamera(warehouseFov,1,.1,450)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.minDistance=1.4;controls.maxDistance=350
  controls.maxPolarAngle=Math.PI/2;controls.enableDamping=false
  const draw=()=>renderer.render(scene,camera);renderScene.current=draw
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
  let frame=0
  type View=ReturnType<typeof rackView>
  let cameraMode:'preset'|'rack'|'manual'='preset'
  let cameraPreset:CameraPreset='overview'
  setActiveCamera(cameraPreset)
  let selectedRack:{x:number;row:number}|undefined
  const stopMotion=()=>{cancelAnimationFrame(frame);frame=0}
  const changeView=(view:View,animate=false)=>{
   stopMotion()
   const to=new THREE.Vector3(view.position.x,view.position.y,view.position.z)
   const toTarget=new THREE.Vector3(view.target.x,view.target.y,view.target.z)
   const from=camera.position.clone(),fromTarget=controls.target.clone(),fromZoom=camera.zoom
   const apply=(amount:number)=>{
    camera.position.lerpVectors(from,to,amount)
    controls.target.lerpVectors(fromTarget,toTarget,amount)
    camera.zoom=THREE.MathUtils.lerp(fromZoom,view.zoom,amount)
    camera.updateProjectionMatrix();controls.update();draw()
   }
   if(!animate||motion.matches){apply(1);return}
   const start=performance.now()
   const step=(time:number)=>{
    const progress=Math.min(1,(time-start)/420)
    apply(1-(1-progress)**3)
    frame=progress<1?requestAnimationFrame(step):0
   }
   frame=requestAnimationFrame(step)
  }
  setCamera.current=preset=>{
   cameraMode='preset';cameraPreset=preset;selectedRack=undefined
   setActiveCamera(preset)
   // Direct cuts avoid flying through shelves between opposite views.
   changeView(cameraPresetView(preset,camera.aspect))
  }
  const mapBounds=new Map<string,{x:number;row:number}>()
  focusProduct.current=id=>{
   const rack=mapBounds.get(id)
   if(!rack)return false
   cameraMode='rack';selectedRack=rack;setActiveCamera(null)
   changeView(rackView(rack.x,rack.row,camera.aspect),true)
   return true
  }
  controls.addEventListener('change',draw)
  scene.add(new THREE.HemisphereLight(0xffffff,0xd3b8ac,2.4))
  const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(-4,11,9);scene.add(sun)
  const surfaces:THREE.Mesh[]=[]
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>{
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.84}))
   mesh.position.set(x,y,z);scene.add(mesh);surfaces.push(mesh);return mesh
  }
  box(0,-.12,0,floorSize,.22,floorSize,0xe9e2df)
  box(0,2,-floorSize/2,floorSize,4,.15,0xf0e9e6)
  const grid=new THREE.GridHelper(floorSize,floorSize,0xd9c9c6,0xe6deda);grid.position.y=.015;scene.add(grid)
  for(const rack of aisles){
   for(const [row,rowZ] of rowPositions.entries()){
    for(const offset of [-1.45,1.45])box(rack.x+offset,1.18,rowZ,.10,2.35,.9,0x254737)
    for(const shelfY of [.32,1.30,2.32]){
     box(rack.x,shelfY,rowZ,rackWidth,.09,.98,0xb9c9bd)
     box(rack.x,shelfY,rowZ+.49,rackWidth,.084,.026,rack.trim)
    }
    const first=row*slotsPerRow+1,last=first+slotsPerRow-1
    const face=aisleLabel(rack.key==='E'?'Geladeira '+(row+1):`Prateleiras ${rack.key}${first}-${rack.key}${last}`)
    const tag=new THREE.Mesh(new THREE.PlaneGeometry(2.75,.42),new THREE.MeshBasicMaterial({map:face,side:THREE.DoubleSide}))
    tag.position.set(rack.x,2.85,rowZ+.53);scene.add(tag);surfaces.push(tag)
   }
   const texture=aisleLabel(rack.key+' · '+rack.name,true)
   const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.85,.55),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}))
   sign.position.set(rack.x,3.88,.51);scene.add(sign);surfaces.push(sign)
  }
  const spotCounts=new Map<string,number>()
  for(const {material,spot} of located){
   if(!spot)continue
   const rack=aisles.find(a=>a.key===spot.aisle)!
   const index=spot.number-1,column=spot.aisle==='E'?2:index%slotsPerRow,row=spot.aisle==='E'?index:Math.floor(index/slotsPerRow)
   const spotId=spot.aisle+spot.number,count=spotCounts.get(spotId)||0;spotCounts.set(spotId,count+1)
   const x=rack.x-1.16+column*.46,y=[.75,1.72,2.55][Math.min(count,2)],z=rowPositions[row]+(count>2?.15:0)
   const color=need(material)?0xdd1c1a:0x1e9a60
   const mesh=box(x,y,z+.08,.38,.42,.55,color)
   mesh.userData.materialId=material.id;mesh.userData.baseColor=color
   mapBounds.set(material.id,{x:rack.x,row});meshes.current.set(material.id,mesh)
  }
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2()
  const canvas=renderer.domElement
  const hit=(event:{clientX:number;clientY:number})=>{
   const rect=canvas.getBoundingClientRect()
   if(!rect.width||!rect.height||event.clientX<rect.left||event.clientX>=rect.right||event.clientY<rect.top||event.clientY>=rect.bottom)return
   pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1)
   raycaster.setFromCamera(pointer,camera)
   const closest=raycaster.intersectObjects(surfaces,false)[0]?.object
   return typeof closest?.userData.materialId==='string'?closest.userData.materialId as string:undefined
  }
  let pointerStart:{id:number;x:number;y:number}|undefined
  const activePointers=new Set<number>()
  let moved=false
  const manual=()=>{stopMotion();if(cameraMode!=='manual'){cameraMode='manual';setActiveCamera(null)}}
  const down=(event:PointerEvent)=>{
   stopMotion()
   activePointers.add(event.pointerId)
   if(activePointers.size!==1){moved=true;manual();return}
   pointerStart={id:event.pointerId,x:event.clientX,y:event.clientY}
   moved=event.button!==0
   if(moved)manual()
  }
  const move=(event:PointerEvent)=>{
   if(pointerStart?.id===event.pointerId&&isWarehouseDrag(pointerStart,{x:event.clientX,y:event.clientY})){moved=true;manual()}
   if(event.pointerType==='mouse')canvas.style.cursor=activePointers.size&&moved?'grabbing':hit(event)?'pointer':'grab'
  }
  const choose=(event:PointerEvent)=>{
   const end={x:event.clientX,y:event.clientY}
   if(activePointers.size===1&&pointerStart?.id===event.pointerId&&!moved&&!isWarehouseDrag(pointerStart,end)){
    const id=hit(event)
    if(id){setSelected(id);focusProduct.current(id)}
   }
   activePointers.delete(event.pointerId)
   if(!activePointers.size)pointerStart=undefined
  }
  const cancel=(event:PointerEvent)=>{activePointers.delete(event.pointerId);moved=true;if(!activePointers.size)pointerStart=undefined}
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',choose);canvas.addEventListener('pointercancel',cancel)
  canvas.addEventListener('lostpointercapture',cancel)
  canvas.addEventListener('wheel',manual,{passive:true})
  const resize=()=>{
   const width=host.clientWidth,height=host.clientHeight
   if(!width||!height)return
   camera.aspect=width/height;camera.updateProjectionMatrix()
   renderer.setSize(width,height,false)
   if(cameraMode==='rack'&&selectedRack)changeView(rackView(selectedRack.x,selectedRack.row,camera.aspect))
   else if(cameraMode==='preset')changeView(cameraPresetView(cameraPreset,camera.aspect))
   else draw()
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize()
  return ()=>{
   stopMotion();observer.disconnect();controls.removeEventListener('change',draw);controls.dispose()
   for(const [name,listener] of [['pointerdown',down],['pointermove',move],['pointerup',choose],['pointercancel',cancel],['lostpointercapture',cancel]] as const)canvas.removeEventListener(name,listener)
   canvas.removeEventListener('wheel',manual)
   focusProduct.current=()=>false;setCamera.current=()=>{};renderScene.current=()=>{}
   grid.geometry.dispose();grid.material.dispose()
   scene.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();const mats=Array.isArray(object.material)?object.material:[object.material];for(const mat of mats){if(mat instanceof THREE.MeshBasicMaterial&&mat.map)mat.map.dispose();mat.dispose()}}})
   renderer.dispose();host.removeChild(renderer.domElement);meshes.current.clear()
  }
 },[materials])
 const selectFromList=(id:string,pointer:boolean)=>{
  setSelected(id)
  const focused=focusProduct.current(id),host=mount.current
  if(focused&&pointer&&host&&window.matchMedia('(max-width: 850px)').matches&&host.getBoundingClientRect().bottom<80){
   viewPanel.current?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
  }
 }
 useEffect(()=>{for(const [id,mesh] of meshes.current){const mat=mesh.material as THREE.MeshStandardMaterial;mat.color.setHex(id===selected?0x0582ca:Number(mesh.userData.baseColor));mat.emissive.setHex(id===selected?0x412819:0)}renderScene.current()},[selected,materials])
 return <>
  <header className="page-head"><div><p className="eyebrow">ALMOXARIFADO</p><h1>Mapa do estoque</h1><p>Explore os setores e encontre produtos por corredor e prateleira.</p></div></header>
  <div className="warehouse-layout"><section className="panel warehouse-view" ref={viewPanel}><div className="panel-title warehouse-map-title"><div><h2>Sala de estoque</h2><p>Arraste para girar, use a roda para aproximar e selecione um produto para ver a prateleira de frente.</p></div></div>{!error&&<div className="warehouse-camera" role="group" aria-label="Posições da câmera"><span className="warehouse-camera-title"><Camera size={18} aria-hidden="true"/>Câmeras</span><div className="warehouse-camera-list">{cameraPresets.map(({key,label})=><button key={key} type="button" className="warehouse-reset" aria-pressed={activeCamera===key} onClick={()=>setCamera.current(key)}>{label}</button>)}</div></div>}<div className="warehouse-canvas" role="group" aria-label="Visualização tridimensional do almoxarifado" ref={mount}>{error&&<div className="warehouse-fallback">{error}</div>}</div><div className="warehouse-legend"><span><i className="warehouse-normal"/>Saldo suficiente</span><span><i className="warehouse-low"/>Reposição necessária</span><span><i className="warehouse-selected"/>Selecionado</span></div></section>
  <aside className="panel warehouse-detail" aria-live="polite"><div className="panel-title"><div><h2>Produto selecionado</h2><p>Consulte o endereço cadastrado para cada produto.</p></div><MousePointer2 size={20}/></div>{current?<><span className="badge green">{current.code||'Sem código'}</span><h3>{current.name}</h3><p><strong>Local:</strong> {current.location||'Sem localização cadastrada'}</p><p><strong>Saldo:</strong> {num(current.quantity)} {current.unit}</p><p><strong>Mínimo:</strong> {num(current.minimum)} {current.unit}</p><p><strong>Denominação:</strong> {spotFor(current)?.label||'Sem posição no mapa'}</p><NavLink className="button primary" to={'/materiais?item='+encodeURIComponent(current.id)}>Abrir cadastro</NavLink></>:<div className="warehouse-empty"><PackageSearch size={30}/><p>Clique numa caixa ou selecione um produto na lista.</p></div>}</aside></div>
  <section className="panel warehouse-index"><div className="panel-title"><div><h2>Prateleiras e produtos</h2><p>{materials.length-unlocated} produtos posicionados · {unlocated} sem posição no mapa</p></div></div><div className="warehouse-list">{aisles.map(aisle=>{const entries=located.filter(x=>x.spot?.aisle===aisle.key);return <div className="warehouse-aisle" key={aisle.key}><h3>{aisle.key} · {aisle.name}</h3>{entries.length?entries.sort((a,b)=>a.spot!.number-b.spot!.number).map(({material,spot})=><button type="button" key={material.id} aria-pressed={selected===material.id} className={selected===material.id?'warehouse-item selected':'warehouse-item'} onClick={e=>selectFromList(material.id,e.detail>0)}><strong>{spot!.label}</strong><span>{material.name}</span><small>{num(material.quantity)} {material.unit}</small></button>):<p>Sem itens cadastrados.</p>}</div>})}{unlocated>0&&<div className="warehouse-aisle"><h3>Sem posição 3D</h3>{located.filter(x=>!x.spot).map(({material})=><button type="button" key={material.id} aria-pressed={selected===material.id} className="warehouse-item" onClick={()=>setSelected(material.id)}><strong>Sem posição</strong><span>{material.name}</span><small>{material.location||'Local não informado'}</small></button>)}</div>}</div></section>
 </>
}
