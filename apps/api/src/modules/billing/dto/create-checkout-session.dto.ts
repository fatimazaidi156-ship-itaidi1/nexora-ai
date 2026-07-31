import { IsIn, IsNotEmpty, IsUrl } from 'class-validator';

export class CreateCheckoutSessionDto {
  @IsIn(['starter', 'growth', 'scale'])
  plan: 'starter' | 'growth' | 'scale';

  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  successUrl: string;

  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  cancelUrl: string;
}
