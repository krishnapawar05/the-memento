import type { ComponentProps, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function SectionHeading({ id, label, title, description, action, centered = false }: {
  id: string;
  label?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  centered?: boolean;
}) {
  return (
    <div className={cn("section-heading", centered && "section-heading-centered")}>
      <div>
        {label && <p className="eyebrow">{label}</p>}
        <h2 id={id}>{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ className, ...props }: ComponentProps<"article">) {
  return <article className={cn("editorial-card", className)} {...props} />;
}

export function Breadcrumbs({ current }: { current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <ol className="flex flex-wrap items-center gap-2">
        <li><Link to="/">Home</Link></li>
        <li aria-hidden="true"><ChevronRight size={15} /></li>
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}
