import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class Module5Billing1700000300000 implements MigrationInterface {
  name = 'Module5Billing1700000300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "subscriptions_plan_enum" AS ENUM ('starter','growth','scale')`);
    await queryRunner.query(`CREATE TYPE "subscriptions_status_enum" AS ENUM ('trialing','active','past_due','canceled','incomplete')`);

    await queryRunner.createTable(
      new Table({
        name: 'subscriptions',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
          { name: 'tenant_id', type: 'uuid' },
          { name: 'stripe_customer_id', type: 'varchar', length: '255', isNullable: true },
          { name: 'stripe_subscription_id', type: 'varchar', length: '255', isNullable: true },
          { name: 'plan', type: 'subscriptions_plan_enum', default: `'starter'` },
          { name: 'status', type: 'subscriptions_status_enum', default: `'trialing'` },
          { name: 'current_period_end', type: 'timestamptz', isNullable: true },
          { name: 'cancel_at_period_end', type: 'boolean', default: false },
          { name: 'trial_ends_at', type: 'timestamptz', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
          { name: 'deleted_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'subscriptions',
      new TableForeignKey({
        columnNames: ['tenant_id'],
        referencedTableName: 'tenants',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        name: 'FK_subscriptions_tenant',
      }),
    );

    await queryRunner.createIndex(
      'subscriptions',
      new TableIndex({ name: 'IDX_subscriptions_tenant', columnNames: ['tenant_id'], isUnique: true }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('subscriptions', true);
    await queryRunner.query(`DROP TYPE IF EXISTS "subscriptions_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "subscriptions_plan_enum"`);
  }
}
