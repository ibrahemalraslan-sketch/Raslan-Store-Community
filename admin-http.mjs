import { createHash, timingSafeEqual } from 'node:crypto'

const digest = value => createHash('sha256').update(value).digest()
function json(res, status, data) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'})
  res.end(JSON.stringify(data))
}
async function readJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''))
    return {error:'JSON required',status:415}
  let size=0
  const chunks=[]
  for await (const chunk of req) {
    size+=chunk.length
    if (size>8192) {
      // Keep memory bounded while draining the request.
      continue
    }
    chunks.push(chunk)
  }
  if(size>8192) return {error:'Body too large',status:413}
  try {
    const value=JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!value || typeof value!=='object' || Array.isArray(value)) throw Error()
    return {value}
  } catch { return {error:'Invalid JSON',status:400} }
}

export async function handleAdmin(req,res,{store,token,origin,page}) {
  const path=req.url
  if (path!=='/admin' && !path.startsWith('/admin/api/')) return false
  if (typeof token!=='string' || token.length<32) {
    json(res,404,{error:'Admin disabled'})
    return true
  }
  if (path==='/admin' && req.method==='GET') {
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"})
    res.end(page)
    return true
  }
  const auth=req.headers.authorization
  if (typeof auth!=='string' || !auth.startsWith('Bearer ') ||
      !timingSafeEqual(digest(auth.slice(7)),digest(token))) {
    json(res,401,{error:'Unauthorized'})
    return true
  }
  if (req.method==='GET' && path==='/admin/api/state') {
    const products=store.catalog()
    const orders=store.recentOrders(100)
    json(res,200,{products,orders})
    return true
  }
  if (req.method==='POST' && (path==='/admin/api/products' || path==='/admin/api/stock')) {
    if (req.headers.origin!==origin) {
      json(res,403,{error:'Invalid origin'})
      return true
    }
    const body=await readJson(req)
    if (body.error) {
      json(res,body.status,{error:body.error})
      return true
    }
    const v=body.value
    const result=path.endsWith('/products') ?
      store.addProduct(v.name,v.cents,v.stock) : store.adjustStock(v.id,v.delta)
    json(res,result.error?400:200,result)
    return true
  }
  json(res,404,{error:'Not found'})
  return true
}
