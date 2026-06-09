import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { YouSignService } from './yousign.service';

@Controller('yousign')
export class YouSignController {
  constructor(private readonly youSignService: YouSignService) {}

  @Post('send-signature')
  sendSignature(@Body() body: any) {
    return this.youSignService.sendSignature(body);
  }

  @Public()
  @Post('webhook')
  handleWebhook(@Body() body: any) {
    return this.youSignService.handleWebhook(body);
  }
}
