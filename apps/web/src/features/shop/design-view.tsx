import { useEffect, useRef, useState } from "react";
import type { ProductDetailDto, ProductVariantDto } from "./api";
import { drawDesign, type Photo, type Design } from "./artwork";
import type { buildScene } from "./product-scene";

type Props = {
  product: ProductDetailDto; variant: ProductVariantDto; photo: Photo | null;
  design: Design; onPan?: (x:number,y:number)=>void;
};
export function DesignView({product,variant,photo,design,onPan}:Props){
  const [sample,setSample]=useState<HTMLImageElement | null>(null);
  useEffect(()=>{
    const image=new Image();
    image.onload=()=>setSample(image);
    image.src="/images/wedding-768.webp";
    return ()=>{image.onload=null;};
  },[]);
  const canvas=useRef<HTMLCanvasElement>(null);
  const art=useRef<HTMLCanvasElement>(null);
  const scene=useRef<ReturnType<typeof buildScene> | null>(null);
  const [flat,setFlat]=useState(false);
  const [fallback,setFallback]=useState(false);
  const [zoom,setZoom]=useState(1);
  const angle=useRef({yaw:-.32,pitch:.13});
  const animation=useRef(0);
  const drag=useRef<{x:number;y:number;horizontal:number;vertical:number}|null>(null);
  const showFlat=flat||fallback;
  useEffect(()=>{
    let active=true;
    void import("./product-scene").then(({buildScene})=>{
      if(!active || !canvas.current || !art.current)return;
      const view=buildScene(canvas.current,art.current,product,variant);
      scene.current=view;
      view.pose(angle.current.yaw,angle.current.pitch,1);
    }).catch(()=>{if(active)setFallback(true);});
    return ()=>{active=false;cancelAnimationFrame(animation.current);scene.current?.dispose();scene.current=null;};
  },[product,variant]);
  useEffect(()=>{
    const update=()=>scene.current?.pose(angle.current.yaw,angle.current.pitch,zoom);
    update();
    return ()=>cancelAnimationFrame(animation.current);
  },[zoom,flat]);
  useEffect(()=>{
    let active=true;
    const frame=requestAnimationFrame(()=>{
      const redraw=()=>{
        if(!active || !art.current)return;
        const output=art.current;
        const image=document.createElement("canvas");
        drawDesign(image,photo ?? (design.customText ? null : sample),design,960);
        const ratio=(variant.printWidthPx||1200)/(variant.printHeightPx||1500);
        output.width=Math.round(960*Math.min(1,ratio));
        output.height=Math.round(960*Math.min(1,1/ratio));
        const ctx=output.getContext("2d")!;
        ctx.fillStyle="#F4EFE8";ctx.fillRect(0,0,output.width,output.height);
        const fit=Math.min(output.width/image.width,output.height/image.height);
        const w=image.width*fit,h=image.height*fit;
        ctx.drawImage(image,(output.width-w)/2,(output.height-h)/2,w,h);
        scene.current?.texture();
      };
      redraw();
      if(design.customText && document.fonts.status==="loading")void document.fonts.ready.then(redraw);
    });
    return ()=>{active=false;cancelAnimationFrame(frame);};
  },[photo,sample,design,variant]);
  function pose(yaw:number,pitch:number){
    angle.current={yaw,pitch:Math.max(-1.4,Math.min(1.4,pitch))};
    scene.current?.pose(yaw,angle.current.pitch,zoom);
  }
  function move(yaw:number,pitch:number){
    cancelAnimationFrame(animation.current);
    const from=angle.current;
    const duration=matchMedia("(prefers-reduced-motion: reduce)").matches?0:350;
    const start=performance.now();
    function tick(){
      const t=duration?Math.min(1,(performance.now()-start)/duration):1;
      const f=1-(1-t)**3;
      pose(from.yaw+(yaw-from.yaw)*f,from.pitch+(pitch-from.pitch)*f);
      if(t<1)animation.current=requestAnimationFrame(tick);
    }
    tick();
  }
  return <div className="design-view">
    <div className="design-tabs">
      {!fallback && <button type="button" aria-pressed={!flat} onClick={()=>setFlat(false)}>360° view</button>}
      <button type="button" aria-pressed={showFlat} onClick={()=>setFlat(true)}>Print layout</button>
    </div>
    <div className="design-space" onPointerDown={event=>{
      if(event.button!==0)return;
      cancelAnimationFrame(animation.current);
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current={x:event.clientX,y:event.clientY,horizontal:showFlat?design.x:angle.current.yaw,vertical:showFlat?design.y:angle.current.pitch};
    }} onPointerMove={event=>{
      const start=drag.current;
      if(!start || !event.currentTarget.hasPointerCapture(event.pointerId))return;
      const dx=event.clientX-start.x,dy=event.clientY-start.y;
      if(showFlat)onPan?.(start.horizontal+dx*.3,start.vertical+dy*.3);
      else pose(start.horizontal+dx*.018,start.vertical+dy*.013);
    }} onLostPointerCapture={()=>{drag.current=null;}}>
      {!photo && !design.customText && <span className="sample-art">Sample photo</span>}
      <canvas ref={canvas} hidden={showFlat} className="design-model" aria-label={"3D preview of "+product.name}
        tabIndex={0} onKeyDown={e=>{
          if(!["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"].includes(e.key))return;
          e.preventDefault();
          move(angle.current.yaw+(e.key==="ArrowLeft"?-.4:e.key==="ArrowRight"?.4:0),angle.current.pitch+(e.key==="ArrowDown"?.25:e.key==="ArrowUp"?-.25:0));
        }}/>
      <canvas ref={art} className="design-art" hidden={!showFlat} aria-label="Photo and text layout"/>
      {design.customText && <span className="sr-only mockup-text-overlay">{design.customText}</span>}
    </div>
    {!showFlat && <div className="design-tools">
      {(["Front","Side","Back","Top"] as const).map((label,i)=><button key={label} type="button"
        onClick={()=>move([0,Math.PI/2,Math.PI,0][i]!,i===3?1.32:0)}>{label}</button>)}
      <label>View zoom <input aria-label="View zoom" type="range" min=".65" max="2" step=".05" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
    </div>}
    <p className="sample-note">{fallback?"3D unavailable on this device. ":null}{showFlat?(onPan?"Drag to position your photo within the crop.":"Illustrative print layout."):"Drag or use arrow keys to rotate. Model and finish are illustrative."}</p>
  </div>;
}
