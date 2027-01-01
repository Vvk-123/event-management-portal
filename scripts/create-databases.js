/** Creates the databases named in DATABASE_URL and TEST_DATABASE_URL if they are missing. */
require('dotenv').config({ quiet: true });
const { Client, escapeIdentifier } = require('pg');

async function createDatabase(connectionString) {
  const url = new URL(connectionString);
  const name = decodeURIComponent(url.pathname.slice(1));
  // A database cannot be created from inside itself, so connect to the default one.
  url.pathname = '/postgres';

  const client = new Client({ connectionString: url.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name],
    );
    if (rowCount) {
      console.log(`${name}: already exists`);
      return;
    }
    await client.query(`CREATE DATABASE ${escapeIdentifier(name)}`);
    console.log(`${name}: created`);
  } finally {
    await client.end();
  }
}

async function main() {
  const urls = [process.env.DATABASE_URL, process.env.TEST_DATABASE_URL].filter(Boolean);
  if (!urls.length) throw new Error('Set DATABASE_URL in .env first');
  for (const url of urls) await createDatabase(url);
}

main().catch((err) => {
  console.error(`Could not create the databases: ${err.message || err.code}`);
  process.exitCode = 1;
});
