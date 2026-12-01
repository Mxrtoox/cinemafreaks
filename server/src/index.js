import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createApp } from './app.js';
import { loadConfig, SEED_DIR } from './config.js';

// Variables already present in the environment win over the ones in the file.
const envFile = path.resolve(import.meta.dirname, '../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config = loadConfig();

// Runtime writes go to a working copy so that using the app never dirties the
// seed files in git. Delete the data directory (npm run reset-data) to start over.
mkdirSync(config.dataDir, { recursive: true });
for (const file of ['movies.json', 'users.json']) {
  const target = path.join(config.dataDir, file);
  if (!existsSync(target)) copyFileSync(path.join(SEED_DIR, file), target);
}
const app = await createApp(config);

const server = app.listen(config.port, () => {
  console.log(`Cinema Freaks API listening on http://localhost:${config.port}`);
  console.log(`  data directory: ${config.dataDir}`);
  console.log(`  CORS origin(s): ${config.corsOrigins.join(', ')}`);
});

server.on('error', (error) => {
  console.error(`Cannot start the server: ${error.message}`);
  process.exit(1);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  });
}
