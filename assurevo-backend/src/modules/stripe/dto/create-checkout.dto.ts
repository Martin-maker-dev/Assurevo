import { IsEmail, IsString } from 'class-validator';

export class CreateCheckoutDto {
  @IsString()
  userId: string;

  @IsEmail()
  email: string;
}
