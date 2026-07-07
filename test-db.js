import { createClient } from "@libsql/client";
import dotenv from "dotenv";

dotenv.config();

const client = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN
});

async function run() {
  const orgs = await client.execute("SELECT * FROM organizations");
  console.log("Organizations:", orgs.rows);
  
  const profiles = await client.execute("SELECT * FROM profiles");
  console.log("Profiles:", profiles.rows);
}
run();
