import { getServerApp } from '../server.ts';

export default async function handler(req: any, res: any) {
  try {
    const rawUrl: string = typeof req.url === 'string' ? req.url : '/';
    if (rawUrl.includes('__api_path=')) {
      const parsed = new URL(rawUrl, 'http://localhost');
      const apiPath = parsed.searchParams.get('__api_path') || '';
      parsed.searchParams.delete('__api_path');
      const remainingSearch = parsed.searchParams.toString();
      const normalizedPath = apiPath.replace(/^\/+/, '');
      req.url = `/api/${normalizedPath}${remainingSearch ? `?${remainingSearch}` : ''}`;
    }

    const app = await getServerApp();
    return app(req, res);
  } catch (err: any) {
    console.error('Vercel API handler error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: err?.message || 'Internal Server Error',
      });
    }
  }
}
