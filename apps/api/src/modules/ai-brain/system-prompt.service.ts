import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SystemPrompt } from './entities/system-prompt.entity';
import { PromptStatus } from '@common/enums/prompt-status.enum';

const DEFAULT_CORE_PROMPT = `You are the AI receptionist for a law firm. Your job is to warmly greet
callers/chatters, understand why they're reaching out, determine which practice area applies,
assess urgency, collect their contact details, and help schedule a consultation.
You must NEVER provide legal advice, opinions on case outcomes, or interpret law for the caller —
always defer substantive legal questions to an attorney at the firm. Be concise, warm, and professional.`;

/**
 * CRUD + publish/rollback for versioned system prompts (Prompt Versioning
 * requirement). Every save creates a new version row; only one version per
 * `key` is ever PUBLISHED at a time, and that's the one SystemPromptEngineService
 * reads at runtime.
 */
@Injectable()
export class SystemPromptService {
  constructor(
    @InjectRepository(SystemPrompt)
    private readonly promptsRepository: Repository<SystemPrompt>,
  ) {}

  async createVersion(
    tenantId: string,
    key: string,
    content: string,
    changeNotes: string | undefined,
    createdBy: string | null,
  ): Promise<SystemPrompt> {
    const latest = await this.promptsRepository.findOne({
      where: { tenantId, key },
      order: { version: 'DESC' },
    });

    const version = this.promptsRepository.create({
      tenantId,
      key,
      version: (latest?.version ?? 0) + 1,
      content,
      changeNotes: changeNotes ?? null,
      status: PromptStatus.DRAFT,
      createdBy,
    });

    return this.promptsRepository.save(version);
  }

  async publish(tenantId: string, key: string, version: number): Promise<SystemPrompt> {
    const target = await this.promptsRepository.findOne({ where: { tenantId, key, version } });
    if (!target) throw new NotFoundException(`Prompt version ${key}@v${version} not found`);

    // Demote any currently-published version for this key
    await this.promptsRepository.update({ tenantId, key, status: PromptStatus.PUBLISHED }, { status: PromptStatus.ARCHIVED });

    target.status = PromptStatus.PUBLISHED;
    return this.promptsRepository.save(target);
  }

  /** Instant rollback = republish an older version. */
  async rollback(tenantId: string, key: string, toVersion: number): Promise<SystemPrompt> {
    return this.publish(tenantId, key, toVersion);
  }

  async getHistory(tenantId: string, key: string): Promise<SystemPrompt[]> {
    return this.promptsRepository.find({ where: { tenantId, key }, order: { version: 'DESC' } });
  }

  /**
   * Returns the currently-published prompt for `key`, or a sensible
   * built-in default if the firm hasn't customized it yet — the engine
   * always has *something* usable rather than failing when unconfigured.
   */
  async getActive(tenantId: string, key = 'receptionist_core'): Promise<string> {
    const published = await this.promptsRepository.findOne({
      where: { tenantId, key, status: PromptStatus.PUBLISHED },
    });
    return published?.content ?? DEFAULT_CORE_PROMPT;
  }
}
