import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';
import { KnowledgeSourceType } from '@common/enums/knowledge-source-type.enum';
import { KnowledgeSourceStatus } from '@common/enums/knowledge-source-status.enum';

/**
 * A single knowledge source (an uploaded PDF, a crawled web page, a
 * manually pasted text block, or an FAQ entry) that has been (or is being)
 * chunked + embedded into `knowledge_chunks` for RAG retrieval.
 */
@Entity('knowledge_documents')
@Index(['tenantId'])
export class KnowledgeDocument extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'enum', enum: KnowledgeSourceType })
  sourceType: KnowledgeSourceType;

  // Original file path (uploads) or source URL (crawls); null for manual text / FAQ
  @Column({ name: 'source_ref', type: 'varchar', length: 1000, nullable: true })
  sourceRef: string | null;

  @Column({ type: 'enum', enum: KnowledgeSourceStatus, default: KnowledgeSourceStatus.PENDING })
  status: KnowledgeSourceStatus;

  @Column({ name: 'chunk_count', type: 'int', default: 0 })
  chunkCount: number;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;
}
