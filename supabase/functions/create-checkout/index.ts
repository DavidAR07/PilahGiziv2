// Supabase Edge Function: create-checkout
// Membuat transaksi langganan Premium untuk pengguna yang sedang login.
// Rahasia (SUPABASE_SERVICE_ROLE_KEY, MIDTRANS_SERVER_KEY / XENDIT_SECRET_KEY) hanya dibaca dari Deno.env.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { createProviderCheckout, getPaymentConfig } from '../_shared/payment-adapter.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PLANS: Record<string, { name: string; amount: number; durationDays: number }> = {
  premium_monthly: { name: 'PilahGizi Premium Bulanan (30 Hari)', amount: 29000, durationDays: 30 },
  premium_yearly: { name: 'PilahGizi Premium Tahunan (365 Hari)', amount: 249000, durationDays: 365 },
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return jsonResponse({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Metode tidak didukung.' } }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return jsonResponse({ error: { code: 'SERVER_NOT_CONFIGURED', message: 'Pembayaran belum bisa diproses. Konfigurasi server belum lengkap.' } }, 503);
  }

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Silakan masuk terlebih dahulu.' } }, 401);
  }

  // Verifikasi JWT pengguna lewat klien anon + header Authorization pengguna
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: authData, error: authErr } = await userClient.auth.getUser();
  if (authErr || !authData?.user) {
    return jsonResponse({ error: { code: 'INVALID_SESSION', message: 'Sesi login tidak valid. Silakan masuk ulang.' } }, 401);
  }

  let body: { planCode?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const planCode = String(body.planCode || 'premium_monthly');
  const plan = PLANS[planCode];
  if (!plan) {
    return jsonResponse({ error: { code: 'INVALID_PLAN', message: 'Paket yang dipilih tidak tersedia.' } }, 400);
  }

  const user = authData.user;
  const orderId = `PG-${Date.now()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const siteUrl = Deno.env.get('PUBLIC_SITE_URL') || 'http://localhost:8000/';
  const returnUrl = `${siteUrl.replace(/\/$/, '')}/#paket`;

  try {
    const checkout = await createProviderCheckout({
      orderId,
      amount: plan.amount,
      currency: 'IDR',
      planCode,
      planName: plan.name,
      userId: user.id,
      userEmail: user.email || '',
      returnUrl,
    });

    const adminClient = createClient(supabaseUrl, serviceKey);
    const nowIso = new Date().toISOString();
    const initialStatus = checkout.simulatedPaid ? 'paid' : 'pending';

    const { error: insErr } = await adminClient.from('subscriptions').insert({
      user_id: user.id,
      provider: checkout.provider,
      order_id: orderId,
      plan_code: planCode,
      status: initialStatus,
      amount: plan.amount,
      currency: 'IDR',
      duration_days: plan.durationDays,
      checkout_url: checkout.checkoutUrl,
      paid_at: checkout.simulatedPaid ? nowIso : null,
      raw_payload: checkout.raw,
    });
    if (insErr) {
      return jsonResponse({ error: { code: 'DB_INSERT_FAILED', message: 'Pembayaran belum bisa diproses saat ini.' } }, 500);
    }

    // Jika mode sandbox auto-approve aktif, langsung perpanjang tier pengguna
    if (checkout.simulatedPaid) {
      const { data: prof } = await adminClient.from('profiles').select('tier,tier_expires_at').eq('id', user.id).single();
      const baseTime = prof?.tier === 'premium' && prof?.tier_expires_at && new Date(prof.tier_expires_at).getTime() > Date.now()
        ? new Date(prof.tier_expires_at).getTime()
        : Date.now();
      const newExpiry = new Date(baseTime + plan.durationDays * 86400000).toISOString();
      await adminClient.from('profiles').update({ tier: 'premium', tier_expires_at: newExpiry }).eq('id', user.id);
    }

    return jsonResponse({
      orderId,
      provider: getPaymentConfig().provider,
      checkoutUrl: checkout.checkoutUrl,
      simulatedPaid: !!checkout.simulatedPaid,
    });
  } catch (err) {
    console.error('create-checkout error:', err);
    return jsonResponse({
      error: { code: 'PROVIDER_UNAVAILABLE', message: 'Pembayaran belum bisa diproses saat ini. Coba lagi beberapa saat lagi.' },
    }, 502);
  }
});
