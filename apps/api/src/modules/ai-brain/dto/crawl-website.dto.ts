import { IsBoolean, IsInt, IsOptional, IsUrl, Max, Min } from 'class-validator';

export class CrawlWebsiteDto {
  @IsUrl({ require_protocol: true })
  url: string;

  @IsInt()
  @Min(1)
  @Max(50)
  @IsOptional()
  maxPages?: number;

  @IsBoolean()
  @IsOptional()
  sameDomainOnly?: boolean;
}
