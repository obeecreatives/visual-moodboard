import {
  handleQuickAuditConfig,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/brandHandlers.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method tidak diizinkan. Gunakan GET.' });
    return;
  }
  await handleQuickAuditConfig(req, res);
}
