import sql from 'mssql/msnodesqlv8.js';
import { getDatabasePool, getUserTableSqlName } from '../config/database.js';
import { resolveUserRole } from '../utils/user-role.js';

const userTable = () => getUserTableSqlName();
const usesTextRole = () => userTable() === '[dbo].[One_User]';
const publicColumns = 'Id, FirstName, LastName, Email, PhoneNumber, LoginName, [Role], [Status]';

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.Id,
    firstName: row.FirstName,
    lastName: row.LastName,
    email: row.Email,
    phoneNumber: row.PhoneNumber ?? '',
    loginName: row.LoginName,
    role: row.Role,
    status: Number(row.Status),
  };
}

export async function findUserForLogin(loginName) {
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('LoginName', sql.NVarChar(100), loginName)
    .query(`SELECT TOP (1) ${publicColumns}, [Password] FROM ${userTable()} WHERE LoginName = @LoginName`);
  const row = result.recordset[0];
  return row ? { ...mapUser(row), passwordHash: row.Password } : null;
}

export async function findUserById(id) {
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('Id', sql.Int, id)
    .query(`SELECT TOP (1) ${publicColumns} FROM ${userTable()} WHERE Id = @Id`);
  return mapUser(result.recordset[0]);
}

export async function createUser(user) {
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('FirstName', sql.NVarChar(100), user.firstName)
    .input('LastName', sql.NVarChar(100), user.lastName)
    .input('Email', sql.NVarChar(256), user.email)
    .input('PhoneNumber', sql.NVarChar(32), user.phoneNumber || null)
    .input('LoginName', sql.NVarChar(100), user.loginName)
    .input('Password', sql.NVarChar(255), user.passwordHash)
    .input('Role', usesTextRole() ? sql.NVarChar(100) : sql.Int,
      usesTextRole() ? resolveUserRole(user.role).name : resolveUserRole(user.role).value)
    .input('Status', sql.Int, 1)
    .query(`INSERT INTO ${userTable()} (FirstName, LastName, Email, PhoneNumber, LoginName, [Password], [Role], [Status])
      OUTPUT INSERTED.${publicColumns.replaceAll(', ', ', INSERTED.')}
      VALUES (@FirstName, @LastName, @Email, @PhoneNumber, @LoginName, @Password, @Role, @Status)`);
  return mapUser(result.recordset[0]);
}

export async function listUsers({ search, role, status, offset, pageSize }) {
  const pool = await getDatabasePool();
  const resolvedRole = role === undefined ? null : resolveUserRole(role);
  const roleValue = resolvedRole === null
    ? null
    : usesTextRole() ? resolvedRole.name : resolvedRole.value;
  const roleType = usesTextRole() ? sql.NVarChar(100) : sql.Int;
  const rolePredicate = usesTextRole()
    ? '(@Role IS NULL OR [Role] = @Role OR (@Role = N\'Customer\' AND [Role] = N\'User\'))'
    : '(@Role IS NULL OR [Role] = @Role)';
  const predicate = `${rolePredicate}
    AND (@Status IS NULL OR [Status] = @Status)
    AND (@Search IS NULL OR FirstName LIKE @Search OR LastName LIKE @Search
      OR Email LIKE @Search OR PhoneNumber LIKE @Search OR LoginName LIKE @Search)`;
  const request = pool.request()
    .input('Search', sql.NVarChar(100), search ? `%${search}%` : null)
    .input('Role', roleType, roleValue)
    .input('Status', sql.Int, status ?? null)
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize);
  const result = await request.query(`
    SELECT ${publicColumns}
    FROM ${userTable()}
    WHERE ${predicate}
    ORDER BY Id
    OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
    SELECT COUNT_BIG(1) AS Total
    FROM ${userTable()}
    WHERE ${predicate};
  `);
  return {
    items: result.recordsets[0].map(mapUser),
    total: Number(result.recordsets[1][0].Total),
  };
}

export async function updateUser(id, updates) {
  const assignments = [];
  const request = (await getDatabasePool()).request().input('Id', sql.Int, id);
  const definitions = {
    firstName: ['FirstName', sql.NVarChar(100)],
    lastName: ['LastName', sql.NVarChar(100)],
    email: ['Email', sql.NVarChar(256)],
    phoneNumber: ['PhoneNumber', sql.NVarChar(32)],
    role: ['Role', usesTextRole() ? sql.NVarChar(100) : sql.Int],
  };

  for (const [key, [column, type]] of Object.entries(definitions)) {
    if (updates[key] === undefined) continue;
    assignments.push(`[${column}] = @${column}`);
    const value = key === 'role'
      ? (usesTextRole() ? resolveUserRole(updates[key]).name : resolveUserRole(updates[key]).value)
      : updates[key] || (key === 'phoneNumber' ? null : updates[key]);
    request.input(column, type, value);
  }

  const result = await request.query(`UPDATE ${userTable()} SET ${assignments.join(', ')}
    OUTPUT INSERTED.${publicColumns.replaceAll(', ', ', INSERTED.')}
    WHERE Id = @Id`);
  return mapUser(result.recordset[0]);
}

export async function deactivateUser(id) {
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('Id', sql.Int, id)
    .query(`UPDATE ${userTable()} SET [Status] = 0 OUTPUT INSERTED.Id WHERE Id = @Id`);
  return result.recordset.length > 0;
}