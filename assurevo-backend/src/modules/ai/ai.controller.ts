import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { AiService } from './ai.service';

@ApiTags('AI')
@ApiBearerAuth('bearer')
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @ApiOperation({
    summary:
      'Stream an AI chat response via SSE with function calling (requires auth)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['messages'],
      properties: {
        messages: {
          type: 'array',
          items: { type: 'object' },
          description: 'Chat message history',
        },
        context: {
          type: 'object',
          description: 'Optional context passed to the AI',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'SSE stream opened successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post('chat')
  async chat(
    @Body() body: { messages: any[]; context?: any },
    @Req() req: any,
    @Res() res: any,
  ) {
    const userId: string | undefined = req.user?.id;
    return this.aiService.streamChat(body, res, userId);
  }

  @ApiOperation({
    summary: 'Extract structured data from PDF text or images using AI vision',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Plain text extracted from the PDF',
        },
        images: {
          type: 'array',
          items: { type: 'string' },
          description: 'Base64-encoded page images',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Extracted data returned as JSON' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post('extract-pdf')
  extractPdf(@Body() body: { text?: string; images?: string[] }) {
    return this.aiService.extractPdf(body);
  }

  @ApiOperation({
    summary: 'Generic AI completion proxy — keeps the OpenAI key server-side',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['messages'],
      properties: {
        model: {
          type: 'string',
          description: 'OpenAI model ID',
          example: 'gpt-4o',
        },
        messages: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              role: { type: 'string', example: 'user' },
              content: {
                description:
                  'Message content (string or array of content parts)',
              },
            },
          },
        },
        temperature: { type: 'number', minimum: 0, maximum: 2, example: 0.7 },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Completion result returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post('complete')
  complete(
    @Body()
    body: {
      model?: string;
      messages: { role: string; content: any }[];
      temperature?: number;
    },
  ) {
    return this.aiService.complete(body);
  }
}
