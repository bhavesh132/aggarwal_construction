'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const requestLogger = require('./middleware/requestLogger');
const { global_limiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const authenticate = require('./middleware/auth');

// Domain routers
const authRouter = require('./domains/auth/auth.router');
const usersRouter = require('./domains/users/users.router');
const companyRouter = require('./domains/company/company.router');
const auditRouter = require('./domains/audit/audit.router');
const tendersRouter = require('./domains/tenders/tenders.router');
const tenderDocsRouter = require('./domains/tender-docs/tender-docs.router');
const vendorsRouter = require('./domains/vendors/vendors.router');
const workOrdersRouter = require('./domains/work-orders/work-orders.router');
const billsRouter = require('./domains/bills/bills.router');
const invoicesRouter = require('./domains/invoices/invoices.router');
const notesRouter = require('./domains/notes/notes.router');
const employeesRouter = require('./domains/employees/employees.router');
const labourersRouter = require('./domains/labourers/labourers.router');
const attendanceRouter = require('./domains/attendance/attendance.router');
const insightsRouter = require('./domains/insights/insights.router');
const stockRouter = require('./domains/stock/stock.router');
const hardwareRouter = require('./domains/hardware/hardware.router');
const filesRouter = require('./domains/files/files.router');

const app = express();

// ── Security & parsing ────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: env.cors.origins,
  credentials: true,               // allow cookies
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

// ── Logging & rate limiting ───────────────────────────────────
app.use(requestLogger);
app.use(global_limiter);

// ── Health check (no auth) ────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ── Auth routes (no JWT required) ────────────────────────────
app.use('/api/v1/auth', authRouter);

// ── Protected routes ──────────────────────────────────────────
app.use('/api/v1', authenticate);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/company', companyRouter);
app.use('/api/v1/audit', auditRouter);
app.use('/api/v1/tenders', tendersRouter);
app.use('/api/v1/tenders/:tenderId/documents', tenderDocsRouter);
app.use('/api/v1/vendors', vendorsRouter);
app.use('/api/v1/work-orders', workOrdersRouter);
app.use('/api/v1/bills', billsRouter);
app.use('/api/v1/invoices', invoicesRouter);
app.use('/api/v1/notes', notesRouter);
app.use('/api/v1/employees', employeesRouter);
app.use('/api/v1/labourers', labourersRouter);
app.use('/api/v1/attendance', attendanceRouter);
app.use('/api/v1/insights', insightsRouter);
app.use('/api/v1/stock', stockRouter);
app.use('/api/v1/hardware', hardwareRouter);
app.use('/api/v1/files', filesRouter);

// ── 404 handler ───────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, error: { message: 'Route not found' } });
});

// ── Central error handler ─────────────────────────────────────
app.use(errorHandler);

module.exports = app;
