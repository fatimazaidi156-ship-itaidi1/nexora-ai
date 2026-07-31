import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConversationTurn } from './entities/conversation-turn.entity';

const MAX_TURNS_IN_CONTEXT = 20; // rolling window fed to the LLM per request

/**
 * Short-term (session-scoped) Conversation Memory. Records every turn and
 * returns a bounded, ordered window suitable for direct use as an LLM
 * `messages` array — keeps token usage predictable on long-running calls.
 */
@Injectable()
export class ConversationMemoryService {
  constructor(
    @InjectRepository(ConversationTurn)
    private readonly turnsRepository: Repository<ConversationTurn>,
  ) {}

  async recordTurn(
    tenantId: string,
    sessionId: string,
    role: 'user' | 'assistant',
    content: string,
    language = 'en',
  ): Promise<void> {
    if (!content) return;
    await this.turnsRepository.save(
      this.turnsRepository.create({ tenantId, sessionId, role, content, language }),
    );
  }

  async getContextWindow(sessionId: string): Promise<Array<{ role: 'user' | 'assistant'; content: string }>> {
    const turns = await this.turnsRepository.find({
      where: { sessionId },
      order: { createdAt: 'DESC' },
      take: MAX_TURNS_IN_CONTEXT,
    });
    return turns.reverse().map((t) => ({ role: t.role, content: t.content }));
  }

  async getFullTranscript(sessionId: string): Promise<string> {
    const turns = await this.turnsRepository.find({ where: { sessionId }, order: { createdAt: 'ASC' } });
    return turns.map((t) => `${t.role === 'user' ? 'Caller' : 'AI'}: ${t.content}`).join('\n');
  }
}
