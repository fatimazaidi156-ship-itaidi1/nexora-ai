import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PromptManagerService } from '../prompt-manager.service';
import { PromptTemplate } from '../entities/prompt-template.entity';

describe('PromptManagerService', () => {
  let service: PromptManagerService;
  const mockRepo = {
    create: jest.fn((x) => x),
    save: jest.fn((x) => Promise.resolve({ id: 'tpl-1', ...x })),
    findOne: jest.fn(),
    find: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [PromptManagerService, { provide: getRepositoryToken(PromptTemplate), useValue: mockRepo }],
    }).compile();
    service = module.get<PromptManagerService>(PromptManagerService);
  });

  it('extracts {{variables}} automatically when none are provided', async () => {
    mockRepo.findOne.mockResolvedValue(null);

    const result = await service.upsert('tenant-1', {
      name: 'greeting',
      template: 'Hi {{clientName}}, thanks for calling {{firmName}}!',
    });

    expect(result.variables).toEqual(['clientName', 'firmName']);
  });

  it('renders a template by substituting known values', () => {
    const template = {
      template: 'Hi {{clientName}}, welcome to {{firmName}}.',
    } as PromptTemplate;

    const rendered = service.render(template, { clientName: 'Sam', firmName: 'Smith & Associates' });

    expect(rendered).toBe('Hi Sam, welcome to Smith & Associates.');
  });

  it('leaves unresolvable placeholders intact rather than throwing', () => {
    const template = { template: 'Hi {{clientName}}, your case is {{caseId}}.' } as PromptTemplate;
    const rendered = service.render(template, { clientName: 'Sam' });
    expect(rendered).toBe('Hi Sam, your case is {{caseId}}.');
  });
});
