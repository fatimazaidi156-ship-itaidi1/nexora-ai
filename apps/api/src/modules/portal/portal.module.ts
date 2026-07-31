import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lead } from '@modules/leads/entities/lead.entity';
import { Appointment } from '@modules/appointments/entities/appointment.entity';
import { PortalService } from './portal.service';
import { PortalController } from './portal.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Lead, Appointment])],
  controllers: [PortalController],
  providers: [PortalService],
  exports: [PortalService],
})
export class PortalModule {}
