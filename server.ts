import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleAnalyzeBrandAudit,
  handleAnnotateBrandAudit,
  handleExtractBrandBrain,
  handleHealth,
  handleQuickAuditAnalyze,
  handleQuickAuditConfig,
  handleQuickAuditVerify,
} from './api/_lib/brandHandlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Shared API routes (identical handlers used by Vercel Serverless Functions in /api/*)
  app.get('/api/health', (req: Request, res: Response) => handleHealth(req, res));
  app.post('/api/brand-brain/extract', (req: Request, res: Response) =>
    handleExtractBrandBrain(req, res)
  );
  app.post('/api/brand-audit/analyze', (req: Request, res: Response) =>
    handleAnalyzeBrandAudit(req, res)
  );
  app.post('/api/brand-audit/annotate', (req: Request, res: Response) =>
    handleAnnotateBrandAudit(req, res)
  );
  app.get('/api/quick-audit/config', (req: Request, res: Response) =>
    handleQuickAuditConfig(req, res)
  );
  app.post('/api/quick-audit/verify', (req: Request, res: Response) =>
    handleQuickAuditVerify(req, res)
  );
  app.post('/api/quick-audit/analyze', (req: Request, res: Response) =>
    handleQuickAuditAnalyze(req, res)
  );

  // Mount Vite middleware in development, or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // HMR is intentionally disabled in this preview environment; serve a lightweight
    // /@vite/client shim with full CSS updateStyle/removeStyle support and no WebSocket.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!queryToInject || url.startsWith('data:')) return url;
  return url.includes('?') ? url + '&' + queryToInject : url + '?' + queryToInject;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`obeecreatives server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
