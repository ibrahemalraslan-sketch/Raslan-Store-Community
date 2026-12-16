import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { openStore, reply } from './store.mjs'
import { handleAdmin } from './admin-http.mjs'

const store = openStore(process.env.STORE_DB || 'demo.sqlite')
const page = readFileSync(new URL('./index.html',import.meta.url))
const adminPage = readFileSync(new URL('./admin.html',import.meta.url))
const port = Number(process.env.PORT || 8080)
const host = '127.0.0.1:'+port
createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  function json(status,data) {
    res.writeHead(status,{'Content-Type':'application/json'})
    res.end(JSON.stringify(data))
  }
  try {
    if (req.headers.host !== host) return json(403,{error:'Host'})
    if (await handleAdmin(req,res,{store,token:process.env.ADMIN_TOKEN,origin:'http://'+host,page:adminPage})) return
    if (req.method==='GET' && req.url==='/') {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
      return res.end(page)
    }
    if (req.method==='GET' && req.url==='/catalog') return json(200,store.catalog())
    const route = /^\/buy\/(\d+)$/.exec(req.url)
    if (req.method==='POST' && route) {
      const key = req.headers['idempotency-key']
      if (req.headers.origin!=='http://'+host || !/^[a-f0-9-]{36}$/.test(key))
        return json(403,{error:'طلب غير صالح'})
      const result = store.buy(Number(route[1]),'web:'+key)
      return json(result.error?409:200,result)
    }
    json(404,{error:'غير موجود'})
  } catch {
    json(500,{error:'تعذر تنفيذ الطلب'})
  }
}).listen(port,'127.0.0.1',()=>{
  console.log('http://'+host)
  if (process.env.BOT_TOKEN) poll(process.env.BOT_TOKEN)
})

async function poll(token) {
  async function telegram(method,data) {
    const response = await fetch('https://api.telegram.org/bot'+token+'/'+method,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data),signal:AbortSignal.timeout(40000)
    })
    const body = await response.json()
    if (!body.ok) throw new Error('Telegram request failed')
    return body.result
  }
  let offset = 0
  while (true) {
    try {
      const updates = await telegram('getUpdates',{offset,timeout:25,allowed_updates:['message']})
      for (const update of updates) {
        const text = reply(store,update)
        if (text) await telegram('sendMessage',{chat_id:update.message.chat.id,text})
        offset = update.update_id+1
      }
    } catch {
      console.warn('Polling paused. Check connectivity, token and bot permissions.')
      await new Promise(resolve=>setTimeout(resolve,5000))
    }
  }
}
