import React from "react";
import { Button } from "@/components/ui/button";

type State = { hasError: boolean; error?: Error };

export class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  constructor(props: React.PropsWithChildren) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("App crashed:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-background text-foreground">
          <div className="max-w-lg w-full space-y-4 text-center">
            <h1 className="text-2xl font-bold">Une erreur est survenue</h1>
            <p className="text-muted-foreground">
              Désolé, quelque chose s'est mal passé. Essayez de recharger la page. Si le problème persiste, ouvrez l'historique et revenez à la version précédente.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button onClick={this.handleReload}>Recharger</Button>
              <a href="/auth" className="text-sm underline">Aller à la connexion</a>
            </div>
            {this.state.error && (
              <pre className="mt-4 text-left text-xs bg-muted p-3 rounded-md overflow-auto max-h-64">
                {this.state.error.message}
              </pre>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
