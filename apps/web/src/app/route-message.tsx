import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Breadcrumbs } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { pendingTitle } from "./navigation";

export default function RouteMessage() {
  const { pathname } = useLocation();
  const title = pendingTitle(pathname);
  return (
    <div className="shell route-message">
      <Breadcrumbs current={title ?? "Page unavailable"} />
      <div className="route-copy">
        <p className="eyebrow">{title ? "Pending" : "Page unavailable"}</p>
        <h1>{title ?? "We couldn’t find that page."}</h1>
        <p>{title ? "This section is scheduled for a later phase and is unavailable in the development preview." : "The page may have moved, or the address may be incorrect."}</p>
        <Button variant="outline" asChild><Link to="/"><ArrowLeft size={17} /> Back to home</Link></Button>
      </div>
    </div>
  );
}
