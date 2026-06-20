import {
  IsString, IsEmail, MinLength, IsOptional, IsBoolean, IsObject,
} from 'class-validator'

export class UpdateUserDto {
  @IsString()
  @MinLength(2)
  name: string

  @IsEmail()
  email: string
}

export class ChangePasswordDto {
  @IsString()
  currentPassword: string

  @IsString()
  @MinLength(8)
  newPassword: string
}

export class UpdateNotificationPrefsDto {
  @IsObject()
  preferences: Record<string, boolean>
}
