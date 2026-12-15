import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { fileURLToPath } from 'url';
import sendRes from './utils/sendRes.js';
import { isReactRoute } from './utils/clientRoutes.js';

import contactRoutes from './routes/contactRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';

dotenv.config();

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const allowedOrigins = process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : ['*'];

app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.get('/health', (req, res) => {
  return sendRes(res, 200, true, 'Server is healthy', { status: 'ok', timestamp: new Date().toISOString() });
});

const baseApiPath = '/api/v1';
app.use(`${baseApiPath}/contact`, contactRoutes);
app.use(`${baseApiPath}/payment`, paymentRoutes);


const reactBuildPath = path.join(__dirname, 'react-app');
const reactIndexPath = path.join(reactBuildPath, 'index.html');

const hasReactBuild = fs.existsSync(reactBuildPath);
const hasReactIndex = fs.existsSync(reactIndexPath);

if (hasReactBuild) {
  app.use(express.static(reactBuildPath));
} else {
  console.warn(`React build folder not found: ${reactBuildPath}`);
}

app.get(/.*/, (req, res) => {
  if (!hasReactBuild || !hasReactIndex) {
    return sendRes(res, 404, false, 'React application build not found');
  }

  if (!isReactRoute(req.path)) {
    return res.status(404).sendFile(reactIndexPath);
  }

  return res.sendFile(reactIndexPath);
});

app.use((err, req, res, next) => {
  console.error(`Server Error: ${err?.message}`);

  if (res.headersSent) {
    return next(err);
  }

  return sendRes(res, 500, false, err?.message || 'Internal server error');
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`React build: ${hasReactBuild ? 'available' : 'missing'}`);
});
