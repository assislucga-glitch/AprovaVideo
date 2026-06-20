import { plainToInstance } from 'class-transformer'
import { IsEnum, IsNumber, IsOptional, IsString, validateSync } from 'class-validator'

enum Environment {
  Development = 'development',
  Production  = 'production',
  Test        = 'test',
}

class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development

  @IsNumber()
  @IsOptional()
  API_PORT: number = 3001

  @IsString()
  DATABASE_URL: string

  @IsString()
  JWT_SECRET: string

  @IsString()
  JWT_REFRESH_SECRET: string

  @IsString()
  CORS_ORIGINS: string = 'http://localhost:3000'

  @IsString()
  @IsOptional()
  REDIS_URL: string = 'redis://localhost:6379'

  @IsString()
  @IsOptional()
  GOOGLE_CLIENT_ID: string

  @IsString()
  @IsOptional()
  GOOGLE_CLIENT_SECRET: string

  @IsString()
  @IsOptional()
  GOOGLE_CALLBACK_URL: string

  @IsString()
  @IsOptional()
  AWS_REGION: string = 'us-east-1'

  @IsString()
  @IsOptional()
  AWS_ACCESS_KEY_ID: string

  @IsString()
  @IsOptional()
  AWS_SECRET_ACCESS_KEY: string

  @IsString()
  @IsOptional()
  S3_BUCKET: string

  @IsString()
  @IsOptional()
  CLOUDFRONT_DOMAIN: string

  @IsString()
  @IsOptional()
  MEDIACONVERT_ENDPOINT: string

  @IsString()
  @IsOptional()
  MEDIACONVERT_ROLE_ARN: string

  @IsString()
  @IsOptional()
  SENDGRID_API_KEY: string

  @IsString()
  @IsOptional()
  SENDGRID_FROM_EMAIL: string = 'noreply@aprovavideo.com.br'

  @IsString()
  @IsOptional()
  APP_URL: string = 'http://localhost:3000'

  @IsString()
  @IsOptional()
  STRIPE_SECRET_KEY: string

  @IsString()
  @IsOptional()
  STRIPE_WEBHOOK_SECRET: string

  @IsString()
  @IsOptional()
  STRIPE_PRO_PRICE_ID: string

  @IsString()
  @IsOptional()
  STRIPE_AGENCY_PRICE_ID: string
}

export function validate(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  })
  const errors = validateSync(validated, { skipMissingProperties: false })
  if (errors.length > 0) {
    throw new Error(errors.toString())
  }
  return validated
}
