import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { DocusealService } from './docuseal.service';

@Controller('docuseal')
export class DocusealController {
  constructor(private readonly docusealService: DocusealService) {}

  @Post('send-signature')
  sendSignature(@Body() body: any) {
    return this.docusealService.sendSignature(body);
  }

  @Post('create-submission')
  createSubmission(@Body() body: any) {
    return this.docusealService.createSubmission(body);
  }

  @Post('send-to-client')
  sendToClient(@Body() body: any) {
    return this.docusealService.sendToClient(body);
  }

  @Post('list-template-fields')
  listTemplateFields(@Body() body: { templateId?: string | number }) {
    return this.docusealService.listTemplateFields(body.templateId);
  }

  @Post('test-api')
  testApi() {
    return this.docusealService.testApi();
  }

  @Public()
  @Post('webhook')
  handleWebhook(@Body() body: any) {
    return this.docusealService.handleDocusealWebhook(body);
  }

  @Public()
  @Post('bordereau-webhook')
  handleBordereauWebhook(@Body() body: any) {
    return this.docusealService.handleBordereauWebhook(body);
  }
}
