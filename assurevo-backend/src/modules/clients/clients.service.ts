import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';

@Injectable()
export class ClientsService {
  constructor(private readonly supabase: SupabaseService) {}

  /**
   * Recalculates the trust score for a lead and updates leads.trust_score.
   *
   * Formula (equal weights, 0–10 scale):
   *   trust_score = average(duration_score, followup_rate, subscription_rate, compliance_score) × 10
   *
   * - duration_score: min(months_since_created / 12, 1)  — capped at 1 year
   * - followup_rate: followup_done activities / total activities (or 0 if none)
   * - subscription_rate: signed contracts / total contracts (or 0 if none)
   * - compliance_score: compliance_records.global_compliance_score / 100 (or 0 if missing)
   */
  async recalculateTrustScore(
    userId: string,
    leadId: string,
  ): Promise<{ trust_score: number }> {
    const sb = this.supabase.admin;

    // 1. Verify the lead exists and belongs to this user
    const { data: lead, error: leadError } = await sb
      .from('leads')
      .select('id, owner_id, created_at')
      .eq('id', leadId)
      .single();

    if (leadError || !lead) {
      throw new NotFoundException('Client introuvable');
    }

    if (lead.owner_id !== userId) {
      throw new ForbiddenException('Accès refusé à ce client');
    }

    // 2. Relationship duration score
    const createdAt = new Date(lead.created_at);
    const monthsElapsed =
      (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
    const durationScore = Math.min(monthsElapsed / 12, 1);

    // 3. Follow-up response rate
    const { data: activities } = await sb
      .from('lead_activities')
      .select('type')
      .eq('lead_id', leadId);

    const totalActivities = activities?.length ?? 0;
    const followupCount =
      activities?.filter((a) => a.type === 'followup_done').length ?? 0;
    const followupRate =
      totalActivities > 0 ? followupCount / totalActivities : 0;

    // 4. Subscription history rate
    const { data: contracts } = await sb
      .from('contracts')
      .select('status')
      .eq('lead_id', leadId);

    const totalContracts = contracts?.length ?? 0;
    const signedContracts =
      contracts?.filter((c) => c.status === 'bulletin_signe').length ?? 0;
    const subscriptionRate =
      totalContracts > 0 ? signedContracts / totalContracts : 0;

    // 5. Compliance score
    const { data: compliance } = await sb
      .from('compliance_records')
      .select('global_compliance_score')
      .eq('lead_id', leadId)
      .maybeSingle();

    const complianceScore = compliance
      ? (compliance.global_compliance_score ?? 0) / 100
      : 0;

    // 6. Weighted average × 10
    const rawScore =
      (durationScore * 0.25 +
        followupRate * 0.25 +
        subscriptionRate * 0.25 +
        complianceScore * 0.25) *
      10;

    const trustScore = Math.round(rawScore * 10) / 10; // 1 decimal place

    // 7. Persist to leads table
    await sb.from('leads').update({ trust_score: trustScore }).eq('id', leadId);

    return { trust_score: trustScore };
  }
}
