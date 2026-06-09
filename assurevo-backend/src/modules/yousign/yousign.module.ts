import { Module } from '@nestjs/common';
import { YouSignController } from './yousign.controller';
import { YouSignService } from './yousign.service';

@Module({
  controllers: [YouSignController],
  providers: [YouSignService],
})
export class YouSignModule {}
