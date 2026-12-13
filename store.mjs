import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'

export function openStore(path = ':memory:') {
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS products(
      id INTEGER PRIMARY KEY, name TEXT, cents INTEGER, stock INTEGER CHECK(stock>=0));
    CREATE TABLE IF NOT EXISTS orders(
      request TEXT PRIMARY KEY, product INTEGER, receipt TEXT, cents INTEGER, delivery TEXT);
    INSERT OR IGNORE INTO products VALUES
      (1,'قالب تنظيم الدراسة',250,12),(2,'دفتر المصاريف',500,8),(3,'مخطط الأسبوع',100,3);`)
  function catalog() {
    return db.prepare('SELECT * FROM products ORDER BY id').all()
  }
  function buy(product, request) {
    if (!Number.isSafeInteger(product) || !request) return {error:'طلب غير صالح'}
    db.exec('BEGIN IMMEDIATE')
    try {
      const old = db.prepare('SELECT * FROM orders WHERE request=?').get(request)
      if (old) return old.product === product ? old : {error:'طلب مكرر لمنتج مختلف'}
      const item = db.prepare('UPDATE products SET stock=stock-1 WHERE id=? AND stock>0 RETURNING cents').get(product)
      if (!item) return {error:'المنتج غير متوفر'}
      const receipt = randomUUID()
      return db.prepare('INSERT INTO orders VALUES(?,?,?,?,?) RETURNING *')
        .get(request,product,receipt,item.cents,'DEMO-'+randomUUID().slice(0,8))
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    } finally {
      if (db.isTransaction) db.exec('COMMIT')
    }
  }
  return { catalog, buy, close:()=>db.close() }
}

export function reply(store, update) {
  const message = update.message
  if (message?.chat?.type !== 'private' || !Number.isSafeInteger(update.update_id)) return
  const match = /^\/buy\s+(\d+)$/.exec(message.text?.trim() || '')
  if (!match) return ['رسلان • متجر تجريبي بلا دفع', ...store.catalog().map(
    p=>p.name+' | $'+(p.cents/100).toFixed(2)+' | المتوفر '+p.stock+'\n/buy '+p.id
  )].join('\n\n')
  const order = store.buy(Number(match[1]),'tg:'+message.chat.id+':'+update.update_id)
  return order.error || 'طلب تجريبي '+order.receipt+'\nرمز تجريبي '+order.delivery
}
