import '../src/config/env.js';
import bcrypt from 'bcrypt';
import sql from 'mssql';
import { getBcryptRounds } from '../src/config/auth.js';
import { closeDatabasePool, getDatabasePool, getUserTableSqlName } from '../src/config/database.js';

const required = [
  'BOOTSTRAP_ADMIN_FIRST_NAME',
  'BOOTSTRAP_ADMIN_LAST_NAME',
  'BOOTSTRAP_ADMIN_EMAIL',
  'BOOTSTRAP_ADMIN_LOGIN',
  'BOOTSTRAP_ADMIN_PASSWORD',
];

async function seedAdmin() {
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Missing bootstrap configuration: ${missing.join(', ')}`);

  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Bootstrap password must be between 8 and 72 UTF-8 bytes.');
  }

  const pool = await getDatabasePool();
  const table = getUserTableSqlName();
  const existingAdmin = await pool.request()
    .query(`SELECT TOP (1) Id FROM ${table} WHERE [Role] = 0 AND [Status] = 1`);
  if (existingAdmin.recordset.length) throw new Error('An active admin already exists; bootstrap was not run.');

  const passwordHash = await bcrypt.hash(password, getBcryptRounds());
  await pool.request()
    .input('FirstName', sql.NVarChar(100), process.env.BOOTSTRAP_ADMIN_FIRST_NAME)
    .input('LastName', sql.NVarChar(100), process.env.BOOTSTRAP_ADMIN_LAST_NAME)
    .input('Email', sql.NVarChar(256), process.env.BOOTSTRAP_ADMIN_EMAIL)
    .input('PhoneNumber', sql.NVarChar(32), process.env.BOOTSTRAP_ADMIN_PHONE || null)
    .input('LoginName', sql.NVarChar(100), process.env.BOOTSTRAP_ADMIN_LOGIN)
    .input('Password', sql.NVarChar(255), passwordHash)
    .input('Role', sql.Int, 0)
    .input('Status', sql.Int, 1)
    .query(`INSERT INTO ${table} (FirstName, LastName, Email, PhoneNumber, LoginName, [Password], [Role], [Status])
      VALUES (@FirstName, @LastName, @Email, @PhoneNumber, @LoginName, @Password, @Role, @Status)`);
  console.log('Initial admin created. Remove bootstrap values from the local environment now.');
}

try {
  await seedAdmin();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await closeDatabasePool();
}