import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';

@UseGuards(RolesGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
  ) {}

  @Get()
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  async findMine(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: number) {
    return this.notificationsRepository.find({
      where: { tenantId: user.tenantId!, userId: user.userId },
      order: { createdAt: 'DESC' },
      take: Number(limit) || 20,
    });
  }
}
