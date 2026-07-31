import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';

@UseGuards(RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * Firm Admins create staff/attorney accounts under their own tenant.
   * Super Admins may create users for any tenant by passing tenantId explicitly.
   */
  @Post()
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async create(@Body() dto: CreateUserDto, @CurrentUser() currentUser: AuthenticatedUser) {
    if (currentUser.role === Role.FIRM_ADMIN) {
      dto.tenantId = currentUser.tenantId ?? undefined;
    }
    return this.usersService.create(dto);
  }

  @Get('me')
  async me(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.usersService.findById(currentUser.userId);
  }

  @Get('firm/:tenantId')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async findAllByTenant(
    @Param('tenantId') tenantId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    if (currentUser.role === Role.FIRM_ADMIN && currentUser.tenantId !== tenantId) {
      throw new ForbiddenException('Cannot access another firm’s users');
    }
    return this.usersService.findAllByTenant(tenantId);
  }

  @Patch(':id')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Patch(':id/deactivate')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async deactivate(@Param('id') id: string) {
    return this.usersService.deactivate(id);
  }
}
