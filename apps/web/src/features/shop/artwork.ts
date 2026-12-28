export const adjustments = { brightness: 100, contrast: 100, colour: 100, sharpness: 0, warmth: 0 };
export type Edits = typeof adjustments & { width: number; height: number; upscale: boolean };
export type Design = {
  x: number; y: number; rotation: number; zoom: number; edits: Edits;
  customText: string; fontFamily: string; textColour: string;
};
export type Photo = HTMLImageElement | HTMLCanvasElement;

// Crop inside the rotated image. Pan travels only as far as the remaining pixels.
export function drawDesign(canvas: HTMLCanvasElement, photo: Photo | null, design: Design, limit: number) {
  const { edits: e, rotation, zoom, x, y, customText, fontFamily, textColour } = design;
  const scale = Math.min(1, limit / Math.max(e.width,e.height));
  const w = canvas.width = Math.max(1, Math.round(e.width * scale));
  const h = canvas.height = Math.max(1, Math.round(e.height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#F4EFE8";
  ctx.fillRect(0,0,w,h);
  if (photo) {
    const pw = photo.width, ph = photo.height;
    const rw = rotation % 180 ? ph : pw, rh = rotation % 180 ? pw : ph;
    const fit = Math.max(w/rw,h/rh) * zoom;
    ctx.save();
    ctx.translate(w/2 + (rw*fit-w)*x/80,h/2 + (rh*fit-h)*y/80);
    ctx.rotate(rotation*Math.PI/180);
    ctx.drawImage(photo,-pw*fit/2,-ph*fit/2,pw*fit,ph*fit);
    ctx.restore();
    if (Object.keys(adjustments).some(k=> e[k as keyof typeof adjustments] !== adjustments[k as keyof typeof adjustments])) {
      const image = ctx.getImageData(0,0,w,h);
      const a = image.data;
      const src = e.sharpness ? a.slice() : a;
      for(let i=0;i<a.length;i+=4) {
        const grey = src[i]!*.299+src[i+1]!*.587+src[i+2]!*.114;
        const edge = i<4*w || i>=a.length-4*w || i%(4*w)===0 || (i+4)%(4*w)===0;
        for(let c=0;c<3;c++) {
          const j=i+c, value=src[j]!;
          const detail = e.sharpness && !edge ? (4*value-src[j-4]!-src[j+4]!-src[j-4*w]!-src[j+4*w]!)*e.sharpness/200 : 0;
          a[j]=((grey+(value-grey)*e.colour/100+detail-128)*e.contrast/100+128)*e.brightness/100+(1-c)*e.warmth;
        }
      }
      ctx.putImageData(image,0,0);
    }
  }
  if(customText.trim()){
    const size=Math.min(w/12,h/10);
    const font=fontFamily==="Georgia" ? fontFamily : fontFamily+" Variable";
    ctx.font='500 '+size+'px "'+font+'", serif';
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillStyle=textColour==="#171717"?"#FFFFFF":"#171717";
    ctx.fillRect(0,h-size*1.75,w,size*1.75);
    ctx.fillStyle=textColour;
    ctx.fillText(customText,w/2,h-size*.88,w*.92);
  }
}
