import { useState, useEffect } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import LeadCard from "./LeadCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface LeadPipelineProps {
  leads: any[];
  onLeadMove: (leadId: string, newStatus: string) => void;
  onViewLead?: (lead: any) => void;
  onEditLead?: (lead: any) => void;
  onDeleteLead?: (lead: any) => void;
}

const statusColumns = [
  { id: "nouveau", label: "Nouveau", color: "bg-slate-500 text-white" },
  { id: "qualifie", label: "Qualifié", color: "bg-blue-500 text-white" },
  { id: "en_cours", label: "En cours", color: "bg-purple-500 text-white" },
  { id: "devis_envoye", label: "Devis envoyé", color: "bg-orange-500 text-white" },
  { id: "a_signer", label: "À signer", color: "bg-amber-500 text-white" },
  { id: "gagne", label: "Gagné ✓", color: "bg-green-500 text-white" },
  { id: "perdu", label: "Perdu ✗", color: "bg-red-500 text-white" },
];

const LeadPipeline = ({ 
  leads, 
  onLeadMove, 
  onViewLead,
  onEditLead,
  onDeleteLead 
}: LeadPipelineProps) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [leadsByStatus, setLeadsByStatus] = useState<Record<string, any[]>>({});

  // Mettre à jour le groupement quand les leads changent
  useEffect(() => {
    const grouped: Record<string, any[]> = {};
    statusColumns.forEach((col) => {
      grouped[col.id] = leads.filter((lead) => lead.status === col.id);
    });
    setLeadsByStatus(grouped);
  }, [leads]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Si on survole une colonne
    if (statusColumns.some((col) => col.id === overId)) {
      const activeLead = Object.values(leadsByStatus)
        .flat()
        .find((lead) => lead.id === activeId);
      
      if (!activeLead || activeLead.status === overId) return;

      setLeadsByStatus((prev) => {
        const newLeadsByStatus = { ...prev };
        
        // Retirer du statut actuel
        newLeadsByStatus[activeLead.status] = newLeadsByStatus[activeLead.status].filter(
          (lead) => lead.id !== activeId
        );
        
        // Ajouter au nouveau statut
        newLeadsByStatus[overId] = [
          ...newLeadsByStatus[overId],
          { ...activeLead, status: overId },
        ];
        
        return newLeadsByStatus;
      });
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Trouver le lead
    const activeLead = Object.values(leadsByStatus)
      .flat()
      .find((lead) => lead.id === activeId);

    if (!activeLead) return;

    // Si on dépose sur une colonne
    if (statusColumns.some((col) => col.id === overId)) {
      if (activeLead.status !== overId) {
        onLeadMove(activeId, overId);
      }
    }
  };

  const activeLead = activeId
    ? Object.values(leadsByStatus)
        .flat()
        .find((lead) => lead.id === activeId)
    : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-4">
        {statusColumns.map((column) => (
          <SortableContext
            key={column.id}
            id={column.id}
            items={leadsByStatus[column.id]?.map((lead) => lead.id) || []}
          >
            <Card className="flex flex-col h-full border-2 hover:border-primary/50 transition-colors">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center justify-between">
                  <span className="text-foreground">{column.label}</span>
                  <Badge className={`${column.color} border-0`}>
                    {leadsByStatus[column.id]?.length || 0}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 space-y-3 overflow-y-auto max-h-[calc(100vh-300px)] bg-muted/20 rounded-md p-2">
                {leadsByStatus[column.id]?.map((lead) => (
                  <LeadCard
                    key={lead.id}
                    lead={lead}
                    onView={onViewLead}
                    onEdit={onEditLead}
                    onDelete={onDeleteLead}
                    onStatusChange={onLeadMove}
                  />
                ))}
                {(!leadsByStatus[column.id] || leadsByStatus[column.id].length === 0) && (
                  <div className="text-center text-sm text-muted-foreground py-12 border-2 border-dashed border-muted-foreground/20 rounded-lg">
                    Glissez un lead ici
                  </div>
                )}
              </CardContent>
            </Card>
          </SortableContext>
        ))}
      </div>

      <DragOverlay>
        {activeLead ? (
          <LeadCard lead={activeLead} />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};

export default LeadPipeline;
