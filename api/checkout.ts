interface CheckoutRequest {
  readonly method?: string;
}

interface CheckoutResponse {
  status(code: number): CheckoutResponse;
  json(payload: unknown): void;
}

interface CheckoutEnv {
  STRIPE_SECRET_KEY?: string;
  STRIPE_PRICE_ID?: string;
  APP_URL?: string;
}

const env = process.env as CheckoutEnv;

export default async function checkout(request: CheckoutRequest, response: CheckoutResponse): Promise<void> {
  if (request.method !== 'POST') {
    response.status(405).json({ message: 'method_not_allowed' });
    return;
  }
  if (env.STRIPE_SECRET_KEY === undefined || env.STRIPE_PRICE_ID === undefined || env.APP_URL === undefined) {
    response.status(503).json({ message: 'checkout_not_configured' });
    return;
  }
  const body = new URLSearchParams({
    mode: 'payment',
    'line_items[0][price]': env.STRIPE_PRICE_ID,
    'line_items[0][quantity]': '1',
    success_url: `${env.APP_URL}/?checkout=success`,
    cancel_url: `${env.APP_URL}/?checkout=cancelled`,
  });
  const stripe = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const payload: unknown = await stripe.json();
  if (!stripe.ok || typeof payload !== 'object' || payload === null || !('url' in payload) || typeof payload.url !== 'string') {
    response.status(502).json({ message: 'stripe_session_failed' });
    return;
  }
  response.status(200).json({ url: payload.url });
}
