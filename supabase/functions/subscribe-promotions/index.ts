const jsonHeaders = { 'Content-Type': 'application/json' };

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...jsonHeaders,
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
      'Vary': 'Origin'
    }
  });
}

function isHttpOrigin(value) {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.origin === value;
  } catch {
    return false;
  }
}

function normalizePhone(value) {
  if (typeof value !== 'string') return null;
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `593${digits.slice(1)}`;
  else if (digits.length === 9) digits = `593${digits}`;
  return /^5939\d{8}$/.test(digits) ? `+${digits}` : null;
}

Deno.serve(async request => {
  const siteOrigin = Deno.env.get('SITE_ORIGIN');
  const additionalOrigins = (Deno.env.get('ADDITIONAL_SITE_ORIGINS') || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
  const requestOrigin = request.headers.get('origin');

  if (!siteOrigin || !isHttpOrigin(siteOrigin) || additionalOrigins.some(origin => !isHttpOrigin(origin))) {
    return new Response('Server is not configured with valid origins.', { status: 503 });
  }

  const allowedOrigins = new Set([siteOrigin, ...additionalOrigins]);
  if (requestOrigin && !allowedOrigins.has(requestOrigin)) {
    return new Response('Origin not allowed.', { status: 403 });
  }
  const responseOrigin = requestOrigin || siteOrigin;
  if (request.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': responseOrigin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
        'Vary': 'Origin'
      }
    });
  }
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405, responseOrigin);

  try {
    const payload = await request.json();
    if (payload.website) return jsonResponse({ ok: true }, 200, responseOrigin);
    if (payload.consent !== true) return jsonResponse({ error: 'Consent is required.' }, 400, responseOrigin);

    const phone = normalizePhone(payload.phone);
    if (!phone) return jsonResponse({ error: 'Enter a valid Ecuadorian mobile number.' }, 400, responseOrigin);

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: 'Registration service is not configured.' }, 503, responseOrigin);

    const response = await fetch(`${supabaseUrl}/rest/v1/promotion_subscribers?on_conflict=phone_e164`, {
      method: 'POST',
      headers: {
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        phone_e164: phone,
        consented_at: new Date().toISOString(),
        is_active: true,
        unsubscribed_at: null,
        source: 'web-menu'
      })
    });

    if (!response.ok) {
      console.error('Subscriber upsert failed:', response.status, await response.text());
      return jsonResponse({ error: 'Registration could not be saved. Try again later.' }, 502, responseOrigin);
    }

    return jsonResponse({ ok: true }, 200, responseOrigin);
  } catch (error) {
    console.error('Subscription request failed:', error);
    return jsonResponse({ error: 'Invalid registration request.' }, 400, responseOrigin);
  }
});