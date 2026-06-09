import { IsOptional, IsString } from 'class-validator';

export class CreateUserWithRoleDto {
  @IsString()
  userId: string;

  profileData: {
    user_id: string;
    first_name: string;
    last_name: string;
    company_name?: string;
    phone?: string;
    avatar_url?: string;
  };

  @IsOptional()
  @IsString()
  role?: string;
}
