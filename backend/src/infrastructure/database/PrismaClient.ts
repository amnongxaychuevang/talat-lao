import { PrismaClient } from '@prisma/client';

let prisma: PrismaClient;

if (process.env.NODE_ENV === 'production') {
  prisma = new PrismaClient();
} else {
  // Reuse one client across ts-node-dev restarts.
  const g = global as any;
  if (!g.prisma) {
    g.prisma = new PrismaClient({ log: ['warn', 'error'] });
  }
  prisma = g.prisma;
}

export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>;

export default prisma;
