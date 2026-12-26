import { ArrowRight } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/shared/feedback";
import { SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { usePublic, type Page, type Project, type ProjectDetail } from "./api";
import { AssetImage, Categories, FetchFeedback, PhotoCard, PhotoIntro, PhotographyPage } from "./components";

export function pageNumber(value: string | null) {
  const page = Number(value ?? 1);
  return Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}

export function Pagination({ page, nextPage, onChange }: {
  page: number; nextPage: number | null; onChange: (page: number) => void;
}) {
  if (page < 2 && !nextPage) return null;
  return <nav className="photo-pagination" aria-label="Pagination">
    <Button variant="outline" type="button" disabled={page < 2} onClick={() => onChange(page - 1)}>Previous</Button>
    <span aria-live="polite">Page {page}</span>
    <Button variant="outline" type="button" disabled={!nextPage} onClick={() => { if (nextPage) onChange(nextPage); }}>Next</Button>
  </nav>;
}

export function PortfolioPage() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") ?? "";
  const page = pageNumber(params.get("page"));
  const query = new URLSearchParams({ page: String(page), limit: "9" });
  if (category) query.set("category", category);
  const result = usePublic<Page<Project>>("/portfolio?" + query);
  const available = result.lastData?.categories ?? [];

  function chooseCategory(value: string) {
    setParams((current) => {
      if (value) current.set("category", value); else current.delete("category");
      current.delete("page");
      return current;
    });
  }
  function choosePage(value: number) {
    setParams((current) => { current.set("page", String(value)); return current; });
  }

  return (
    <PhotographyPage title="Portfolio">
      <PhotoIntro label="Selected photography" title="Stories in photographs."
        description="Browse projects by occasion and photography style." fixture={result.data?.items.some((item) => item.fixture)} />
      {available.length > 0 && <Categories categories={available} selected={category} onSelect={chooseCategory} label="Portfolio category" />}
      {!result.data ? <FetchFeedback error={result.error} retry={result.retry} /> : <>
        {result.data.items.length ? <div className="service-grid">{result.data.items.map((item) =>
          <PhotoCard key={item.slug} title={item.title} description={item.summary} asset={item.cover}
            context={item.service.title} href={"/portfolio/" + item.slug} />)}</div>
          : <EmptyState title="No projects found" description="Try another photography category." />}
        <Pagination page={page} nextPage={result.data.nextPage} onChange={choosePage} />
      </>}
    </PhotographyPage>
  );
}

export function ProjectPage() {
  const { projectSlug = "" } = useParams();
  const result = usePublic<ProjectDetail>("/portfolio/" + encodeURIComponent(projectSlug));
  const project = result.data;
  if (!project) return <PhotographyPage title="Portfolio project"><FetchFeedback error={result.error} retry={result.retry} /></PhotographyPage>;

  return (
    <PhotographyPage title={project.title}>
      <section className="photo-hero">
        <div>
          <PhotoIntro label={project.service.title} title={project.title} description={project.story} fixture={project.fixture} />
          <Link className="text-link" to={"/photography/" + project.service.slug}>Explore this photography service <ArrowRight size={17} /></Link>
        </div>
        <div className="media-tile photo-hero-media"><AssetImage asset={project.cover} eager sizes="(max-width: 760px) 94vw, 53vw" /></div>
      </section>
      {project.album && <section className="photo-section" aria-labelledby="project-gallery-title">
        <SectionHeading id="project-gallery-title" title="From the gallery" action={
          <Link to={"/gallery/" + project.album.slug} className="text-link">View album <ArrowRight size={16} /></Link>
        } />
        <div className="service-grid">
          {project.album.images.map((image) => <Link key={image.id} className="photo-tile" to={"/gallery/" + image.album.slug + "?photo=" + image.id}>
            <span className="media-tile service-image"><AssetImage asset={image.asset} /></span>
            <span className="photo-caption">{image.caption}</span>
          </Link>)}
        </div>
      </section>}
    </PhotographyPage>
  );
}
