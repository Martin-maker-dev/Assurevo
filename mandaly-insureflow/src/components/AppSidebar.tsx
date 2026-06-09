import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { LayoutDashboard, Users, FileText, Trophy, Award, GraduationCap, Crown, Building2, Bot, FileCheck, Receipt, Zap, Rocket, Lightbulb, Sparkles, DollarSign, BarChart2, ChevronDown, UserCog, Shield, User, Settings2, Upload, TrendingUp } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useUserRole } from "@/hooks/useUserRole";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";
import { supabase } from "@/integrations/supabase/client";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Navigation pour Mandataire
const mandataireNavigation = [
  {
    title: "Démarrer",
    url: "/demarrer",
    icon: Rocket,
  },
  {
    title: "Mon Dashboard",
    url: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Mes Leads",
    url: "/leads",
    icon: Users,
  },
  {
    title: "Mes Contrats",
    url: "/contrats",
    icon: FileText,
  },
  {
    title: "Bordereaux",
    url: "/bordereaux",
    icon: Receipt,
  },
  {
    title: "Reporting",
    url: "/rapports",
    icon: BarChart2,
  },
  {
    title: "Déposer des documents",
    url: "/deposer-documents",
    icon: Upload,
  },
  {
    title: "Déposer des documents",
    url: "/deposer-documents",
    icon: Upload,
  },
  {
    title: "Formation",
    url: "/formation",
    icon: GraduationCap,
    badge: "Bientôt",
  },
  {
    title: "Expert IA",
    url: "/expert-assurance",
    icon: Bot,
  },
];

// Navigation pour Prospecteur (leads only, no contracts/bordereaux)
const prospecteurNavigation = [
  {
    title: "Mes Leads",
    url: "/leads",
    icon: Users,
  },
  {
    title: "Déposer des documents",
    url: "/deposer-documents",
    icon: Upload,
  },
  {
    title: "Expert IA",
    url: "/expert-assurance",
    icon: Bot,
  },
];

// Navigation pour Manager
const managerNavigation = [
  {
    title: "Démarrer",
    url: "/demarrer",
    icon: Rocket,
  },
  {
    title: "Dashboard Manager",
    url: "/manager",
    icon: Crown,
  },
  {
    title: "Leads Équipe",
    url: "/leads",
    icon: Users,
  },
  {
    title: "Contrats Équipe",
    url: "/contrats",
    icon: FileText,
  },
  {
    title: "Bordereaux",
    url: "/bordereaux",
    icon: Receipt,
  },
  {
    title: "Déposer des documents",
    url: "/deposer-documents",
    icon: Upload,
  },
  {
    title: "Gestion Équipe",
    url: "/gestion-equipe",
    icon: Users,
  },
  {
    title: "Reporting",
    url: "/rapports",
    icon: BarChart2,
  },
  {
    title: "Formation",
    url: "/formation",
    icon: GraduationCap,
    badge: "Bientôt",
  },
  {
    title: "Expert IA",
    url: "/expert-assurance",
    icon: Bot,
  },
];

// Navigation pour Cabinet
const cabinetNavigation = [
  {
    title: "Démarrer",
    url: "/demarrer",
    icon: Rocket,
  },
  {
    title: "Dashboard",
    url: "/cabinet",
    icon: Building2,
  },
  {
    title: "Équipes",
    url: "/cabinet/equipes",
    icon: Users,
  },
  {
    title: "Tous les Leads",
    url: "/cabinet/leads",
    icon: Users,
  },
  {
    title: "Tous les Contrats",
    url: "/cabinet/contrats",
    icon: FileText,
  },
  {
    title: "Encours Compagnies",
    url: "/cabinet/compagnies",
    icon: TrendingUp,
  },
  {
    title: "Commissions",
    url: "/cabinet/commissions",
    icon: DollarSign,
  },
  {
    title: "Barèmes",
    url: "/cabinet/remuneration",
    icon: Settings2,
  },
  {
    title: "Bordereaux",
    url: "/bordereaux",
    icon: Receipt,
  },
  {
    title: "Déposer des documents",
    url: "/deposer-documents",
    icon: Upload,
  },
  {
    title: "Reporting",
    url: "/rapports",
    icon: BarChart2,
  },
  {
    title: "Expert IA",
    url: "/expert-assurance",
    icon: Bot,
  },
];

export function AppSidebar() {
  const { state, isMobile } = useSidebar();
  const location = useLocation();
  const collapsed = state === "collapsed";
  const { role: userRole, loading: roleLoading } = useUserRole();
  const { isSubscribed } = useSubscriptionStatus();
  const [displayName, setDisplayName] = useState("Utilisateur");

  useEffect(() => {
    const loadIdentity = async () => {
      const user = await getUser();

      if (!user) {
        setDisplayName("Utilisateur");
        return;
      }

      const { data: profile } = await bff
        .from("profiles")
        .select("first_name, last_name")
        .eq("user_id", user.id)
        .maybeSingle();

      const fullName = `${profile?.first_name || ""} ${profile?.last_name || ""}`.trim();
      if (fullName) {
        setDisplayName(fullName);
        return;
      }

      const fallback = user.email?.split("@")[0] || "Utilisateur";
      setDisplayName(fallback);
    };

    void loadIdentity();
  }, []);

  // Sélectionner la navigation selon le rôle
  let navigationItems = mandataireNavigation;

  if (userRole === "manager") {
    navigationItems = managerNavigation;
  } else if (userRole === "cabinet") {
    navigationItems = cabinetNavigation;
  } else if (userRole === "prospecteur") {
    navigationItems = prospecteurNavigation;
  }

  const isSettingsActive = location.pathname.startsWith("/parametres") || location.pathname.startsWith("/cabinet/utilisateurs") || location.pathname.startsWith("/cabinet/equipes");

  const roleLabel = (() => {
    switch (userRole) {
      case "cabinet":
        return "Cabinet";
      case "manager":
        return "Manager";
      case "mandataire":
        return "Mandataire";
      case "prospecteur":
        return "Prospecteur";
      default:
        return "Utilisateur";
    }
  })();

  return (
    <Sidebar className={`${collapsed ? "w-16" : "w-64"} bg-[#0a0a0a] border-r border-white/5`} collapsible="icon">
      {/* Logo Header - Finary Style */}
      <SidebarHeader className={`${!collapsed ? "p-6 pt-8" : "pt-7"}`}>
        {!collapsed && (
          <div className="flex items-center gap-1">
            <img src="/full-logo.png" alt="Assurevo" width="100" height="20" className="object-contain scale-110" />
          </div>
        )}
        {collapsed && (
          <div className="flex items-center justify-center">
            <img src="/logo.png" alt="Assurevo" width="24" height="24" className="object-contain" />
          </div>
        )}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1">
              {!roleLoading && navigationItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-4 py-3.5 transition-all duration-200 ${isActive
                          ? "bg-[#1f1f1f] text-[#c9a96e] shadow-lg"
                          : "text-[#888888] hover:bg-[#151515] hover:text-[#c9a96e]"
                        }`
                      }
                    >
                      <item.icon className="w-5 h-5" strokeWidth={1.5} />
                      {!collapsed && (
                        <span className="text-[15px] font-medium">{item.title}</span>
                      )}
                      {!collapsed && item.badge && (
                        <Badge variant="secondary" className="ml-auto text-xs px-2 py-0.5 bg-primary/20 text-primary border-0">
                          {item.badge}
                        </Badge>
                      )}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Bottom Actions */}
        <SidebarGroup className="mt-auto pt-4 border-t border-white/5">
          <SidebarGroupContent>
            <SidebarMenu className="-space-y-2.5">
              {/* CTA Choisir un plan - only for free users */}
              {isSubscribed === false && <SidebarMenuItem>
                <NavLink
                  to="/abonnement"
                  className="flex items-center justify-center gap-2 mx-3 mb-2 px-2 py-1.5 rounded-xl bg-[#c9a96e] hover:bg-[#b8954f] text-black font-bold text-[13px] transition-all duration-200"
                >
                  <Sparkles className="w-4 h-4" strokeWidth={2} />
                  {!collapsed && <span>Choisir un plan</span>}
                </NavLink>
              </SidebarMenuItem>}

              {/* Suggestion */}
              <SidebarMenuItem>
                <Sheet>
                  <SheetTrigger asChild>
                    <button className="flex items-center gap-3 rounded-xl px-4 py-2.5 transition-all duration-200 text-[#555] hover:text-white/60 w-full">
                      <Lightbulb className="w-4 h-4" strokeWidth={1.5} />
                      {!collapsed && (
                        <span className="text-[13px]">Suggestion</span>
                      )}
                    </button>
                  </SheetTrigger>
                  <SheetContent side="right" className="w-[500px] sm:w-[540px] p-0">
                    <SheetHeader className="p-6 pb-4">
                      <SheetTitle>Demander une feature</SheetTitle>
                    </SheetHeader>
                    <div className="h-[calc(100vh-80px)] w-full">
                      <iframe
                        src="https://assurevo.frill.co/embed/widget/widget_Mh4180_ixv13O"
                        sandbox="allow-same-origin allow-scripts allow-top-navigation allow-popups allow-forms allow-popups-to-escape-sandbox"
                        style={{ border: 0, outline: 0, width: '100%', height: '100%' }}
                      />
                    </div>
                  </SheetContent>
                </Sheet>
              </SidebarMenuItem>

              {/* Génération Leads */}
              <SidebarMenuItem>
                <NavLink
                  to="/generation-leads"
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-4 py-2.5 transition-all duration-200 ${isActive
                      ? "text-white/80"
                      : "text-[#555] hover:text-white/60"
                    }`
                  }
                >
                  <Zap className="w-4 h-4" strokeWidth={1.5} />
                  {!collapsed && (
                    <span className="text-[13px]">Génération Leads</span>
                  )}
                </NavLink>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className={`flex items-center gap-3 rounded-xl px-2 mt-1 py-1.5 transition-all duration-200 w-full border-0 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 ${isMobile
                        ? `${isSettingsActive
                          ? "bg-[#1f1f1f] text-[#c9a96e] shadow-lg"
                          : "text-white/90 hover:bg-[#151515] hover:text-[#c9a96e]"
                        }`
                        : `bg-transparent ${isSettingsActive
                          ? "text-[#c9a96e]"
                          : "text-white/90 hover:text-[#c9a96e]"
                        }`
                        }`}
                    >
                      <User className="w-5 h-5 shrink-0" strokeWidth={1.5} />
                      {!collapsed && (
                        <>
                          <div className="flex flex-col items-start text-left min-w-0">
                            <span className="text-[14px] font-medium truncate max-w-[145px]">{displayName}</span>
                            <span className="inline-flex items-center rounded-full bg-[#c9a96e]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c9a96e]">
                              {roleLabel}
                            </span>
                          </div>
                          <ChevronDown className="w-4 h-4 ml-auto" strokeWidth={1.5} />
                        </>
                      )}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side={isMobile ? "top" : "right"}
                    align="start"
                    className="w-56 bg-[#111111] border-white/10 text-white mb-2"
                  >
                    <DropdownMenuLabel>Paramètres</DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <NavLink to="/parametres?tab=profile" className="w-full cursor-pointer">Profil</NavLink>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <NavLink to="/parametres?tab=security" className="w-full cursor-pointer">Sécurité</NavLink>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      {/* <NavLink to="/parametres?tab=integrations" className="w-full cursor-pointer">Intégrations</NavLink> */}
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <NavLink to="/parametres?tab=subscription" className="w-full cursor-pointer">Abonnement</NavLink>
                    </DropdownMenuItem>

                    {userRole === "cabinet" && (
                      <>
                        <DropdownMenuSeparator className="bg-white/10" />
                        <DropdownMenuLabel>Cabinet</DropdownMenuLabel>
                        <DropdownMenuItem asChild>
                          <NavLink to="/parametres?tab=cabinet" className="w-full cursor-pointer">
                            <Shield className="w-4 h-4 mr-2" />
                            Paramètres du cabinet
                          </NavLink>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <NavLink to="/cabinet/equipes" className="w-full cursor-pointer">
                            <Users className="w-4 h-4 mr-2" />
                            Équipes
                          </NavLink>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <NavLink to="/cabinet/utilisateurs" className="w-full cursor-pointer">
                            <UserCog className="w-4 h-4 mr-2" />
                            Utilisateurs
                          </NavLink>
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarTrigger className="absolute top-12 -right-3 bg-[#1f1f1f] border border-white/5 hover:bg-[#151515] text-[#c9a96e] rounded-full p-1.5" />
    </Sidebar >
  );
}
