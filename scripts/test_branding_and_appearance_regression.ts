import assert from 'node:assert/strict';
import {
  mapDbCompanySettingsToCompanySettings,
  mapCompanySettingsToDb
} from '../api/_lib/accountingMapper.js';
import brandingHandler from '../api/_handlers/system/branding.js';
import systemRouter from '../api/system.js';
import { setMockSupabaseClient } from '../api/_lib/supabaseServer.js';

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: any = null;
  const res = {
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = v;
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: any) {
      body = payload;
      return this;
    },
    end() {
      return this;
    },
    get _status() {
      return statusCode;
    },
    get _body() {
      return body;
    },
    get _headers() {
      return headers;
    }
  };
  return res;
}

async function run() {
  // 1. Verify accountingMapper preserves ALL Web Appearance columns in DB <-> frontend round-trip
  const dbRow = {
    id: 'primary',
    company_name: 'PT Nirwana Bhumi Energi',
    business_type: 'Jasa Kontraktor & Energi',
    fiscal_period: 'November 2026',
    fiscal_year: 2026,
    currency: 'IDR',
    tax_rate_percent: 11,
    address: 'Jalan Kebenaran No. 88',
    phone: '0812-0000-0000',
    email: 'finance@nirwanabhumi.co.id',
    director_name: 'Bima Satriyo Hartanto',
    accountant_name: 'Mazmur Gusti Agung L',
    login_bg_image: 'https://example.com/rain.jpg',
    login_quote: 'Custom Executive Quote',
    login_subtitle: 'Custom Login Subtitle',
    login_overlay_darkness: 'medium',
    login_bg_pos_x: '42',
    login_bg_pos_y: '68',
    login_bg_zoom: '115',
    booting_bg_image: 'https://example.com/booting-rain.jpg',
    booting_overlay_darkness: 'light',
    booting_bg_pos_x: '10',
    booting_bg_pos_y: '35',
    booting_bg_zoom: '105',
    login_logo_url: './assets/NBE_white.png',
    login_logo_height: 52
  };

  const mapped = mapDbCompanySettingsToCompanySettings(dbRow);
  assert.equal(mapped.loginBgImage, 'https://example.com/rain.jpg');
  assert.equal(mapped.loginQuote, 'Custom Executive Quote');
  assert.equal(mapped.loginSubtitle, 'Custom Login Subtitle');
  assert.equal(mapped.loginOverlayDarkness, 'medium');
  assert.equal(mapped.loginBgPosX, 42);
  assert.equal(mapped.loginBgPosY, 68);
  assert.equal(mapped.loginBgZoom, 115);
  assert.equal(mapped.bootingBgImage, 'https://example.com/booting-rain.jpg');
  assert.equal(mapped.bootingOverlayDarkness, 'light');
  assert.equal(mapped.bootingBgPosX, 10);
  assert.equal(mapped.bootingBgPosY, 35);
  assert.equal(mapped.bootingBgZoom, 105);
  assert.equal(mapped.loginLogoUrl, './assets/NBE_white.png');
  assert.equal(mapped.loginLogoHeight, 52);

  const roundTripDb = mapCompanySettingsToDb(mapped);
  assert.equal(roundTripDb.login_bg_image, 'https://example.com/rain.jpg');
  assert.equal(roundTripDb.booting_bg_image, 'https://example.com/booting-rain.jpg');
  assert.equal(roundTripDb.login_bg_pos_x, '42');
  assert.equal(roundTripDb.login_bg_zoom, '115');
  assert.equal(roundTripDb.login_logo_height, 52);

  // Partial non-appearance payload MUST NOT blank out appearance fields
  const partialDb = mapCompanySettingsToDb({
    companyName: 'PT Nirwana Bhumi Energi',
    fiscalYear: 2026
  });
  assert.equal('login_bg_image' in partialDb, false);
  assert.equal('booting_bg_image' in partialDb, false);

  // 2. Verify GET /api/system/branding exposes ONLY public branding fields & rejects non-GET
  setMockSupabaseClient({
    from(table: string) {
      assert.equal(table, 'company_settings');
      return {
        select(cols: string) {
          assert.equal(cols.includes('email'), false);
          assert.equal(cols.includes('address'), false);
          return {
            eq() {
              return {
                async maybeSingle() {
                  return { data: dbRow, error: null };
                }
              };
            }
          };
        }
      };
    }
  });

  const reqGet = {
    method: 'GET',
    url: '/api/system/branding',
    headers: { 'x-forwarded-for': '127.0.0.1' },
    query: {}
  };
  const resGet = createMockRes();
  await brandingHandler(reqGet, resGet);
  assert.equal(resGet._status, 200);
  assert.equal(resGet._body.success, true);
  assert.equal(resGet._body.branding.loginBgImage, 'https://example.com/rain.jpg');
  assert.equal(resGet._body.branding.bootingBgImage, 'https://example.com/booting-rain.jpg');
  assert.equal(resGet._body.branding.loginBgPosX, 42);
  assert.equal(resGet._body.branding.email, undefined);
  assert.equal(resGet._body.branding.address, undefined);

  const reqPost = {
    method: 'POST',
    url: '/api/system/branding',
    headers: { host: 'localhost:3000', origin: 'http://localhost:3000' },
    query: {}
  };
  const resPost = createMockRes();
  await systemRouter(reqPost, resPost);
  assert.equal(resPost._status, 405);

  // 3. Verify training & multimedia files NEVER mutate company_settings or login appearance
  const fs = await import('node:fs');
  const path = await import('node:path');
  const trainingFiles = [
    'src/context/TrainingContext.tsx',
    'src/components/training/BhumiVideoPlayerModal.tsx',
    'src/components/training/BhumiFloatingGuide.tsx',
    'src/services/bhumiVoiceService.ts',
    'src/data/videoEpisodes.ts'
  ];
  for (const rel of trainingFiles) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.equal(/loginBgImage|bootingBgImage|company_settings|updateSettings/.test(src), false, `${rel} must never touch main appearance settings`);
  }

  console.log('ALL BRANDING & APPEARANCE REGRESSION CHECKS PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
