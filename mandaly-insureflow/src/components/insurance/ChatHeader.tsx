import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, History, Trash2, MessageSquare } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import type { Conversation } from "@/hooks/useExpertChat";

interface ChatHeaderProps {
  conversations: Conversation[];
  currentConversationId: string | null;
  selectedLeadId: string | null;
  onNewChat: () => void;
  onLoadConversation: (id: string) => void;
  onDeleteConversation: (id: string) => Promise<boolean>;
  onLeadSelect: (leadId: string | null) => void;
}

export function ChatHeader({
  conversations,
  currentConversationId,
  selectedLeadId,
  onNewChat,
  onLoadConversation,
  onDeleteConversation,
  onLeadSelect,
}: ChatHeaderProps) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState<
    string | null
  >(null);

  const handleDelete = async () => {
    if (!conversationToDelete) return;
    const success = await onDeleteConversation(conversationToDelete);
    if (success) {
      toast.success("Conversation supprimée");
    } else {
      toast.error("Erreur lors de la suppression");
    }
    setDeleteDialogOpen(false);
    setConversationToDelete(null);
  };

  const handleLoadConversation = (id: string) => {
    onLoadConversation(id);
    setIsHistoryOpen(false);
    toast.success("Conversation chargée");
  };

  return (
    <>
      <div className="mb-6">
        <PageHeader
          title="Expert IA"
          subtitle="Assistant intelligent avec accès aux données de votre cabinet"
        />

        <div className="flex flex-wrap items-center gap-2 mt-4">
          {/* Action buttons */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onNewChat();
              toast.success("Nouvelle conversation démarrée");
            }}
            className="gap-2 glass-card border-border/30 hover:border-primary/30 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Nouveau</span>
          </Button>

          <Sheet open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 glass-card border-border/30 hover:border-primary/30 transition-all relative"
              >
                <History className="w-4 h-4" />
                <span className="hidden sm:inline">Historique</span>
                {conversations.length > 0 && (
                  <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center font-medium">
                    {conversations.length}
                  </div>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent className="w-[400px] glass-card border-border/30">
              <SheetHeader className="mb-6">
                <SheetTitle className="text-xl font-light">
                  Historique des conversations
                </SheetTitle>
                <SheetDescription className="text-muted-foreground/70">
                  Reprendre une discussion précédente
                </SheetDescription>
              </SheetHeader>
              <ScrollArea className="h-[calc(100vh-12rem)]">
                <div className="space-y-3">
                  {conversations.length === 0 ? (
                    <div className="text-center text-muted-foreground py-12">
                      <div className="w-16 h-16 rounded-2xl glass-card mx-auto mb-4 flex items-center justify-center">
                        <MessageSquare className="w-8 h-8 opacity-30" />
                      </div>
                      <p className="font-light">Aucune conversation</p>
                    </div>
                  ) : (
                    conversations.map((conv) => (
                      <div
                        key={conv.id}
                        className={`p-4 rounded-xl glass-card border cursor-pointer transition-all duration-300 group hover-glow ${currentConversationId === conv.id
                          ? "border-primary/50 bg-primary/5"
                          : "border-border/30 hover:border-primary/30"
                          }`}
                        onClick={() => handleLoadConversation(conv.id)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate mb-1">
                              {conv.title}
                            </p>
                            <p className="text-xs text-muted-foreground/60 font-light">
                              {formatDistanceToNow(new Date(conv.updated_at), {
                                addSuffix: true,
                                locale: fr,
                              })}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-all hover:bg-destructive/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConversationToDelete(conv.id);
                              setDeleteDialogOpen(true);
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette conversation ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est irréversible. La conversation et tous ses messages
              seront définitivement supprimés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
