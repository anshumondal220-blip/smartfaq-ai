import fs from 'node:fs';
import path from 'node:path';

/** Start every end-to-end run with a fresh, seeded end-to-end database. */
export default async function globalSetup(): Promise<void> {
  const dataDir = path.resolve(process.cwd(), 'server', 'data');
  if (!fs.existsSync(dataDir)) return;
  for (const name of fs.readdirSync(dataDir)) {
    if (name.startsWith('e2e-db.json')) {
      fs.rmSync(path.join(dataDir, name), { force: true });
    }
  }
}
