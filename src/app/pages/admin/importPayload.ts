// Bookmarklet ⇄ import-screen transport.
//
// The bookmarklet runs on the supplier page (Meesho, Amazon…) in the admin's own
// browser, gathers the product data, gzips it and opens our import screen with the
// data in the URL *fragment* (#sn=…). Fragments never leave the browser, need no
// window-to-window messaging (Meesho's Cross-Origin-Opener-Policy breaks that) and
// survive redirects within our app.

export interface ImportPayload {
  url: string;
  html: string;
  images: string[];
  h1: string;
  price: string;
  mrp: string;
  sizes: string[];
}

export const PAYLOAD_PARAM = "#sn=";
const PENDING_KEY = "sn-import-payload";

/** Plain-JS (ES5-safe) source of the bookmarklet body. `__ORIGIN__` is replaced by the store URL. */
export const BOOKMARKLET_SOURCE = `(function(){
if(location.origin==='__ORIGIN__'||/(^|\\.)sndropshipping\\.com$/.test(location.hostname)){alert('Open a supplier product page first (for example on Meesho), then click Import to store on that page.');return}
var d=document,A=Array.prototype;
function q(s){return A.map.call(d.querySelectorAll(s),function(e){return e.outerHTML}).join('')}
var h=('<title>'+d.title.replace(/</g,'')+'</title>'+q('meta')+q('script[type="application/ld+json"]')+q('script#__NEXT_DATA__')).slice(0,2000000);
var im=A.filter.call(d.images,function(i){return i.naturalWidth>=300&&i.naturalHeight>=300}).map(function(i){return i.currentSrc||i.src}).filter(function(v,i,a){return a.indexOf(v)===i}).slice(0,12);
var h1=((d.querySelector('h1')||{}).innerText||'').trim();
var pr=((d.body.innerText||'').match(/\\u20B9\\s?[\\d,]+(\\.\\d+)?/g)||[]).slice(0,3).map(function(x){return x.replace(/[^\\d.]/g,'')});
var sz=[];A.forEach.call(d.querySelectorAll('button,span,div,label,li,p'),function(e){if(e.children.length)return;var t=(e.innerText||'').trim();if(/^(XXS|XS|S|M|L|XL|XXL|XXXL|[2-6]XL|Free ?Size)$/i.test(t)&&sz.indexOf(t)<0)sz.push(t)});
var j=JSON.stringify({url:location.href,html:h,images:im,h1:h1,price:pr[0]||'',mrp:pr[1]||'',sizes:sz.slice(0,15)});
function b(u8){var s='';for(var i=0;i<u8.length;i+=8192)s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'')}
function go(p){var u='__ORIGIN__/admin/import#sn='+p;var w=window.open(u,'_blank');if(!w)location.href=u}
if(window.CompressionStream){new Response(new Blob([j]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer().then(function(x){go('z'+b(new Uint8Array(x)))},function(){go('j'+b(new TextEncoder().encode(j)))})}
else{go('j'+b(new TextEncoder().encode(j)))}
})();`;

export function buildBookmarklet(origin: string) {
  const code = BOOKMARKLET_SOURCE.replace(/__ORIGIN__/g, origin).replace(/\n/g, "");
  return "javascript:" + encodeURIComponent(code);
}

/** Decode a `z…` (gzip) or `j…` (plain) base64url payload. */
export async function decodePayload(encoded: string): Promise<ImportPayload> {
  const kind = encoded[0];
  const b64 = encoded.slice(1).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const text = kind === "z"
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text()
    : new TextDecoder().decode(bytes);
  const p = JSON.parse(text);
  if (!p || typeof p.url !== "string") throw new Error("Bad import data");
  return p;
}

/**
 * Called once at app start: move a `#sn=` payload out of the address bar into
 * sessionStorage, so it survives the admin login redirect and isn't left in history.
 */
export function stashPayloadFromUrl() {
  try {
    if (location.hash.startsWith(PAYLOAD_PARAM)) {
      sessionStorage.setItem(PENDING_KEY, location.hash.slice(PAYLOAD_PARAM.length));
      history.replaceState(null, "", location.pathname + location.search);
    }
  } catch { /* storage blocked — payload just won't be picked up */ }
}

export function takePendingPayload(): string | null {
  try {
    const v = sessionStorage.getItem(PENDING_KEY);
    if (v) sessionStorage.removeItem(PENDING_KEY);
    return v;
  } catch {
    return null;
  }
}

export function hasPendingPayload() {
  try { return !!sessionStorage.getItem(PENDING_KEY); } catch { return false; }
}
