# Raslan Store Community

Build an Arabic chat-app virtual currency top-up simulator with one inventory for a web shop and a Telegram bot. This standalone teaching project uses Node.js and SQLite with no npm dependencies. Every order creates a simulated code. No money changes hands. No real top-ups are performed.

## Example catalog

Fresh demo databases include YoHo (Coins), Yalla Live (Gold) and BIGO LIVE (Diamonds). All package quantities, prices and availability are invented examples, not official offers. Brand names identify the applications only; this independent educational project is not affiliated with or authorized by them. Real integrations require the applicable provider agreements and approved APIs.

Existing databases retain their products and receipts to avoid relabeling historical orders. To preview the new sample catalog, use a fresh database with `STORE_DB=:memory: node server.mjs` or a new file path.

## Try it locally

Use Node.js 24. Run these commands from the extracted project directory.

```sh
node --test test.mjs
node server.mjs
```

Open http://127.0.0.1:8080 and press **جرّب الشحن**. You should see a DEMO code, a receipt ID and one fewer unit. Refresh to confirm the stock persists. Stop with Ctrl+C. To start with fresh temporary stock, run `STORE_DB=:memory: node server.mjs` in Bash.

## Local graphical dashboard

The optional browser dashboard is disabled by default. Generate a strong local token and start the server in Bash (Node.js 24):

```sh
export ADMIN_TOKEN="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
printf '%s\n' "$ADMIN_TOKEN"
node server.mjs
```

Open http://127.0.0.1:8080/admin and paste the token. Add sample packages, adjust stock, and inspect the latest 100 simulated orders. The token is held in page memory, not browser storage; the local API requires a bearer token of at least 32 characters and same-origin writes. Do not share the token or expose this HTTP demo to the internet. Stop the server and unset ADMIN_TOKEN when finished. The CLI below remains available.

## Local inventory administration

Run these commands on the same machine and with the same `STORE_DB` path as the server. Prices are in integer US cents. The CLI itself is not exposed to HTTP or Telegram.

```sh
node admin.mjs list
node admin.mjs add "Demo coin pack" 399 10
node admin.mjs stock 1 5
node admin.mjs stock 1 -2
node admin.mjs orders 20
```

Stock adjustments are relative and atomic. Negative inventory is rejected. The latest-orders view shows receipt, product, recorded price and channel, without chat IDs, request keys or delivery codes. These are simulated orders, not financial records. No production access controls are provided.

## Optional Telegram demo

Create a separate test bot through [BotFather](https://t.me/BotFather). Use a fresh bot with no webhook or other polling process. Stop the web server, then start both interfaces together in Bash.

```bash
read -rs -p 'Demo bot token ' BOT_TOKEN
echo
BOT_TOKEN="$BOT_TOKEN" node server.mjs
unset BOT_TOKEN
```

In a private chat, send `/start` to list products and `/buy 2` to place an order. Refresh the browser to see the same inventory. Anyone who can message this test bot can consume demo inventory. A failed Telegram delivery can delay subsequent updates until polling succeeds.

## How it works

- **store.mjs** seeds three sample products and stores prices in integer cents. An immediate SQLite transaction checks for an existing request, decrements positive stock and saves a receipt together.
- **server.mjs** serves the loopback interface and optionally polls Telegram. The browser sends a UUID per purchase. Telegram uses the chat and update IDs. Replaying a request returns its original delivery.
- **index.html** provides an RTL storefront. **test.mjs** exercises retries, stock limits and cross-channel orders.

## Privacy and scope

The local database retains order references including Telegram chat IDs until removed. Keep it private. Never commit bot tokens, customer data or database files. Only use synthetic examples in bug reports. This demo has no payment verification, real fulfillment, account management or production access controls. Keep the server on loopback.

## Contributing

Run the test suite before opening a pull request. For inventory changes, include a test for duplicate requests or exhausted stock. For UI changes, check narrow screens and Arabic reading order.

Released under the MIT License.
