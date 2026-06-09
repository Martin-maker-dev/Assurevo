import { IsIn, IsString } from 'class-validator';

export class UpdateRoleDto {
  @IsString()
  targetUserId: string;

  @IsIn(['manager', 'mandataire', 'prospecteur'])
  newRole: 'manager' | 'mandataire' | 'prospecteur';

  @IsString()
  cabinetId: string;
}
