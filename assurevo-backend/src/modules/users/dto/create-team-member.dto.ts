import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';

export class CreateTeamMemberDto {
  @IsEmail()
  email: string;

  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsIn(['manager', 'mandataire', 'prospecteur'])
  role: 'manager' | 'mandataire' | 'prospecteur';

  @IsOptional()
  @IsString()
  teamId?: string;

  @IsString()
  cabinetId: string;

  @IsOptional()
  @IsString()
  redirectTo?: string;
}
