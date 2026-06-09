import { useState } from "react";
import { BordereauStatsCards } from "@/components/bordereaux/BordereauStatsCards";
import { BordereauFilters } from "@/components/bordereaux/BordereauFilters";
import { BordereauList } from "@/components/bordereaux/BordereauList";
import { GenerateBordereauDialog } from "@/components/bordereaux/GenerateBordereauDialog";
import type { BordereauFiltersData } from "@/lib/validations/bordereau";
import { TutorialButton } from "@/components/TutorialButton";
import { PageHeader } from "@/components/PageHeader";

export const Bordereaux = () => {
  const [filters, setFilters] = useState<BordereauFiltersData>({});

  return (
    <div className="container mx-auto p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <PageHeader
        title="Bordereaux de Commissions"
        subtitle="Gérez vos bordereaux et suivez vos commissions"
      />

      <div className="flex justify-end gap-2">
        <TutorialButton
          videoUrl="https://www.tella.tv/video/tutoriel-generer-votre-bordereau-de-commission-facilement-0xpf"
          title="Tutoriel - Générer votre Bordereau"
          description="Apprenez à générer facilement vos bordereaux de commission"
        />
        <GenerateBordereauDialog />
      </div>

      {/* Stats Cards */}
      <BordereauStatsCards />

      {/* Filtres */}
      <BordereauFilters filters={filters} onChange={setFilters} />

      {/* Liste des bordereaux */}
      <BordereauList filters={filters} />
    </div>
  );
};
