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
  ["Personalised photo frames", "Moments Worth", "Keeping", "Frame your favourite photos or turn them into gifts for the people in them.", "Shop photo frames", "#photo-frames", "Oak frames and prints with family and wedding photographs"],
  ["The wedding collection", "Celebrate Your", "Forever", "From the first look to the final dance, tell your story in a personalised wedding album.", "Explore wedding albums", "#photo-albums", "Lay-flat Indian wedding album with prints and wrapped keepsakes"],
  ["Gifts for every guest", "Make Every", "Celebration Personal", "Create photo gifts and matching return gifts for your whole guest list.", "Plan a bulk order", "#bulk", "Photo mugs, framed keepsakes and ribbon-wrapped wedding gifts"],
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
  return <section className="banner shell" aria-label="Product highlights" aria-roledescription="carousel"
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
        <div key={i} style={{gridArea:"1 / 1",visibility:i===index?"visible":"hidden"}} aria-hidden={i!==index}>
      <p className="eyebrow">{label}</p>
      <h1>{title}{accent ? <> <em>{accent}</em></> : null}</h1>
      <p>{detail}</p>
      <Link className="ui-button ui-button-solid" to={to}>{action}<ArrowRight size={16}/></Link>
        </div>
      ))}
    </div>
    <div className="banner-art">
      <img alt={alt} width={1500} height={750} fetchPriority="high" decoding="async" src={"/images/banner"+index+"-900.webp"}
        srcSet={[480,900,1500].map(w => "/images/banner"+index+"-"+w+".webp "+w+"w").join(", ")}
        sizes="(max-width:700px) 95vw, 55vw"/>
      <div className="slide-control">
        <button data-rotation aria-label={playing ? "Pause slideshow" : "Play slideshow"} onClick={()=>{setHover(false);setPlaying(!playing);}}>{playing ? <Pause size={15}/> : <Play size={15}/>}</button>
        <button aria-label="Previous banner" onClick={()=>select(index-1)}><ChevronLeft size={19}/></button>
        {slides.map(([,name],i)=><button key={name} aria-label={"Show slide "+(i+1)} aria-pressed={index===i} onClick={()=>select(i)}><span/></button>)}
        <button aria-label="Next banner" onClick={()=>select(index+1)}><ChevronRight size={19}/></button>
      </div>
    </div>
  </section>;
}
