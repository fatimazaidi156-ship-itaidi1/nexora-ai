import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { Tenant } from '@modules/tenants/entities/tenant.entity';

/**
 * A firm-curated FAQ entry (FAQ Training requirement). Stored both as a
 * structured Q&A pair (for exact-match fast lookup) and embedded into
 * knowledge_chunks (for semantic RAG retrieval) via FaqTrainingService.
 */
@Entity('faqs')
@Index(['tenantId'])
export class Faq extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ type: 'text' })
  question: string;

  @Column({ type: 'text' })
  answer: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  category: string | null;

  @Column({ name: 'knowledge_document_id', type: 'uuid', nullable: true })
  knowledgeDocumentId: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
