import { IsEmail, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class CreateCommentDto {
  @ApiProperty()    @IsString() versionId: string
  @ApiProperty()    @IsString() @MinLength(2) authorName: string
  @ApiProperty()    @IsEmail()               authorEmail: string
  @ApiProperty()    @IsNumber() @Min(0)      timestampSeconds: number
  @ApiProperty()    @IsString() @MinLength(1) content: string
  @ApiPropertyOptional() @IsOptional() @IsString() parentCommentId?: string
}
