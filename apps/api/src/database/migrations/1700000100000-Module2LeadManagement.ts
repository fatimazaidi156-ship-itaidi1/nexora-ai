import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class Module2LeadManagement1700000100000 implements MigrationInterface {
  name = 'Module2LeadManagement1700000100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ---------- Enums ----------
    await queryRunner.query(`CREATE TYPE "leads_status_enum" AS ENUM ('new','qualifying','qualified','disqualified','booked','in_review','won','lost')`);
    await queryRunner.query(`CREATE TYPE "leads_urgency_enum" AS ENUM ('low','standard','high','emergency')`);
    await queryRunner.query(`CREATE TYPE "leads_source_enum" AS ENUM ('phone_call','web_chat','sms','manual','referral')`);
    await queryRunner.query(`CREATE TYPE "calls_direction_enum" AS ENUM ('inbound','outbound')`);
    await queryRunner.query(`CREATE TYPE "calls_outcome_enum" AS ENUM ('in_progress','qualified_lead','appointment_booked','not_qualified','voicemail','missed','transferred_to_human','abandoned')`);
    await queryRunner.query(`CREATE TYPE "chats_channel_enum" AS ENUM ('web_widget','sms')`);
    await queryRunner.query(`CREATE TYPE "chats_status_enum" AS ENUM ('active','ai_handling','escalated','human_handling','closed')`);
    await queryRunner.query(`CREATE TYPE "chat_messages_sender_enum" AS ENUM ('ai','client','staff','system')`);
    await queryRunner.query(`CREATE TYPE "appointments_status_enum" AS ENUM ('scheduled','confirmed','rescheduled','cancelled','completed','no_show')`);
    await queryRunner.query(`CREATE TYPE "integrations_provider_enum" AS ENUM ('google_calendar','clio','hubspot','generic_webhook','twilio','sendgrid')`);
    await queryRunner.query(`CREATE TYPE "integrations_status_enum" AS ENUM ('connected','disconnected','error','pending')`);
    await queryRunner.query(`CREATE TYPE "crm_sync_logs_status_enum" AS ENUM ('pending','success','failed','retrying')`);
    await queryRunner.query(`CREATE TYPE "notifications_type_enum" AS ENUM ('lead_captured','appointment_booked','appointment_reminder','urgent_lead','missed_call','daily_summary','crm_sync_failure')`);
    await queryRunner.query(`CREATE TYPE "notifications_channel_enum" AS ENUM ('email','sms','push','in_app')`);
    await queryRunner.query(`CREATE TYPE "notifications_status_enum" AS ENUM ('pending','sent','failed')`);

    // ---------- case_types ----------
    await queryRunner.createTable(new Table({
      name: 'case_types',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'name', type: 'varchar', length: '150' },
        { name: 'keywords', type: 'jsonb', default: `'[]'` },
        { name: 'default_duration_minutes', type: 'int', default: 30 },
        { name: 'is_active', type: 'boolean', default: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('case_types', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_case_types_tenant',
    }));

    // ---------- leads ----------
    await queryRunner.createTable(new Table({
      name: 'leads',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'name', type: 'varchar', length: '150', isNullable: true },
        { name: 'phone', type: 'varchar', length: '30', isNullable: true },
        { name: 'email', type: 'varchar', length: '255', isNullable: true },
        { name: 'case_type_id', type: 'uuid', isNullable: true },
        { name: 'case_summary', type: 'text', isNullable: true },
        { name: 'jurisdiction', type: 'varchar', length: '150', isNullable: true },
        { name: 'urgency', type: 'leads_urgency_enum', default: `'standard'` },
        { name: 'source', type: 'leads_source_enum' },
        { name: 'status', type: 'leads_status_enum', default: `'new'` },
        { name: 'assigned_attorney_id', type: 'uuid', isNullable: true },
        { name: 'ai_summary', type: 'text', isNullable: true },
        { name: 'metadata', type: 'jsonb', isNullable: true },
        { name: 'lost_reason', type: 'varchar', length: '255', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('leads', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_leads_tenant',
    }));
    await queryRunner.createForeignKey('leads', new TableForeignKey({
      columnNames: ['case_type_id'], referencedTableName: 'case_types', referencedColumnNames: ['id'], onDelete: 'SET NULL', name: 'FK_leads_case_type',
    }));
    await queryRunner.createForeignKey('leads', new TableForeignKey({
      columnNames: ['assigned_attorney_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL', name: 'FK_leads_attorney',
    }));
    await queryRunner.createIndex('leads', new TableIndex({ name: 'IDX_leads_tenant', columnNames: ['tenant_id'] }));
    await queryRunner.createIndex('leads', new TableIndex({ name: 'IDX_leads_tenant_status', columnNames: ['tenant_id', 'status'] }));

    // ---------- conversation_scripts ----------
    await queryRunner.createTable(new Table({
      name: 'conversation_scripts',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'case_type_id', type: 'uuid', isNullable: true },
        { name: 'script_json', type: 'jsonb' },
        { name: 'version', type: 'int', default: 1 },
        { name: 'is_active', type: 'boolean', default: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('conversation_scripts', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_scripts_tenant',
    }));
    await queryRunner.createForeignKey('conversation_scripts', new TableForeignKey({
      columnNames: ['case_type_id'], referencedTableName: 'case_types', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_scripts_case_type',
    }));

    // ---------- conversation_sessions ----------
    await queryRunner.createTable(new Table({
      name: 'conversation_sessions',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'channel', type: 'varchar', length: '10' },
        { name: 'source_id', type: 'uuid', isNullable: true },
        { name: 'stage', type: 'varchar', length: '30', default: `'greeting'` },
        { name: 'case_type_id', type: 'uuid', isNullable: true },
        { name: 'collected_data', type: 'jsonb', default: `'{}'` },
        { name: 'is_active', type: 'boolean', default: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('conversation_sessions', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_sessions_tenant',
    }));

    // ---------- calls ----------
    await queryRunner.createTable(new Table({
      name: 'calls',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'lead_id', type: 'uuid', isNullable: true },
        { name: 'provider_call_id', type: 'varchar', length: '100', isNullable: true },
        { name: 'direction', type: 'calls_direction_enum', default: `'inbound'` },
        { name: 'from_number', type: 'varchar', length: '30', isNullable: true },
        { name: 'to_number', type: 'varchar', length: '30', isNullable: true },
        { name: 'duration', type: 'int', default: 0 },
        { name: 'recording_url', type: 'varchar', length: '500', isNullable: true },
        { name: 'transcript', type: 'text', isNullable: true },
        { name: 'ai_summary', type: 'text', isNullable: true },
        { name: 'outcome', type: 'calls_outcome_enum', default: `'in_progress'` },
        { name: 'started_at', type: 'timestamptz', isNullable: true },
        { name: 'ended_at', type: 'timestamptz', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('calls', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_calls_tenant',
    }));
    await queryRunner.createForeignKey('calls', new TableForeignKey({
      columnNames: ['lead_id'], referencedTableName: 'leads', referencedColumnNames: ['id'], onDelete: 'SET NULL', name: 'FK_calls_lead',
    }));
    await queryRunner.createIndex('calls', new TableIndex({ name: 'IDX_calls_tenant', columnNames: ['tenant_id'] }));
    await queryRunner.createIndex('calls', new TableIndex({ name: 'IDX_calls_provider_call_id', columnNames: ['provider_call_id'] }));

    // ---------- chats ----------
    await queryRunner.createTable(new Table({
      name: 'chats',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'lead_id', type: 'uuid', isNullable: true },
        { name: 'channel', type: 'chats_channel_enum', default: `'web_widget'` },
        { name: 'visitor_id', type: 'varchar', length: '100', isNullable: true },
        { name: 'status', type: 'chats_status_enum', default: `'ai_handling'` },
        { name: 'assigned_staff_id', type: 'uuid', isNullable: true },
        { name: 'closed_at', type: 'timestamptz', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('chats', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_chats_tenant',
    }));
    await queryRunner.createForeignKey('chats', new TableForeignKey({
      columnNames: ['lead_id'], referencedTableName: 'leads', referencedColumnNames: ['id'], onDelete: 'SET NULL', name: 'FK_chats_lead',
    }));
    await queryRunner.createForeignKey('chats', new TableForeignKey({
      columnNames: ['assigned_staff_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL', name: 'FK_chats_staff',
    }));
    await queryRunner.createIndex('chats', new TableIndex({ name: 'IDX_chats_tenant', columnNames: ['tenant_id'] }));

    // ---------- chat_messages ----------
    await queryRunner.createTable(new Table({
      name: 'chat_messages',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'chat_id', type: 'uuid' },
        { name: 'sender', type: 'chat_messages_sender_enum' },
        { name: 'content', type: 'text' },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('chat_messages', new TableForeignKey({
      columnNames: ['chat_id'], referencedTableName: 'chats', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_chat_messages_chat',
    }));
    await queryRunner.createIndex('chat_messages', new TableIndex({ name: 'IDX_chat_messages_chat', columnNames: ['chat_id'] }));

    // ---------- appointments ----------
    await queryRunner.createTable(new Table({
      name: 'appointments',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'lead_id', type: 'uuid' },
        { name: 'attorney_id', type: 'uuid', isNullable: true },
        { name: 'calendar_event_id', type: 'varchar', length: '255', isNullable: true },
        { name: 'start_time', type: 'timestamptz' },
        { name: 'end_time', type: 'timestamptz' },
        { name: 'status', type: 'appointments_status_enum', default: `'scheduled'` },
        { name: 'notes', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('appointments', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_appointments_tenant',
    }));
    await queryRunner.createForeignKey('appointments', new TableForeignKey({
      columnNames: ['lead_id'], referencedTableName: 'leads', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_appointments_lead',
    }));
    await queryRunner.createForeignKey('appointments', new TableForeignKey({
      columnNames: ['attorney_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL', name: 'FK_appointments_attorney',
    }));
    await queryRunner.createIndex('appointments', new TableIndex({ name: 'IDX_appointments_tenant', columnNames: ['tenant_id'] }));

    // ---------- integrations ----------
    await queryRunner.createTable(new Table({
      name: 'integrations',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'provider', type: 'integrations_provider_enum' },
        { name: 'credentials_encrypted', type: 'jsonb', isNullable: true },
        { name: 'status', type: 'integrations_status_enum', default: `'pending'` },
        { name: 'last_synced_at', type: 'timestamptz', isNullable: true },
        { name: 'last_error', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('integrations', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_integrations_tenant',
    }));
    await queryRunner.createIndex('integrations', new TableIndex({ name: 'IDX_integrations_tenant_provider', columnNames: ['tenant_id', 'provider'], isUnique: true }));

    // ---------- crm_sync_logs ----------
    await queryRunner.createTable(new Table({
      name: 'crm_sync_logs',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'lead_id', type: 'uuid' },
        { name: 'crm_provider', type: 'integrations_provider_enum' },
        { name: 'sync_status', type: 'crm_sync_logs_status_enum', default: `'pending'` },
        { name: 'payload', type: 'jsonb', isNullable: true },
        { name: 'error_message', type: 'text', isNullable: true },
        { name: 'attempt_count', type: 'int', default: 0 },
        { name: 'synced_at', type: 'timestamptz', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('crm_sync_logs', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_crm_sync_logs_tenant',
    }));
    await queryRunner.createForeignKey('crm_sync_logs', new TableForeignKey({
      columnNames: ['lead_id'], referencedTableName: 'leads', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_crm_sync_logs_lead',
    }));
    await queryRunner.createIndex('crm_sync_logs', new TableIndex({ name: 'IDX_crm_sync_logs_tenant', columnNames: ['tenant_id'] }));

    // ---------- notifications ----------
    await queryRunner.createTable(new Table({
      name: 'notifications',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'user_id', type: 'uuid', isNullable: true },
        { name: 'recipient_contact', type: 'varchar', length: '255', isNullable: true },
        { name: 'type', type: 'notifications_type_enum' },
        { name: 'channel', type: 'notifications_channel_enum' },
        { name: 'subject', type: 'varchar', length: '255', isNullable: true },
        { name: 'message', type: 'text' },
        { name: 'status', type: 'notifications_status_enum', default: `'pending'` },
        { name: 'sent_at', type: 'timestamptz', isNullable: true },
        { name: 'error_message', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('notifications', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_notifications_tenant',
    }));
    await queryRunner.createForeignKey('notifications', new TableForeignKey({
      columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL', name: 'FK_notifications_user',
    }));
    await queryRunner.createIndex('notifications', new TableIndex({ name: 'IDX_notifications_tenant', columnNames: ['tenant_id'] }));

    // ---------- audit_logs ----------
    await queryRunner.createTable(new Table({
      name: 'audit_logs',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid', isNullable: true },
        { name: 'actor_id', type: 'uuid', isNullable: true },
        { name: 'actor_role', type: 'varchar', length: '50', isNullable: true },
        { name: 'action', type: 'varchar', length: '100' },
        { name: 'entity', type: 'varchar', length: '100', isNullable: true },
        { name: 'entity_id', type: 'uuid', isNullable: true },
        { name: 'ip_address', type: 'varchar', length: '45', isNullable: true },
        { name: 'metadata', type: 'jsonb', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createIndex('audit_logs', new TableIndex({ name: 'IDX_audit_logs_tenant_created', columnNames: ['tenant_id', 'created_at'] }));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('audit_logs', true);
    await queryRunner.dropTable('notifications', true);
    await queryRunner.dropTable('crm_sync_logs', true);
    await queryRunner.dropTable('integrations', true);
    await queryRunner.dropTable('appointments', true);
    await queryRunner.dropTable('chat_messages', true);
    await queryRunner.dropTable('chats', true);
    await queryRunner.dropTable('calls', true);
    await queryRunner.dropTable('conversation_sessions', true);
    await queryRunner.dropTable('conversation_scripts', true);
    await queryRunner.dropTable('leads', true);
    await queryRunner.dropTable('case_types', true);

    const enums = [
      'notifications_status_enum', 'notifications_channel_enum', 'notifications_type_enum',
      'crm_sync_logs_status_enum', 'integrations_status_enum', 'integrations_provider_enum',
      'appointments_status_enum', 'chat_messages_sender_enum', 'chats_status_enum',
      'chats_channel_enum', 'calls_outcome_enum', 'calls_direction_enum',
      'leads_source_enum', 'leads_urgency_enum', 'leads_status_enum',
    ];
    for (const e of enums) {
      await queryRunner.query(`DROP TYPE IF EXISTS "${e}"`);
    }
  }
}
