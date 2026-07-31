import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Integration } from '@modules/integrations/crm/entities/integration.entity';
import { SystemService } from './system.service';
import { SystemController } from './system.controller';
import { AiBrainModule } from '@modules/ai-brain/ai-brain.module';
import { CrmModule } from '@modules/integrations/crm/crm.module';

@Module({
  imports: [TypeOrmModule.forFeature([Integration]), AiBrainModule, CrmModule],
  controllers: [SystemController],
  providers: [SystemService],
})
export class SystemModule {}
