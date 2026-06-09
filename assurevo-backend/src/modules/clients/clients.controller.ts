import { Controller, Param, Post, Req } from '@nestjs/common';
import { ClientsService } from './clients.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  /**
   * Recalculates the trust score for a given client (lead) and persists it.
   * POST /api/clients/:id/trust-score
   */
  @Post(':id/trust-score')
  async recalculateTrustScore(
    @Param('id') leadId: string,
    @CurrentUser() user: { id: string },
  ) {
    return this.clientsService.recalculateTrustScore(user.id, leadId);
  }
}
