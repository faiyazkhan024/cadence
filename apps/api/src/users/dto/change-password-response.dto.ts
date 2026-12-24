import type { ChangePasswordResponse } from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';

export class ChangePasswordResponseDto implements ChangePasswordResponse {
  @ApiProperty({ example: true })
  passwordUpdated!: boolean;
}
