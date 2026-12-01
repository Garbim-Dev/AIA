import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs'; // Troque para 'bcryptjs' se for o pacote instalado no seu Backend
import { PrismaService } from '../prisma/prisma.service';
import {
  decryptSecret,
  encryptSecret,
  maskApiKey,
} from '../common/crypto.util';
import {
  ChangeOwnPasswordDto,
  CreateUserDto,
  UpdateUserDto,
} from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private getEncryptionSecret(): string {
    return (
      this.config.get<string>('ENCRYPTION_KEY') ||
      this.config.get<string>('JWT_SECRET') ||
      'aia-msep-dev-encryption-key'
    );
  }

  private sanitizeUser(user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    active: boolean;
    geminiApiKeyEnc: string | null;
    createdAt: Date;
    updatedAt: Date;
    _count?: { learningSituations: number; createdUnits: number };
  }) {
    let maskedGeminiKey: string | null = null;
    if (user.geminiApiKeyEnc) {
      try {
        const plain = decryptSecret(
          user.geminiApiKeyEnc,
          this.getEncryptionSecret(),
        );
        maskedGeminiKey = maskApiKey(plain);
      } catch {
        maskedGeminiKey = 'Chave inválida (reconfigure)';
      }
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
      hasCustomGeminiKey: Boolean(user.geminiApiKeyEnc),
      maskedGeminiKey,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      _count: user._count,
    };
  }

  async findAll() {
    const users = await this.prisma.user.findMany({
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        geminiApiKeyEnc: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            learningSituations: true,
            createdUnits: true,
          },
        },
      },
    });
    return users.map((u) => this.sanitizeUser(u));
  }

  async create(dto: CreateUserDto, actorRole: Role) {
    if (actorRole !== Role.ADMIN && dto.role === Role.ADMIN) {
      throw new ForbiddenException(
        'Apenas administradores podem criar outros usuários ADMIN.',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Já existe um usuário com este e-mail.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email,
        passwordHash,
        role: dto.role,
        active: dto.active ?? true,
      },
    });

    return this.sanitizeUser(created);
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actor: { id: string; role: Role },
  ) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    if (actor.role !== Role.ADMIN) {
      if (target.role === Role.ADMIN || dto.role === Role.ADMIN) {
        throw new ForbiddenException(
          'Apenas administradores podem alterar ou promover contas ADMIN.',
        );
      }
    }

    if (id === actor.id && dto.active === false) {
      throw new BadRequestException(
        'Você não pode desativar a sua própria conta.',
      );
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.active !== undefined) data.active = dto.active;
    if (dto.newPassword) {
      data.passwordHash = await bcrypt.hash(dto.newPassword, 10);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data,
    });

    return this.sanitizeUser(updated);
  }

  async getMyGeminiKeyStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { geminiApiKeyEnc: true },
    });
    if (!user) throw new NotFoundException('Usuário não encontrado.');

    let maskedKey: string | null = null;
    if (user.geminiApiKeyEnc) {
      try {
        maskedKey = maskApiKey(
          decryptSecret(user.geminiApiKeyEnc, this.getEncryptionSecret()),
        );
      } catch {
        maskedKey = null;
      }
    }

    return {
      hasCustomKey: Boolean(user.geminiApiKeyEnc),
      maskedKey,
      requireUserKey:
        this.config.get<string>('REQUIRE_USER_GEMINI_KEY') === 'true',
      serverFallbackAvailable: Boolean(
        this.config.get<string>('GEMINI_API_KEY') &&
          this.config.get<string>('GEMINI_API_KEY') !== 'SUA_CHAVE_AQUI',
      ),
    };
  }

  async updateMyGeminiKey(userId: string, apiKey?: string | null) {
    const trimmed = apiKey?.trim() || '';

    if (!trimmed) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { geminiApiKeyEnc: null },
      });
      return this.getMyGeminiKeyStatus(userId);
    }

    if (trimmed.length < 25) {
      throw new BadRequestException(
        'A chave Gemini informada parece inválida (muito curta).',
      );
    }

    const encrypted = encryptSecret(trimmed, this.getEncryptionSecret());
    await this.prisma.user.update({
      where: { id: userId },
      data: { geminiApiKeyEnc: encrypted },
    });

    return this.getMyGeminiKeyStatus(userId);
  }

  async changeOwnPassword(userId: string, dto: ChangeOwnPasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuário não encontrado.');

    const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!matches) {
      throw new BadRequestException('Senha atual incorreta.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { updated: true };
  }

  /**
   * Uso interno (Backend): resolve a chave Gemini descriptografada do usuário, se cadastrada.
   */
  async getDecryptedGeminiKeyForUser(userId?: string): Promise<string | undefined> {
    if (!userId) return undefined;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { geminiApiKeyEnc: true },
    });
    if (!user?.geminiApiKeyEnc) return undefined;

    try {
      return decryptSecret(user.geminiApiKeyEnc, this.getEncryptionSecret());
    } catch {
      return undefined;
    }
  }
}