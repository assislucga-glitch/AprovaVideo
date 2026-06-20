import { IsBoolean, IsEmail, IsOptional, IsString, MinLength } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class CreateApprovalDto {
  @ApiProperty()    @IsString()  versionId:     string
  @ApiProperty()    @IsString()  @MinLength(2) approverName:  string
  @ApiProperty()    @IsEmail()                approverEmail: string
  @ApiPropertyOptional() @IsOptional() @IsString() approverRole?: string
  @ApiProperty()    @IsBoolean() consentGiven:  boolean
}
