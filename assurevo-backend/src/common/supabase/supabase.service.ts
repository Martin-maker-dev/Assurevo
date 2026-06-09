import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private serviceClient: SupabaseClient;

  constructor(private readonly config: ConfigService) {
    const url = (config.get<string>('SUPABASE_URL') ?? '').trim();
    const serviceRoleKey = (config.get<string>('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();

    if (!url) {
      throw new Error(
        'SUPABASE_URL is missing or empty. Set it in assurevo-backend/.env (e.g. https://<ref>.supabase.co).',
      );
    }
    if (!serviceRoleKey) {
      throw new Error(
        'SUPABASE_SERVICE_ROLE_KEY is missing or empty. Open Supabase Dashboard → Project Settings → API → ' +
          '"service_role" secret, copy it into assurevo-backend/.env. ' +
          'It is not the same as the anon key; the backend needs it for admin operations.',
      );
    }

    this.serviceClient = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }

  /** Service-role client — bypasses RLS. Use for admin/backend operations. */
  get admin(): SupabaseClient {
    return this.serviceClient;
  }

  /** Anon client scoped to the caller's JWT — respects RLS. */
  fromToken(jwt: string): SupabaseClient {
    const url = this.config.get<string>('SUPABASE_URL')!;
    const anonKey = this.config.get<string>('SUPABASE_ANON_KEY')!;
    return createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }

  /** Anon client without user context — for auth operations like resetPasswordForEmail. */
  get anon(): SupabaseClient {
    const url = this.config.get<string>('SUPABASE_URL')!;
    const anonKey = this.config.get<string>('SUPABASE_ANON_KEY')!;
    return createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
}
