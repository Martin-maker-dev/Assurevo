import { supabase } from "@/integrations/supabase/client";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";

/**
 * Log an audit event for security and compliance tracking
 * @param action - Action performed (e.g., "user.login", "contract.created")
 * @param resourceType - Type of resource affected (e.g., "auth", "contract", "user_roles")
 * @param resourceId - ID of the affected resource
 * @param metadata - Additional context data
 */
export async function logAuditEvent(
  action: string,
  resourceType?: string,
  resourceId?: string,
  metadata?: Record<string, any>
) {
  try {
    const user = await getUser();

    if (!user) {
      console.warn('Cannot log audit event: No authenticated user');
      return;
    }

    const { error } = await bff.from('audit_log').insert({
      user_id: user.id,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      metadata,
    });

    if (error) {
      console.error('Failed to log audit event:', error);
    } else {
      console.log(`Audit log: ${action}`, { resourceType, resourceId });
    }
  } catch (error) {
    // Don't throw - audit logging should never break the application
    console.error('Exception in logAuditEvent:', error);
  }
}

// Common audit event helpers
export const AuditEvents = {
  // Authentication events
  LOGIN: 'user.login',
  LOGOUT: 'user.logout',
  SIGNUP: 'user.signup',
  PASSWORD_RESET: 'user.password_reset',
  EMAIL_VERIFIED: 'user.email_verified',

  // Contract events
  CONTRACT_CREATED: 'contract.created',
  CONTRACT_UPDATED: 'contract.updated',
  CONTRACT_DELETED: 'contract.deleted',
  CONTRACT_SIGNED: 'contract.signed',

  // Lead events
  LEAD_CREATED: 'lead.created',
  LEAD_UPDATED: 'lead.updated',
  LEAD_DELETED: 'lead.deleted',
  LEAD_CONVERTED: 'lead.converted',

  // Document events
  DOCUMENT_UPLOADED: 'document.uploaded',
  DOCUMENT_SIGNED: 'document.signed',
  DOCUMENT_DELETED: 'document.deleted',

  // Role and permission events
  ROLE_UPDATED: 'role.updated',
  PERMISSIONS_CHANGED: 'permissions.changed',

  // Subscription events
  SUBSCRIPTION_CREATED: 'subscription.created',
  SUBSCRIPTION_UPDATED: 'subscription.updated',
  SUBSCRIPTION_CANCELLED: 'subscription.cancelled',
} as const;
