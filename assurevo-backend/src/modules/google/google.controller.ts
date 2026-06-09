import { Body, Controller, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { GoogleService } from './google.service';

@Controller('google')
export class GoogleController {
  constructor(private readonly googleService: GoogleService) {}

  @Post('oauth-callback')
  oauthCallback(
    @CurrentUser() user: AuthUser,
    @Body() body: { code: string; redirectUri: string },
  ) {
    return this.googleService.oauthCallback(user.id, body);
  }

  @Post('calendar-event')
  createCalendarEvent(
    @CurrentUser() user: AuthUser,
    @Body() body: any,
  ) {
    return this.googleService.createCalendarEvent(user.id, body);
  }
}
