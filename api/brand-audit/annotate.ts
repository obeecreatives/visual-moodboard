import {
  handleAnnotateBrandAudit,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/brandHandlers.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method tidak diizinkan. Gunakan POST.' });
    return;
  }
  await handleAnnotateBrandAudit(req, res);
}
