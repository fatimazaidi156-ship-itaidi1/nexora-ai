import { SetMetadata } from '@nestjs/common';
import { Role } from '@common/enums/role.enum';

export const ROLES_KEY = 'roles';

/**
 * Usage: @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
 * Attach above a controller method to restrict access by role.
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
