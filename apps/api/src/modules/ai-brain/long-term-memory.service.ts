import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LongTermMemory } from './entities/long-term-memory.entity';

/**
 * Long-term (cross-session) memory keyed by a normalized contact identifier
 * (phone or email). Lets the AI recognize a returning caller — e.g. "Welcome
 * back — last time we spoke about your car accident case" — without
 * re-asking questions already answered in a previous conversation.
 */
@Injectable()
export class LongTermMemoryService {
  constructor(
    @InjectRepository(LongTermMemory)
    private readonly memoryRepository: Repository<LongTermMemory>,
  ) {}

  async remember(
    tenantId: string,
    contactKey: string,
    fact: string,
    value: string,
    sourceSessionId?: string,
  ): Promise<LongTermMemory> {
    const normalizedKey = this.normalize(contactKey);

    let memory = await this.memoryRepository.findOne({
      where: { tenantId, contactKey: normalizedKey, fact },
    });

    if (!memory) {
      memory = this.memoryRepository.create({ tenantId, contactKey: normalizedKey, fact });
    }

    memory.value = value;
    memory.sourceSessionId = sourceSessionId ?? null;

    return this.memoryRepository.save(memory);
  }

  async recall(tenantId: string, contactKey: string): Promise<LongTermMemory[]> {
    return this.memoryRepository.find({
      where: { tenantId, contactKey: this.normalize(contactKey) },
      order: { updatedAt: 'DESC' },
    });
  }

  /** Renders known facts as a short bullet list for injection into the system prompt. */
  async recallAsContext(tenantId: string, contactKey: string): Promise<string | null> {
    const facts = await this.recall(tenantId, contactKey);
    if (facts.length === 0) return null;
    return facts.map((f) => `- ${f.fact.replace(/_/g, ' ')}: ${f.value}`).join('\n');
  }

  private normalize(contactKey: string): string {
    return contactKey.trim().toLowerCase().replace(/[^\w@.]/g, '');
  }
}
