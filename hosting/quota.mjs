// A single atomic counter per operation, minute and client across all instances.
// The upstream gateway supplies the address. No request body is read here.
export async function sharedLimit(
  db,
  address,
  scope,
  maximum,
  now = Date.now(),
) {
  const minute = Math.floor(now / 60000);
  const bytes = new TextEncoder().encode(
    JSON.stringify([minute, scope, address || "shared"]),
  );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const bucket = Array.from(digest, (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const [_, result] = await db.batch([
    db.prepare("DELETE FROM request_windows WHERE expires <= ?").bind(minute),
    db
      .prepare(
        `INSERT INTO request_windows (bucket, expires, hits) VALUES (?, ?, 1)
      ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1
      WHERE hits <= ? RETURNING hits`,
      )
      .bind(bucket, minute + 1, maximum),
  ]);
  return (result.results[0]?.hits ?? Infinity) > maximum;
}
