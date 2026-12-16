import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {openStore} from './store.mjs'
import {handleAdmin} from './admin-http.mjs'

test('dashboard API requires opt-in, bearer auth and same-origin mutations',async()=>{
 const store=openStore(),token='test-token-'.repeat(4)
 let origin,enabled=false
 const server=createServer(async(req,res)=>{
  if(!await handleAdmin(req,res,{store,token:enabled?token:'',origin,page:'demo dashboard'})){res.writeHead(404);res.end()}
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 origin='http://127.0.0.1:'+server.address().port
 const request=(path,options)=>fetch(origin+'/admin'+path,options)
 const auth={Authorization:'Bearer '+token}
 const post=(path,body,headers={})=>request(path,{method:'POST',headers:{...auth,Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)})
 try {
  assert.equal((await request('')).status,404)
  enabled=true
  assert.equal(await (await request('')).text(),'demo dashboard')
  assert.equal((await request('/api/state')).status,401)
  assert.equal((await request('/api/state',{headers:{Authorization:'Bearer wrong'}})).status,401)
  assert.equal((await post('/api/products',{name:'x',cents:1,stock:1},{Origin:'https://example.com'})).status,403)
  assert.equal((await post('/api/products',{name:'x',cents:1,stock:-1})).status,400)
  assert.equal((await post('/api/products',{name:'x'.repeat(9000),cents:1,stock:1})).status,413)
  const created=await post('/api/products',{name:'Demo coins',cents:199,stock:2})
  assert.equal(created.status,200)
  const p=await created.json()
  assert.equal((await post('/api/stock',{id:p.id,delta:-3})).status,400)
  assert.equal((await post('/api/stock',{id:p.id,delta:2})).status,200)
  store.buy(p.id,'tg:private:1')
  const state=await (await request('/api/state',{headers:auth})).json()
  assert.equal(state.products.find(x=>x.id===p.id).stock,3)
  assert.equal(state.orders[0].channel,'telegram')
  assert.equal(state.orders[0].request,undefined)
  assert.equal(state.orders[0].delivery,undefined)
 } finally {
  await new Promise(resolve=>server.close(resolve))
  store.close()
 }
})
