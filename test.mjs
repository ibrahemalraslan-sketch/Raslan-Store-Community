import test from 'node:test'
import assert from 'node:assert/strict'
import {openStore,reply} from './store.mjs'

test('same web request returns one delivery and the stored price',()=>{
  const s=openStore()
  const order=s.buy(1,'web:1')
  assert.equal(order.cents,250)
  assert.deepEqual(s.buy(1,'web:1'),order)
  assert.ok(s.buy(2,'web:1').error)
  assert.equal(s.catalog()[0].stock,11)
  assert.equal(s.catalog()[1].stock,8)
  s.close()
})
test('private Telegram orders share stock and tolerate replay',()=>{
  const s=openStore()
  const update={update_id:9,message:{chat:{id:5,type:'private'},text:'/buy 3'}}
  const result=reply(s,update)
  assert.match(result,/DEMO-/)
  assert.equal(reply(s,update),result)
  assert.equal(s.catalog()[2].stock,2)
  update.message.chat.type='group'
  assert.equal(reply(s,update),undefined)
  s.close()
})
test('inventory cannot go negative',()=>{
  const s=openStore()
  for(let i=0;i<3;i++) assert.ok(s.buy(3,'web:'+i).delivery)
  assert.ok(s.buy(3,'web:4').error)
  assert.ok(s.buy(99,'web:5').error)
  assert.equal(s.catalog()[2].stock,0)
  s.close()
})

test('local admin can add a product and adjust shared inventory safely',()=>{
  const s=openStore()
  try {
    const p=s.addProduct('  Demo template  ',399,2)
    assert.equal(p.name,'Demo template')
    assert.equal(s.adjustStock(p.id,3).stock,5)
    assert.equal(s.buy(p.id,'web:admin-test').cents,399)
    assert.equal(s.adjustStock(p.id,-4).stock,0)
    assert.ok(s.adjustStock(p.id,-1).error)
    assert.ok(s.adjustStock(p.id,1000001).error)
    assert.ok(s.adjustStock(999,1).error)
    assert.ok(s.buy(p.id,'web:empty').error)
    assert.ok(s.addProduct(' ',1,1).error)
    assert.ok(s.addProduct('x',1.5,1).error)
    assert.ok(s.addProduct('x',1,-1).error)
  } finally { s.close() }
})
test('recent orders show receipt and channel but omit private references and delivery',()=>{
  const s=openStore()
  try {
    const web=s.buy(1,'web:private-key')
    const tg=s.buy(2,'tg:123456:7')
    const rows=s.recentOrders(2)
    assert.deepEqual(rows.map(x=>x.receipt),[tg.receipt,web.receipt])
    assert.deepEqual(rows.map(x=>x.channel),['telegram','web'])
    assert.equal(rows[0].cents,500)
    assert.equal(rows[0].request,undefined)
    assert.equal(rows[0].delivery,undefined)
    assert.equal(s.recentOrders(1).length,1)
    assert.ok(s.recentOrders(101).error)
  } finally { s.close() }
})

test('fresh catalog includes clearly marked sample chat-app currency packs',()=>{
  const s=openStore()
  try {
    assert.deepEqual(s.catalog().map(p=>p.name),[
      'YoHo — 1000 Coins (تجريبي)',
      'Yalla Live — 500 Gold (تجريبي)',
      'BIGO LIVE — 50 Diamonds (تجريبي)'
    ])
    assert.match(reply(s,{update_id:1,message:{chat:{id:1,type:'private'},text:'/start'}}),/لا دفع ولا شحن فعلي/)
  } finally { s.close() }
})
