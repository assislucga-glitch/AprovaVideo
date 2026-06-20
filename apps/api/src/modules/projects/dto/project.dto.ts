import {
  IsString, IsEmail, IsOptional, IsISO8601,
  IsInt, Min, Max, MinLength,
} from 'class-validator'
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger'

export class CreateProjectDto {
  @ApiProperty()    @IsString() @MinLength(3) name: string
  @ApiProperty()    @IsString() @MinLength(2) clientName: string
  @ApiProperty()    @IsEmail()               clientEmail: string
  @ApiPropertyOptional() @IsOptional() @IsISO8601() deadline?: string
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(20) maxRevisions?: number
  @ApiPropertyOptional() @IsOptional() @IsString() linkPassword?: string
  @ApiPropertyOptional() @IsOptional() @IsISO8601() linkExpiresAt?: string
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string
}

export class ProjectQueryDto {
  @IsOptional() @IsString()  status?: string
  @IsOptional() @IsInt() @Min(1)  page?:  number
  @IsOptional() @IsInt() @Min(1) @Max(100) limit?: number
}
