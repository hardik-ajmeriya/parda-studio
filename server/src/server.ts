import { env } from './config/env.js';
import { connectDb, disconnectDb } from './db/connect.js';
import { createApp } from './app.js';
import { startDbHeartbeat, startKeepAlive } from './lib/keepAlive.js';
import { startDemo } from './demo/demo.service.js';

async function main() {
  await connectDb(env.MONGO_URI, { dbName: env.MONGO_DB_NAME, maxPoolSize: env.MONGO_MAX_POOL });
  const server = createApp().listen(env.PORT, '0.0.0.0', () => console.log(`Parda Studio API on port ${env.PORT}`));
  const stopKeepAlive = startKeepAlive();
  const stopHeartbeat = startDbHeartbeat();
  await startDemo().catch((err) => console.error('Demo setup failed:', err.message));
  const shutdown = async () => {
    stopKeepAlive?.();
    stopHeartbeat?.();
    server.close();
    await disconnectDb();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Could not start the API:', err.message);
  process.exit(1);
});
