import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DOWNLOADS_DIR = path.resolve(ROOT_DIR, 'downloads');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

function resolveSafeDownloadFile(fileName: 'akram-whatsapp.apk' | 'apk-info.json'): string | null {
  const resolved = path.resolve(DOWNLOADS_DIR, fileName);
  if (!resolved.startsWith(DOWNLOADS_DIR + path.sep)) {
    return null;
  }
  return fs.existsSync(resolved) ? resolved : null;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // APK metadata endpoint
  app.get('/api/apk/info', (_req, res) => {
    const apkPath = resolveSafeDownloadFile('akram-whatsapp.apk');
    const infoPath = resolveSafeDownloadFile('apk-info.json');

    if (!apkPath) {
      res.status(404).json({
        available: false,
        message: 'حزمة التثبيت غير متوفرة حالياً على السيرفر.',
      });
      return;
    }

    try {
      const stat = fs.statSync(apkPath);
      let metadata: Record<string, unknown> = {};
      if (infoPath) {
        metadata = JSON.parse(fs.readFileSync(infoPath, 'utf-8'));
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        available: true,
        downloadUrl: '/api/download/apk',
        fileName: 'akram-whatsapp.apk',
        sizeBytes: stat.size,
        sizeMB: (stat.size / (1024 * 1024)).toFixed(2),
        ...metadata,
      });
    } catch {
      res.status(500).json({
        available: false,
        message: 'تعذر قراءة بيانات حزمة التثبيت.',
      });
    }
  });

  // Real APK file download endpoint
  app.get('/api/download/apk', (req, res) => {
    const apkPath = resolveSafeDownloadFile('akram-whatsapp.apk');
    if (!apkPath) {
      res.status(404).json({ error: 'APK file not found' });
      return;
    }

    const stat = fs.statSync(apkPath);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="akram-whatsapp.apk"');
    res.setHeader('Content-Length', stat.size.toString());
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache');

    if (req.method === 'HEAD') {
      res.status(200).end();
      return;
    }

    const stream = fs.createReadStream(apkPath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).end();
      }
    });
    stream.pipe(res);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Akram WhatsApp server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
