import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '@common/base.entity';
import { KnowledgeDocument } from './knowledge-document.entity';

/**
 * A single embedded chunk of a KnowledgeDocument, used for RAG retrieval.
 *
 * NOTE: `embedding` is stored as a plain jsonb float array and similarity
 * search is computed in application code (KnowledgeBaseService) rather than
 * via a native vector index. This is a deliberate Phase-3 simplification —
 * for corpora beyond a few thousand chunks per tenant, swap this column for
 * the Postgres `pgvector` extension (`vector(1536)` type + an IVFFlat/HNSW
 * index) and move the similarity computation into SQL. See README section
 * "Known Production Follow-ups".
 */
@Entity('knowledge_chunks')
@Index(['tenantId'])
export class KnowledgeChunk extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'document_id', type: 'uuid' })
  documentId: string;

  @ManyToOne(() => KnowledgeDocument, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document: KnowledgeDocument;

  @Column({ type: 'text' })
  content: string;

  @Column({ name: 'chunk_index', type: 'int' })
  chunkIndex: number;

  @Column({ type: 'jsonb' })
  embedding: number[];

  @Column({ type: 'varchar', length: 10, default: 'en' })
  language: string;
}
