import { useLocation } from "react-router-dom";
import { useEffect } from "react";

// On importe le logo si besoin, sinon on garde l'img src

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("Erreur 404 : L'utilisateur a tenté d'accéder à une page inexistante :", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="flex justify-center">
          <img src="/full-logo.png" alt="Logo Assurevo" className="h-8 w-auto" />
        </div>
        {/* Card */}
        <div className="glass-card border-border/30 rounded-2xl p-8 space-y-6 text-center">
          <h1 className="text-5xl font-extrabold text-primary drop-shadow mb-2">404</h1>
          <p className="text-2xl font-light tracking-tight mb-2">Page introuvable</p>
          <p className="text-muted-foreground mb-6">Désolé, la page que vous cherchez n'existe pas ou a été déplacée.</p>
          <a href="/" className="inline-block px-6 py-2 bg-primary text-white rounded-full shadow hover:bg-primary/90 transition-colors font-medium">
            Retour à l'accueil
          </a>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
