import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const defaultPassword = await bcrypt.hash('123456', 10);

  const users = [
    {
      name: 'Administrador AIA',
      email: 'admin@senai.local',
      role: Role.ADMIN,
    },
    {
      name: 'Coordenação Pedagógica',
      email: 'coordenador@senai.local',
      role: Role.COORDENADOR,
    },
    {
      name: 'Instrutor Técnico',
      email: 'instrutor@senai.local',
      role: Role.INSTRUTOR,
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        name: u.name,
        email: u.email,
        passwordHash: defaultPassword,
        role: u.role,
      },
    });
  }

  console.log('✅ Seed concluído no banco db_aia (senha padrão: 123456)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });