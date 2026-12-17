// // import dotenv from 'dotenv';
// // import express from 'express';
// // import path from 'path';
// // import fs from 'fs';
// // import cors from 'cors';
// // import { fileURLToPath } from 'url';
// // import sendRes from './utils/sendRes.js';
// // import { isReactRoute } from './utils/clientRoutes.js';

// // import contactRoutes from './routes/contactRoutes.js';
// // import paymentRoutes from './routes/paymentRoutes.js';

// // dotenv.config();

// // const app = express();

// // const __filename = fileURLToPath(import.meta.url);
// // const __dirname = path.dirname(__filename);

// // app.use(express.json());
// // app.use(express.urlencoded({ extended: true }));

// // const allowedOrigins = process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : ['*'];

// // app.use(cors({
// //   origin: allowedOrigins,
// //   methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
// //   allowedHeaders: ['Content-Type', 'Authorization'],
// // }));

// // app.get('/health', (req, res) => {
// //   return sendRes(res, 200, true, 'Server is healthy', { status: 'ok', timestamp: new Date().toISOString() });
// // });

// // const baseApiPath = '/api/v1';
// // app.use(`${baseApiPath}/contact`, contactRoutes);
// // app.use(`${baseApiPath}/payment`, paymentRoutes);


// // const reactBuildPath = path.join(__dirname, 'react-app');
// // const reactIndexPath = path.join(reactBuildPath, 'index.html');

// // const hasReactBuild = fs.existsSync(reactBuildPath);
// // const hasReactIndex = fs.existsSync(reactIndexPath);

// // if (hasReactBuild) {
// //   app.use(express.static(reactBuildPath));
// // } else {
// //   console.warn(`React build folder not found: ${reactBuildPath}`);
// // }

// // app.get(/.*/, (req, res) => {
// //   if (!hasReactBuild || !hasReactIndex) {
// //     return sendRes(res, 404, false, 'React application build not found');
// //   }

// //   if (!isReactRoute(req.path)) {
// //     return res.status(404).sendFile(reactIndexPath);
// //   }

// //   return res.sendFile(reactIndexPath);
// // });

// // app.use((err, req, res, next) => {
// //   console.error(`Server Error: ${err?.message}`);

// //   if (res.headersSent) {
// //     return next(err);
// //   }

// //   return sendRes(res, 500, false, err?.message || 'Internal server error');
// // });

// // const PORT = process.env.PORT || 3000;

// // app.listen(PORT, () => {
// //   console.log(`Server is running on port ${PORT}`);
// //   console.log(`React build: ${hasReactBuild ? 'available' : 'missing'}`);
// // });



// import 'dotenv/config';

// import express from 'express';
// import path from 'path';
// import fs from 'fs';
// import cors from 'cors';
// import { fileURLToPath } from 'url';

// import sendRes from './utils/sendRes.js';
// import { isReactRoute } from './utils/clientRoutes.js';

// import contactRoutes from './routes/contactRoutes.js';
// import paymentRoutes from './routes/paymentRoutes.js';

// const app = express();

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// // Parse configured frontend origins and remove accidental spaces.
// const allowedOrigins = (process.env.CLIENT_URL || '')
//   .split(',')
//   .map((origin) => origin.trim())
//   .filter(Boolean);

// app.use(
//   cors({
//     origin(origin, callback) {
//       // Allow requests without an Origin header (e.g. server-to-server).
//       if (!origin) return callback(null, true);

//       // Only allow all origins when explicitly configured with "*".
//       if (allowedOrigins.includes('*')) return callback(null, true);

//       if (allowedOrigins.includes(origin)) return callback(null, true);

//       return callback(new Error(`CORS blocked for origin: ${origin}`));
//     },
//     methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
//     allowedHeaders: ['Content-Type', 'Authorization'],
//   })
// );

// app.use(express.json({ limit: '1mb' }));
// app.use(express.urlencoded({ extended: true }));

// app.get('/health', (req, res) => {
//   return sendRes(res, 200, true, 'Server is healthy', {
//     status: 'ok',
//     timestamp: new Date().toISOString(),
//   });
// });

// const baseApiPath = '/api/v1';

// app.use(`${baseApiPath}/contact`, contactRoutes);
// app.use(`${baseApiPath}/payment`, paymentRoutes);

// // Return JSON for unknown API routes instead of the React application.
// app.use('/api', (req, res) => {
//   return res.status(404).json({
//     success: false,
//     error: 'API route not found',
//     path: req.originalUrl,
//   });
// });

// // Serve React build if it exists.
// const reactBuildPath = path.join(__dirname, 'react-app');
// const reactIndexPath = path.join(reactBuildPath, 'index.html');

// const hasReactBuild =
//   fs.existsSync(reactBuildPath) && fs.existsSync(reactIndexPath);

// if (hasReactBuild) {
//   app.use(express.static(reactBuildPath));
// } else {
//   console.warn(`React build not found: ${reactBuildPath}`);
// }

// // React SPA fallback.
// app.get(/.*/, (req, res) => {
//   if (!hasReactBuild) {
//     return res.status(404).send('React application build not found');
//   }

//   if (!isReactRoute(req.path)) {
//     return res.status(404).sendFile(reactIndexPath);
//   }

//   return res.sendFile(reactIndexPath);
// });

// // Central error handler.
// app.use((err, req, res, next) => {
//   console.error('Server error:', err?.message || err);

//   if (res.headersSent) return next(err);

//   const isCorsError = err?.message?.startsWith('CORS blocked');

//   return res.status(isCorsError ? 403 : 500).json({
//     success: false,
//     error: isCorsError ? 'Origin not allowed' : 'Internal server error',
//   });
// });

// const PORT = Number(process.env.PORT) || 4001;

// app.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
//   console.log(`React build: ${hasReactBuild ? 'available' : 'missing'}`);
// });










import 'dotenv/config';

import express from 'express';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { fileURLToPath } from 'url';

import sendRes from './utils/sendRes.js';
import { isReactRoute } from './utils/clientRoutes.js';

import contactRoutes from './routes/contactRoutes.js';
import { router as paymentRoutes, webhooks as paymentWebhooks } from './routes/paymentRoutes.js';

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Set TRUST_PROXY=1 only when behind one reverse proxy (Render, Nginx, etc.),
// so rate limiting sees the real client IP.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);
app.disable('x-powered-by');

// Exact origins only. "*" is not accepted on a server that takes payments.
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// The first CLIENT_URL is used for PayPal return links and cancel-autopay links.
if (!/^https?:\/\//.test(allowedOrigins[0] || '')) {
  throw new Error('CLIENT_URL must start with your frontend URL, e.g. https://example.com');
}

// Payment webhooks come from Razorpay/PayPal servers and need the raw body,
// so they are mounted before CORS and before any body parser.
const baseApiPath = '/api/v1';
app.use(`${baseApiPath}/payment/webhooks`, paymentWebhooks);

app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header (server-to-server, health checks).
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Payment routes have their own rate limit and 10kb body limit,
// so they are mounted before the global parsers.
app.use(`${baseApiPath}/payment`, paymentRoutes);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/health', (req, res) => {
  return sendRes(res, 200, true, 'Server is healthy', {
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use(`${baseApiPath}/contact`, contactRoutes);

// Return JSON for unknown API routes instead of the React application.
app.use('/api', (req, res) => {
  return res.status(404).json({
    success: false,
    error: 'API route not found',
    path: req.originalUrl,
  });
});

// Serve React build if it exists.
const reactBuildPath = path.join(__dirname, 'react-app');
const reactIndexPath = path.join(reactBuildPath, 'index.html');
const hasReactBuild = fs.existsSync(reactIndexPath);

if (hasReactBuild) {
  app.use(express.static(reactBuildPath));
} else {
  console.warn(`React build not found: ${reactBuildPath}`);
}

// React SPA fallback.
app.get(/.*/, (req, res) => {
  if (!hasReactBuild) {
    return res.status(404).send('React application build not found');
  }

  return res.status(isReactRoute(req.path) ? 200 : 404).sendFile(reactIndexPath);
});

// Central error handler.
app.use((err, req, res, next) => {
  console.error('Server error:', err?.message || err);

  if (res.headersSent) return next(err);

  if (err?.message?.startsWith('CORS blocked')) {
    return res.status(403).json({ success: false, error: 'Origin not allowed' });
  }

  // Bad JSON (400) or an oversized body (413) is the client's error, not a 500.
  const status = err?.status >= 400 && err.status < 500 ? err.status : 500;

  return res.status(status).json({
    success: false,
    error: status === 500 ? 'Internal server error' : 'Invalid request',
  });
});

const PORT = Number(process.env.PORT) || 4001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`React build: ${hasReactBuild ? 'available' : 'missing'}`);
});