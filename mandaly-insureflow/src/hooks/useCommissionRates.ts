import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from '@/integrations/supabase/client';

export interface CommissionRateTemplate {
  id: string;
  cabinet_id: string;
  product_id: string | null;
  team_id: string | null;
  user_id: string | null;
  initial_rate: number;
  recurring_rate: number;
  effective_from: string;
  effective_to: string | null;
  is_default: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

interface RateTemplateInput {
  cabinet_id: string;
  product_id?: string | null;
  team_id?: string | null;
  user_id?: string | null;
  initial_rate: number;
  recurring_rate: number;
  effective_from?: string;
  effective_to?: string | null;
  is_default?: boolean;
}

interface EffectiveRate {
  initial_rate: number;
  recurring_rate: number;
  source: 'user' | 'team' | 'product' | 'none';
  template_id?: string;
}

export function useCommissionRates(cabinetId: string | null) {
  const queryClient = useQueryClient();

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['commission-rate-templates', cabinetId],
    queryFn: async () => {
      if (!cabinetId) return [];
      const { data, error } = await bff
        .from('commission_rate_templates')
        .select('*')
        .eq('cabinet_id', cabinetId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as CommissionRateTemplate[];
    },
    enabled: !!cabinetId,
  });

  const createTemplate = useMutation({
    mutationFn: async (input: RateTemplateInput) => {
      const user = await getUser();
      const { data, error } = await bff
        .from('commission_rate_templates')
        .insert({
          ...input,
          created_by: user?.id,
        } as any)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-rate-templates', cabinetId] });
    },
  });

  const updateTemplate = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<RateTemplateInput> & { id: string }) => {
      const { data, error } = await bff
        .from('commission_rate_templates')
        .update({ ...updates, updated_at: new Date().toISOString() } as any)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-rate-templates', cabinetId] });
    },
  });

  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await bff
        .from('commission_rate_templates')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-rate-templates', cabinetId] });
    },
  });

  /**
   * Resolve effective rate using cascade: user > team > product default
   * Only considers templates where effective_from <= today and (effective_to IS NULL or effective_to >= today)
   */
  const getEffectiveRate = (productId: string, teamId?: string | null, userId?: string | null): EffectiveRate => {
    const today = new Date().toISOString().split('T')[0];

    const isActive = (t: CommissionRateTemplate) =>
      t.effective_from <= today && (!t.effective_to || t.effective_to >= today);

    // 1. User-specific rate
    if (userId) {
      const userRate = templates.find(
        t => t.product_id === productId && t.user_id === userId && isActive(t)
      );
      if (userRate) return {
        initial_rate: Number(userRate.initial_rate),
        recurring_rate: Number(userRate.recurring_rate),
        source: 'user',
        template_id: userRate.id,
      };
    }

    // 2. Team-specific rate
    if (teamId) {
      const teamRate = templates.find(
        t => t.product_id === productId && t.team_id === teamId && !t.user_id && isActive(t)
      );
      if (teamRate) return {
        initial_rate: Number(teamRate.initial_rate),
        recurring_rate: Number(teamRate.recurring_rate),
        source: 'team',
        template_id: teamRate.id,
      };
    }

    // 3. Product default rate (no team, no user)
    const productRate = templates.find(
      t => t.product_id === productId && !t.team_id && !t.user_id && isActive(t)
    );
    if (productRate) return {
      initial_rate: Number(productRate.initial_rate),
      recurring_rate: Number(productRate.recurring_rate),
      source: 'product',
      template_id: productRate.id,
    };

    return { initial_rate: 0, recurring_rate: 0, source: 'none' };
  };

  // Group templates by scope for UI
  const productTemplates = templates.filter(t => !t.team_id && !t.user_id);
  const teamTemplates = templates.filter(t => t.team_id && !t.user_id);
  const userTemplates = templates.filter(t => t.user_id);
  const defaultTemplates = templates.filter(t => t.is_default);

  return {
    templates,
    productTemplates,
    teamTemplates,
    userTemplates,
    defaultTemplates,
    isLoading,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    getEffectiveRate,
  };
}
