import { join } from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupabaseModule } from './common/supabase/supabase.module';
import { StripeModule } from './modules/stripe/stripe.module';
import { UsersModule } from './modules/users/users.module';
import { DocusealModule } from './modules/docuseal/docuseal.module';
import { YouSignModule } from './modules/yousign/yousign.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { BordereauxModule } from './modules/bordereaux/bordereaux.module';
import { AiModule } from './modules/ai/ai.module';
import { GoogleModule } from './modules/google/google.module';
import { DataBffModule } from './modules/data-bff/data-bff.module';
import { ClientsModule } from './modules/clients/clients.module';
import { AuthModule } from './modules/auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Resolve from project root whether cwd is repo root or assurevo-backend/
      envFilePath: join(__dirname, '..', '.env'),
    }),
    SupabaseModule,
    StripeModule,
    UsersModule,
    DocusealModule,
    YouSignModule,
    DocumentsModule,
    BordereauxModule,
    AiModule,
    GoogleModule,
    DataBffModule,
    ClientsModule,
    AuthModule,
  ],
})
export class AppModule {}
