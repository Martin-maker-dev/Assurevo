import { Module } from '@nestjs/common';
import { DocusealController } from './docuseal.controller';
import { DocusealService } from './docuseal.service';

@Module({
  controllers: [DocusealController],
  providers: [DocusealService],
})
export class DocusealModule {}
