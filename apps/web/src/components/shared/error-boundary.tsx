import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
};

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Log only non-sensitive error metadata in development/console.
    console.error("UI ErrorBoundary caught error:", error.name, info.componentStack?.split("\n")[1] ?? "");
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <section className="shell section-pad" role="alert" aria-live="assertive">
          <div className="account-panel" style={{ maxWidth: "42rem", marginInline: "auto", display: "grid", gap: "1rem" }}>
            <p className="eyebrow">Display error</p>
            <h1>Something went wrong while loading this page.</h1>
            <p>
              Please try again or return to the homepage. No personal information or saved orders were affected.
            </p>
            <div className="photo-actions">
              <Button type="button" onClick={this.handleReset}>Try again</Button>
              <Button asChild variant="outline"><a href="/">Return home</a></Button>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
