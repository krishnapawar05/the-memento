import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ErrorState, LoadingState, EmptyState } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { addGuestCartItem } from "@/features/commerce/api";
import { ProductAssetImage, ListingImage } from "@/features/shop/components";
import { formatMoney, type MediaAssetDto, type ProductCardDto, type WishlistRow } from "@/features/shop/api";

const shortNames: Record<string,string> = {
  "photo-frames":"Photo frames", "photo-albums":"Wedding albums", "canvas-prints":"Canvas art",
  "photo-mugs":"Mugs", "photo-cushions":"Cushions", "wall-art":"Photo prints",
  "collage-frames":"Collages", calendars:"Calendars", "photo-books":"Photo books", "personalised-gifts":"Gifts",
};

type Item = ProductCardDto & { purchase?: { id: string; label: string } };
type Group = { name:string; slug:string; cover:MediaAssetDto; products:Item[] };

function Listing({item, saved, toggle}: {item:Item; saved:boolean; toggle:()=>Promise<void>}) {
  const { user, csrfToken } = useAuth();
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const url = "/shop/products/"+item.slug;
  const price = item.minPriceMinor;
  const original = item.compareAtPriceMinor;
  const discount = original && price !== null && price < original ? Math.floor(100*(original-price)/original) : 0;
  const sold = item.stockState === "out_of_stock";
  async function act(action: "save"|"add") {
    setBusy(true);
    setNotice("");
    try {
      if (action === "save") await toggle();
      else if (item.purchase) {
        const {id,label} = item.purchase;
        if (user) await apiRequest("/cart/items",{method:"POST",csrfToken,body:{variantId:id,quantity:1}});
        else addGuestCartItem({variantId:id,quantity:1,productSlug:item.slug,productName:item.name,variantLabel:label});
        setNotice("Added to cart");
      }
    } catch (err) { setNotice(err instanceof ClientApiError ? err.message : "Please try again."); }
    finally { setBusy(false); }
  }
  return <article className="store-item">
    <Link to={url} className="item-link">
      <div className="media-tile">{item.image && <ListingImage product={item}/>}</div>
      <h3>{item.name}</h3>
    </Link>
    <button className="save-item" disabled={busy} aria-pressed={saved} aria-label={(saved?"Remove from wishlist: ":"Save to wishlist: ")+item.name} onClick={()=>void act("save")}><Heart size={18} fill={saved?"currentColor":"none"}/></button>
    {item.stockState==="low_stock" && <small className="item-size">Low stock</small>}
    <div className="item-price">
      <strong>{formatMoney(price,item.currency)}</strong>
      {discount>0 && <><del>{formatMoney(original,item.currency)}</del><span className="price-flag">{discount}% off</span></>}
    </div>
    <div className="quick-actions">
      <Link to={url} aria-label={(item.variantSummary.sizes[0] || "Info")+" · See sizes for "+item.name} className="size-choice">{item.variantSummary.sizes[0] || "Info"}</Link>
    {sold ? <button className="buy" disabled>Out of stock</button> :
      item.customisable ? <Link className="buy" to={url+"/customise"}>Customise</Link> :
      item.purchase && item.variantSummary.count === 1 ? <button className="buy" disabled={busy} onClick={()=>void act("add")}>Add to Cart</button> :
      <Link className="buy" to={url}>Choose options</Link>}
    </div>
    {notice && <p role="status">{notice}</p>}
  </article>;
}

const clips = [
  ["red-thread-portraits", "Two childhood portraits joined by a red thread heart"],
  ["red-thread-keepsake", "A close look at the raised thread and black frame"],
] as const;

function TrendingFrame({ item }: { item: Item }) {
  const playing = useRef<HTMLVideoElement | null>(null);
  const url = "/shop/products/" + item.slug;
  return (
    <section className="trending-frame" aria-labelledby="trending-title">
      <div className="trending-copy">
        <h2 className="eyebrow" id="trending-title">See it in motion</h2>
        <h3>{item.name}</h3>
        <p>Two childhood photos, joined by a single red thread. See the design in two different keepsakes.</p>
        {item.minPriceMinor !== null && <strong>{formatMoney(item.minPriceMinor, item.currency)}</strong>}
        <Button asChild><Link to={url}>Shop this frame <ArrowUpRight size={16} /></Link></Button>
      </div>
      {clips.map(([stem, label]) => (
        <video key={stem} controls playsInline preload="none" width="576" height="1024"
          poster={"/videos/" + stem + ".webp"} src={"/videos/" + stem + ".mp4"}
          aria-label={label} onPlay={({ currentTarget }) => {
            if (playing.current !== currentTarget) playing.current?.pause();
            playing.current = currentTarget;
          }}>
          <a href={"/videos/" + stem + ".mp4"}>{label}</a>
        </video>
      ))}
    </section>
  );
}

export function Storefront() {
  const [groups,setGroups] = useState<Group[]>();
  const [failed,setFailed] = useState(false);
  const [retry,setRetry] = useState(0);
  const [saved,setSaved] = useState<string[]>([]);
  const { user,csrfToken } = useAuth();
  const navigate = useNavigate();
  const {hash} = useLocation();
  useEffect(()=>{
    let active = true;
    let loading = false;
    async function refresh(){
      if (loading || document.hidden) return;
      loading = true;
      try {
        const result = await apiRequest<{groups:Group[]}>("/storefront");
        if (active) { setGroups(result.groups); setFailed(false); }
      } catch { if(active) setFailed(true); }
      finally { loading=false; }
    }
    void refresh();
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    const timer=window.setInterval(refresh,60000);
    return ()=>{ active=false; window.clearInterval(timer); window.removeEventListener("focus",refresh); document.removeEventListener("visibilitychange",refresh); };
  },[retry]);
  const ready = Boolean(groups);
  useEffect(()=>{
    if (ready && hash && hash!=="#bulk") document.getElementById("catalogue")?.scrollIntoView();
  },[hash,ready]);
  useEffect(()=>{
    let active=true;
    setSaved([]);
    if(user) apiRequest<{items:WishlistRow[]}>("/me/wishlist").then(data=>{
      if(active) setSaved(data.items.map(row=>row.product.id));
    }).catch(()=>{});
    return ()=>{active=false;};
  },[user]);
  async function toggle(id:string) {
    if(!user) {navigate("/login");return;}
    const remove=saved.includes(id);
    await apiRequest("/me/wishlist/"+id,{method:remove?"DELETE":"PUT",csrfToken});
    setSaved(current=>remove?current.filter(value=>value!==id):[...current,id]);
  }
  if(failed) return <ErrorState title="Products unavailable" description="Please reload the catalogue." action={<Button onClick={()=>{setFailed(false);setRetry(n=>n+1);}}>Try again</Button>}/>;
  if(!groups) return <div className="catalogue-loading"><LoadingState label="Loading products…"/></div>;
  if(!groups.length) return <EmptyState title="No products available" description="Please check back later."/>;
  const trendingFrame = groups.find(g => g.slug === "photo-frames")?.products.find(
    p => p.slug === "red-thread-black-frame" && p.trending && p.fixture
  );
  const active = groups.find(group => "#" + group.slug === hash);
  const items = groups.flatMap(group => group.products);
  const remaining = new Set(items);
  function take(matches: (item: Item) => boolean) {
    const selected = items.filter(item => remaining.has(item) && matches(item));
    selected.forEach(item => remaining.delete(item));
    return selected;
  }
  const collections = active ? [{title:active.name, products:active.products, to:"/shop/category/"+active.slug}] : [
    {title:"New arrivals", products:take(p=>p.newArrival), to:"/shop?collection=newArrival"},
    {title:"Featured picks", products:take(p=>p.featured || p.bestSeller), to:"/shop?collection=featured"},
    {title:"Personalised gifts", products:take(p=>["photo-mugs","photo-cushions","calendars","wall-art"].includes(p.category.slug)), to:"/shop"},
    {title:"Frames & wall art", products:take(p=>["photo-frames","collage-frames","canvas-prints"].includes(p.category.slug)), to:"/shop"},
    {title:"Albums & photo books", products:take(p=>["photo-books","photo-albums"].includes(p.category.slug)), to:"/shop"},
    {title:"Gifts for every occasion", products:[...remaining], to:"/shop"},
  ];
  return <>
    <CategoryShelf groups={groups}/>
    <Link className="gifting-campaign" to="#bulk">
      <img src="/images/keepsake2-900.webp" width={900} height={450} loading="lazy" alt="Matching photo mugs with wrapped gifts"/>
      <div><span>Weddings &amp; events</span><strong>One gift for every guest</strong></div>
      <span className="quote-link">Plan a bulk order <ArrowUpRight size={17}/></span>
    </Link>
    <div className="shell catalogue" id="catalogue">
      <div className="catalogue-heading">
        <h2>Shop personalised gifts</h2>
        {items.some(item=>item.fixture) && <p className="preview-note">Preview · Sample products, prices and stock</p>}
      </div>
      <nav aria-label="Product collections" className="category-grid">
        <Link aria-current={!active ? "true" : undefined} to="#catalogue">All products</Link>
        {groups.map(group=><Link key={group.slug} aria-current={active===group ? "true" : undefined} to={active===group ? "#catalogue" : "#"+group.slug}>
          {shortNames[group.slug] ?? group.name}
        </Link>)}
      </nav>
      {collections.filter(section=>section.products.length).map(section=>(
        <section className="collection" key={section.title}>
          <div className="catalogue-heading">
            <h2>{section.title}</h2>
            <Link to={section.to}>View all <ArrowUpRight size={16}/></Link>
          </div>
          <div className="store-grid">
            {section.products.map(item=><Listing key={item.id} item={item} saved={saved.includes(item.id)} toggle={()=>toggle(item.id)}/>)}
          </div>
        </section>
      ))}
      <Link className="view-range all-products" to={active ? "#catalogue" : "/shop"}>View all products ({items.length})</Link>
      {trendingFrame && <TrendingFrame item={trendingFrame} />}
    </div>
  </>;
}


function CategoryShelf({ groups }: { groups: Group[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [edges, setEdges] = useState({ first: true, last: false });

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    function update() {
      if (!el) return;
      const first = el.scrollLeft <= 1;
      const last = el.scrollWidth - el.clientWidth - el.scrollLeft <= 1;
      setEdges(prev => prev.first === first && prev.last === last ? prev : { first, last });
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener("scroll", update);
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [groups, expanded]);

  function page(direction: number) {
    const el = rail.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth });
  }

  return <nav className="campaign-picks" aria-labelledby="category-title">
    <div className="pick-heading">
      <h2 id="category-title">Shop by Category</h2>
      <button className="pick-all" aria-controls="pick-list" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        {expanded ? "Show less" : <>View all<span> categories</span></>}
      </button>
      {!expanded && !(edges.first && edges.last) && <>
        <button aria-label="Previous categories" disabled={edges.first} onClick={() => page(-1)}><ChevronLeft size={20}/></button>
        <button aria-label="Next categories" disabled={edges.last} onClick={() => page(1)}><ChevronRight size={20}/></button>
      </>}
    </div>
    <div id="pick-list" ref={rail} className={expanded ? "pick-list expanded" : "pick-list"}>
      {groups.map(({ slug, cover, name }) => {
        const sizes = "(max-width:600px) 44vw, (max-width:1000px) 30vw, 240px";
        const base = "/images/discovery/" + cover.stem;
        return <Link key={slug} to={"/shop/category/" + slug}>
          {/^(catalog-[0-9]-5)$/.test(cover.stem) ?
            <img alt="" width={480} height={480} loading="lazy" decoding="async"
              src={base+"-480.webp"} srcSet={base+"-256.webp 256w, "+base+"-480.webp 480w"} sizes={sizes}/> :
            <ProductAssetImage asset={cover} alt="" sizes={sizes}/>}
          <strong>{shortNames[slug] ?? name}</strong>
        </Link>;
      })}
    </div>
  </nav>;
}
