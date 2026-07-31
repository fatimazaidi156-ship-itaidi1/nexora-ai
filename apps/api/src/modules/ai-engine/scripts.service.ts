import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConversationScript } from './entities/conversation-script.entity';
import { CreateScriptDto } from './dto/create-script.dto';

@Injectable()
export class ScriptsService {
  constructor(
    @InjectRepository(ConversationScript)
    private readonly scriptsRepository: Repository<ConversationScript>,
  ) {}

  async create(tenantId: string, dto: CreateScriptDto): Promise<ConversationScript> {
    const script = this.scriptsRepository.create({
      tenantId,
      caseTypeId: dto.caseTypeId ?? null,
      scriptJson: dto.scriptJson,
      version: 1,
      isActive: true,
    });
    return this.scriptsRepository.save(script);
  }

  async findAll(tenantId: string): Promise<ConversationScript[]> {
    return this.scriptsRepository.find({ where: { tenantId, isActive: true } });
  }

  async findByCaseType(tenantId: string, caseTypeId: string): Promise<ConversationScript | null> {
    return this.scriptsRepository.findOne({ where: { tenantId, caseTypeId, isActive: true } });
  }

  async update(tenantId: string, id: string, dto: Partial<CreateScriptDto>): Promise<ConversationScript> {
    const script = await this.scriptsRepository.findOne({ where: { id, tenantId } });
    if (!script) throw new NotFoundException(`Script ${id} not found`);

    if (dto.scriptJson) script.scriptJson = dto.scriptJson;
    if (dto.caseTypeId !== undefined) script.caseTypeId = dto.caseTypeId;
    script.version += 1;

    return this.scriptsRepository.save(script);
  }
}
