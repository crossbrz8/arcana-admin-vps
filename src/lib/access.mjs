import { createRemoteJWKSet, jwtVerify } from 'jose';
const jwks = new Map();
/** @param {string | undefined} issuer */
export function accessIssuer(issuer) {
  try {
    const u = new URL(issuer || '');
    if (u.protocol !== 'https:' || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(u.hostname)
        || u.port || u.username || u.password || u.pathname !== '/' || u.search || u.hash) return null;
    return u.origin;
  } catch { return null; }
}
/** @param {string | undefined} input */
export function secureOrigin(input) {
  try {
    const u = new URL(input || '');
    return u.protocol==='https:' && !u.username && !u.password && !u.port && u.pathname==='/' && !u.search && !u.hash ? u.origin : null;
  } catch { return null; }
}
/** @param {string | undefined} audience */
const validAudience = audience => typeof audience==='string' && /^[a-zA-Z0-9_-]{16,256}$/.test(audience);
/** @param {string | undefined} issuer @param {string | undefined} audience @param {string | undefined} origin */
export function accessConfigured(issuer,audience,origin) {
  return !!(accessIssuer(issuer) && validAudience(audience) && secureOrigin(origin));
}
/**
 * Validate the Access application assertion, never a caller-selected issuer/key URL.
 * keyOverride is explicitly injected by fixture tests only; production callers omit it.
 * @param {string | null} token
 * @param {string | undefined} configuredIssuer
 * @param {string | undefined} audience
 * @param {import('jose').JWTVerifyGetKey} [keyOverride]
 */
export async function verifiedAccessEmail(token,configuredIssuer,audience,keyOverride) {
  const issuer = accessIssuer(configuredIssuer);
  if (!token || token.length>16000 || !issuer || !validAudience(audience)) return null;
  try {
    let keys = keyOverride || jwks.get(issuer);
    if (!keys) {
      keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs',issuer),{timeoutDuration:3500,cacheMaxAge:600000,cooldownDuration:15000});
      jwks.set(issuer,keys);
    }
    const {payload} = await jwtVerify(token,keys,{issuer,audience,algorithms:['RS256'],requiredClaims:['exp','iss','aud','sub','email']});
    const email=typeof payload.email==='string'?payload.email.trim().toLowerCase():'';
    if(typeof payload.sub!=='string' || !payload.sub || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return email;
  } catch { return null; }
}
/** @param {Request} request @param {string | null} expected */
export function sameJsonOrigin(request,expected) {
  return !!expected && request.headers.get('Origin')===expected
    && request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()==='application/json';
}
