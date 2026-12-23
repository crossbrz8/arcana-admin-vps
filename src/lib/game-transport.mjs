// No user-selected upstream. Binding requests use an inert local placeholder origin.
export function gameTarget(path,binding,rawUrl,allowedOrigin,localStage) {
  const url = new URL(path,'https://arcana-game.invalid');
  if (url.origin!=='https://arcana-game.invalid' || url.username || url.password || url.hash ||
      (url.pathname!=='/health' && !url.pathname.startsWith('/internal/admin/'))) throw Error('Invalid backend path');
  if (binding && typeof binding.fetch==='function') return {url,fetcher:request=>binding.fetch(request)};
  if (!rawUrl) throw Error('Backend not configured');
  const base=new URL(rawUrl);
  if (base.username || base.password || base.pathname!=='/' || base.search || base.hash) throw Error('Invalid backend');
  if (localStage) {
    if (base.protocol!=='http:' || !['127.0.0.1','localhost'].includes(base.hostname))throw Error('Local loopback only');
  } else if(base.protocol!=='https:' || base.origin!==allowedOrigin)throw Error('HTTPS upstream must match explicit allowlist');
  return {url:new URL(url.pathname+url.search,base),fetcher:request=>fetch(request)};
}
