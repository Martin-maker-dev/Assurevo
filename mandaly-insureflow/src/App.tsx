import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { onAuthStateChange } from "@/lib/auth";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import MandataireDashboard from "./pages/MandataireDashboard";
import ManagerDashboard from "./pages/ManagerDashboard";
import CabinetDashboard from "./pages/CabinetDashboard";
import Leads from "./pages/Leads";
import Contracts from "./pages/Contracts";
import AllLeads from "./pages/cabinet/AllLeads";
import AllContracts from "./pages/cabinet/AllContracts";
import TeamsManagement from "./pages/cabinet/TeamsManagement";
import CommissionModule from "./pages/cabinet/CommissionModule";
import RemunerationEngine from "./pages/cabinet/RemunerationEngine";
import CompagniesAUM from "./pages/cabinet/CompagniesAUM";
import Training from "./pages/Training";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import TeamManagement from "./pages/TeamManagement";
import Subscription from "./pages/Subscription";
import SubscriptionManagement from "./pages/SubscriptionManagement";
import InsuranceExpert from "./pages/InsuranceExpert";
import TemplateLibrary from "./pages/TemplateLibrary";
import TemplateManagement from "./pages/TemplateManagement";
import TemplateViewer from "./pages/TemplateViewer";
import SignupStep1 from "./pages/SignupStep1";
import SignupStep2 from "./pages/SignupStep2";
import SignupSuccess from "./pages/SignupSuccess";
import ProfessionalInfoCollection from "./pages/ProfessionalInfoCollection";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import VerifyEmail from "./pages/VerifyEmail";
import DocuSealTemplateDebug from "./pages/DocuSealTemplateDebug";
import GoogleCallback from "./pages/GoogleCallback";
import { Bordereaux } from "./pages/Bordereaux";
import LeadGeneration from "./pages/LeadGeneration";
import Rapports from "./pages/Rapports";
import Onboarding from "./pages/Onboarding";
import UploadDocuments from "./pages/UploadDocuments";
import { SubscriptionGate } from "./components/SubscriptionGate";
import { OriasGate } from "./components/OriasGate";
import { ProfessionalInfoGate } from "./components/ProfessionalInfoGate";
import { EmailVerificationGate } from "./components/EmailVerificationGate";

import { SidebarTrigger } from "@/components/ui/sidebar";
const queryClient = new QueryClient();

const AppLayout = ({ children }: { children: React.ReactNode }) => (
  <SidebarProvider>
    <div className="min-h-screen flex w-full relative">
      {/* Bouton SidebarTrigger visible uniquement sur mobile */}
      <div className="absolute top-8 left-4 z-30 md:hidden">
        <SidebarTrigger className="bg-[#1f1f1f] border border-white/5 hover:bg-[#151515] text-[#c9a96e] rounded-full" />
      </div>
      <AppSidebar />
      <main className="flex-1 overflow-auto bg-background">
        {children}
      </main>
    </div>
  </SidebarProvider>
);

const AuthStateListener = () => {
  const navigate = useNavigate();

  React.useEffect(() => {
    // Global auth state listener
    const { data: { subscription } } = onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        // Clear React Query cache on sign out
        queryClient.clear();
        navigate('/auth');
      }

      if (event === 'USER_UPDATED' || event === 'SIGNED_IN') {
        // Invalidate user-related queries when user data changes or user signs in
        queryClient.invalidateQueries({ queryKey: ['userRole'] });
        queryClient.invalidateQueries({ queryKey: ['profile'] });
        queryClient.invalidateQueries({ queryKey: ['subscription'] });
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [navigate]);

  return null;
};

const App = () => {
  // Force dark mode
  React.useEffect(() => {
    document.documentElement.classList.add('dark');
    document.body.classList.add('dark');
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthStateListener />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />

            {/* Onboarding Flow */}
            <Route path="/signup" element={<SignupStep1 />} />
            <Route path="/signup/success" element={<SignupSuccess />} />
            <Route path="/signup/profile" element={<SignupStep2 />} />
            <Route path="/signup/objectives" element={<Navigate to="/signup/profile" replace />} />
            <Route path="/signup/professional-info" element={<ProfessionalInfoCollection />} />

            {/* Password Reset */}
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Email Verification */}
            <Route path="/verify" element={<VerifyEmail />} />

            {/* Google OAuth Callback */}
            <Route path="/auth/google/callback" element={<GoogleCallback />} />

            {/* Document upload — no SubscriptionGate, accessible without subscription */}
            <Route
              path="/deposer-documents"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet", "prospecteur"]}>
                  <EmailVerificationGate>
                    <ProfessionalInfoGate>
                      <AppLayout>
                        <UploadDocuments />
                      </AppLayout>
                    </ProfessionalInfoGate>
                  </EmailVerificationGate>
                </ProtectedRoute>
              }
            />

            {/* Dashboard Mandataire + Prospecteur (prospecteur redirects to /leads from ProtectedRoute) */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRoles={["mandataire"]}>
                  <EmailVerificationGate>
                    <ProfessionalInfoGate>
                      <AppLayout>
                        <SubscriptionGate>
                          <MandataireDashboard />
                        </SubscriptionGate>
                      </AppLayout>
                    </ProfessionalInfoGate>
                  </EmailVerificationGate>
                </ProtectedRoute>
              }
            />

            {/* Dashboard Manager */}
            <Route
              path="/manager"
              element={
                <ProtectedRoute allowedRoles={["manager"]}>
                  <EmailVerificationGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <ManagerDashboard />
                      </SubscriptionGate>
                    </AppLayout>
                  </EmailVerificationGate>
                </ProtectedRoute>
              }
            />

            {/* Dashboard Cabinet */}
            <Route
              path="/cabinet"
              element={
                <ProtectedRoute allowedRoles={["cabinet"]}>
                  <EmailVerificationGate>
                    <ProfessionalInfoGate>
                      <AppLayout>
                        <SubscriptionGate>
                          <CabinetDashboard />
                        </SubscriptionGate>
                      </AppLayout>
                    </ProfessionalInfoGate>
                  </EmailVerificationGate>
                </ProtectedRoute>
              }
            />

            {/* Pages spécifiques Cabinet */}
            <Route
              path="/cabinet/leads"
              element={
                <ProtectedRoute allowedRoles={["cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <AllLeads />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cabinet/contrats"
              element={
                <ProtectedRoute allowedRoles={["cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <AllContracts />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cabinet/equipes"
              element={
                <ProtectedRoute allowedRoles={["cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <TeamsManagement />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cabinet/utilisateurs"
              element={
                <ProtectedRoute allowedRoles={["cabinet"]}>
                  <Navigate to="/cabinet/equipes?tab=organization" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cabinet/commissions"
              element={
                <ProtectedRoute allowedRoles={["cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <CommissionModule />
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cabinet/remuneration"
              element={
                <ProtectedRoute allowedRoles={["cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <RemunerationEngine />
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cabinet/compagnies"
              element={
                <ProtectedRoute allowedRoles={["cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <CompagniesAUM />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />

            {/* Pages communes */}
            <Route
              path="/demarrer"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet", "prospecteur"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <Onboarding />
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/abonnement"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <Subscription />
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/leads"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet", "prospecteur"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <Leads />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/generation-leads"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <LeadGeneration />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/contrats"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <Contracts />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/bordereaux"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <OriasGate>
                          <Bordereaux />
                        </OriasGate>
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/rapports"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <Rapports />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/gestion-equipe"
              element={
                <ProtectedRoute allowedRoles={["manager"]}>
                  <AppLayout>
                    <SubscriptionGate>
                      <TeamManagement />
                    </SubscriptionGate>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/formation"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <Training />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/expert-assurance"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet", "prospecteur"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionGate>
                        <InsuranceExpert />
                      </SubscriptionGate>
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/parametres"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet", "prospecteur"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <Settings />
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/parametres/abonnement"
              element={
                <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                  <ProfessionalInfoGate>
                    <AppLayout>
                      <SubscriptionManagement />
                    </AppLayout>
                  </ProfessionalInfoGate>
                </ProtectedRoute>
              }
            />
            <Route path="/templates" element={
              <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                <ProfessionalInfoGate>
                  <SubscriptionGate>
                    <AppLayout>
                      <TemplateLibrary />
                    </AppLayout>
                  </SubscriptionGate>
                </ProfessionalInfoGate>
              </ProtectedRoute>
            } />
            <Route path="/templates/view/:id" element={
              <ProtectedRoute allowedRoles={["mandataire", "manager", "cabinet"]}>
                <ProfessionalInfoGate>
                  <SubscriptionGate>
                    <AppLayout>
                      <TemplateViewer />
                    </AppLayout>
                  </SubscriptionGate>
                </ProfessionalInfoGate>
              </ProtectedRoute>
            } />
            <Route path="/templates/manage" element={
              <ProtectedRoute allowedRoles={["cabinet"]}>
                <ProfessionalInfoGate>
                  <AppLayout>
                    <SubscriptionGate>
                      <TemplateManagement />
                    </SubscriptionGate>
                  </AppLayout>
                </ProfessionalInfoGate>
              </ProtectedRoute>
            } />

            {/* Debug page for DocuSeal template fields */}
            <Route path="/debug/docuseal-template" element={
              <ProtectedRoute allowedRoles={["cabinet", "mandataire", "manager"]}>
                <AppLayout>
                  <DocuSealTemplateDebug />
                </AppLayout>
              </ProtectedRoute>
            } />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
