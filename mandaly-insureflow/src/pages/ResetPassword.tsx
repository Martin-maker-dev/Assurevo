import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getSession, updatePassword, signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, CheckCircle } from "lucide-react";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);

  const inviteFlow = searchParams.get("flow") === "invite";
  const invitedRole = searchParams.get("invited_role");
  const nextPath = searchParams.get("next");
  const isInvitedManager = inviteFlow && invitedRole === "manager";

  const targetAfterReset = (() => {
    if (nextPath) return nextPath;
    if (isInvitedManager) return "/signup/profile?flow=invite&role=manager";
    return "/auth";
  })();

  useEffect(() => {
    // Verify there is a valid recovery/invite session
    getSession().then((session) => {
      if (!session) {
        toast.error("Lien invalide ou expire");
        navigate("/auth");
      }
    });
  }, [navigate]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password.length < 8) {
      toast.error("Le mot de passe doit contenir au moins 8 caracteres");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas");
      return;
    }

    setLoading(true);

    try {
      await updatePassword(password);

      setResetSuccess(true);
      toast.success("Mot de passe mis a jour avec succes");

      // Classic password-reset flow signs out user.
      // Invite flow keeps session and continues onboarding.
      if (!inviteFlow) {
        await signOut();
      }

      setTimeout(() => {
        navigate(targetAfterReset);
      }, 2000);
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la reinitialisation");
    } finally {
      setLoading(false);
    }
  };

  if (resetSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-12">
          <div className="flex justify-start">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center">
                <span className="text-white font-bold text-lg">M</span>
              </div>
              <span className="text-xl font-semibold text-white">Assurevo</span>
            </div>
          </div>

          <div className="space-y-8 text-center">
            <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto">
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl font-bold text-white">
                {isInvitedManager ? "Compte manager active" : "Mot de passe reinitialise"}
              </h1>
              <p className="text-slate-400 text-base">
                {isInvitedManager
                  ? "Votre compte est active. Nous vous redirigeons vers l'onboarding manager."
                  : "Votre mot de passe a ete modifie avec succes. Vous allez etre redirige vers la page de connexion."}
              </p>
            </div>

            <Button
              onClick={() => navigate(targetAfterReset)}
              className="w-full bg-slate-800 hover:bg-slate-700 text-white py-6 rounded-full text-base font-medium transition-all"
            >
              {isInvitedManager ? "Continuer l'onboarding" : "Se connecter"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-12">
        <div className="flex justify-start">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center">
              <span className="text-white font-bold text-lg">M</span>
            </div>
            <span className="text-xl font-semibold text-white">Assurevo</span>
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-4xl font-bold text-white">
            {isInvitedManager ? "Activez votre compte manager" : "Nouveau mot de passe"}
          </h1>
          <p className="text-slate-400 text-base">
            {isInvitedManager
              ? "Vous etes invite en tant que manager. Definissez votre mot de passe pour demarrer votre onboarding."
              : "Choisissez un nouveau mot de passe securise pour votre compte."}
          </p>
        </div>

        <form onSubmit={handleResetPassword} className="space-y-8">
          <div className="space-y-2">
            <label className="text-sm text-slate-400">Nouveau mot de passe</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 caracteres"
                required
                minLength={8}
                className="w-full bg-transparent border-0 border-b border-slate-700 text-white text-lg py-3 px-0 pr-10 focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-0 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {password.length > 0 && password.length < 8 && (
              <p className="text-sm text-red-400">Au moins 8 caracteres requis</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-400">Confirmer le mot de passe</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Retapez votre mot de passe"
                required
                className="w-full bg-transparent border-0 border-b border-slate-700 text-white text-lg py-3 px-0 pr-10 focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-0 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {confirmPassword.length > 0 && password !== confirmPassword && (
              <p className="text-sm text-red-400">Les mots de passe ne correspondent pas</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loading || password.length < 8 || password !== confirmPassword}
            className="w-full bg-slate-800 hover:bg-slate-700 text-white py-6 rounded-full text-base font-medium transition-all disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Definir mon mot de passe"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
