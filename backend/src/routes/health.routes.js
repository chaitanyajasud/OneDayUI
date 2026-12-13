import { Router } from 'express';
import { getDatabasePool } from '../config/database.js';

const router = Router();

router.get('/health', (_request, response) => {
  response.json({
    success: true,
    message: 'API is healthy',
    data: { status: 'ok', database: 'not_checked' },
  });
});

router.get('/health/database', async (_request, response, next) => {
  try {
    const pool = await getDatabasePool();
    await pool.request().query('SELECT 1 AS [ok]');
    response.json({
      success: true,
      message: 'Database connection is healthy',
      data: { status: 'ok', database: 'connected' },
    });
  } catch (databaseError) {
    console.error('Database health check failed.', databaseError);
    const error = new Error('Database is unavailable or not configured.');
    error.statusCode = 503;
    next(error);
  }
});

export default router;