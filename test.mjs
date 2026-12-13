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
