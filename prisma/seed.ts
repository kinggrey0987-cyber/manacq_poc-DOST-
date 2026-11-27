import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Mirror seed execution from seed.js
async function run() {
  const seed = require('./seed.js');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
