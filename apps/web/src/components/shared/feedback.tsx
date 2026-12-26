import type { ReactNode } from "react";
import { CircleAlert, Info, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <div className="feedback-state" role="status"><LoaderCircle className="spin" size={21} /><p>{label}</p></div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="feedback-state"><p className="state-title">{title}</p><p>{description}</p>{action}</div>;
}

export function ErrorState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="feedback-state" role="alert"><CircleAlert size={22} /><p className="state-title">{title}</p><p>{description}</p>{action}</div>;
}

export function Notification({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" }) {
  const Icon = tone === "error" ? CircleAlert : Info;
  return (
    <div className={cn("notification", tone === "error" && "notification-error")} role={tone === "error" ? "alert" : "status"}>
      <Icon size={18} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
