const fs = require('fs');
const path = require('path');
const db = require('./db');

async function waitForDb(retries = 0) {
  try {
    await db.query('SELECT 1');
    return;
  } catch (err) {
    if (retries > 10) throw new Error('Timed out waiting for database');
    const delay = Math.min(10000, 500 * Math.pow(2, retries));
    console.log(`Database not ready, retrying in ${delay}ms...`);
    await new Promise(r => setTimeout(r, delay));
    return waitForDb(retries + 1);
  }
}

async function migrate() {
  await waitForDb();
  const sqlPath = path.join(__dirname, '..', 'migrations', 'create_transactions.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  await db.query(sql);
  console.log('Migrations applied');
}

module.exports = migrate;
