import { Component, type ErrorInfo, type ReactNode } from "react";

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  error?: Error;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Prototype panel error", error, errorInfo);
  }

  render() {
    if (this.state.error) {
      return (
        <section className="panel error-panel">
          <p className="eyebrow">Generated data needs review</p>
          <h2>One panel could not render</h2>
          <p>
            The generated response did not match the expected prototype shape. Reset demo data or
            regenerate with more specific instructions.
          </p>
        </section>
      );
    }

    return this.props.children;
  }
}
