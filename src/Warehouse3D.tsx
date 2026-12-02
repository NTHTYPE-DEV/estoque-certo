import {useEffect,useRef,useState} from 'react'
import {NavLink} from 'react-router-dom'
import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {MousePointer2,PackageSearch,RotateCcw} from 'lucide-react'
import type {Material} from './domain'
import {need,num} from './domain'

type Spot={aisle:'A'|'B'|'C'|'D'|'E';number:number;label:string}
const rowPositions=[-5,-2.5,0,2.5,5]
const slotsPerRow=6
const aisles=[
 {key:'A',name:'Mercearia',x:-9},{key:'B',name:'Bebidas',x:-4.5},
 {key:'C',name:'Higiene e limpeza',x:0},{key:'D',name:'Padaria',x:4.5},
 {key:'E',name:'Geladeiras',x:9}
] as const
export function spotFor(material:Material):Spot|null{
 const fridge=/geladeira\s*(\d+)/i.exec(material.location||'')
 if(fridge){const number=Number(fridge[1]);return number>=1&&number<=rowPositions.length?{aisle:'E',number,label:'Geladeira '+number}:null}
 const shelf=/\b([ABCD])(\d+)\b/i.exec(material.location||'')
 if(!shelf)return null
 const number=Number(shelf[2])
 return number>=1&&number<=rowPositions.length*slotsPerRow?{aisle:shelf[1].toUpperCase() as Spot['aisle'],number,label:'Prateleira '+shelf[1].toUpperCase()+number}:null
}
function aisleLabel(text:string){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=100
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#4a3034';ctx.fillRect(0,0,512,100)
 ctx.fillStyle='#fff';ctx.font='bold 31px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,50)
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace
 return texture
}
export function Warehouse3D({materials}:{materials:Material[]}){
 const mount=useRef<HTMLDivElement>(null)
 const meshes=useRef(new Map<string,THREE.Mesh>())
 const renderScene=useRef<()=>void>(()=>{})
 const resetCamera=useRef<()=>void>(()=>{})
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
  const camera=new THREE.PerspectiveCamera(43,1,.1,100)
  const targetPosition=new THREE.Vector3(17,11,23)
  camera.position.copy(targetPosition)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.target.set(0,1.5,0);controls.minDistance=9;controls.maxDistance=48
  controls.maxPolarAngle=Math.PI/2.05;controls.enableDamping=false;controls.update()
  const draw=()=>renderer.render(scene,camera);renderScene.current=draw
  resetCamera.current=()=>{camera.position.copy(targetPosition);controls.target.set(0,1.5,0);controls.update();draw()}
  controls.addEventListener('change',draw)
  scene.add(new THREE.HemisphereLight(0xffffff,0xd3b8ac,2.4))
  const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(-4,11,9);scene.add(sun)
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>{
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.84}))
   mesh.position.set(x,y,z);scene.add(mesh);return mesh
  }
  box(0,-.12,0,23.5,.22,13,0xe9e2df)
  box(0,2,-6.55,23.5,4,.15,0xf0e9e6)
  const grid=new THREE.GridHelper(24,24,0xd9c9c6,0xe6deda);grid.position.y=.015;scene.add(grid)
  for(const rack of aisles){
   for(const [row,rowZ] of rowPositions.entries()){
    for(const offset of [-1.45,1.45])box(rack.x+offset,1.18,rowZ,.07,2.35,.9,0x716966)
    for(const shelfY of [.32,1.30,2.32])box(rack.x,shelfY,rowZ,3,.09,.98,0x897a71)
    const first=row*slotsPerRow+1,last=first+slotsPerRow-1
    const face=aisleLabel(rack.key==='E'?'Geladeira '+(row+1):`Prateleiras ${rack.key}${first}-${rack.key}${last}`)
    const tag=new THREE.Mesh(new THREE.PlaneGeometry(2.75,.42),new THREE.MeshBasicMaterial({map:face,side:THREE.DoubleSide}))
    tag.position.set(rack.x,2.85,rowZ+.53);scene.add(tag)
   }
   const texture=aisleLabel(rack.key+' · '+rack.name)
   const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.85,.55),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}))
   sign.position.set(rack.x,3.88,.51);scene.add(sign)
  }
  const pickable:THREE.Mesh[]=[]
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
   pickable.push(mesh);meshes.current.set(material.id,mesh)
  }
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2()
  const hit=(event:{clientX:number;clientY:number})=>{
   const rect=renderer.domElement.getBoundingClientRect()
   pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1)
   raycaster.setFromCamera(pointer,camera)
   return raycaster.intersectObjects(pickable,false)[0]?.object as THREE.Mesh|undefined
  }
  const move=(event:PointerEvent)=>{renderer.domElement.style.cursor=hit(event)?'pointer':'grab'}
  const click=(event:MouseEvent)=>{const mesh=hit(event);if(mesh)setSelected(String(mesh.userData.materialId))}
  renderer.domElement.addEventListener('pointermove',move);renderer.domElement.addEventListener('click',click)
  const resize=()=>{const width=host.clientWidth,height=host.clientHeight;if(!width||!height)return;camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);draw()}
  const observer=new ResizeObserver(resize);observer.observe(host);resize()
  let frame=0
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   const from=new THREE.Vector3(19,12,27),start=performance.now()
   const animate=(time:number)=>{const progress=Math.min(1,(time-start)/800);camera.position.copy(from).lerp(targetPosition,1-Math.pow(1-progress,3));controls.update();draw();if(progress<1)frame=requestAnimationFrame(animate)}
   frame=requestAnimationFrame(animate)
  }
  return ()=>{
   cancelAnimationFrame(frame);observer.disconnect();controls.removeEventListener('change',draw);controls.dispose()
   renderer.domElement.removeEventListener('pointermove',move);renderer.domElement.removeEventListener('click',click)
   scene.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();const mats=Array.isArray(object.material)?object.material:[object.material];for(const mat of mats){if(mat instanceof THREE.MeshBasicMaterial&&mat.map)mat.map.dispose();mat.dispose()}}})
   renderer.dispose();host.removeChild(renderer.domElement);meshes.current.clear()
  }
 },[materials])
 useEffect(()=>{for(const [id,mesh] of meshes.current){const mat=mesh.material as THREE.MeshStandardMaterial;mat.color.setHex(id===selected?0x0582ca:Number(mesh.userData.baseColor));mat.emissive.setHex(id===selected?0x412819:0)}renderScene.current()},[selected,materials])
 return <>
  <header className="page-head"><div><p className="eyebrow">ALMOXARIFADO</p><h1>Mapa do estoque</h1><p>Explore os setores e encontre produtos por corredor e prateleira.</p></div></header>
  <div className="warehouse-layout"><section className="panel warehouse-view"><div className="panel-title"><div><h2>Sala de estoque</h2><p>Arraste para girar, use a roda para aproximar e clique nas caixas para ver o produto.</p></div><button type="button" className="icon-action" onClick={()=>resetCamera.current()} aria-label="Restaurar visão da sala" title="Restaurar visão"><RotateCcw size={18}/></button></div><div className="warehouse-canvas" role="group" aria-label="Visualização tridimensional do almoxarifado" ref={mount}>{error&&<div className="warehouse-fallback">{error}</div>}</div><div className="warehouse-legend"><span><i className="warehouse-normal"/>Saldo suficiente</span><span><i className="warehouse-low"/>Reposição necessária</span><span><i className="warehouse-selected"/>Selecionado</span></div></section>
  <aside className="panel warehouse-detail" aria-live="polite"><div className="panel-title"><div><h2>Produto selecionado</h2><p>Consulte o endereço cadastrado para cada produto.</p></div><MousePointer2 size={20}/></div>{current?<><span className="badge green">{current.code||'Sem código'}</span><h3>{current.name}</h3><p><strong>Local:</strong> {current.location||'Sem localização cadastrada'}</p><p><strong>Saldo:</strong> {num(current.quantity)} {current.unit}</p><p><strong>Mínimo:</strong> {num(current.minimum)} {current.unit}</p><p><strong>Denominação:</strong> {spotFor(current)?.label||'Sem posição no mapa'}</p><NavLink className="button primary" to={'/materiais?item='+encodeURIComponent(current.id)}>Abrir cadastro</NavLink></>:<div className="warehouse-empty"><PackageSearch size={30}/><p>Clique numa caixa ou selecione um produto na lista.</p></div>}</aside></div>
  <section className="panel warehouse-index"><div className="panel-title"><div><h2>Prateleiras e produtos</h2><p>{materials.length-unlocated} produtos posicionados · {unlocated} sem posição no mapa</p></div></div><div className="warehouse-list">{aisles.map(aisle=>{const entries=located.filter(x=>x.spot?.aisle===aisle.key);return <div className="warehouse-aisle" key={aisle.key}><h3>{aisle.key} · {aisle.name}</h3>{entries.length?entries.sort((a,b)=>a.spot!.number-b.spot!.number).map(({material,spot})=><button type="button" key={material.id} aria-pressed={selected===material.id} className={selected===material.id?'warehouse-item selected':'warehouse-item'} onClick={()=>setSelected(material.id)}><strong>{spot!.label}</strong><span>{material.name}</span><small>{num(material.quantity)} {material.unit}</small></button>):<p>Sem itens cadastrados.</p>}</div>})}{unlocated>0&&<div className="warehouse-aisle"><h3>Sem posição 3D</h3>{located.filter(x=>!x.spot).map(({material})=><button type="button" key={material.id} aria-pressed={selected===material.id} className="warehouse-item" onClick={()=>setSelected(material.id)}><strong>Sem posição</strong><span>{material.name}</span><small>{material.location||'Local não informado'}</small></button>)}</div>}</div></section>
 </>
}
