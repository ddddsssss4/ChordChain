import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const songs = await prisma.song.findMany({
    include: { owner: true }
  });
  console.log(JSON.stringify(songs, null, 2));
}
main();
