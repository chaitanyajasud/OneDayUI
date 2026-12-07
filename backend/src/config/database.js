import sql from 'mssql/msnodesqlv8.js';

let poolPromise;

function readBoolean(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true';
}

function readPositiveInteger(value, fallback, name) {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return parsed;
}

function odbcValue(value) {
  const text = String(value);
  if (!/[;{}]/.test(text)) return text;
  return `{${text.replaceAll('}', '}}')}}`;
}

function databaseConfig() {
  const trustedConnection = readBoolean(process.env.DB_TRUSTED_CONNECTION, false);
  const required = trustedConnection
    ? ['DB_SERVER', 'DB_NAME']
    : ['DB_SERVER', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing database configuration: ${missing.join(', ')}`);
  }

  const configuredServer = process.env.DB_SERVER;
  const instanceSeparator = configuredServer.lastIndexOf('\\');
  const server = instanceSeparator > 0 ? configuredServer.slice(0, instanceSeparator) : configuredServer;
  const instanceName = instanceSeparator > 0 ? configuredServer.slice(instanceSeparator + 1) : undefined;
  const port = readPositiveInteger(process.env.DB_PORT, 1433, 'DB_PORT');
  const driver = process.env.DB_DRIVER || 'ODBC Driver 17 for SQL Server';
  const serverName = instanceName ? `${server}\\${instanceName}` : `${server},${port}`;
  const connectionString = [
    `Driver={${driver}}`,
    `Server=${odbcValue(serverName)}`,
    `Database=${odbcValue(process.env.DB_NAME)}`,
    trustedConnection
      ? 'Trusted_Connection=Yes'
      : `UID=${odbcValue(process.env.DB_USER)};PWD=${odbcValue(process.env.DB_PASSWORD)}`,
    `Encrypt=${readBoolean(process.env.DB_ENCRYPT, true) ? 'Yes' : 'No'}`,
    `TrustServerCertificate=${readBoolean(process.env.DB_TRUST_SERVER_CERTIFICATE, false) ? 'Yes' : 'No'}`,
  ].join(';');
  const config = {
    server,
    database: process.env.DB_NAME,
    connectionString,
    connectionTimeout: readPositiveInteger(
      process.env.DB_CONNECTION_TIMEOUT_MS,
      15000,
      'DB_CONNECTION_TIMEOUT_MS',
    ),
    requestTimeout: readPositiveInteger(
      process.env.DB_REQUEST_TIMEOUT_MS,
      15000,
      'DB_REQUEST_TIMEOUT_MS',
    ),
    options: {
      encrypt: readBoolean(process.env.DB_ENCRYPT, true),
      trustServerCertificate: readBoolean(process.env.DB_TRUST_SERVER_CERTIFICATE, false),
      ...(trustedConnection ? { trustedConnection: true } : {}),
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
  };

  if (!instanceName) {
    config.port = port;
  }
  if (!trustedConnection) {
    config.user = process.env.DB_USER;
    config.password = process.env.DB_PASSWORD;
  }
  return config;
}

export function getDatabasePool() {
  if (!poolPromise) {
    const pool = new sql.ConnectionPool(databaseConfig());
    pool.on('error', (error) => {
      console.error('SQL Server connection pool error.', error);
    });
    poolPromise = pool.connect().catch((error) => {
      poolPromise = undefined;
      throw error;
    });
  }
  return poolPromise;
}

export function getUserTableSqlName() {
  const table = process.env.DB_USER_TABLE ?? 'User';
  if (table !== 'User' && table !== 'One_User') {
    throw new Error('DB_USER_TABLE must be either User or One_User.');
  }
  return `[dbo].[${table}]`;
}

export async function closeDatabasePool() {
  if (!poolPromise) return;
  const pendingPool = poolPromise;
  poolPromise = undefined;
  const currentPool = await pendingPool;
  await currentPool.close();
}

export async function rollbackDatabaseTransaction(transaction) {
  try {
    await transaction.rollback();
  } catch (error) {
    console.error('Could not roll back a SQL transaction.', error);
  }
}