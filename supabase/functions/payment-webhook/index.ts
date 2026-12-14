// Supabase Edge Function: payment-webhook
// Menerima notifikasi pembayaran dari penyedia pembayaran (Midtrans / Xendit / Sandbox),
// memverifikasi signature, menegakkan idempotensi berdasarkan `order_id`, dan memperbarui
// kolom `tier` & `tier_expires_at` pada `public.profiles` menggunakan `service_role`.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { verifyAndParseWebhook } from '../_shared/payment-adapter.ts';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: 'Server belum dikonfigurasi' }, 503);
  }

  const rawBody = await req.text();
  let event;
  try {
    event = await verifyAndParseWebhook(req, rawBody);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Signature tidak valid';
    const code = msg === 'INVALID_SIGNATURE' ? 401 : 400;
    return jsonResponse({ error: msg }, code);
  }

  const adminClient = createClient(supabaseUrl, serviceKey);

  // Cari transaksi berdasarkan order_id
  const { data: sub, error: findErr } = await adminClient
    .from('subscriptions')
    .select('id, user_id, order_id, status, amount, duration_days')
    .eq('order_id', event.orderId)
    .single();

  if (findErr || !sub) {
    return jsonResponse({ error: 'Order tidak ditemukan' }, 404);
  }

  // Idempotensi: jika order sudah berstatus 'paid', jangan perpanjang masa aktif dua kali!
  if (sub.status === 'paid') {
    return jsonResponse({ ok: true, idempotent: true, orderId: sub.orderId, status: 'paid' }, 200);
  }

  // Validasi nominal pembayaran agar tidak bisa dimanipulasi
  if (event.status === 'paid' && event.grossAmount > 0 && event.grossAmount < sub.amount) {
    await adminClient
      .from('subscriptions')
      .update({ status: 'failed', raw_payload: event.raw })
      .eq('id', sub.id);
    return jsonResponse({ error: 'Nominal pembayaran kurang dari tagihan' }, 400);
  }

  const nowIso = new Date().toISOString();
  const { error: updSubErr } = await adminClient
    .from('subscriptions')
    .update({
      status: event.status,
      paid_at: event.status === 'paid' ? nowIso : null,
      raw_payload: event.raw,
    })
    .eq('id', sub.id)
    .neq('status', 'paid'); // Guard atomik tambahan terhadap race condition webhook ganda

  if (updSubErr) {
    return jsonResponse({ error: 'Gagal memperbarui status langganan' }, 500);
  }

  if (event.status === 'paid') {
    const { data: prof } = await adminClient
      .from('profiles')
      .select('tier, tier_expires_at')
      .eq('id', sub.user_id)
      .single();

    // Jika masih Premium aktif, perpanjang dari tanggal kedaluwarsa yang ada; jika tidak, mulai dari sekarang.
    const currentExp = prof?.tier === 'premium' && prof?.tier_expires_at
      ? new Date(prof.tier_expires_at).getTime()
      : 0;
    const baseMs = currentExp > Date.now() ? currentExp : Date.now();
    const nextExpiry = new Date(baseMs + (sub.duration_days || 30) * 86400000).toISOString();

    const { error: profErr } = await adminClient
      .from('profiles')
      .update({ tier: 'premium', tier_expires_at: nextExpiry })
      .eq('id', sub.user_id);

    if (profErr) {
      return jsonResponse({ error: 'Gagal memperbarui profil ke Premium' }, 500);
    }
  }

  return jsonResponse({ ok: true, orderId: sub.orderId, status: event.status }, 200);
});
