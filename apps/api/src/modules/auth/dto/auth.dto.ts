import { IsEmail, IsEnum, IsOptional, IsString, MinLength, Matches } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class LoginDto {
  @ApiProperty() @IsEmail() email: string
  @ApiProperty() @IsString() @MinLength(1) password: string
}

export class RegisterDto {
  @ApiProperty() @IsString() @MinLength(2) name: string
  @ApiProperty() @IsEmail() email: string
  @ApiProperty() @IsString() @MinLength(8)
  @Matches(/[A-Z]/, { message: 'Precisa de uma letra maiúscula' })
  @Matches(/[0-9]/, { message: 'Precisa de um número' })
  password: string

  @ApiPropertyOptional() @IsOptional() @IsString() persona?: string
  @ApiPropertyOptional() @IsOptional() @IsString() plan?: string
}

export class RefreshTokenDto {
  @ApiProperty() @IsString() refreshToken: string
}

export class ForgotPasswordDto {
  @ApiProperty() @IsEmail() email: string
}

export class ResetPasswordDto {
  @ApiProperty() @IsString() token: string
  @ApiProperty() @IsString() @MinLength(8) password: string
}
