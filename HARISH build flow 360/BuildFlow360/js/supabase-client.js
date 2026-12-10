/**
 * BUILDFLOW 360 — Supabase Auth & Database Client
 * Connects to Supabase when configured in supabase-config.js.
 * Never uses localStorage as a replacement for secure auth or RLS permissions.
 */
(function () {
  const cfg = window.BUILDFLOW_SUPABASE_CONFIG || {};
  let client = null;
  let currentSession = null;
  let currentProfile = null;

  function isConfigured() {
    return Boolean(cfg.url && cfg.anonKey && cfg.url.startsWith('https://'));
  }

  async function initClient() {
    if (!isConfigured()) return null;
    if (client) return client;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      await new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.onload = resolve;
        s.onerror = resolve;
        document.head.appendChild(s);
      });
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      client = window.supabase.createClient(cfg.url, cfg.anonKey);
      const { data } = await client.auth.getSession();
      currentSession = data?.session || null;
      if (currentSession?.user) {
        const { data: prof } = await client
          .from('profiles')
          .select('*')
          .eq('id', currentSession.user.id)
          .single();
        currentProfile = prof || null;
      }
    }
    return client;
  }

  async function signIn(email, password) {
    const sb = await initClient();
    if (!sb) {
      return {
        error: {
          message:
            'Supabase URL and public anonKey are not configured yet in js/supabase-config.js. Configure them to authenticate against Supabase Auth.'
        }
      };
    }
    const res = await sb.auth.signInWithPassword({ email, password });
    if (!res.error && res.data?.user) {
      currentSession = res.data.session;
      const { data: prof } = await sb
        .from('profiles')
        .select('*')
        .eq('id', res.data.user.id)
        .single();
      currentProfile = prof || null;
    }
    return res;
  }

  async function signUp({ email, password, fullName, role = 'client', companyName = '' }) {
    const sb = await initClient();
    if (!sb) {
      return {
        error: {
          message:
            'Supabase URL and public anonKey are not configured yet in js/supabase-config.js. Configure them to register users with Supabase Auth.'
        }
      };
    }
    const res = await sb.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, role, company_name: companyName }
      }
    });
    return res;
  }

  async function signOut() {
    if (client) {
      await client.auth.signOut();
    }
    currentSession = null;
    currentProfile = null;
  }

  window.bfSupabase = {
    isConfigured,
    initClient,
    signIn,
    signUp,
    signOut,
    getSession: () => currentSession,
    getProfile: () => currentProfile,
    getClient: () => client
  };
})();
