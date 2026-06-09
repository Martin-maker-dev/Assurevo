import { useBordereaux } from "@/hooks/useBordereaux";
import { bff } from "@/lib/bff/client";
import { BordereauCard } from "./BordereauCard";
import type { BordereauWithRelations, BordereauFiltersData } from "@/lib/validations/bordereau";
import { useState } from "react";
import { BordereauDetailsDialog } from "./BordereauDetailsDialog";
import { EditBordereauDialog } from "./EditBordereauDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

interface BordereauListProps {
  filters: BordereauFiltersData;
}

export const BordereauList = ({ filters }: BordereauListProps) => {
  const queryClient = useQueryClient();
  const { data: bordereaux, isLoading, error } = useBordereaux({ filters });
  const [selectedBordereau, setSelectedBordereau] = useState<BordereauWithRelations | null>(null);
  const [editBordereau, setEditBordereau] = useState<BordereauWithRelations | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await bff
        .from("bordereaux")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bordereau supprimé avec succès");
      queryClient.invalidateQueries({ queryKey: ["bordereaux"] });
      queryClient.invalidateQueries({ queryKey: ["bordereaux-stats"] });
      setDeleteDialogOpen(null);
    },
    onError: (error: Error) => {
      toast.error("Erreur lors de la suppression", {
        description: error.message,
      });
    },
  });

  const handleDownload = (bordereau: BordereauWithRelations) => {
    if (!bordereau.pdf_url) {
      toast.error("PDF non disponible");
      return;
    }

    // Ouvrir le PDF dans un nouvel onglet
    window.open(bordereau.pdf_url, "_blank");
  };

  const handleViewDetails = (bordereau: BordereauWithRelations) => {
    setSelectedBordereau(bordereau);
  };

  const handleEdit = (bordereau: BordereauWithRelations) => {
    setEditBordereau(bordereau);
  };

  const handleDelete = (bordereau: BordereauWithRelations) => {
    setDeleteDialogOpen(bordereau.id);
  };

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="glass-card h-64 animate-pulse"
            style={{ animationDelay: `${i * 0.1}s` }}
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card p-8 text-center">
        <p className="text-destructive">
          Erreur lors du chargement des bordereaux
        </p>
        <p className="text-sm text-muted-foreground mt-2">
          {error.message}
        </p>
      </div>
    );
  }

  if (!bordereaux || bordereaux.length === 0) {
    return (
      <div className="glass-card p-12 text-center">
        <p className="text-muted-foreground text-lg">
          Aucun bordereau trouvé
        </p>
        <p className="text-sm text-muted-foreground mt-2">
          Cliquez sur "Générer un bordereau" pour créer votre premier bordereau
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {bordereaux.map((bordereau, index) => (
          <div
            key={bordereau.id}
            className="animate-fade-in"
            style={{ animationDelay: `${index * 0.05}s` }}
          >
            <BordereauCard
              bordereau={bordereau}
              onDownload={handleDownload}
              onViewDetails={handleViewDetails}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          </div>
        ))}
      </div>

      {/* Dialog de détails */}
      {selectedBordereau && (
        <BordereauDetailsDialog
          bordereau={selectedBordereau}
          open={!!selectedBordereau}
          onOpenChange={(open) => !open && setSelectedBordereau(null)}
        />
      )}

      {/* Dialog d'édition */}
      {editBordereau && (
        <EditBordereauDialog
          bordereau={editBordereau}
          open={!!editBordereau}
          onOpenChange={(open) => !open && setEditBordereau(null)}
        />
      )}

      {/* Dialog de confirmation de suppression */}
      <AlertDialog open={!!deleteDialogOpen} onOpenChange={() => setDeleteDialogOpen(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer ce bordereau ? Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteDialogOpen && deleteMutation.mutate(deleteDialogOpen)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
