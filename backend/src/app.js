import './config/env.js';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { uploadDirectory } from './middleware/upload-image.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import authRoutes from './routes/auth.routes.js';
import catalogRoutes from './routes/catalog.routes.js';
import contentRoutes from './routes/content.routes.js';
import healthRoutes from './routes/health.routes.js';
import productImageRoutes from './routes/product-image.routes.js';
import transactionRoutes from './routes/transaction.routes.js';
import userRoutes from './routes/user.routes.js';

const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
const allowedOrigins = (process.env.CORS_ORIGINS ?? defaultOrigins.join(','))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOriginPatterns = (process.env.CORS_ORIGIN_REGEX ?? '')
  .split(',')
  .map((pattern) => pattern.trim())
  .filter(Boolean)
  .map((pattern) => new RegExp(pattern));

const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || allowedOriginPatterns.some((pattern) => pattern.test(origin))) {
      return callback(null, true);
    }
    const error = new Error('Origin is not allowed by CORS.');
    error.statusCode = 403;
    callback(error);
  },
  allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
}));
app.use(express.json({
  limit: '1mb',
  verify(request, _response, buffer) {
    request.rawBody = Buffer.from(buffer);
  },
}));
app.use('/uploads', express.static(uploadDirectory, { fallthrough: false, dotfiles: 'deny', index: false }));
app.use('/api', healthRoutes);
app.use('/api', contentRoutes);
app.use('/api/User', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api', catalogRoutes);
app.use('/api/product-images', productImageRoutes);
app.use('/api', transactionRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;