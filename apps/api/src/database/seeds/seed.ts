/**
 * Seed script — creates the initial Nexora Super Admin account.
 * Run with: npm run seed
 *
 * Reads SEED_SUPER_ADMIN_EMAIL / SEED_SUPER_ADMIN_PASSWORD from .env
 * (see .env.example). Safe to re-run — it's idempotent (skips if the
 * super admin already exists).
 */
import * as dotenv from 'dotenv';
dotenv.config();

import * as bcrypt from 'bcrypt';
import { dataSourceOptions } from '../../config/typeorm.config';
import { DataSource } from 'typeorm';
import { User } from '../../modules/users/entities/user.entity';
import { Role } from '../../common/enums/role.enum';

async function seed() {
  const dataSource = new DataSource(dataSourceOptions);
  await dataSource.initialize();

  const userRepository = dataSource.getRepository(User);

  const email = process.env.SEED_SUPER_ADMIN_EMAIL || 'admin@nexora.ai';
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD || 'ChangeMe123!';
  const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '12', 10);

  const existing = await userRepository.findOne({ where: { email, tenantId: undefined } });

  if (existing) {
    console.log(`✅ Super Admin already exists (${email}). Skipping.`);
    await dataSource.destroy();
    return;
  }

  const passwordHash = await bcrypt.hash(password, saltRounds);

  const superAdmin = userRepository.create({
    tenantId: null,
    name: 'Nexora Super Admin',
    email,
    passwordHash,
    role: Role.SUPER_ADMIN,
    isActive: true,
  });

  await userRepository.save(superAdmin);

  console.log('✅ Super Admin created successfully:');
  console.log(`   Email:    ${email}`);
  console.log(`   Password: ${password} (change this immediately after first login)`);

  await dataSource.destroy();
}

seed().catch((err) => {
  console.error('❌ Seed script failed:', err);
  process.exit(1);
});
