import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
// Exercise the migration and SQL with real SQLite in CI without a hosted credential.
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("drizzle/0000_request_limits.sql", "utf8"));
export const DB = {
  prepare(sql) {
    return { bind: (...params) => ({ sql, params }) };
  },
  async batch(statements) {
    db.exec("BEGIN");
    try {
      const results = statements.map(({ sql, params }) => ({
        results: db.prepare(sql).all(...params),
      }));
      db.exec("COMMIT");
      return results;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  },
};
