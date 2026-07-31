import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { StripeService } from '../stripe.service';
import { Subscription } from '../entities/subscription.entity';
import { TenantsService } from '@modules/tenants/tenants.service';
import { BillingPlan } from '@common/enums/billing-plan.enum';
import { BillingStatus } from '@common/enums/billing-status.enum';

describe('StripeService', () => {
  let service: StripeService;
  const mockRepo = {
    findOne: jest.fn(),
    create: jest.fn((x) => x),
    save: jest.fn((x) => Promise.resolve({ id: 'sub-1', ...x })),
  };
  const mockTenantsService = { findById: jest.fn() };
  const mockConfigService = { get: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StripeService,
        { provide: getRepositoryToken(Subscription), useValue: mockRepo },
        { provide: TenantsService, useValue: mockTenantsService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();
    service = module.get<StripeService>(StripeService);
  });

  it('reports not configured when STRIPE_SECRET_KEY is missing', () => {
    mockConfigService.get.mockReturnValue(undefined);
    expect(service.isConfigured).toBe(false);
  });

  it('creates a new trialing subscription record if none exists yet', async () => {
    mockRepo.findOne.mockResolvedValue(null);

    const sub = await service.getOrCreateSubscriptionRecord('tenant-1');

    expect(sub.plan).toBe(BillingPlan.STARTER);
    expect(sub.status).toBe(BillingStatus.TRIALING);
    expect(mockRepo.save).toHaveBeenCalled();
  });

  it('returns the existing subscription record without creating a duplicate', async () => {
    const existing = { id: 'sub-1', tenantId: 'tenant-1', plan: BillingPlan.GROWTH, status: BillingStatus.ACTIVE };
    mockRepo.findOne.mockResolvedValue(existing);

    const sub = await service.getOrCreateSubscriptionRecord('tenant-1');

    expect(sub).toBe(existing);
    expect(mockRepo.save).not.toHaveBeenCalled();
  });

  it('throws a clear error when creating a checkout session without Stripe configured', async () => {
    mockConfigService.get.mockReturnValue(undefined);
    await expect(
      service.createCheckoutSession('tenant-1', BillingPlan.STARTER, 'https://x.com/ok', 'https://x.com/cancel'),
    ).rejects.toThrow('Stripe is not configured');
  });
});
