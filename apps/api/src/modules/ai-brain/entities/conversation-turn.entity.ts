import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '@common/base.entity';

/**
 * Short-term conversation memory: one row per message exchanged within a
 * single AI session (Conversation Memory requirement). `sessionId` is a
 * loose reference to ai-engine's ConversationSession (not a hard FK across
 * module boundaries, consistent with that entity's own `sourceId` pattern)
 * so ai-brain has no compile-time dependency on the ai-engine module.
 */
@Entity('conversation_turns')
@Index(['tenantId', 'sessionId'])
export class ConversationTurn extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId: string;

  @Column({ type: 'varchar', length: 10 })
  role: 'user' | 'assistant';

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'varchar', length: 10, default: 'en' })
  language: string;
}
