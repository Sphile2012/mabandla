import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { rateLimiter } from './middleware/rateLimiter.js';
import { logger } from './utils/logger.js';
import authRoutes from './routes/auth.routes.js';
import profileRoutes from './routes/profile.routes.js';
import documentRoutes from './routes/document.routes.js';
import jobRoutes from './routes/job.routes.js';
import applicationRoutes from './routes/application.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import aiRoutes from './routes/ai.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import cvRoutes from './routes/cv.routes.js';
import adminRoutes from './routes/admin.routes.js';
import employerRoutes from './routes/employer.routes.js';

dotenv.config();

const app = express();
const allowedOrigins = new Set([process.env.FRONTEND_URL || 'http://localhost:5173']);
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.add('http://127.0.0.1:5173');
}

app.use(helmet());
app.use(cors({
  origin: [...allowedOrigins],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(requestLogger);
app.use('/api/', rateLimiter);

app.get('/health', (_req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV
  });
});

app.get('/ready', async (_req, res) => {
  if (!isSupabaseConfigured) {
    return res.status(503).json({ status: 'not_ready', database: 'not_configured' });
  }

  try {
    const { error } = await supabase.from('users').select('id, role, is_active', { head: true }).limit(1);
    if (error) {
      logger.error('Database readiness check failed', { error: error.message });
      return res.status(503).json({ status: 'not_ready', database: 'unavailable_or_schema_pending' });
    }
    return res.json({ status: 'ready', database: 'connected' });
  } catch (error) {
    logger.error('Database readiness check failed', {
      error: error instanceof Error ? error.message : String(error)
    });
    return res.status(503).json({ status: 'not_ready', database: 'unavailable' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/cv', cvRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/employer', employerRoutes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found'
  });
});

app.use(errorHandler);

export default app;
