// Provider modules and static bytes are bundled by scripts/build-worker.mjs.
// Keep private credentials in the runtime environment only.
const staticHeaders = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy':'no-referrer',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'Cache-Control': 'no-cache',
};

function serveEmbedded(request, path) {
  if (!['GET','HEAD'].includes(request.method)) return new Response(null, {status:405,headers:{Allow:'GET, HEAD'}});
  const file = path==='/' ? '/index.html' : path==='/demo' ? '/demo.html' :
    path==='/resources' ? '/resources.html' : path;
  if (!Object.hasOwn(assets, file)) return new Response('File not found.', {status:404});
  const [kind, encoded, size] = assets[file];
  const headers = new Headers({...staticHeaders, 'Content-Type':kind, 'Content-Length':String(size)});
  let status=200, start=0, end=size-1;
  if (kind==='video/mp4') {
    headers.set('Accept-Ranges','bytes');
    const range=request.headers.get('Range');
    if(range) {
      const hit=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(hit && (hit[1]||hit[2])) {
        start=hit[1]?Number(hit[1]):Math.max(0,size-Number(hit[2]));
        end=hit[1]&&hit[2]?Math.min(Number(hit[2]),size-1):size-1;
      } else start=size;
      if(start>end || start>=size) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
      headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
      headers.set('Content-Length',String(end-start+1));
      status=206;
    }
  }
  if(request.method==='HEAD')return new Response(null,{headers,status});
  // Decode just the requested base64 groups, including unaligned media seeks.
  const from=Math.floor(start/3);
  const slice=atob(encoded.slice(from*4,Math.ceil((end+1)/3)*4));
  const body=new Uint8Array(end-start+1);
  for(let i=0;i<body.length;i++)body[i]=slice.charCodeAt(i+start%3);
  return new Response(body,{status,headers});
}

function quotaSetting(value, fallback, max) {
  if(value==null||value==='')return fallback;
  const n=Number(value);
  return Number.isInteger(n)&&n>=0&&n<=max?n:0;
}
let handleApi, lastKey, lastLimits;
export default {
  async fetch(request,env={}) {
    const url = new URL(request.url);
    const path=url.pathname;
    if(!path.startsWith('/api/'))return serveEmbedded(request,path);
    const key=String(env.SARVAM_API_KEY||'').trim();
    const daily=quotaSetting(env.SARVAM_DAILY_LIMIT,300,100000);
    const perMinute=quotaSetting(env.API_PER_MINUTE,24,10000);
    const limitsId=daily+','+perMinute;
    if(!handleApi||lastKey!==key||lastLimits!==limitsId){
      handleApi=createLabApi({apiKey:key,daily,perMinute,fetchImpl:(...args)=>fetch(...args)});
      lastKey=key; lastLimits=limitsId;
    }
    const json=(val,status)=>Response.json(val,{status,headers:{...staticHeaders,'Cache-Control':'no-store'}});
    try{
      const headers=Object.fromEntries(request.headers);
      headers.host=url.host;
      const result=await handleApi(path,{method:request.method,headers,body:request.body,
        peer:request.headers.get('CF-Connecting-IP')||'edge'},request.signal||new AbortController().signal);
      return json(result,200);
    }catch(err){
      const {status,error}=labError(err);
      return json({error},status);
    }
  }
};
