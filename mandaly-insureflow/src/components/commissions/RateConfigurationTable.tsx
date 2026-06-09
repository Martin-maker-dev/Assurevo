import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Trash2, Save, Loader2, Percent } from 'lucide-react';
import { toast } from 'sonner';
import type { CommissionRateTemplate } from '@/hooks/useCommissionRates';

interface RateConfigurationTableProps {
  templates: CommissionRateTemplate[];
  scopeLabel: string;
  getScopeName: (template: CommissionRateTemplate) => string;
  onUpdate: (id: string, initial_rate: number, recurring_rate: number) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function RateConfigurationTable({
  templates,
  scopeLabel,
  getScopeName,
  onUpdate,
  onDelete,
}: RateConfigurationTableProps) {
  const [editing, setEditing] = useState<Record<string, { initial_rate: string; recurring_rate: string }>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const startEdit = (t: CommissionRateTemplate) => {
    setEditing(prev => ({
      ...prev,
      [t.id]: {
        initial_rate: String(t.initial_rate),
        recurring_rate: String(t.recurring_rate),
      },
    }));
  };

  const handleSave = async (id: string) => {
    const edit = editing[id];
    if (!edit) return;

    const initial = parseFloat(edit.initial_rate);
    const recurring = parseFloat(edit.recurring_rate);

    if (isNaN(initial) || isNaN(recurring) || initial < 0 || recurring < 0) {
      toast.error('Taux invalide');
      return;
    }

    setSaving(id);
    try {
      await onUpdate(id, initial, recurring);
      setEditing(prev => { const n = { ...prev }; delete n[id]; return n; });
      toast.success('Taux mis à jour');
    } catch {
      toast.error('Erreur lors de la mise à jour');
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      await onDelete(id);
      toast.success('Barème supprimé');
    } catch {
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleting(null);
    }
  };

  if (templates.length === 0) {
    return (
      <div className="text-center py-8 text-gray-600 text-sm">
        Aucun barème configuré
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-white/5">
            {[scopeLabel, 'Produit', 'Taux initial', 'Taux récurrent', 'Effectif depuis', 'Défaut', 'Actions'].map(h => (
              <th key={h} className="pb-3 text-[9px] font-black text-gray-500 uppercase tracking-widest pr-4 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">
          {templates.map(t => {
            const isEditing = !!editing[t.id];
            const edit = editing[t.id];

            return (
              <tr key={t.id} className="hover:bg-white/[0.02] transition-colors">
                <td className="py-3 pr-4 text-[11px] font-black text-white">{getScopeName(t)}</td>
                <td className="py-3 pr-4 text-[11px] text-gray-300">{t.product_id ? '—' : 'Tous'}</td>
                <td className="py-3 pr-4">
                  {isEditing ? (
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={edit.initial_rate}
                        onChange={e => setEditing(prev => ({
                          ...prev,
                          [t.id]: { ...prev[t.id], initial_rate: e.target.value },
                        }))}
                        className="bg-white/5 border-white/10 text-white h-7 text-[10px] w-20"
                      />
                      <Percent className="w-3 h-3 text-gray-500" />
                    </div>
                  ) : (
                    <button onClick={() => startEdit(t)} className="text-[11px] text-[#c9a96e] font-black hover:underline cursor-pointer">
                      {Number(t.initial_rate)}%
                    </button>
                  )}
                </td>
                <td className="py-3 pr-4">
                  {isEditing ? (
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={edit.recurring_rate}
                        onChange={e => setEditing(prev => ({
                          ...prev,
                          [t.id]: { ...prev[t.id], recurring_rate: e.target.value },
                        }))}
                        className="bg-white/5 border-white/10 text-white h-7 text-[10px] w-20"
                      />
                      <Percent className="w-3 h-3 text-gray-500" />
                    </div>
                  ) : (
                    <button onClick={() => startEdit(t)} className="text-[11px] text-blue-400 font-black hover:underline cursor-pointer">
                      {Number(t.recurring_rate)}%
                    </button>
                  )}
                </td>
                <td className="py-3 pr-4 text-[10px] text-gray-400 whitespace-nowrap">
                  {new Date(t.effective_from).toLocaleDateString('fr-FR')}
                  {t.effective_to && ` → ${new Date(t.effective_to).toLocaleDateString('fr-FR')}`}
                </td>
                <td className="py-3 pr-4">
                  {t.is_default ? (
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-[#c9a96e]/15 text-[#c9a96e]">Défaut</span>
                  ) : (
                    <span className="text-[9px] text-gray-600">—</span>
                  )}
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-1.5">
                    {isEditing && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[9px] font-black border-green-500/30 text-green-400 hover:bg-green-500/10 gap-1 px-2"
                        onClick={() => handleSave(t.id)}
                        disabled={saving === t.id}
                      >
                        {saving === t.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                        Enregistrer
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-gray-600 hover:text-red-400"
                      onClick={() => handleDelete(t.id)}
                      disabled={deleting === t.id}
                    >
                      {deleting === t.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
