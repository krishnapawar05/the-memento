import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { ProductDetailDto, ProductVariantDto } from "./api";

export function buildScene(canvas: HTMLCanvasElement, art: HTMLCanvasElement, product: ProductDetailDto, variant: ProductVariantDto) {
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(), model=new T.Group();
  const camera=new T.PerspectiveCamera(31,1,.1,50);
  camera.position.set(0,0,6.1);
  const map=new T.CanvasTexture(art);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const ink=new T.MeshStandardMaterial({map,roughness:.65});
  const finish=new T.MeshStandardMaterial({color:variant.colourHex || "#B69A78",roughness:.52});
  const paper=new T.MeshStandardMaterial({color:"#fffaf2"});
  const metal=new T.MeshStandardMaterial({color:"#B69A78",metalness:.48,roughness:.3});
  function part(geometry:T.BufferGeometry,material:T.Material,x=0,y=0,z=0){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    model.add(mesh);
    return mesh;
  }
  function box(w:number,h:number,d:number,m:T.Material,x=0,y=0,z=0){
    return part(new RoundedBoxGeometry(w,h,d,2,Math.min(.025,d/3)),m,x,y,z);
  }
  const ratio=T.MathUtils.clamp((variant.printWidthPx||1200)/(variant.printHeightPx||1500),.38,2.6);
  const w=2.15*Math.min(1,ratio),h=2.15*Math.min(1,1/ratio);
  const style=product.customConfig?.templateStyle;
  const category=product.category.slug;
  const slug=product.slug;
  if(style==="mug" || category==="photo-mugs"){
    const ceramic=finish;
    ceramic.roughness=.2;
    part(new T.CylinderGeometry(.85,.8,1.95,96,1,true),ceramic);
    part(new T.CylinderGeometry(.77,.73,1.9,96,1,true),paper).material.side=T.BackSide;
    part(new T.CylinderGeometry(.8,.79,.12,96),ceramic,0,-.925);
    part(new T.TorusGeometry(.81,.041,12,96),ceramic,0,.975).rotation.x=Math.PI/2;
    part(new T.TorusGeometry(.52,.105,16,64,Math.PI*1.23),ceramic,.94,0).rotation.z=-Math.PI*.615;
    const arc=Math.min(3,1.85*ratio);
    part(new T.CylinderGeometry(.852,.811,1.55,80,1,true,-arc/2,arc),ink);
  } else if(style==="cushion" || category==="photo-cushions"){
    for(const side of [1,-1]){
      const cloth=new T.PlaneGeometry(w,h,64,64);
      const p=cloth.attributes.position!;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i);
        const puff=Math.max(0,Math.cos(Math.PI*x/w)*Math.cos(Math.PI*y/h));
        p.setXYZ(i,x*(1-.05*Math.cos(Math.PI*y/h)),y*(1-.05*Math.cos(Math.PI*x/w)),.45*Math.pow(puff,.48)+.012*Math.sin(41*x+25*y)*puff);
      }
      cloth.computeVertexNormals();
      part(cloth,side===1?ink:finish).rotation.y=side===1?0:Math.PI;
    }
  } else {
    let face=.04, inset=0;
    if(category==="photo-books" || category==="photo-albums" || style==="album"){
      box(w-.04,h-.06,.23,paper);
      for(const z of [-.14,.14])box(w,h,.05,finish,0,0,z);
      box(.1,h,.32,finish,-w/2);
      face=.166; inset=.09;
    } else if(category==="photo-frames" || category==="collage-frames" || (style==="frame" && category!=="personalised-gifts")){
      box(w+.22,h+.22,.14,finish);
      box(w,h,.02,paper,0,0,.075);
      for(const sign of [-1,1]){
        box(w+.22,.12,.12,finish,0,sign*(h+.1)/2,.09);
        box(.12,h,.12,finish,sign*(w+.1)/2,0,.09);
      }
      box(.24,.09,.024,metal,0,h*.4,-.08);
      face=.087; inset=.15;
    } else {
      face=style==="canvas"?.09:.026;
      box(w,h,face*2,paper);
      face+=.001;
      if(category==="calendars"){
        for(let i=-5;i<=5;i++)part(new T.TorusGeometry(.07,.013,8,24),metal,i*w/12,h/2).rotation.y=Math.PI/2;
        inset=.12;
      }
      if(slug.includes("keyring"))part(new T.TorusGeometry(.24,.035,10,48),metal,0,h/2+.17);
      if(slug.includes("night-light"))box(w*.92,.2,.6,finish,0,-h/2);
    }
    part(new T.PlaneGeometry(w-inset,h-inset),ink,0,0,face);
  }
  scene.add(model,new T.HemisphereLight(0xfffaf4,0xe0d3c2,1.65));
  const key=new T.DirectionalLight(0xfff4df,2.05);
  key.position.set(-3,5,4);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.015;
  scene.add(key);
  const rim=new T.DirectionalLight(0xfffaff,1.3);
  rim.position.set(4,2,-4);
  scene.add(rim);
  const floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.18}));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=-(style==="mug"?1.02:h/2+.16);
  floor.receiveShadow=true;
  scene.add(floor);
  let zoom=1;
  function draw(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width || !height)return;
    if(canvas.width!==Math.floor(width*renderer.getPixelRatio()) || canvas.height!==Math.floor(height*renderer.getPixelRatio()))renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.zoom=zoom*Math.min(1,camera.aspect);
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  const observer=new ResizeObserver(draw);
  observer.observe(canvas);
  return {
    texture(){map.needsUpdate=true;draw();},
    pose(yaw:number,pitch:number,scale:number){model.rotation.set(pitch,yaw,0,"YXZ");zoom=scale;draw();},
    dispose(){
      observer.disconnect();
      scene.traverse(obj=>{if(obj instanceof T.Mesh)obj.geometry.dispose();});
      for(const mat of [ink,finish,paper,metal,floor.material])mat.dispose();
      map.dispose();renderer.dispose();
    },
  };
}
