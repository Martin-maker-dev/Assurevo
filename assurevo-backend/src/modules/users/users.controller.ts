import { Body, Controller, Post, Req } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { UsersService } from './users.service';
import { CreateTeamMemberDto } from './dto/create-team-member.dto';
import { CreateUserWithRoleDto } from './dto/create-user-with-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post('create-team-member')
  createTeamMember(
    @CurrentUser() user: AuthUser,
    @Req() req: any,
    @Body() dto: CreateTeamMemberDto,
  ) {
    return this.usersService.createTeamMember(user.id, req.accessToken, dto);
  }

  @Post('create-with-role')
  createWithRole(@Body() dto: CreateUserWithRoleDto) {
    return this.usersService.createUserWithRole(dto);
  }

  @Post('update-role')
  updateRole(
    @CurrentUser() user: AuthUser,
    @Req() req: any,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.usersService.updateRole(user.id, req.accessToken, dto);
  }
}
