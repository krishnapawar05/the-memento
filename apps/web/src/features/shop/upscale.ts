import * as tf from "@tensorflow/tfjs";
import modelUrl from "../../../../../node_modules/@upscalerjs/default-model/models/model.json?url";
import weightsUrl from "../../../../../node_modules/@upscalerjs/default-model/models/group1-shard1of1.bin?url";

// The packaged RDN takes RGB in [0,255]. Overlap prevents seams between tiles.
export async function upscale(photo: HTMLImageElement, progress: (percent:number)=>void, signal: AbortSignal) {
  await tf.ready();
  const model = await tf.loadLayersModel(modelUrl,{weightUrlConverter: async ()=>weightsUrl});
  const result = document.createElement("canvas");
  result.width=photo.width*2;
  result.height=photo.height*2;
  const ctx=result.getContext("2d")!;
  const tile=document.createElement("canvas");
  const step=112, pad=10;
  tile.width=tile.height=step+2*pad;
  const source=tile.getContext("2d",{willReadFrequently:true})!;
  const total=Math.ceil(photo.width/step)*Math.ceil(photo.height/step);
  let done=0;
  try {
    for(let y=0;y<photo.height;y+=step) for(let x=0;x<photo.width;x+=step) {
      signal.throwIfAborted();
      source.fillStyle="white";
      source.fillRect(0,0,tile.width,tile.height);
      source.drawImage(photo,pad-x,pad-y);
      const output=tf.tidy(()=>{
        const pixels=tf.browser.fromPixels(tile).toFloat().expandDims();
        const predicted=model.predict(pixels) as tf.Tensor4D;
        return predicted.slice([0,pad*2,pad*2,0],[1,step*2,step*2,3]).squeeze().clipByValue(0,255).round().toInt() as tf.Tensor3D;
      });
      try {
        const rgba=await tf.browser.toPixels(output);
        ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba),step*2,step*2),2*x,2*y);
      } finally {output.dispose();}
      progress(Math.round(++done*100/total));
      await tf.nextFrame();
    }
    return result;
  } finally {model.dispose();}
}
