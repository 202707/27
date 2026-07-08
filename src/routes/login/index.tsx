// src/routes/login/index.tsx
//
// WHAT:  WorkOS AuthKit login screen.
// HOW:
//   1. On mount: call auth_status() — if session exists → /dashboard
//   2. "Sign in" → invoke('sign_in') → Rust starts loopback on port 4666
//                                    → returns WorkOS auth URL
//                                    → frontend opens URL with shell:open
//   3. User signs in in browser → WorkOS redirects to localhost:4666/callback
//   4. Rust receives code, exchanges for token, stores in keychain
//   5. Rust emits 'auth-changed' event → frontend navigates to /dashboard
//
// Register in WorkOS dashboard: http://localhost:4666/callback

import { $, component$, useSignal, useVisibleTask$ } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import type { DocumentHead } from "@builder.io/qwik-city";
import { listen } from "@tauri-apps/api/event";
import { authStatus, signIn } from "~/lib/ipc";
import type { AuthInfo } from "~/lib/types";
import { LuLoader2 } from "@qwikest/icons/lucide";

export default component$(() => {
  const nav = useNavigate();
  const loading = useSignal(true);
  const signingIn = useSignal(false);
  const error = useSignal<string | null>(null);
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      // auth_status() reads keychain — instant, no network
      const info = await authStatus();
      if (info) {
        nav("/dashboard");
        return;
      }
    } catch {
      // not authenticated — show login
    } finally {
      loading.value = false;
    }

    // Listen for auth-changed event (Rust fires after successful login)
    const unlisten = await listen<AuthInfo>("auth-changed", () => {
      unlisten();
      nav("/dashboard");
    });

    // Listen for auth errors from Rust
    const unlistenErr = await listen<string>("auth-error", (event) => {
      error.value = event.payload;
      signingIn.value = false;
    });

    return () => {
      unlisten();
      unlistenErr();
    };
  });

  const handleSignIn = $(async () => {
    error.value = null;
    signingIn.value = true;
    try {
      // Rust opens system browser + starts loopback server on port 4666
      // We just wait for the 'auth-changed' event (listener set up in useVisibleTask$)
      await signIn();
    } catch (e) {
      error.value = String(e);
      signingIn.value = false;
    }
  });

  if (loading.value) {
    return (
      <div style="display:flex;align-items:center;justify-content:center;height:100vh;background:var(--surface-1)">
        <div class="spinner" />
      </div>
    );
  }

  return (
    <div class="auth-screen">
      <div class="auth-card">
        {/* Logo */}
        <div class="auth-logo">
          <div class="auth-logo-icon">
            <svg width="20" height="18" viewBox="0 0 43 38" fill="none">
              <path fill-rule="evenodd" clip-rule="evenodd"
                d="M34.2 36.3C34.9 37.6 36.5 38 37.8 37.3C39.1 36.6 39.5 34.9 38.8 33.7L36.1 29H40C41.5 29 42.7 27.8 42.7 26.4C42.7 24.9 41.5 23.7 40 23.7H33L25.3 10.4C24 12.1 22.7 14.4 23.2 17.3L34.2 36.3ZM18.3 8.8L15.5 4C14.8 2.7 15.2 1.1 16.5 0.4C17.8 -0.4 19.4 0.1 20.1 1.3L21.3 3.4L22.5 1.3C23.3 0.1 24.9 -0.4 26.2 0.4C27.5 1.1 27.9 2.7 27.2 4L15.8 23.7H24.5C26.1 24.2 27.3 26 27.3 27.7C27.3 28.1 27.2 28.5 27.1 29H2.7C1.2 29 0 27.8 0 26.4C0 24.9 1.2 23.7 2.7 23.7H9.6L18.3 8.8ZM8 30C9.1 30 10.1 30.6 11.2 31.6L8.5 36.3C7.8 37.6 6.1 38 4.9 37.3C3.6 36.6 3.1 34.9 3.9 33.7L5.8 30.3C6.3 30.2 6.6 30.1 6.9 30.1C7.2 30 7.5 30 8 30Z"
                fill="white"/>
            </svg>
          </div>
          <span style="font-size:1.125rem;font-weight:700;color:var(--text-primary);letter-spacing:-0.02em">
            BusinessKit
          </span>
        </div>

        <h1 style="font-size:1.5rem;font-weight:700;letter-spacing:-0.03em;color:var(--text-primary);margin-bottom:6px">
          Welcome back
        </h1>
        <p style="font-size:0.875rem;color:var(--text-secondary);margin-bottom:32px;line-height:1.6">
          Sign in to continue managing your business tools.
        </p>

        {error.value && (
          <div class="error-banner" style="margin-bottom:16px">
            <span>{error.value}</span>
          </div>
        )}

        <button
          class="btn btn-primary btn-lg w-full"
          onClick$={handleSignIn}
          disabled={signingIn.value}
          style="font-size:0.9375rem;border-radius:var(--radius-sm)"
        >
          {signingIn.value ? (
            <>
              <LuLoader2 style="width:16px;height:16px;animation:spin 0.7s linear infinite" />
              Opening browser…
            </>
          ) : (
            "Sign in with WorkOS"
          )}
        </button>

        <p style="margin-top:24px;text-align:center;font-size:0.75rem;color:var(--text-muted)">
          A browser window opens on port 4666 for authentication.
          <br />Return here after signing in.
        </p>
      </div>

      <div style="position:fixed;bottom:16px;left:0;right:0;text-align:center;font-size:0.75rem;color:var(--text-muted)">
        BusinessKit v0.1.0
      </div>
    </div>
  );
});

export const head: DocumentHead = {
  title: "Sign In — BusinessKit",
};
