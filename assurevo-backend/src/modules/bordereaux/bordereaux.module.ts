import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { BordereauxController } from './bordereaux.controller';
import { BordereauService } from './bordereaux.service';

@Module({
  imports: [MulterModule.register({ storage: undefined })],
  controllers: [BordereauxController],
  providers: [BordereauService],
})
export class BordereauxModule {}
