import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Heart } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ErrorState, LoadingState, EmptyState } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { addGuestCartItem } from "@/features/commerce/api";
import { ProductAssetImage } from "@/features/shop/components";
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
      <div className="media-tile">{item.image && <ProductAssetImage asset={item.image.asset} alt="" sizes="(max-width:679px) 46vw, (max-width:1119px) 30vw, 260px"/>}</div>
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
      item.purchase ? <button className="buy" disabled={busy} onClick={()=>void act("add")}>Add to Cart</button> :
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
        <h2 className="eyebrow" id="trending-title">Trending products</h2>
        <h3>{item.name}</h3>
        <p>Two childhood photos, joined by a single red thread. See the design in two different keepsakes.</p>
        {item.minPriceMinor !== null && <strong>{formatMoney(item.minPriceMinor, item.currency)}</strong>}
        <Button asChild><Link to={url}>View frame <ArrowUpRight size={16} /></Link></Button>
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
  if(!groups) return <LoadingState label="Loading products…"/>;
  if(!groups.length) return <EmptyState title="No products available" description="Please check back later."/>;
  const trendingFrame = groups.find(g => g.slug === "photo-frames")?.products.find(
    p => p.slug === "red-thread-black-frame" && p.trending && p.fixture
  );
  const active = groups.find(group => "#" + group.slug === hash);
  const divisions: Record<string,string> = {
    "canvas-prints":"Art & everyday gifts",
    "collage-frames":"More ways to print",
  };
  const visible = active ? [active] : groups;
  const lowest = Math.min(...groups.flatMap(g=>g.products.map(p=>p.minPriceMinor ?? Infinity)));
  const sample = groups.some(g=>g.products.some(p=>p.fixture));
  return <>
    <nav className="campaign-picks" aria-label="Featured categories">
      {([["photo-frames","Frames","family"],["photo-albums","Albums","wedding"],["canvas-prints","Canvas","couple"]] as const).map(([slug,name,photo]) =>
        groups.some(g=>g.slug===slug) && <Link key={slug} to={"#"+slug}>
          <strong>{name}</strong><img src={"/images/"+photo+"-768.webp"} alt="" width="220" height="240"/>
        </Link>)}
      <Link to="#catalogue" className="campaign-price">Photo<strong>Gifts</strong>
        {Number.isFinite(lowest) && <><small>{sample ? "Preview from" : "Starting at"}</small><b>{formatMoney(lowest,"INR")}</b></>}
      </Link>
    </nav>
    <Link to="/shop?collection=newArrival" className="new-drop">
      <img src="/images/studio-1200.webp" loading="lazy" alt=""/>
      <strong>new arrivals</strong><span>Shop new collection</span>
    </Link>
    <section className="style-guide shell"><h2>Shop by <em>style</em></h2>
      <div>{groups.slice(0,4).map(g=><Link to={"#"+g.slug} key={g.slug}>
        <ProductAssetImage asset={g.cover} alt="" sizes="(max-width:600px) 44vw, 260px"/>{shortNames[g.slug] ?? g.name}
      </Link>)}</div>
    </section>
    <Link to="#bulk" className="bulk-poster">
      <span className="occasions">Weddings &middot; Celebrations &middot; Return gifts</span>
      <strong>Bulk <em>gifting</em></strong>
      <span className="quote-link">Request a quote <ArrowUpRight size={17} aria-hidden="true" /></span>
    </Link>
    <div className="shell catalogue" id="catalogue">
      <h2>{active?.name ?? "Shop the latest"}</h2>
      <nav aria-label="Product collections" className="category-grid">
        {groups.map(group=><Link key={group.slug} aria-current={active===group ? "true" : undefined} to={active===group ? "#catalogue" : "#"+group.slug}>
          {shortNames[group.slug] ?? group.name}
        </Link>)}
      </nav>
      {sample && <p className="preview-note">Preview · Sample products, prices and stock</p>}
      <div className="store-grid">
        {visible.map(group=><div className="collection" key={group.slug}>
          {!active && divisions[group.slug] && <div className="range-break">
            <Link className="view-range" to="/shop">View all products</Link>
            <h2>{divisions[group.slug]}</h2>
          </div>}
          {group.products.map(item=><Listing key={item.id} item={item} saved={saved.includes(item.id)} toggle={()=>toggle(item.id)}/>)}
        </div>)}
      </div>
      <Link className="view-range all-products" to={active ? "#catalogue" : "/shop"}>View all ({groups.reduce((total,g)=>total+g.products.length,0)})</Link>
      {trendingFrame && <TrendingFrame item={trendingFrame} />}
    </div>
  </>;
}
