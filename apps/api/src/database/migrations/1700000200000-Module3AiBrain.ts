import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class Module3AiBrain1700000200000 implements MigrationInterface {
  name = 'Module3AiBrain1700000200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "system_prompts_status_enum" AS ENUM ('draft','published','archived')`);
    await queryRunner.query(`CREATE TYPE "knowledge_documents_source_type_enum" AS ENUM ('file_upload','website_crawl','faq','manual_text')`);
    await queryRunner.query(`CREATE TYPE "knowledge_documents_status_enum" AS ENUM ('pending','processing','ready','failed')`);
    await queryRunner.query(`CREATE TYPE "handoff_requests_reason_enum" AS ENUM ('client_requested','urgency_detected','guardrail_triggered','ai_low_confidence','out_of_scope','repeated_failure')`);
    await queryRunner.query(`CREATE TYPE "handoff_requests_status_enum" AS ENUM ('pending','acknowledged','resolved')`);
    await queryRunner.query(`CREATE TYPE "guardrail_violations_type_enum" AS ENUM ('legal_advice_request','pii_leak_risk','jailbreak_attempt','off_topic','prohibited_content','hallucination_risk')`);
    await queryRunner.query(`CREATE TYPE "guardrail_violations_action_enum" AS ENUM ('allowed','modified','blocked','escalated')`);
    await queryRunner.query(`CREATE TYPE "ai_usage_logs_provider_enum" AS ENUM ('claude','openai')`);

    // ---------- system_prompts ----------
    await queryRunner.createTable(new Table({
      name: 'system_prompts',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'key', type: 'varchar', length: '100' },
        { name: 'version', type: 'int' },
        { name: 'content', type: 'text' },
        { name: 'change_notes', type: 'text', isNullable: true },
        { name: 'status', type: 'system_prompts_status_enum', default: `'draft'` },
        { name: 'created_by', type: 'uuid', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('system_prompts', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_system_prompts_tenant',
    }));
    await queryRunner.createIndex('system_prompts', new TableIndex({ name: 'IDX_system_prompts_tenant', columnNames: ['tenant_id'] }));
    await queryRunner.createIndex('system_prompts', new TableIndex({ name: 'IDX_system_prompts_key_version', columnNames: ['tenant_id', 'key', 'version'], isUnique: true }));

    // ---------- prompt_templates ----------
    await queryRunner.createTable(new Table({
      name: 'prompt_templates',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'name', type: 'varchar', length: '100' },
        { name: 'template', type: 'text' },
        { name: 'variables', type: 'jsonb', default: `'[]'` },
        { name: 'language', type: 'varchar', length: '10', default: `'en'` },
        { name: 'is_active', type: 'boolean', default: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('prompt_templates', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_prompt_templates_tenant',
    }));
    await queryRunner.createIndex('prompt_templates', new TableIndex({ name: 'IDX_prompt_templates_tenant', columnNames: ['tenant_id'] }));

    // ---------- long_term_memories ----------
    await queryRunner.createTable(new Table({
      name: 'long_term_memories',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'contact_key', type: 'varchar', length: '255' },
        { name: 'fact', type: 'varchar', length: '100' },
        { name: 'value', type: 'text' },
        { name: 'source_session_id', type: 'uuid', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('long_term_memories', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_long_term_memories_tenant',
    }));
    await queryRunner.createIndex('long_term_memories', new TableIndex({ name: 'IDX_long_term_memories_contact', columnNames: ['tenant_id', 'contact_key'] }));

    // ---------- conversation_turns ----------
    await queryRunner.createTable(new Table({
      name: 'conversation_turns',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'session_id', type: 'uuid' },
        { name: 'role', type: 'varchar', length: '10' },
        { name: 'content', type: 'text' },
        { name: 'language', type: 'varchar', length: '10', default: `'en'` },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createIndex('conversation_turns', new TableIndex({ name: 'IDX_conversation_turns_session', columnNames: ['tenant_id', 'session_id'] }));

    // ---------- knowledge_documents ----------
    await queryRunner.createTable(new Table({
      name: 'knowledge_documents',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'title', type: 'varchar', length: '255' },
        { name: 'source_type', type: 'knowledge_documents_source_type_enum' },
        { name: 'source_ref', type: 'varchar', length: '1000', isNullable: true },
        { name: 'status', type: 'knowledge_documents_status_enum', default: `'pending'` },
        { name: 'chunk_count', type: 'int', default: 0 },
        { name: 'error_message', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('knowledge_documents', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_knowledge_documents_tenant',
    }));
    await queryRunner.createIndex('knowledge_documents', new TableIndex({ name: 'IDX_knowledge_documents_tenant', columnNames: ['tenant_id'] }));

    // ---------- knowledge_chunks ----------
    await queryRunner.createTable(new Table({
      name: 'knowledge_chunks',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'document_id', type: 'uuid' },
        { name: 'content', type: 'text' },
        { name: 'chunk_index', type: 'int' },
        { name: 'embedding', type: 'jsonb' },
        { name: 'language', type: 'varchar', length: '10', default: `'en'` },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('knowledge_chunks', new TableForeignKey({
      columnNames: ['document_id'], referencedTableName: 'knowledge_documents', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_knowledge_chunks_document',
    }));
    await queryRunner.createIndex('knowledge_chunks', new TableIndex({ name: 'IDX_knowledge_chunks_tenant', columnNames: ['tenant_id'] }));

    // ---------- faqs ----------
    await queryRunner.createTable(new Table({
      name: 'faqs',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'question', type: 'text' },
        { name: 'answer', type: 'text' },
        { name: 'category', type: 'varchar', length: '100', isNullable: true },
        { name: 'knowledge_document_id', type: 'uuid', isNullable: true },
        { name: 'is_active', type: 'boolean', default: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('faqs', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_faqs_tenant',
    }));
    await queryRunner.createIndex('faqs', new TableIndex({ name: 'IDX_faqs_tenant', columnNames: ['tenant_id'] }));

    // ---------- handoff_requests ----------
    await queryRunner.createTable(new Table({
      name: 'handoff_requests',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'session_id', type: 'uuid', isNullable: true },
        { name: 'chat_id', type: 'uuid', isNullable: true },
        { name: 'call_id', type: 'uuid', isNullable: true },
        { name: 'reason', type: 'handoff_requests_reason_enum' },
        { name: 'context', type: 'text', isNullable: true },
        { name: 'status', type: 'handoff_requests_status_enum', default: `'pending'` },
        { name: 'acknowledged_by', type: 'uuid', isNullable: true },
        { name: 'acknowledged_at', type: 'timestamptz', isNullable: true },
        { name: 'resolved_at', type: 'timestamptz', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('handoff_requests', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_handoff_requests_tenant',
    }));
    await queryRunner.createForeignKey('handoff_requests', new TableForeignKey({
      columnNames: ['acknowledged_by'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL', name: 'FK_handoff_requests_ack_user',
    }));
    await queryRunner.createIndex('handoff_requests', new TableIndex({ name: 'IDX_handoff_requests_tenant_status', columnNames: ['tenant_id', 'status'] }));

    // ---------- guardrail_violations ----------
    await queryRunner.createTable(new Table({
      name: 'guardrail_violations',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'session_id', type: 'uuid', isNullable: true },
        { name: 'type', type: 'guardrail_violations_type_enum' },
        { name: 'action', type: 'guardrail_violations_action_enum' },
        { name: 'triggering_text', type: 'text', isNullable: true },
        { name: 'details', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('guardrail_violations', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_guardrail_violations_tenant',
    }));
    await queryRunner.createIndex('guardrail_violations', new TableIndex({ name: 'IDX_guardrail_violations_tenant', columnNames: ['tenant_id'] }));

    // ---------- ai_usage_logs ----------
    await queryRunner.createTable(new Table({
      name: 'ai_usage_logs',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'tenant_id', type: 'uuid' },
        { name: 'session_id', type: 'uuid', isNullable: true },
        { name: 'provider', type: 'ai_usage_logs_provider_enum' },
        { name: 'model', type: 'varchar', length: '100' },
        { name: 'task_type', type: 'varchar', length: '50' },
        { name: 'latency_ms', type: 'int', isNullable: true },
        { name: 'input_tokens', type: 'int', isNullable: true },
        { name: 'output_tokens', type: 'int', isNullable: true },
        { name: 'success', type: 'boolean', default: true },
        { name: 'error_message', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
      ],
    }), true);
    await queryRunner.createForeignKey('ai_usage_logs', new TableForeignKey({
      columnNames: ['tenant_id'], referencedTableName: 'tenants', referencedColumnNames: ['id'], onDelete: 'CASCADE', name: 'FK_ai_usage_logs_tenant',
    }));
    await queryRunner.createIndex('ai_usage_logs', new TableIndex({ name: 'IDX_ai_usage_logs_tenant_created', columnNames: ['tenant_id', 'created_at'] }));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('ai_usage_logs', true);
    await queryRunner.dropTable('guardrail_violations', true);
    await queryRunner.dropTable('handoff_requests', true);
    await queryRunner.dropTable('faqs', true);
    await queryRunner.dropTable('knowledge_chunks', true);
    await queryRunner.dropTable('knowledge_documents', true);
    await queryRunner.dropTable('conversation_turns', true);
    await queryRunner.dropTable('long_term_memories', true);
    await queryRunner.dropTable('prompt_templates', true);
    await queryRunner.dropTable('system_prompts', true);

    const enums = [
      'ai_usage_logs_provider_enum', 'guardrail_violations_action_enum', 'guardrail_violations_type_enum',
      'handoff_requests_status_enum', 'handoff_requests_reason_enum', 'knowledge_documents_status_enum',
      'knowledge_documents_source_type_enum', 'system_prompts_status_enum',
    ];
    for (const e of enums) {
      await queryRunner.query(`DROP TYPE IF EXISTS "${e}"`);
    }
  }
}
