import { seedInitialData } from './seeds/initialData.js';
import { createSampleTickets } from './seeds/sampleTickets.js';

async function main() {
  try {
    await seedInitialData();
    await createSampleTickets();
    console.log('🎉 Base de dados populada com sucesso!');
    process.exit(0);
  } catch (error) {
    console.error('💥 Erro fatal:', error);
    process.exit(1);
  }
}

main();