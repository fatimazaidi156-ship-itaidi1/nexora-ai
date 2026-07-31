import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class InitSchema1700000000000 implements MigrationInterface {
  name = 'InitSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    // --- tenant_status enum ---
    await queryRunner.query(`
      CREATE TYPE "tenants_status_enum" AS ENUM ('active', 'trial', 'suspended', 'cancelled')
    `);

    // --- user_role enum ---
    await queryRunner.query(`
      CREATE TYPE "users_role_enum" AS ENUM ('super_admin', 'firm_admin', 'intake_staff', 'attorney')
    `);

    // --- tenants table ---
    await queryRunner.createTable(
      new Table({
        name: 'tenants',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            default: 'gen_random_uuid()',
          },
          { name: 'name', type: 'varchar', length: '255' },
          { name: 'subdomain', type: 'varchar', length: '100', isUnique: true },
          { name: 'plan_type', type: 'varchar', length: '50', default: `'starter'` },
          { name: 'timezone', type: 'varchar', length: '100', default: `'UTC'` },
          { name: 'business_hours', type: 'jsonb', isNullable: true },
          { name: 'logo_url', type: 'varchar', length: '255', isNullable: true },
          { name: 'contact_email', type: 'varchar', length: '255', isNullable: true },
          { name: 'contact_phone', type: 'varchar', length: '30', isNullable: true },
          {
            name: 'status',
            type: 'tenants_status_enum',
            default: `'trial'`,
          },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
          { name: 'deleted_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    );

    // --- users table ---
    await queryRunner.createTable(
      new Table({
        name: 'users',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            default: 'gen_random_uuid()',
          },
          { name: 'tenant_id', type: 'uuid', isNullable: true },
          { name: 'name', type: 'varchar', length: '150' },
          { name: 'email', type: 'varchar', length: '255' },
          { name: 'phone', type: 'varchar', length: '30', isNullable: true },
          { name: 'password_hash', type: 'varchar', length: '255' },
          {
            name: 'role',
            type: 'users_role_enum',
            default: `'intake_staff'`,
          },
          { name: 'is_active', type: 'boolean', default: true },
          { name: 'last_login_at', type: 'timestamptz', isNullable: true },
          { name: 'refresh_token_hash', type: 'varchar', length: '255', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
          { name: 'deleted_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    );

    // --- foreign key: users.tenant_id -> tenants.id ---
    await queryRunner.createForeignKey(
      'users',
      new TableForeignKey({
        columnNames: ['tenant_id'],
        referencedTableName: 'tenants',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        name: 'FK_users_tenant_id',
      }),
    );

    // --- unique composite index: (email, tenant_id) ---
    await queryRunner.createIndex(
      'users',
      new TableIndex({
        name: 'IDX_users_email_tenant_id',
        columnNames: ['email', 'tenant_id'],
        isUnique: true,
      }),
    );

    // --- helpful lookup indexes ---
    await queryRunner.createIndex(
      'tenants',
      new TableIndex({ name: 'IDX_tenants_subdomain', columnNames: ['subdomain'] }),
    );
    await queryRunner.createIndex(
      'users',
      new TableIndex({ name: 'IDX_users_tenant_id', columnNames: ['tenant_id'] }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('users', 'IDX_users_tenant_id');
    await queryRunner.dropIndex('tenants', 'IDX_tenants_subdomain');
    await queryRunner.dropIndex('users', 'IDX_users_email_tenant_id');
    await queryRunner.dropForeignKey('users', 'FK_users_tenant_id');
    await queryRunner.dropTable('users');
    await queryRunner.dropTable('tenants');
    await queryRunner.query(`DROP TYPE "users_role_enum"`);
    await queryRunner.query(`DROP TYPE "tenants_status_enum"`);
  }
}
