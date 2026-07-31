import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PromptTemplate } from './entities/prompt-template.entity';

export interface UpsertTemplateInput {
  name: string;
  template: string;
  variables?: string[];
  language?: string;
}

/**
 * Manages reusable, parameterized prompt fragments (Prompt Manager
 * requirement). SystemPromptEngineService composes these together with
 * the tenant's active SystemPrompt to build the final prompt sent to the
 * AI Router.
 */
@Injectable()
export class PromptManagerService {
  constructor(
    @InjectRepository(PromptTemplate)
    private readonly templatesRepository: Repository<PromptTemplate>,
  ) {}

  async upsert(tenantId: string, input: UpsertTemplateInput): Promise<PromptTemplate> {
    let template = await this.templatesRepository.findOne({
      where: { tenantId, name: input.name, language: input.language ?? 'en' },
    });

    if (!template) {
      template = this.templatesRepository.create({ tenantId });
    }

    template.name = input.name;
    template.template = input.template;
    template.variables = input.variables ?? this.extractVariables(input.template);
    template.language = input.language ?? 'en';
    template.isActive = true;

    return this.templatesRepository.save(template);
  }

  async findAll(tenantId: string): Promise<PromptTemplate[]> {
    return this.templatesRepository.find({ where: { tenantId, isActive: true } });
  }

  async findByName(tenantId: string, name: string, language = 'en'): Promise<PromptTemplate> {
    const template =
      (await this.templatesRepository.findOne({ where: { tenantId, name, language } })) ??
      (await this.templatesRepository.findOne({ where: { tenantId, name, language: 'en' } }));

    if (!template) throw new NotFoundException(`Prompt template "${name}" not found`);
    return template;
  }

  /** Substitutes {{variable}} placeholders with provided values. */
  render(template: PromptTemplate, values: Record<string, string>): string {
    return template.template.replace(/{{\s*(\w+)\s*}}/g, (_match, key) => values[key] ?? `{{${key}}}`);
  }

  private extractVariables(template: string): string[] {
    const matches = [...template.matchAll(/{{\s*(\w+)\s*}}/g)];
    return [...new Set(matches.map((m) => m[1]))];
  }
}
