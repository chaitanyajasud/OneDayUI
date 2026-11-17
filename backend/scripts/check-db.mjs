import { getDatabasePool } from '../src/config/database.js';

try {
  const pool = await getDatabasePool();
  console.log('DB_OK', !!pool);
  await pool.close();
} catch (error) {
  console.error('DB_ERROR');
  console.error(error && error.message);
  console.error(error && error.stack);
  process.exit(1);
}
