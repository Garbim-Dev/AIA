import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from './users.service';
import {
  ChangeOwnPasswordDto,
  CreateUserDto,
  UpdateGeminiKeyDto,
  UpdateUserDto,
} from './dto/users.dto';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  private getActor(req: any): { id: string; role: Role } {
    return {
      id: req.user?.id ?? req.user?.userId ?? req.user?.sub,
      role: req.user?.role,
    };
  }

  // Perfil do próprio usuário (qualquer docente logado)
  @Get('me/gemini-key')
  getMyGeminiKey(@Req() req: any) {
    return this.usersService.getMyGeminiKeyStatus(this.getActor(req).id);
  }

  @Patch('me/gemini-key')
  updateMyGeminiKey(@Req() req: any, @Body() dto: UpdateGeminiKeyDto) {
    return this.usersService.updateMyGeminiKey(
      this.getActor(req).id,
      dto.apiKey,
    );
  }

  @Patch('me/password')
  changeOwnPassword(@Req() req: any, @Body() dto: ChangeOwnPasswordDto) {
    return this.usersService.changeOwnPassword(this.getActor(req).id, dto);
  }

  // Gestão de Usuários (ADMIN e COORDENADOR)
  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.COORDENADOR)
  findAll() {
    return this.usersService.findAll();
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.COORDENADOR)
  create(@Req() req: any, @Body() dto: CreateUserDto) {
    return this.usersService.create(dto, this.getActor(req).role);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.COORDENADOR)
  update(@Param('id') id: string, @Req() req: any, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto, this.getActor(req));
  }
}