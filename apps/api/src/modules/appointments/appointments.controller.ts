import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { BookAppointmentDto } from './dto/book-appointment.dto';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';

@UseGuards(RolesGuard)
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get('availability')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  async availability(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('durationMinutes') durationMinutes?: string,
  ) {
    return this.appointmentsService.getAvailability(
      user.tenantId!,
      from,
      to,
      durationMinutes ? parseInt(durationMinutes, 10) : 30,
    );
  }

  @Post()
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @AuditLog('appointment.book')
  async book(@Body() dto: BookAppointmentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.appointmentsService.book(user.tenantId!, dto);
  }

  @Get()
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.appointmentsService.findAll(user.tenantId!);
  }

  @Get(':id')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  async findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.appointmentsService.findById(user.tenantId!, id);
  }

  @Patch(':id/reschedule')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @AuditLog('appointment.reschedule')
  async reschedule(
    @Param('id') id: string,
    @Body() dto: RescheduleAppointmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.appointmentsService.reschedule(user.tenantId!, id, dto);
  }

  @Patch(':id/cancel')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @AuditLog('appointment.cancel')
  async cancel(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.appointmentsService.cancel(user.tenantId!, id);
  }

  @Patch(':id/complete')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  @AuditLog('appointment.complete')
  async complete(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.appointmentsService.markCompleted(user.tenantId!, id);
  }
}
