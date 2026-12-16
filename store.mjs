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
      (1,'YoHo — 1000 Coins (تجريبي)',250,12),(2,'Yalla Live — 500 Gold (تجريبي)',500,8),(3,'BIGO LIVE — 50 Diamonds (تجريبي)',100,3);`)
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
  // Local administration only; never exposed through the demo HTTP API.
  function addProduct(name, cents, stock) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
        !Number.isSafeInteger(cents) || cents < 1 || cents > 100000000 ||
        !Number.isSafeInteger(stock) || stock < 0 || stock > 1000000)
      return {error:'Invalid product'}
    return db.prepare('INSERT INTO products(name,cents,stock) VALUES(?,?,?) RETURNING *')
      .get(name.trim(),cents,stock)
  }
  function adjustStock(id, delta) {
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(delta) ||
        delta === 0 || Math.abs(delta) > 1000000) return {error:'Invalid adjustment'}
    return db.prepare('UPDATE products SET stock=stock+? WHERE id=? AND stock+? BETWEEN 0 AND 1000000 RETURNING *')
      .get(delta,id,delta) || {error:'Unknown product or stock outside allowed range'}
  }
  function recentOrders(limit = 20) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) return {error:'Invalid limit'}
    return db.prepare(`SELECT o.receipt,o.product,p.name,o.cents,
      CASE WHEN o.request LIKE 'tg:%' THEN 'telegram' ELSE 'web' END AS channel
      FROM orders o JOIN products p ON p.id=o.product ORDER BY o.rowid DESC LIMIT ?`).all(limit)
  }
  return { catalog, buy, addProduct, adjustStock, recentOrders, close:()=>db.close() }
}

export function reply(store, update) {
  const message = update.message
  if (message?.chat?.type !== 'private' || !Number.isSafeInteger(update.update_id)) return
  const match = /^\/buy\s+(\d+)$/.exec(message.text?.trim() || '')
  if (!match) return ['رسلان • محاكاة شحن العملات — لا دفع ولا شحن فعلي — غير تابع للتطبيقات المذكورة', ...store.catalog().map(
    p=>p.name+' | $'+(p.cents/100).toFixed(2)+' | المتوفر '+p.stock+'\n/buy '+p.id
  )].join('\n\n')
  const order = store.buy(Number(match[1]),'tg:'+message.chat.id+':'+update.update_id)
  return order.error || 'محاكاة طلب شحن (لا شحن فعلي) '+order.receipt+'\nرمز تجريبي '+order.delivery
}
