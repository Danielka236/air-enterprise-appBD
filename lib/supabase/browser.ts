import {
  createClient,
  type SupabaseClient,
} from "@supabase/supabase-js";

const AIR_ENTERPRISE_SCHEMA = "air_enterprise";

type AirEnterpriseSchema = {
  Tables: Record<string, never>;
  Views: Record<string, never>;
  Functions: Record<
    string,
    {
      Args: Record<string, unknown>;
      Returns: unknown;
    }
  >;
};

type AirEnterpriseDatabase = {
  air_enterprise: AirEnterpriseSchema;
};

export type AirEnterpriseSupabaseClient = SupabaseClient<
  AirEnterpriseDatabase,
  typeof AIR_ENTERPRISE_SCHEMA,
  typeof AIR_ENTERPRISE_SCHEMA
>;

type BrowserClientState = {
  client: AirEnterpriseSupabaseClient | null;
  error: string | null;
};

let browserClientState: BrowserClientState | undefined;

export function getSupabaseBrowserClientState(): BrowserClientState {
  if (browserClientState) {
    return browserClientState;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    browserClientState = {
      client: null,
      error:
        "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    };

    return browserClientState;
  }

  browserClientState = {
    client: createClient(url, publishableKey, {
      db: {
        schema: AIR_ENTERPRISE_SCHEMA,
      },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }),
    error: null,
  };

  return browserClientState;
}

export function getSupabaseBrowserClient() {
  const clientState = getSupabaseBrowserClientState();

  if (!clientState.client) {
    throw new Error(
      clientState.error ??
        "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  return clientState.client;
}
