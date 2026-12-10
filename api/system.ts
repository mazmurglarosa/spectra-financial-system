import systemStatusHandler from './_handlers/system/status.js';
import systemDataHandler from './_handlers/system/data.js';
import systemSyncHandler from './_handlers/system/sync.js';
import systemHealthHandler from './_handlers/system/health.js';
import systemTaxSyncHandler from './_handlers/system/tax-sync.js';
import systemBrandingHandler from './_handlers/system/branding.js';
import { resolveSubpath, handleCorsAndSecurity } from './_lib/routerHelper.js';

interface RouteDefinition {
  methods: string[];
  handler: (req: any, res: any) => Promise<any> | any;
}

const SYSTEM_ROUTES: Record<string, RouteDefinition> = {
  'status': { methods: ['GET', 'OPTIONS'], handler: systemStatusHandler },
  'health': { methods: ['GET', 'OPTIONS'], handler: systemHealthHandler },
  'branding': { methods: ['GET', 'OPTIONS'], handler: systemBrandingHandler },
  'tax-sync': { methods: ['GET', 'POST', 'OPTIONS'], handler: systemTaxSyncHandler },
  'data': { methods: ['GET', 'OPTIONS'], handler: systemDataHandler },
  'sync': { methods: ['GET', 'POST', 'OPTIONS'], handler: systemSyncHandler }
};

export default async function handler(req: any, res: any) {
  const method = req.method?.toUpperCase();
  const subpath = resolveSubpath(req, '/api/system');
  const routeDef = SYSTEM_ROUTES[subpath];

  // 1. Path Allowlist Check — Unknown Path wajib 404
  if (!routeDef) {
    return res.status(404).json({
      success: false,
      error: `Endpoint system "${subpath}" tidak ditemukan.`
    });
  }

  // 2. Centralized CORS & Security Policy
  if (!handleCorsAndSecurity(req, res, routeDef.methods)) {
    return;
  }

  // 3. HTTP Method Allowlist Check — Method tidak diizinkan wajib 405
  if (!routeDef.methods.includes(method)) {
    res.setHeader('Allow', routeDef.methods.join(', '));
    return res.status(405).json({
      success: false,
      error: `Metode ${method} tidak diizinkan untuk endpoint system "${subpath}".`
    });
  }

  // 4. Dispatch ke Modular Handler
  return routeDef.handler(req, res);
}
