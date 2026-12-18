import dotenv from "dotenv";
import mysql, { Pool, PoolConnection } from "mysql2/promise";

dotenv.config();

const mysqlPool: Pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT) || 3306,
  database: process.env.DB_DATABASE || "shop_dientu",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: 0,
  multipleStatements: true,
  timezone: "Z",
  supportBigNumbers: true,
  bigNumberStrings: false,
});

type SqlExecutor = Pool | PoolConnection;
type QueryResult = { recordset: any[]; rowsAffected: number[]; insertId?: number };

function toMysql(sqlText: string): string {
  let converted = sqlText
    .replace(/\bdbo\./gi, "")
    .replace(/\s+WITH\s*\(\s*(?:UPDLOCK|ROWLOCK|HOLDLOCK|NOLOCK)(?:\s*,\s*(?:UPDLOCK|ROWLOCK|HOLDLOCK|NOLOCK))*\s*\)/gi, "")
    .replace(/SYSUTCDATETIME\s*\(\s*\)/gi, "UTC_TIMESTAMP()")
    .replace(/GETUTCDATE\s*\(\s*\)/gi, "UTC_TIMESTAMP()")
    .replace(/GETDATE\s*\(\s*\)/gi, "NOW()")
    .replace(/CAST\s*\(\s*([\s\S]*?)\s+AS\s+bit\s*\)/gi, "CAST($1 AS UNSIGNED)")
    .replace(/@@ROWCOUNT/gi, "ROW_COUNT()")
    .replace(/\bOUTPUT\s+(?:INSERTED|DELETED)\.[\s\S]*?(?=\s+(?:VALUES|SELECT|WHERE)\b)/gi, "");
  converted = converted.replace(/DATEFROMPARTS\(YEAR\(NOW\(\)\),\s*MONTH\(NOW\(\)\),\s*1\)/gi, "DATE_FORMAT(NOW(), '%Y-%m-01')");

  // SQL Server's TOP belongs to each SELECT, including a SELECT inside a scalar subquery.
  const topMatches = [...converted.matchAll(/\bSELECT\s+TOP\s*\(\s*(\d+)\s*\)/gi)].reverse();
  for (const match of topMatches) {
    const start = match.index ?? 0;
    const topText = match[0];
    const segmentStart = start + topText.length;
    let depth = 0;
    let quote: string | null = null;
    let end = converted.length;
    for (let i = segmentStart; i < converted.length; i += 1) {
      const char = converted[i];
      if (quote) {
        if (char === quote && converted[i - 1] !== "\\") quote = null;
        continue;
      }
      if (char === "'" || char === '"' || char === "`") { quote = char; continue; }
      if (char === "(") depth += 1;
      else if (char === ")") {
        if (depth === 0) { end = i; break; }
        depth -= 1;
      } else if (char === ";" && depth === 0) { end = i; break; }
    }
    const body = converted.slice(segmentStart, end).trimEnd();
    converted = `${converted.slice(0, start)}SELECT ${body} LIMIT ${match[1]}${converted.slice(end)}`;
  }
  return converted;
}

function bindNamedParameters(query: string, input: Map<string, unknown>) {
  const values: unknown[] = [];
  let result = "";
  let quote: "'" | '"' | "`" | null = null;

  for (let i = 0; i < query.length; i += 1) {
    const char = query[i];
    if (quote) {
      result += char;
      if (char === quote && query[i - 1] !== "\\") quote = null;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      quote = char;
      result += char;
      continue;
    }
    if (char === "@" && query[i + 1] !== "@") {
      const match = query.slice(i + 1).match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if (match) {
        const name = match[0];
        values.push(input.get(name));
        result += "?";
        i += name.length;
        continue;
      }
    }
    result += char;
  }

  return { query: result, values };
}

function extractOutput(original: string) {
  const match = original.match(/\bOUTPUT\s+((?:(?:INSERTED|DELETED)\.[A-Za-z_][A-Za-z0-9_]*\s*(?:AS\s+[A-Za-z_][A-Za-z0-9_]*)?\s*,?\s*)+)(?=\s+(?:VALUES|SELECT|WHERE)\b)/i);
  if (!match) return null;
  const outputColumns = match[1]
    .split(",")
    .map((part) => part.trim().replace(/\b(?:INSERTED|DELETED)\./gi, ""))
    .filter(Boolean)
    .join(", ");
  const action = original.match(/^\s*(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+([\w.]+)/i);
  const table = action?.[1]?.replace(/^dbo\./i, "");
  const where = original.match(/\bWHERE\s+([\s\S]*?)(?:;|$)/i)?.[1]?.trim();
  const actionName = original.trim().split(/\s+/, 1)[0].toUpperCase();
  return table ? { action: actionName, table, outputColumns, where } : null;
}

export class MySqlTransaction {
  connection?: PoolConnection;
  constructor(_pool?: unknown) {}
  async begin() {
    this.connection = await mysqlPool.getConnection();
    await this.connection.beginTransaction();
  }
  async commit() {
    if (!this.connection) return;
    await this.connection.commit();
    this.connection.release();
    this.connection = undefined;
  }
  async rollback() {
    if (!this.connection) return;
    await this.connection.rollback();
    this.connection.release();
    this.connection = undefined;
  }
}

export class MySqlRequest {
  private inputValues = new Map<string, unknown>();
  private executor: SqlExecutor;
  constructor(owner?: MySqlTransaction | unknown) {
    this.executor = owner instanceof MySqlTransaction && owner.connection ? owner.connection : mysqlPool;
  }
  input(name: string, _typeOrValue: unknown, maybeValue?: unknown) {
    this.inputValues.set(name, maybeValue === undefined ? _typeOrValue : maybeValue);
    return this;
  }
  async query(source: string): Promise<QueryResult> {
    const output = extractOutput(source);
    const normalized = toMysql(source)
      .replace(/\bTOP\s*\(\s*(\d+)\s*\)/gi, "")
      .replace(/\bTRY_CONVERT\s*\(\s*int\s*,\s*([^)]*)\)/gi, "CAST($1 AS UNSIGNED)");

    let priorRows: any[] = [];
    if (output?.action === "DELETE" && output.where) {
      const preselect = bindNamedParameters(`SELECT ${output.outputColumns} FROM ${output.table} WHERE ${output.where}`, this.inputValues);
      const [rows] = await this.executor.query(preselect.query, preselect.values);
      priorRows = rows as any[];
    }

    const bound = bindNamedParameters(normalized, this.inputValues);
    const [raw] = await this.executor.query(bound.query, bound.values);
    const multiStatement = Array.isArray(raw) && raw.some((item) =>
      Array.isArray(item) || (item && typeof item === "object" && "affectedRows" in item),
    );
    const resultSets: any[] = multiStatement ? raw as any[] : [raw];
    const rowSets = resultSets.filter((item) => Array.isArray(item));
    let recordset = (rowSets[rowSets.length - 1] || []) as any[];
    const rowsAffected = resultSets
      .filter((item) => item && !Array.isArray(item) && typeof item === "object" && "affectedRows" in item)
      .map((item) => Number(item.affectedRows || 0));
    const header = resultSets.find((item) => item && !Array.isArray(item) && typeof item === "object" && "affectedRows" in item) as any;
    let insertId: number | undefined = header?.insertId ? Number(header.insertId) : undefined;

    if (output) {
      if (output.action === "DELETE") recordset = priorRows;
      else if (output.action === "INSERT" && insertId) {
        const followup = bindNamedParameters(`SELECT ${output.outputColumns} FROM ${output.table} WHERE Id = ${insertId}`, this.inputValues);
        const [rows] = await this.executor.query(followup.query, followup.values);
        recordset = rows as any[];
      } else if (output.action === "UPDATE" && output.where) {
        const followup = bindNamedParameters(`SELECT ${output.outputColumns} FROM ${output.table} WHERE ${output.where}`, this.inputValues);
        const [rows] = await this.executor.query(followup.query, followup.values);
        recordset = rows as any[];
      }
    }

    return { recordset, rowsAffected, insertId };
  }
}

export const pool = {
  request: () => new MySqlRequest(),
  close: async () => mysqlPool.end(),
};

export async function connectDatabase() {
  const connection = await mysqlPool.getConnection();
  try {
    await connection.ping();
    console.log("Kết nối MySQL thành công!");
  } finally {
    connection.release();
  }
}

const sql = {
  Int: "INT", BigInt: "BIGINT", NVarChar: (_length?: number | string) => "VARCHAR",
  VarChar: (_length?: number | string) => "VARCHAR", Decimal: (_precision?: number, _scale?: number) => "DECIMAL",
  DateTime2: "DATETIME", Bit: "BOOLEAN", MAX: "MAX",
  Request: MySqlRequest, Transaction: MySqlTransaction,
};

export default sql;
