import { ReviewForm } from "@/features/community/review-form";
import { ArrowRight, Check } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { EmptyState, Notification } from "@/components/shared/feedback";
import { SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { usePublic, type Service, type ServiceDetail } from "./api";
import { AssetImage, FetchFeedback, formatPrice, PhotoCard, PhotoIntro, PhotographyPage } from "./components";

export function ServicesPage() {
  const result = usePublic<{ items: (Service & { packages: Pick<ServiceDetail["packages"][number], "title" | "slug" | "amountMinor" | "currency" | "fixture">[] })[] }>("/services");
  return (
    <PhotographyPage title="Photography services">
      <PhotoIntro label="The photography studio" title="Photography for every chapter."
        description="Explore wedding, family, studio and editorial photography." fixture={result.data?.items.some((item) => item.fixture)} />
      {!result.data ? <FetchFeedback error={result.error} retry={result.retry} /> : result.data.items.length
        ? <div className="service-grid">{result.data.items.map((item) =>
            <div key={item.slug}>
              <PhotoCard title={item.title} description={item.summary} asset={item.cover} href={"/photography/" + item.slug} />
              {item.packages.map(pkg => <Link className="package-link" key={pkg.slug} to={"/photography/"+item.slug+"/book?package="+pkg.slug}>
                <span>{pkg.title}</span>
                <strong>{pkg.fixture && "Example · "}{formatPrice(pkg)}</strong>
              </Link>)}
            </div>)}</div>
        : <EmptyState title="Services are pending publication" description="Published photography services will appear here." />}
    </PhotographyPage>
  );
}

export function ServicePage() {
  const { serviceSlug = "" } = useParams();
  const result = usePublic<ServiceDetail>("/services/" + encodeURIComponent(serviceSlug));
  const service = result.data;
  if (!service) return <PhotographyPage title="Photography service"><FetchFeedback error={result.error} retry={result.retry} /></PhotographyPage>;

  const booking = "/photography/" + service.slug + "/book";
  return (
    <PhotographyPage title={service.title}>
      <section className="photo-hero">
        <div>
          <PhotoIntro label="Photography service" title={service.title} description={service.introduction} fixture={service.fixture} />
          <div className="photo-actions">
            <Button asChild><Link to={booking}>Booking information <ArrowRight size={17} /></Link></Button>
            <Button asChild variant="outline"><a href="#service-packages">See packages</a></Button>
          </div>
        </div>
        <div className="media-tile photo-hero-media"><AssetImage asset={service.cover} eager sizes="(max-width: 760px) 94vw, 53vw" /></div>
      </section>

      <section className="photo-section" id="service-packages" aria-labelledby="service-packages-title">
        <SectionHeading id="service-packages-title" title="Session packages" />
        {service.packages.length ? <div className="photo-panel-grid">{service.packages.map((item) => (
          <article className="photo-panel" key={item.slug}>
            {item.fixture && <p className="eyebrow">Development package</p>}
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <p className="package-price">{item.fixture && item.amountMinor !== null ? "Example price · " : ""}{formatPrice(item)}</p>
            {item.durationMinutes !== null && <p>Coverage · {item.durationMinutes} minutes</p>}
            <ul>{item.features.map((feature, index) => <li key={index}><Check size={17} aria-hidden="true" />{feature}</li>)}</ul>
            <Link className="text-link" to={booking + "?package=" + encodeURIComponent(item.slug)}>View booking information <ArrowRight size={16} /></Link>
          </article>
        ))}</div> : <EmptyState title="Packages are pending publication" description="Approved package details and pricing will appear here." />}
      </section>

      <section className="photo-section" aria-labelledby="service-addons-title">
        <SectionHeading id="service-addons-title" title="Add-ons" />
        {service.addOns.length ? <div className="photo-panel-grid">{service.addOns.map((item) => (
          <article className="photo-panel" key={item.slug}>
            {item.fixture && <p className="eyebrow">Development add-on</p>}
            <h3>{item.title}</h3><p>{item.description}</p><p>{item.fixture && item.amountMinor !== null ? "Example price · " : ""}{formatPrice(item)}</p>
          </article>
        ))}</div> : <EmptyState title="No published add-ons" description="Optional extras will appear here when available." />}
      </section>

      {service.projects.length > 0 && <section className="photo-section" aria-labelledby="service-projects-title">
        <SectionHeading id="service-projects-title" title="From the portfolio" />
        <div className="service-grid">{service.projects.map((project) => <PhotoCard key={project.slug} title={project.title}
          description={project.summary} asset={project.cover} href={"/portfolio/" + project.slug} />)}</div>
      </section>}

      <section className="photo-section" aria-labelledby="service-reviews-title">
        <SectionHeading id="service-reviews-title" title="Client reviews" />
        <ReviewForm key={service.slug} kind="service" target={service.slug} />
        {service.reviews.length ? <div className="photo-panel-grid">{service.reviews.map((review) => (
          <figure className="photo-panel" key={review.id}><p>{review.rating} out of 5</p><blockquote>{review.quote}</blockquote><figcaption>{review.attribution}</figcaption></figure>
        ))}</div> : <EmptyState title="No published reviews" description="Approved client reviews will appear here." />}
      </section>
    </PhotographyPage>
  );
}

export function BookingEntryPage() {
  const { serviceSlug = "" } = useParams();
  const [params] = useSearchParams();
  const result = usePublic<ServiceDetail>("/services/" + encodeURIComponent(serviceSlug));
  const selected = result.data?.packages.find((item) => item.slug === params.get("package"));
  return (
    <PhotographyPage title="Booking information">
      {!result.data ? <FetchFeedback error={result.error} retry={result.retry} /> : <>
        <PhotoIntro label={result.data.title} title="Booking information" description={selected?.title} fixture={selected?.fixture} />
        <Notification>Online booking requests will open in a later phase.</Notification>
        <div className="photo-actions"><Button variant="outline" asChild><Link to={"/photography/" + result.data.slug}>Back to service</Link></Button></div>
      </>}
    </PhotographyPage>
  );
}
