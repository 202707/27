import { createClient } from "@libsql/client/web";

export interface Env {
  TURSO_URL: string;
  TURSO_TOKEN: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const host = url.hostname;

    // Example host: alex.businesskit.io
    // Split by '.' to get the subdomain
    const parts = host.split('.');
    
    // If it's just the root domain, return a landing page or redirect
    if (parts.length < 3) {
      return new Response("BusinessKit Platform - Visit app.businesskit.io to deploy your app.", { status: 200 });
    }

    const subdomain = parts[0];

    try {
      // Connect to the Central Turso Database
      const client = createClient({
        url: env.TURSO_URL,
        authToken: env.TURSO_TOKEN,
      });

      // Look up the profile by slug to find the deployment URL
      // Adjust the table name and columns based on your Central DB schema
      const result = await client.execute({
        sql: `
          SELECT d.cf_deployment_url 
          FROM profiles p
          JOIN deployments d ON p.id = d.profile_id
          WHERE p.slug = ? AND d.status = 'active'
          ORDER BY d.deployed_at DESC
          LIMIT 1
        `,
        args: [subdomain],
      });

      if (result.rows.length === 0) {
        return new Response("Profile not found or not deployed.", { status: 404 });
      }

      const deploymentUrl = result.rows[0].cf_deployment_url as string;

      if (!deploymentUrl) {
        return new Response("Deployment URL is missing.", { status: 404 });
      }

      // Rewrite the request to proxy to the underlying Cloudflare Worker
      const targetUrl = new URL(request.url);
      const parsedDeployUrl = new URL(deploymentUrl);
      
      targetUrl.hostname = parsedDeployUrl.hostname;
      
      const proxyRequest = new Request(targetUrl.toString(), request);
      
      // Pass the request to the target worker
      return fetch(proxyRequest);

    } catch (e: any) {
      console.error("Router error:", e);
      return new Response("Internal Server Error: " + e.message, { status: 500 });
    }
  },
};
