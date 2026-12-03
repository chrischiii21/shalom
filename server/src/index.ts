import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app';
import { loadConfig } from './config';

async function main() {
  const config = loadConfig();
  await mongoose.connect(config.MONGODB_URI);
  await mongoose.syncIndexes();
  console.log(`Connected to MongoDB`);

  const app = createApp(config);
  const server = app.listen(config.PORT, () => {
    console.log(`Setflow API listening on http://localhost:${config.PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
