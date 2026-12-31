import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return res.status(200).json({
    ok: true,
    status: 'ok',
    service: 'briefready-api',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    modelConfigured: Boolean(process.env.GEMINI_MODEL?.trim()),
  });
}
