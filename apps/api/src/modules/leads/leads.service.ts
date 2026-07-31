import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lead } from './entities/lead.entity';
import { CaseType } from './entities/case-type.entity';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { QueryLeadsDto } from './dto/query-leads.dto';
import { CreateCaseTypeDto } from './dto/create-case-type.dto';
import { LeadStatus } from '@common/enums/lead-status.enum';
import { UrgencyLevel } from '@common/enums/urgency-level.enum';

@Injectable()
export class LeadsService {
  constructor(
    @InjectRepository(Lead)
    private readonly leadsRepository: Repository<Lead>,
    @InjectRepository(CaseType)
    private readonly caseTypesRepository: Repository<CaseType>,
  ) {}

  // ---------- Leads ----------

  async create(tenantId: string, dto: CreateLeadDto): Promise<Lead> {
    const lead = this.leadsRepository.create({
      tenantId,
      name: dto.name ?? null,
      phone: dto.phone ?? null,
      email: dto.email ?? null,
      caseTypeId: dto.caseTypeId ?? null,
      caseSummary: dto.caseSummary ?? null,
      jurisdiction: dto.jurisdiction ?? null,
      urgency: dto.urgency ?? UrgencyLevel.STANDARD,
      source: dto.source,
      metadata: dto.metadata ?? null,
      status: LeadStatus.NEW,
    });
    return this.leadsRepository.save(lead);
  }

  async findAll(tenantId: string, query: QueryLeadsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.leadsRepository
      .createQueryBuilder('lead')
      .leftJoinAndSelect('lead.caseType', 'caseType')
      .leftJoinAndSelect('lead.assignedAttorney', 'attorney')
      .where('lead.tenantId = :tenantId', { tenantId });

    if (query.status) qb.andWhere('lead.status = :status', { status: query.status });
    if (query.urgency) qb.andWhere('lead.urgency = :urgency', { urgency: query.urgency });
    if (query.search) {
      qb.andWhere(
        '(lead.name ILIKE :search OR lead.phone ILIKE :search OR lead.email ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    qb.orderBy('lead.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(tenantId: string, id: string): Promise<Lead> {
    const lead = await this.leadsRepository.findOne({
      where: { id, tenantId },
      relations: ['caseType', 'assignedAttorney'],
    });
    if (!lead) throw new NotFoundException(`Lead ${id} not found`);
    return lead;
  }

  async update(tenantId: string, id: string, dto: UpdateLeadDto): Promise<Lead> {
    const lead = await this.findById(tenantId, id);
    Object.assign(lead, dto);
    return this.leadsRepository.save(lead);
  }

  async markWon(tenantId: string, id: string): Promise<Lead> {
    return this.update(tenantId, id, { status: LeadStatus.WON });
  }

  async markLost(tenantId: string, id: string, reason?: string): Promise<Lead> {
    return this.update(tenantId, id, { status: LeadStatus.LOST, lostReason: reason });
  }

  async attachAiSummary(leadId: string, summary: string): Promise<void> {
    await this.leadsRepository.update(leadId, { aiSummary: summary });
  }

  async findDuplicateByPhone(tenantId: string, phone: string): Promise<Lead | null> {
    return this.leadsRepository.findOne({
      where: { tenantId, phone },
      order: { createdAt: 'DESC' },
    });
  }

  // ---------- Case Types ----------

  async createCaseType(tenantId: string, dto: CreateCaseTypeDto): Promise<CaseType> {
    const caseType = this.caseTypesRepository.create({ tenantId, ...dto });
    return this.caseTypesRepository.save(caseType);
  }

  async findAllCaseTypes(tenantId: string): Promise<CaseType[]> {
    return this.caseTypesRepository.find({ where: { tenantId, isActive: true } });
  }

  async findCaseTypeById(tenantId: string, id: string): Promise<CaseType> {
    const caseType = await this.caseTypesRepository.findOne({ where: { id, tenantId } });
    if (!caseType) throw new NotFoundException(`Case type ${id} not found`);
    return caseType;
  }

  /**
   * Lightweight keyword-based intent match, used as a fast pre-filter before
   * (or fallback for) the LLM-based classifier in the AI Conversation Engine.
   */
  async matchCaseTypeByKeywords(tenantId: string, utterance: string): Promise<CaseType | null> {
    const caseTypes = await this.findAllCaseTypes(tenantId);
    const lower = utterance.toLowerCase();

    for (const caseType of caseTypes) {
      const hit = (caseType.keywords ?? []).some((kw) => lower.includes(kw.toLowerCase()));
      if (hit) return caseType;
    }
    return null;
  }
}
