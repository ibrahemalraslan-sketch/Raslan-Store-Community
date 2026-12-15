import { openStore } from './store.mjs'

const [command,...args] = process.argv.slice(2)
const usage = 'Usage: node admin.mjs list | add "Name" cents stock | stock id delta | orders [limit]'
const integer = s => /^-?\d+$/.test(s ?? '') ? Number(s) : NaN
const valid = (command==='list' && args.length===0) ||
  (command==='add' && args.length===3) || (command==='stock' && args.length===2) ||
  (command==='orders' && args.length<=1)

if (!valid) {
  console.error(usage)
  process.exitCode=1
} else {
  const store = openStore(process.env.STORE_DB || 'demo.sqlite')
  try {
    let result
    if(command==='list') result=store.catalog()
    if(command==='add') result=store.addProduct(args[0],integer(args[1]),integer(args[2]))
    if(command==='stock') result=store.adjustStock(integer(args[0]),integer(args[1]))
    if(command==='orders') result=store.recentOrders(args.length?integer(args[0]):20)
    if(result.error){ console.error(result.error); process.exitCode=1 }
    else console.table(Array.isArray(result)?result:[result])
  } finally { store.close() }
}
