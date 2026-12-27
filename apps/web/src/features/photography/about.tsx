import { ArrowRight, Camera, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/shared/feedback";
import { SectionHeading } from "@/components/shared/presentation";
import { usePublic, type About } from "./api";
import { FetchFeedback, PhotoIntro, PhotographyPage } from "./components";

export function AboutPage() {
  const result = usePublic<About>("/content/about");
  const about = result.data;
  return (
    <PhotographyPage title="About THE MEMENTO">
      {!about ? <FetchFeedback error={result.error} retry={result.retry} /> : <>
        <section className="about-editorial">
          <PhotoIntro label="About THE MEMENTO" title={about.heading} description={about.story} fixture={about.fixture} />
          <div className="about-editorial-image"><img src="/images/portrait-studio-768.webp" srcSet="/images/portrait-studio-480.webp 480w, /images/portrait-studio-768.webp 768w, /images/portrait-studio-1200.webp 1200w" sizes="(max-width:760px) 94vw, 52vw" width="1200" height="800" alt="Illustrative portrait studio with a camera, backdrop and softbox" /></div>
        </section>
        <div className="about-grid photo-section">
          <section className="photo-panel" aria-labelledby="about-studio">
            <Camera size={24} aria-hidden="true" />
            <SectionHeading id="about-studio" title="The studio" />
            <p>{about.studio}</p>
            <Link className="text-link" to="/photography">Explore photography <ArrowRight size={17} /></Link>
          </section>
          <section className="photo-panel" aria-labelledby="about-team">
            <UsersRound size={24} aria-hidden="true" />
            <SectionHeading id="about-team" title="The team" />
            {about.team.length ? <ul className="team-list">{about.team.map((person) => <li key={person.name + person.role}>
              <h3>{person.name}</h3><p>{person.role}</p><p>{person.bio}</p>
            </li>)}</ul> : <EmptyState title="Team profiles are pending" description="Approved profiles will appear here." />}
          </section>
        </div>
      </>}
    </PhotographyPage>
  );
}
