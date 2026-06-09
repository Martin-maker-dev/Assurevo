import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('sign-in')
  signIn(@Body() body: { email: string; password: string }) {
    return this.authService.signIn(body.email, body.password);
  }

  @Public()
  @Post('sign-up')
  signUp(
    @Body()
    body: {
      email: string;
      password: string;
      emailRedirectTo?: string;
      data?: Record<string, unknown>;
    },
  ) {
    return this.authService.signUp(body.email, body.password, {
      emailRedirectTo: body.emailRedirectTo,
      data: body.data,
    });
  }

  @Post('sign-out')
  signOut(@CurrentUser() user: { id: string }) {
    return this.authService.signOut(user.id);
  }

  @Public()
  @Post('reset-password')
  resetPassword(@Body() body: { email: string; redirectTo: string }) {
    return this.authService.resetPasswordForEmail(body.email, body.redirectTo);
  }

  @Post('update-password')
  updatePassword(@Body() body: { password: string }, @CurrentUser() user: { id: string }) {
    return this.authService.updatePassword(user.id, body.password);
  }

  @Post('update-user')
  updateUser(
    @Body() body: { data?: Record<string, unknown>; email?: string },
    @CurrentUser() user: { id: string },
  ) {
    return this.authService.updateUserMeta(user.id, body);
  }

  @Get('me')
  getMe(@CurrentUser() user: { id: string }) {
    return this.authService.getMe(user.id);
  }

  @Public()
  @Post('refresh')
  refresh(@Body() body: { refresh_token: string }) {
    return this.authService.refreshSession(body.refresh_token);
  }

  @Public()
  @Post('verify-otp')
  verifyOtp(
    @Body()
    body: {
      token_hash?: string;
      token?: string;
      email?: string;
      type: string;
    },
  ) {
    return this.authService.verifyOtp(body);
  }

  @Public()
  @Post('resend')
  resend(@Body() body: { email: string; type: 'signup' | 'email_change' }) {
    return this.authService.resend(body.email, body.type);
  }

  @Public()
  @Post('exchange-code')
  exchangeCode(@Body() body: { code: string }) {
    return this.authService.exchangeCodeForSession(body.code);
  }
}
