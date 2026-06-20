import { IsInt, IsString, Min, IsOptional } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class InitUploadDto {
  @ApiProperty() @IsString() projectId:     string
  @ApiProperty() @IsString() filename:      string
  @ApiProperty() @IsInt() @Min(1) fileSizeBytes: number
  @ApiProperty() @IsString() mimeType:      string
  @ApiPropertyOptional() @IsOptional() @IsString() fileHash?: string
}
