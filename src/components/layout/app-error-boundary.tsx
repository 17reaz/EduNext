import { Component, type ErrorInfo, type ReactNode } from "react";

type State = { failed: boolean; message: string };
export default class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { failed: true, message: error.message || "An unexpected application error occurred." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("EduNex render error", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-dvh place-items-center bg-muted/30 p-4">
        <section role="alert" className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-sm">
          <h1 className="text-lg font-semibold">This page could not be displayed</h1>
          <p className="mt-2 text-sm text-muted-foreground">An unexpected error interrupted this screen. You can retry the page or return to the dashboard.</p>
          <p className="mt-3 break-words rounded-md bg-muted p-3 text-xs text-muted-foreground">{this.state.message}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => this.setState({ failed: false, message: "" })} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Try again</button>
            <button type="button" onClick={() => { window.location.href = "/app"; }} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">Go to dashboard</button>
          </div>
        </section>
      </main>
    );
  }
}
