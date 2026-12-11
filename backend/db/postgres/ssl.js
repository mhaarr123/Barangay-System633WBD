import fs from "node:fs";

// Supabase's published root CA verifies both the database and shared pooler.
export const supabaseSsl = {
  ca: fs.readFileSync(new URL("../certs/prod-ca-2021.crt", import.meta.url), "utf8"),
  rejectUnauthorized: true,
};
