import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { MessageSquare, Phone, Mail, Calendar, FileText, ArrowRight, Plus, Loader2, Trash2 } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

interface Activity {
  id: string;
  type: "note" | "status_change" | "call" | "email" | "meeting" | "document";
  content: string;
  metadata: any;
  user_id: string;
  created_at: string;
  author_name?: string;
}

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  note:          <MessageSquare className="w-3.5 h-3.5" />,
  status_change: <ArrowRight className="w-3.5 h-3.5" />,
  call:          <Phone className="w-3.5 h-3.5" />,
  email:         <Mail className="w-3.5 h-3.5" />,
  meeting:       <Calendar className="w-3.5 h-3.5" />,
  document:      <FileText className="w-3.5 h-3.5" />,
};

const ACTIVITY_COLORS: Record<string, string> = {
  note:          "text-gray-400 bg-gray-500/10 border-gray-500/20",
  status_change: "text-[#c9a96e] bg-[#c9a96e]/10 border-[#c9a96e]/20",
  call:          "text-green-400 bg-green-500/10 border-green-500/20",
  email:         "text-blue-400 bg-blue-500/10 border-blue-500/20",
  meeting:       "text-purple-400 bg-purple-500/10 border-purple-500/20",
  document:      "text-orange-400 bg-orange-500/10 border-orange-500/20",
};

const TYPE_LABELS: Record<string, string> = {
  note: "Note",
  call: "Appel",
  email: "Email",
  meeting: "Réunion",
  document: "Document",
};

const QUICK_TYPES = [
  { type: "note", label: "Note", icon: MessageSquare },
  { type: "call", label: "Appel", icon: Phone },
  { type: "email", label: "Email", icon: Mail },
  { type: "meeting", label: "RDV", icon: Calendar },
];

interface LeadActivityFeedProps {
  leadId: string;
  currentUserId: string | null;
}

export function LeadActivityFeed({ leadId, currentUserId }: LeadActivityFeedProps) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [selectedType, setSelectedType] = useState<string>("note");

  useEffect(() => {
    fetchActivities();
  }, [leadId]);

  const fetchActivities = async () => {
    setLoading(true);
    try {
      const { data, error } = await bff
        .from("lead_activities" as any)
        .select("id, type, content, metadata, user_id, created_at")
        .eq("lead_id", leadId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      const acts = (data || []) as Activity[];

      // Fetch author names
      const userIds = [...new Set(acts.map(a => a.user_id))];
      if (userIds.length > 0) {
        const { data: profiles } = await bff
          .from("profiles")
          .select("user_id, first_name, last_name")
          .in("user_id", userIds);
        const nameMap: Record<string, string> = {};
        (profiles || []).forEach(p => {
          nameMap[p.user_id] = `${p.first_name || ""} ${p.last_name || ""}`.trim();
        });
        setActivities(acts.map(a => ({ ...a, author_name: nameMap[a.user_id] || "Utilisateur" })));
      } else {
        setActivities(acts);
      }
    } catch {
      // table might not exist yet — silently fail
      setActivities([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddActivity = async () => {
    if (!newNote.trim() || !currentUserId) return;
    setSaving(true);
    try {
      const { error } = await bff
        .from("lead_activities" as any)
        .insert({
          lead_id: leadId,
          user_id: currentUserId,
          type: selectedType,
          content: newNote.trim(),
        });

      if (error) throw error;
      setNewNote("");
      fetchActivities();
    } catch {
      toast.error("Erreur lors de l'ajout de l'activité");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await bff.from("lead_activities" as any).delete().eq("id", id);
      setActivities(prev => prev.filter(a => a.id !== id));
    } catch {
      toast.error("Erreur lors de la suppression");
    }
  };

  return (
    <div className="space-y-4">
      {/* Add activity */}
      <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-3">
        {/* Type selector */}
        <div className="flex gap-1.5">
          {QUICK_TYPES.map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              onClick={() => setSelectedType(type)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors ${
                selectedType === type
                  ? "bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30"
                  : "text-gray-500 border border-white/5 hover:text-white hover:border-white/10"
              }`}
            >
              <Icon className="w-3 h-3" />
              {label}
            </button>
          ))}
        </div>

        {/* Text input */}
        <div className="flex gap-2">
          <textarea
            value={newNote}
            onChange={e => setNewNote(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && e.ctrlKey) handleAddActivity(); }}
            placeholder={`Ajouter une ${TYPE_LABELS[selectedType]?.toLowerCase() || "note"}... (Ctrl+Entrée pour envoyer)`}
            rows={2}
            className="flex-1 bg-transparent text-white text-[11px] placeholder:text-gray-600 resize-none focus:outline-none"
          />
          <Button
            onClick={handleAddActivity}
            disabled={saving || !newNote.trim()}
            size="sm"
            className="h-8 w-8 p-0 bg-[#c9a96e]/20 hover:bg-[#c9a96e]/30 text-[#c9a96e] border border-[#c9a96e]/20 self-end"
          >
            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
          </Button>
        </div>
      </div>

      {/* Activity list */}
      {loading ? (
        <div className="flex items-center justify-center py-6">
          <Loader2 className="w-4 h-4 animate-spin text-gray-600" />
        </div>
      ) : activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 gap-2 text-gray-600">
          <MessageSquare className="w-6 h-6 opacity-30" />
          <p className="text-[11px]">Aucune activité pour ce lead</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
          {activities.map(activity => {
            const colorClass = ACTIVITY_COLORS[activity.type] || ACTIVITY_COLORS.note;
            const isOwn = activity.user_id === currentUserId;
            return (
              <div key={activity.id} className="flex gap-3 group">
                <div className={`w-6 h-6 rounded-full border flex items-center justify-center flex-shrink-0 mt-0.5 ${colorClass}`}>
                  {ACTIVITY_ICONS[activity.type]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[10px] font-black text-gray-300">{activity.author_name}</span>
                        <span className="text-[9px] text-gray-600">
                          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true, locale: fr })}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-300 leading-relaxed">{activity.content}</p>
                    </div>
                    {isOwn && (
                      <button
                        onClick={() => handleDelete(activity.id)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-600 hover:text-red-400 flex-shrink-0 mt-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
