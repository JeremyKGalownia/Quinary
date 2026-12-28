export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  
  if (url.hostname !== 'quinary.pages.dev') return context.next()

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (request.method === "OPTIONS" && (url.pathname.endsWith("/metrics/script.js") || url.pathname.endsWith("/cdn-cgi/rum"))) 
    return new Response(null, { status: 204, headers: corsHeaders });

  if (url.pathname.endsWith("/metrics/script.js")) {
    const res = await fetch("https://static.cloudflareinsights.com/beacon.min.js", {
      cf: { cacheTtl: 86400 }
    });
    const headers = new Headers(res.headers);
    Object.entries(corsHeaders).forEach(([k, v]) => headers.set(k, v));
    return new Response(res.body, { status: res.status, headers });
  }

  if (url.pathname.endsWith("/cdn-cgi/rum")) {
    const targetUrl = "https://cloudflareinsights.com/cdn-cgi/rum" + url.search;
    const headers = new Headers(request.headers);
    headers.set("Host", "cloudflareinsights.com");

    const clientIp = request.headers.get("CF-Connecting-IP");
    if (clientIp) headers.set("X-Forwarded-For", clientIp);

    const res = await fetch(targetUrl, {
      method: request.method,
      headers: headers,
      body: request.body
    });

    const newHeaders = new Headers(res.headers);
    Object.entries(corsHeaders).forEach(([k, v]) => newHeaders.set(k, v));
    return new Response(res.body, { status: res.status, headers: newHeaders });
  }

  return context.next();
}
