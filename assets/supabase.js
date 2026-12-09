/* =========================================================
   ZENSPACE — Supabase Client & Auth Helpers
   ---------------------------------------------------------
   Setup:
     1. Go to https://supabase.com and create a free project.
     2. In your project dashboard → Settings → API, copy:
          • Project URL  → paste as SUPABASE_URL below
          • anon/public key → paste as SUPABASE_ANON_KEY below
     3. Replace every `localStorage`-based auth call in your
        HTML files with the async helpers exported here.
   ========================================================= */

// ── 1. Configuration ──────────────────────────────────────
const SUPABASE_URL = 'https://bqtyvvzhnkesitodaqgu.supabase.co'; // base project URL only — no /rest/v1/
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJxdHl2dnpobmtlc2l0b2RhcWd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg0NjE4MDYsImV4cCI6MjA5NDAzNzgwNn0.lhIemhIriOqlqMDm1jJW-97pAlqhl0izkycK_gfBDUo';                 // ← replace

// ── 2. Load the Supabase JS SDK (CDN) ────────────────────
//  This file must be loaded AFTER the Supabase CDN script tag, OR you can
//  add the script tag here dynamically (shown below). Either approach works.
//  Recommended: add this once in your <head> before loading supabase.js:
//
//  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
//  <script src="assets/supabase.js"></script>

(function ensureSupabaseSDK() {
  if (typeof window.supabase !== 'undefined') return; // already loaded
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  script.async = false; // block until loaded so client can be built synchronously
  document.head.appendChild(script);
})();

// ── 3. Create Supabase client ─────────────────────────────
//  We defer creation until the SDK is guaranteed to be ready.
let _client = null;

function getSupabaseClient() {
  if (_client) return _client;
  if (typeof window.supabase === 'undefined') {
    console.error('[Zenspace] Supabase SDK not loaded yet. Make sure the CDN script is included before supabase.js, or await initSupabase().');
    return null;
  }
  _client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      // Persist the session in localStorage so the user stays logged in
      // across page reloads (mirrors the old zs-user behaviour).
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,   // required for OAuth & magic-link callbacks
    },
  });
  return _client;
}

/**
 * initSupabase()
 * Call this once at app boot (e.g. in DOMContentLoaded) to guarantee the
 * SDK has loaded and the client is ready before making any auth calls.
 * Returns the Supabase client instance.
 */
async function initSupabase() {
  return new Promise((resolve) => {
    if (typeof window.supabase !== 'undefined') {
      resolve(getSupabaseClient());
      return;
    }
    // Poll until the CDN script has executed
    const timer = setInterval(() => {
      if (typeof window.supabase !== 'undefined') {
        clearInterval(timer);
        resolve(getSupabaseClient());
      }
    }, 50);
  });
}

// ── 4. Auth helpers ───────────────────────────────────────

/**
 * signUpWithEmail(email, password, meta)
 * Creates a new user account.
 * @param {string} email
 * @param {string} password
 * @param {{ firstName?: string, lastName?: string }} [meta]
 * @returns {{ user, error }}
 *
 * Usage (replace the localStorage block in signup.html):
 *   const { user, error } = await signUpWithEmail(email, password, { firstName: fname, lastName: lname });
 *   if (error) { showToast(error.message, 'error'); return; }
 *   showToast('Check your email to confirm your account!', 'success');
 */
async function signUpWithEmail(email, password, meta = {}) {
  const client = getSupabaseClient();
  if (!client) return { user: null, error: new Error('Supabase not initialised') };

  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: {
        first_name: meta.firstName || '',
        last_name: meta.lastName || '',
        full_name: [meta.firstName, meta.lastName].filter(Boolean).join(' ') || email.split('@')[0],
      },
      emailRedirectTo: (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000') + '/dashboard.html',
    },
  });

  return { user: data?.user ?? null, error };
}

/**
 * signInWithEmail(email, password)
 * Signs in an existing user.
 * @returns {{ user, session, error }}
 *
 * Usage (replace the localStorage block in login.html):
 *   const { user, error } = await signInWithEmail(email, password);
 *   if (error) { showToast(error.message, 'error'); return; }
 *   window.location.href = 'dashboard.html';
 */
async function signInWithEmail(email, password) {
  const client = getSupabaseClient();
  if (!client) return { user: null, session: null, error: new Error('Supabase not initialised') };

  const { data, error } = await client.auth.signInWithPassword({ email, password });
  return { user: data?.user ?? null, session: data?.session ?? null, error };
}

/**
 * signInWithGoogle()
 * Redirects the user to Google OAuth.
 * After the redirect, Supabase calls back to your site and
 * detectSessionInUrl picks up the token automatically.
 *
 * Usage (replace the SSO button handler in zenspace.js):
 *   await signInWithGoogle();
 */
async function signInWithGoogle() {
  const client = getSupabaseClient();
  if (!client) return { error: new Error('Supabase not initialised') };

  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + '/dashboard.html',
    },
  });
  return { error };
}

/**
 * signInWithGitHub()
 * Redirects the user to GitHub OAuth.
 */
async function signInWithGitHub() {
  const client = getSupabaseClient();
  if (!client) return { error: new Error('Supabase not initialised') };

  const { error } = await client.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: window.location.origin + '/dashboard.html',
    },
  });
  return { error };
}

/**
 * sendPasswordReset(email)
 * Sends a password-reset email (used in forgot.html).
 * @returns {{ error }}
 *
 * Usage:
 *   const { error } = await sendPasswordReset(email);
 *   if (!error) showToast('Reset link sent — check your inbox!', 'success');
 */
async function sendPasswordReset(email) {
  const client = getSupabaseClient();
  if (!client) return { error: new Error('Supabase not initialised') };

  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + '/reset-password.html',
  });
  return { error };
}

/**
 * updatePassword(newPassword)
 * Updates the current user's password (used on the reset-password page).
 * @returns {{ error }}
 */
async function updatePassword(newPassword) {
  const client = getSupabaseClient();
  if (!client) return { error: new Error('Supabase not initialised') };

  const { error } = await client.auth.updateUser({ password: newPassword });
  return { error };
}

/**
 * getUser()
 * Drop-in async replacement for the synchronous localStorage getUser().
 * Returns the currently authenticated Supabase user, or null.
 *
 * NOTE: Because this is now async, call it with await:
 *   const user = await getUser();
 *   if (!user) window.location.href = 'login.html';
 */
async function getUserAsync() {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data?.user ?? null;
}

/**
 * getSession()
 * Returns the current Supabase session (includes access_token, refresh_token, etc.).
 */
async function getSession() {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data?.session ?? null;
}

/**
 * signOut()
 * Drop-in replacement for the localStorage signOut().
 * Clears the Supabase session and redirects to login.
 */
async function signOutUser() {
  const client = getSupabaseClient();
  if (client) await client.auth.signOut();
  // Clean up any legacy localStorage keys just in case
  localStorage.removeItem('zs-user');
  localStorage.removeItem('zs-accounts');
  window.location.href = 'login.html';
}

/**
 * requireAuth()
 * Drop-in async replacement for the synchronous requireAuth().
 * Redirects to login if no valid session exists.
 * Returns true if authenticated, false otherwise.
 *
 * Usage at the top of dashboard.html script:
 *   if (!await requireAuth()) return;
 */
async function requireAuth() {
  const session = await getSession();
  if (!session) {
    window.location.href = 'login.html';
    return false;
  }
  return true;
}

/**
 * onAuthStateChange(callback)
 * Subscribe to auth state changes (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, etc.)
 * @param {(event: string, session: object|null) => void} callback
 * @returns unsubscribe function
 *
 * Usage:
 *   const { data: { subscription } } = onAuthStateChange((event, session) => {
 *     if (event === 'SIGNED_OUT') window.location.href = 'login.html';
 *   });
 *   // Later: subscription.unsubscribe();
 */
function onAuthStateChange(callback) {
  const client = getSupabaseClient();
  if (!client) return { data: { subscription: { unsubscribe: () => { } } } };
  return client.auth.onAuthStateChange(callback);
}

// ── 5. Notes — Supabase DB helpers ──────────────────────────────────────────

/**
 * fetchNotes()
 * Returns all notes for the current user, newest first.
 * @returns {Array} array of note objects
 */
async function fetchNotes() {
  const client = getSupabaseClient();
  if (!client) return [];
  
  // Safe query: check if is_private exists or fallback if column is missing
  let { data, error } = await client
    .from('notes')
    .select('id, title, body, updated_at, is_private')
    .order('updated_at', { ascending: false });
    
  if (error && (error.message.includes('is_private') || error.code === '42703')) {
    // Fallback if is_private column is missing
    const fallback = await client
      .from('notes')
      .select('id, title, body, updated_at')
      .order('updated_at', { ascending: false });
    data = fallback.data;
    error = fallback.error;
  }
  
  if (error) { console.error('[Zenspace] fetchNotes error:', error.message); return []; }
  
  // Normalise to the shape the dashboard expects
  return (data || []).map(r => ({
    id: r.id,
    title: r.title || '',
    body: r.body || '',
    updated: new Date(r.updated_at).getTime(),
    is_private: r.is_private || false,
  }));
}

/**
 * upsertNote(note)
 * Inserts a new note or updates an existing one (matched by id).
 * @param {{ id: string, title: string, body: string }} note
 * @returns {{ error }}
 */
async function upsertNote(note) {
  const client = getSupabaseClient();
  if (!client) return { error: new Error('Supabase not initialised') };
  const user = await getUserAsync();
  if (!user) return { error: new Error('Not authenticated') };
  
  const payload = {
    id: note.id,
    user_id: user.id,
    title: note.title || '',
    body: note.body || '',
    updated_at: new Date().toISOString(),
  };
  
  if (note.hasOwnProperty('is_private')) {
    payload.is_private = note.is_private;
  }
  
  let { error } = await client.from('notes').upsert(payload, { onConflict: 'id' });
  
  if (error && (error.message.includes('is_private') || error.code === '42703')) {
    // Fallback: exclude is_private if column does not exist
    delete payload.is_private;
    const fallback = await client.from('notes').upsert(payload, { onConflict: 'id' });
    error = fallback.error;
  }
  
  if (error) console.error('[Zenspace] upsertNote error:', error.message);
  return { error };
}

/**
 * deleteNoteById(id)
 * Deletes a note by its UUID.
 * @param {string} id
 * @returns {{ error }}
 */
async function deleteNoteById(id) {
  const client = getSupabaseClient();
  if (!client) return { error: new Error('Supabase not initialised') };
  const { error } = await client.from('notes').delete().eq('id', id);
  if (error) console.error('[Zenspace] deleteNoteById error:', error.message);
  return { error };
}

// ── 6. Convenience: build a profile object matching the old zs-user shape ──
/**
 * getUserProfile()
 * Returns a plain object { email, name, loginTime } matching the old
 * localStorage format so dashboard.html can read it with minimal changes.
 */
async function getUserProfile() {
  const user = await getUserAsync();
  if (!user) return null;
  const meta = user.user_metadata || {};

  // Base profile from auth metadata
  const base = {
    email: user.email,
    name: meta.full_name || meta.name || user.email.split('@')[0],
    loginTime: new Date(user.last_sign_in_at).getTime(),
    id: user.id,
    is_admin: false,
  };

  // Enrich with profiles table row (gets is_admin, username, avatar, etc.)
  try {
    const client = getSupabaseClient();
    if (client) {
      const { data } = await client
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (data) {
        Object.assign(base, data);
      } else {
        // Auto-create/restore missing profile row so user is always discoverable!
        const rawName = meta.full_name || meta.name || user.email?.split('@')[0] || 'User';
        let cleanBase = (user.email ? user.email.split('@')[0] : 'user')
          .toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 16);
        if (cleanBase.length < 3) cleanBase = cleanBase + '_user';

        let candidate = cleanBase;
        try {
          const { data: existing } = await client.from('profiles').select('id').eq('username', candidate).maybeSingle();
          if (existing && existing.id !== user.id) {
            candidate = cleanBase + Math.floor(Math.random() * 900 + 100);
          }

          const newProf = {
            id: user.id,
            username: candidate,
            display_name: rawName,
            avatar_emoji: '🎓',
            avatar_color: '#1A1A1A',
            is_public: true
          };

          const { data: inserted } = await client
            .from('profiles')
            .upsert(newProf, { onConflict: 'id' })
            .select()
            .maybeSingle();

          if (inserted) Object.assign(base, inserted);
          else Object.assign(base, newProf);
        } catch (_) {
          Object.assign(base, { username: candidate, display_name: rawName });
        }
      }
    }
  } catch (_) { /* non-fatal — profile table may not exist */ }

  return base;
}

// ── 8. Subscription helpers ──────────────────────────────────

/**
 * checkSubscription()
 * Returns the user's subscription row if active, or null.
 * Caches in sessionStorage for 5 minutes to avoid repeated queries.
 */
async function checkSubscription() {
  const client = getSupabaseClient();
  if (!client) return null;

  // Get current user id quickly from local session, falling back to network getUser
  const session = await getSession();
  let uid = session?.user?.id;
  if (!uid) {
    const { data: { user } } = await client.auth.getUser();
    uid = user?.id;
  }
  if (!uid) return null;

  const { data, error } = await client
    .from('subscriptions')
    .select('*')
    .eq('user_id', uid)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1);

  if (error) { console.error('[Zenspace] checkSubscription error:', error.message); return null; }

  const sub = Array.isArray(data) ? data[0] : data;
  if (!sub) return null;

  const isActive = !sub.expires_at || new Date(sub.expires_at) > new Date();
  return isActive ? sub : null;
}

/**
 * invalidateSubCache()
 * Call after a successful payment to clear the 5-minute cache.
 */
function invalidateSubCache() {
  // Cache removed — checkSubscription always fetches fresh from DB
}

/**
 * sendWelcomeEmailIfNew()
 * Invokes the send-email edge function if the user hasn't received it yet.
 */
async function sendWelcomeEmailIfNew() {
  const client = getSupabaseClient();
  if (!client) return;

  const { data: { user } } = await client.auth.getUser();
  if (!user) return;

  const { data: profile } = await client
    .from('profiles')
    .select('welcome_email_sent')
    .eq('id', user.id)
    .maybeSingle();

  if (profile && !profile.welcome_email_sent) {
    const session = await getSession();
    if (!session) return;

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type: 'welcome' }),
      });
      if (res.ok) {
        await client
          .from('profiles')
          .update({ welcome_email_sent: true })
          .eq('id', user.id);
      }
    } catch (err) {
      console.error('[Zenspace] Failed to send welcome email:', err);
    }
  }
}

// ── 8. Workspace Cloud Sync (Subjects, Tasks, Goals, Finance, Focus, Budgets) ──
async function fetchWorkspace() {
  const client = getSupabaseClient();
  if (!client) return { data: {}, exists: false, error: new Error('Supabase not initialised') };
  const session = await getSession();
  let uid = session?.user?.id;
  if (!uid) {
    const user = await getUserAsync();
    uid = user?.id;
  }
  if (!uid) return { data: {}, exists: false, error: new Error('Not authenticated') };

  const { data, error } = await client
    .from('user_workspace')
    .select('data')
    .eq('user_id', uid)
    .maybeSingle();

  if (error) {
    console.error('[Zenspace] fetchWorkspace error:', error.message);
    return { data: {}, exists: false, error };
  }
  return { data: (data && data.data) || {}, exists: !!data, error: null };
}

async function patchWorkspace(patch) {
  if (!patch || typeof patch !== 'object' || !Object.keys(patch).length) return { error: null };
  const client = getSupabaseClient();
  if (!client) return { error: new Error('Supabase not initialised') };
  const session = await getSession();
  let uid = session?.user?.id;
  if (!uid) {
    const user = await getUserAsync();
    uid = user?.id;
  }
  if (!uid) return { error: new Error('Not authenticated') };

  // Prefer atomic JSONB merge RPC so concurrent tabs/iframes do not clobber each other
  const { error: rpcErr } = await client.rpc('merge_user_workspace', { p_patch: patch });
  if (!rpcErr) return { error: null };

  // Fallback if RPC wasn't created yet: read-merge-upsert
  if (rpcErr.code === 'PGRST202' || (rpcErr.message && rpcErr.message.includes('merge_user_workspace'))) {
    const { data: row, error: selErr } = await client
      .from('user_workspace')
      .select('data')
      .eq('user_id', uid)
      .maybeSingle();
    if (selErr) return { error: selErr };
    const merged = Object.assign({}, (row && row.data) || {}, patch);
    const { error: upErr } = await client
      .from('user_workspace')
      .upsert({ user_id: uid, data: merged, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    return { error: upErr };
  }

  console.error('[Zenspace] patchWorkspace error:', rpcErr.message);
  return { error: rpcErr };
}

// ── 9. Expose on window for use in inline <script> tags ──────────────────
window.ZenAuth = {
  initSupabase,
  getSupabaseClient,
  signUpWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signInWithGitHub,
  sendPasswordReset,
  updatePassword,
  getUserAsync,
  getSession,
  signOutUser,
  requireAuth,
  onAuthStateChange,
  getUserProfile,
  // Notes DB
  fetchNotes,
  upsertNote,
  deleteNoteById,
  // Workspace Sync
  fetchWorkspace,
  patchWorkspace,
  // Subscription
  checkSubscription,
  invalidateSubCache,
  sendWelcomeEmailIfNew,
};
