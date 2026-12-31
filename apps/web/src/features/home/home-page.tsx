import { Link } from "react-router-dom";
import { ArrowRight, Camera, Images, Sparkles, BookImage } from "lucide-react";
import type { HomeContent } from "./content";
import { Storefront } from "./storefront";
import { Banner } from "./banner";
import { Bulk } from "./bulk";

export function HomePage({content}:{content:HomeContent}) {
  return <div className="store-home">
    <Banner/>
    {content.offers.map(offer => <Link key={offer.href} to={offer.href} className="shell live-offer">
      <strong>{offer.title}</strong><span>View offer <ArrowRight size={16}/></span>
    </Link>)}
    <Storefront/>
    <Bulk/>
    <div className="shell">
      <section className="studio-strip">
        <Sparkles size={26}/>
        <div><h2>AI Product Studio</h2><p>Explore a new style for your photo before you personalise a gift.</p></div>
        <Link to="/studio" className="ui-button ui-button-light">Create your design <ArrowRight size={16}/></Link>
      </section>
      <section className="how"><h2>How personalisation works</h2>
        <ol><li>Choose a product and size</li><li>Add your photo and customise</li><li>Review your design and order</li></ol>
      </section>
      <nav aria-label="Shopping help" className="shopping-help">
        <Link to="/contact">Personalisation support <ArrowRight size={15}/></Link>
        <Link to="/policies/shipping">Delivery information <ArrowRight size={15}/></Link>
        <Link to="/account/orders">Track your order <ArrowRight size={15}/></Link>
      </nav>
      <nav className="studio-links" aria-label="Photography and more">
        <Link to="/photography"><Camera/>Photography services</Link>
        <Link to="/portfolio"><BookImage/>Portfolio</Link>
        <Link to="/gallery"><Images/>Gallery</Link>
        <Link to="/rewards">Rewards</Link>
      </nav>
      {content.testimonials.slice(0,2).map(({quote,attribution})=><figure className="review" key={quote}><blockquote>{quote}</blockquote><figcaption>{attribution}</figcaption></figure>)}
    </div>
  </div>;
}
