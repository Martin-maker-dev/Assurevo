import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../common/supabase/supabase.service';

@Injectable()
export class GoogleService {
  private readonly clientId: string;
  private readonly clientSecret: string;

  constructor(
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
  ) {
    this.clientId = config.get<string>('GOOGLE_CLIENT_ID') ?? '';
    this.clientSecret = config.get<string>('GOOGLE_CLIENT_SECRET') ?? '';
  }

  async oauthCallback(userId: string, body: { code: string; redirectUri: string }) {
    const { code, redirectUri } = body;
    if (!code) throw new BadRequestException('Missing authorization code');

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      throw new InternalServerErrorException(`Google OAuth error: ${err}`);
    }

    const tokens = await tokenRes.json();
    if (!tokens.refresh_token) throw new BadRequestException('Refresh token not received from Google');

    const { error: updateError } = await this.supabase.admin
      .from('profiles')
      .update({ google_refresh_token: tokens.refresh_token })
      .eq('user_id', userId);

    if (updateError) throw new InternalServerErrorException('Failed to save Google token');

    return { success: true, message: 'Compte Google connecte avec succes' };
  }

  async createCalendarEvent(userId: string, eventData: {
    title: string;
    description?: string;
    startDateTime: string;
    endDateTime: string;
    location?: string;
    attendees?: string[];
    timeZone?: string;
  }) {
    const { data: profile, error: profileError } = await this.supabase.admin
      .from('profiles')
      .select('google_refresh_token')
      .eq('user_id', userId)
      .single();

    if (profileError || !profile?.google_refresh_token) {
      throw new BadRequestException('Token Google non trouve. Veuillez connecter votre compte Google.');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: profile.google_refresh_token,
        grant_type: 'refresh_token',
      }),
    });

    if (!tokenRes.ok) throw new InternalServerErrorException('Failed to get Google access token');
    const { access_token } = await tokenRes.json();

    const calendarEvent = {
      summary: eventData.title,
      description: eventData.description,
      start: { dateTime: eventData.startDateTime, timeZone: eventData.timeZone || 'Europe/Paris' },
      end: { dateTime: eventData.endDateTime, timeZone: eventData.timeZone || 'Europe/Paris' },
      location: eventData.location,
      attendees: (eventData.attendees || []).map((email) => ({ email })),
      conferenceData: {
        createRequest: {
          requestId: crypto.randomUUID(),
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
    };

    const calRes = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(calendarEvent),
      },
    );

    if (!calRes.ok) {
      const err = await calRes.text();
      throw new InternalServerErrorException(`Google Calendar error: ${err}`);
    }

    const createdEvent = await calRes.json();
    const meetLink = createdEvent.conferenceData?.entryPoints?.find(
      (ep: any) => ep.entryPointType === 'video',
    )?.uri || createdEvent.hangoutLink;

    return { success: true, eventId: createdEvent.id, htmlLink: createdEvent.htmlLink, meetLink };
  }
}
