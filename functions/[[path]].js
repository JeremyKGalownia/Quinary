export async function onRequest(context) {
  const url = new URL(context.request.url);

  if (url.pathname.endsWith("/metrics/script.js")) 
    return fetch("https://static.cloudflareinsights.com/beacon.min.js", {
      cf: { cacheTtl: 86400 }
    });
  

  if (url.pathname.endsWith("/cdn-cgi/rum")) {
    const targetUrl = "https://cloudflareinsights.com/cdn-cgi/rum" + url.search;
    const headers = new Headers(context.request.headers);
    
    headers.set("Host", "cloudflareinsights.com");
    
    const clientIp = context.request.headers.get("CF-Connecting-IP");
    if (clientIp) headers.set("X-Forwarded-For", clientIp);

    return fetch(targetUrl, {
      method: context.request.method,
      headers: headers,
      body: context.request.body
    });
  }

  return context.next();
}
