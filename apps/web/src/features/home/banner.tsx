import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "@/features/auth/api";

type RemoteBanner = {
  id: string;
  title: string;
  headline: string;
  description: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  placement: string;
};

const defaultSlides = [
  ["Personalised photo frames", "Moments Worth", "Keeping", "Turn your favourite moments into personalised keepsakes.", "Shop photo frames", "#photo-frames", "Oak frame with three friends on holiday and loose beach prints"],
  ["The wedding collection", "Celebrate Your", "Forever", "Tell your wedding story in a custom album.", "Explore wedding albums", "#photo-albums", "Open wedding album beside a green photo book and mug"],
  ["Gifts for every guest", "Make Every", "Celebration Personal", "Personalised return gifts for every guest.", "Plan a bulk order", "#bulk", "A dog portrait printed on a tote and mug"],
] as const;

export function Banner() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hover, setHover] = useState(false);
  const [cmsBanners, setCmsBanners] = useState<RemoteBanner[]>([]);
  const start = useRef<number | null>(null);
  const rotating = playing && !hover;

  useEffect(() => {
    let active = true;
    apiRequest<{ items: RemoteBanner[] }>("/banners")
      .then((res) => {
        if (!active) return;
        const heroRows = res.items.filter((row) => !row.placement || row.placement.toLowerCase() === "hero");
        setCmsBanners(heroRows);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const slides = defaultSlides.map((base, i) => {
    const remote = cmsBanners[i];
    if (!remote) return base;
    return [
      remote.title || base[0],
      remote.headline || base[1],
      remote.headline ? "" : base[2],
      remote.description || base[3],
      remote.ctaLabel || base[4],
      remote.ctaHref || base[5],
      base[6],
    ] as const;
  });

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(i => (i+1)%slides.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [rotating, slides.length]);
  function select(i: number) {
    setPlaying(false);
    setIndex((i+slides.length)%slides.length);
  }
  const [,,,,,,alt] = slides[index] ?? defaultSlides[0];
  const base = "/images/discovery/" + (index ? "set"+index : "friends");
  const widths = index ? [720,1170] : [720,1200,1682];
  return <section className="banner" data-slide={index} aria-label="Product highlights" aria-roledescription="carousel"
    onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocus={event => { if (event.target.matches(":focus-visible") && !event.target.hasAttribute("data-rotation")) setPlaying(false); }}
    onTouchStart={event => { start.current = event.touches[0]?.clientX ?? null; }}
    onTouchEnd={event => {
      const end = event.changedTouches[0]?.clientX;
      if (start.current !== null && end !== undefined && Math.abs(start.current-end)>50) select(index + Math.sign(start.current-end));
      start.current = null;
    }}>
    <div className="banner-copy" aria-live={rotating ? "off" : "polite"}>
      {slides.map(([label,title,accent,detail,action,to],i) => (
        <div key={i} style={{gridArea:"1 / 1",visibility:i===index?"visible":"hidden",opacity:i===index?1:0}} aria-hidden={i!==index}>
      <p className="eyebrow">{label}</p>
      <h1>{title}{accent ? <> <em>{accent}</em></> : null}</h1>
      <p>{detail}</p>
      <Link className="ui-button ui-button-solid" to={to}>{action}<ArrowRight size={16}/></Link>
        </div>
      ))}
    </div>
    <div className="banner-art">
      <picture>
        {index > 0 && <source media="(max-width:700px)" srcSet={base+"-mobile.webp"}/>}
        <img alt={alt} width={1682} height={935} fetchPriority={index === 0 ? "high" : "auto"} decoding="async"
          src={base+"-720.webp"} srcSet={widths.map(w => base+"-"+w+".webp "+w+"w").join(", ")}
          sizes="(max-width:700px) 100vw, 63vw"/>
      </picture>
    </div>
      <div className="slide-control">
        <button data-rotation aria-label={playing ? "Pause slideshow" : "Play slideshow"} onClick={()=>{setHover(false);setPlaying(!playing);}}>{playing ? <Pause size={15}/> : <Play size={15}/>}</button>
        <button aria-label="Previous banner" onClick={()=>select(index-1)}><ChevronLeft size={19}/></button>
        {slides.map((_,i)=><button key={i} aria-label={"Show slide "+(i+1)} aria-pressed={index===i} onClick={()=>select(i)}><span/></button>)}
        <button aria-label="Next banner" onClick={()=>select(index+1)}><ChevronRight size={19}/></button>
      </div>
  </section>;
}
