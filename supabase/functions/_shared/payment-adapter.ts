// Adapter Penyedia Pembayaran (Midtrans / Xendit) — Supabase Edge Functions (Deno)
// Mendukung mode sandbox & produksi, QRIS + e-wallet, serta verifikasi signature webhook.

export interface CheckoutInput {
  orderId: string;
  amount: number;
  currency: string;
  planCode: string;
  planName: string;
  userId: string;
  userEmail: string;
  returnUrl: string;
}

export interface CheckoutResult {
  provider: string;
  checkoutUrl: string | null;
  simulatedPaid?: boolean;
  raw: Record<string, unknown>;
}

export interface WebhookEvent {
  provider: string;
  orderId: string;
  status: 'paid' | 'pending' | 'expired' | 'failed';
  grossAmount: number;
  raw: Record<string, unknown>;
}

async function sha512Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function getPaymentConfig() {
  const provider = (Deno.env.get('PAYMENT_PROVIDER') || 'sandbox').toLowerCase();
  const isProd = (Deno.env.get('PAYMENT_ENV') || 'sandbox').toLowerCase() === 'production';
  return {
    provider,
    isProd,
    midtransServerKey: Deno.env.get('MIDTRANS_SERVER_KEY') || '',
    xenditSecretKey: Deno.env.get('XENDIT_SECRET_KEY') || '',
    xenditCallbackToken: Deno.env.get('XENDIT_CALLBACK_TOKEN') || '',
    sandboxAutoApprove: (Deno.env.get('PAYMENT_SANDBOX_AUTO_APPROVE') || 'false').toLowerCase() === 'true',
  };
}

export async function createProviderCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const cfg = getPaymentConfig();

  if (cfg.provider === 'midtrans') {
    if (!cfg.midtransServerKey) {
      throw new Error('MIDTRANS_SERVER_KEY belum dikonfigurasi.');
    }
    const baseUrl = cfg.isProd
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
    const authHeader = 'Basic ' + btoa(`${cfg.midtransServerKey}:`);
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: input.orderId,
          gross_amount: input.amount,
        },
        item_details: [{
          id: input.planCode,
          price: input.amount,
          quantity: 1,
          name: input.planName.slice(0, 50),
        }],
        customer_details: {
          email: input.userEmail,
        },
        enabled_payments: ['other_qris', 'gopay', 'shopeepay', 'dana', 'ovo'],
        callbacks: {
          finish: input.returnUrl,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.redirect_url) {
      throw new Error(`Midtrans error: ${JSON.stringify(data)}`);
    }
    return { provider: 'midtrans', checkoutUrl: String(data.redirect_url), raw: data };
  }

  if (cfg.provider === 'xendit') {
    if (!cfg.xenditSecretKey) {
      throw new Error('XENDIT_SECRET_KEY belum dikonfigurasi.');
    }
    const authHeader = 'Basic ' + btoa(`${cfg.xenditSecretKey}:`);
    const res = await fetch('https://api.xendit.co/v2/invoices', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        external_id: input.orderId,
        amount: input.amount,
        currency: input.currency || 'IDR',
        payer_email: input.userEmail,
        description: `${input.planName} (${input.planCode})`,
        payment_methods: ['QRIS', 'OVO', 'DANA', 'SHOPEEPAY', 'LINKAJA'],
        success_redirect_url: input.returnUrl,
        failure_redirect_url: input.returnUrl,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.invoice_url) {
      throw new Error(`Xendit error: ${JSON.stringify(data)}`);
    }
    return { provider: 'xendit', checkoutUrl: String(data.invoice_url), raw: data };
  }

  // Adapter Sandbox bawaan untuk pengujian end-to-end sebelum akun Midtrans/Xendit aktif
  return {
    provider: 'sandbox',
    checkoutUrl: null,
    simulatedPaid: cfg.sandboxAutoApprove,
    raw: { mode: 'sandbox', orderId: input.orderId, autoApprove: cfg.sandboxAutoApprove },
  };
}

export async function verifyAndParseWebhook(req: Request, rawBody: string): Promise<WebhookEvent> {
  const cfg = getPaymentConfig();
  const payload = JSON.parse(rawBody || '{}') as Record<string, unknown>;

  if (cfg.provider === 'midtrans') {
    if (!cfg.midtransServerKey) throw new Error('MIDTRANS_SERVER_KEY belum dikonfigurasi.');
    const orderId = String(payload.order_id || '');
    const statusCode = String(payload.status_code || '');
    const grossAmount = String(payload.gross_amount || '');
    const sig = String(payload.signature_key || '').toLowerCase();
    const expected = await sha512Hex(`${orderId}${statusCode}${grossAmount}${cfg.midtransServerKey}`);
    if (!orderId || !sig || sig !== expected) {
      throw new Error('INVALID_SIGNATURE');
    }
    const txStatus = String(payload.transaction_status || '').toLowerCase();
    const fraud = String(payload.fraud_status || 'accept').toLowerCase();
    let status: WebhookEvent['status'] = 'pending';
    if ((txStatus === 'capture' && fraud === 'accept') || txStatus === 'settlement') status = 'paid';
    else if (txStatus === 'expire') status = 'expired';
    else if (['cancel', 'deny', 'failure'].includes(txStatus)) status = 'failed';
    return { provider: 'midtrans', orderId, status, grossAmount: Number(grossAmount) || 0, raw: payload };
  }

  if (cfg.provider === 'xendit') {
    if (!cfg.xenditCallbackToken) throw new Error('XENDIT_CALLBACK_TOKEN belum dikonfigurasi.');
    const incomingToken = req.headers.get('x-callback-token') || '';
    if (!incomingToken || incomingToken !== cfg.xenditCallbackToken) {
      throw new Error('INVALID_SIGNATURE');
    }
    const orderId = String(payload.external_id || '');
    const xStatus = String(payload.status || '').toUpperCase();
    let status: WebhookEvent['status'] = 'pending';
    if (xStatus === 'PAID' || xStatus === 'SETTLED') status = 'paid';
    else if (xStatus === 'EXPIRED') status = 'expired';
    else if (xStatus === 'FAILED') status = 'failed';
    return { provider: 'xendit', orderId, status, grossAmount: Number(payload.amount) || 0, raw: payload };
  }

  // Sandbox webhook: wajib menyertakan header x-sandbox-secret yang cocok dengan SANDBOX_WEBHOOK_SECRET
  const sandboxSecret = Deno.env.get('SANDBOX_WEBHOOK_SECRET') || '';
  const incoming = req.headers.get('x-sandbox-secret') || '';
  if (!sandboxSecret || incoming !== sandboxSecret) {
    throw new Error('INVALID_SIGNATURE');
  }
  const orderId = String(payload.order_id || '');
  const st = String(payload.status || 'paid').toLowerCase();
  const status: WebhookEvent['status'] = st === 'paid' ? 'paid' : st === 'expired' ? 'expired' : st === 'failed' ? 'failed' : 'pending';
  return { provider: 'sandbox', orderId, status, grossAmount: Number(payload.amount) || 0, raw: payload };
}
