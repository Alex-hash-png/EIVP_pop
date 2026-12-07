import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  recoveryMode: boolean;
  exitRecoveryMode: () => void;
  completePasswordReset: (newPassword: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, pseudo: string) => Promise<{ error: string | null }>;
  signIn: (identifier: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateAvatar: (file: File) => Promise<{ error: string | null }>;
  updatePseudo: (newPseudo: string, password: string) => Promise<{ error: string | null }>;
  updateEmail: (newEmail: string, password: string) => Promise<{ error: string | null }>;
  sendPasswordReset: (identifier: string) => Promise<{ error: string | null }>;
  verifyResetCode: (email: string, token: string, newPassword: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AVATARS_BUCKET = 'avatars';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(false);

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('loadProfile error', error);
      setProfile(null);
      return;
    }

    // Auto-correction : si l'email manque dans le profil, on le synchronise
    // depuis la session auth (pour les comptes créés avant l'ajout de la colonne).
    if (data && !data.email) {
      const sessionUser = (await supabase.auth.getUser()).data.user;
      const authEmail = sessionUser?.email;
      if (authEmail) {
        await supabase.from('profiles').update({ email: authEmail }).eq('id', userId);
        data.email = authEmail;
      }
    }

    setProfile(data);
  }

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        loadProfile(data.session.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, newSession) => {
      (async () => {
        if (!mounted) return;
        setSession(newSession);
        if (event === 'PASSWORD_RECOVERY') {
          // Arrivée via le lien de l'email de réinitialisation :
          // on affiche l'écran "nouveau mot de passe".
          setRecoveryMode(true);
        }
        if (newSession?.user) {
          await loadProfile(newSession.user.id);
        } else {
          setProfile(null);
        }
        setLoading(false);
      })();
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function signUp(email: string, password: string, pseudo: string) {
    const trimmedPseudo = pseudo.trim();
    if (trimmedPseudo.length < 2) {
      return { error: 'Le pseudo doit faire au moins 2 caractères.' };
    }

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('pseudo', trimmedPseudo)
      .maybeSingle();

    if (existing) {
      return { error: 'Ce pseudo est déjà pris. Choisis-en un autre.' };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { pseudo: trimmedPseudo } },
    });

    if (error) {
      return { error: translateAuthError(error.message) };
    }

    if (data.user) {
      const { error: profileErr } = await supabase
        .from('profiles')
        .insert({ id: data.user.id, pseudo: trimmedPseudo, email });

      if (profileErr) {
        return { error: 'Compte créé mais impossible d\'enregistrer le pseudo. Réessaie de te connecter.' };
      }
      await loadProfile(data.user.id);
    }

    return { error: null };
  }

  async function signIn(identifier: string, password: string) {
    const trimmed = identifier.trim();

    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    let email = trimmed;

    if (!looksLikeEmail) {
      const { data: prof, error: lookupErr } = await supabase
        .from('profiles')
        .select('email')
        .eq('pseudo', trimmed)
        .maybeSingle();

      if (lookupErr) {
        return { error: 'Erreur lors de la recherche du pseudo.' };
      }
      if (!prof?.email) {
        return { error: 'Aucun compte trouvé avec ce pseudo.' };
      }
      email = prof.email;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { error: translateAuthError(error.message) };
    }
    return { error: null };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  async function updateAvatar(file: File) {
    if (!session?.user) return { error: 'Non connecté.' };

    const userId = session.user.id;
    const ext = file.name.split('.').pop() ?? 'jpg';
    const path = `${userId}/avatar.${ext}`;

    // Supprime l'ancien avatar s'il existe
    if (profile?.avatar_url) {
      await supabase.storage.from(AVATARS_BUCKET).remove([profile.avatar_url]);
    }

    const { error: upErr } = await supabase.storage
      .from(AVATARS_BUCKET)
      .upload(path, file, { cacheControl: '3600', upsert: true });

    if (upErr) {
      return { error: `Upload échoué: ${upErr.message}` };
    }

    const { error: dbErr } = await supabase
      .from('profiles')
      .update({ avatar_url: path })
      .eq('id', userId);

    if (dbErr) {
      return { error: dbErr.message };
    }

    await loadProfile(userId);
    return { error: null };
  }

  async function verifyPassword(password: string): Promise<boolean> {
    if (!profile?.email) return false;
    const { error } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password,
    });
    return !error;
  }

  async function updatePseudo(newPseudo: string, password: string) {
    if (!session?.user) return { error: 'Non connecté.' };
    const trimmed = newPseudo.trim();
    if (trimmed.length < 2) {
      return { error: 'Le pseudo doit faire au moins 2 caractères.' };
    }

    // Vérifie le mot de passe
    const ok = await verifyPassword(password);
    if (!ok) {
      return { error: 'Mot de passe incorrect.' };
    }

    // Vérifie l'unicité du pseudo
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('pseudo', trimmed)
      .neq('id', session.user.id)
      .maybeSingle();

    if (existing) {
      return { error: 'Ce pseudo est déjà pris.' };
    }

    const { error: dbErr } = await supabase
      .from('profiles')
      .update({ pseudo: trimmed })
      .eq('id', session.user.id);

    if (dbErr) {
      return { error: dbErr.message };
    }

    // Met à jour les métadonnées auth
    await supabase.auth.updateUser({ data: { pseudo: trimmed } });
    await loadProfile(session.user.id);
    return { error: null };
  }

  async function updateEmail(newEmail: string, password: string) {
    if (!session?.user) return { error: 'Non connecté.' };
    const trimmed = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return { error: 'Email invalide.' };
    }

    // Vérifie le mot de passe
    const ok = await verifyPassword(password);
    if (!ok) {
      return { error: 'Mot de passe incorrect.' };
    }

    // Met à jour l'email dans auth.users
    const { error: authErr } = await supabase.auth.updateUser({ email: trimmed });
    if (authErr) {
      return { error: translateAuthError(authErr.message) };
    }

    // Met à jour l'email dans profiles
    const { error: dbErr } = await supabase
      .from('profiles')
      .update({ email: trimmed })
      .eq('id', session.user.id);

    if (dbErr) {
      return { error: dbErr.message };
    }

    await loadProfile(session.user.id);
    return { error: null };
  }

  async function sendPasswordReset(identifier: string) {
    const trimmed = identifier.trim();
    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    let email = trimmed;

    if (!looksLikeEmail) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('email')
        .eq('pseudo', trimmed)
        .maybeSingle();

      if (!prof?.email) {
        return { error: 'Aucun compte trouvé avec ce pseudo.' };
      }
      email = prof.email;
    }

    // Utilise signInWithOtp qui envoie un code à 6 chiffres par email.
    // IMPORTANT : ne PAS passer emailRedirectTo — sa présence pousse Supabase
    // vers l'envoi d'un lien magique au lieu du code OTP.
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });
    if (error) {
      return { error: translateAuthError(error.message) };
    }
    return { error: null };
  }

  function exitRecoveryMode() {
    setRecoveryMode(false);
  }

  async function completePasswordReset(newPassword: string) {
    const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
    if (updateErr) {
      return { error: translateAuthError(updateErr.message) };
    }
    await supabase.auth.signOut();
    setRecoveryMode(false);
    return { error: null };
  }

  async function verifyResetCode(email: string, token: string, newPassword: string) {
    // Valide le code à 6 chiffres reçu par email, puis met à jour le mot de passe.
    const { data: verifyData, error: verifyErr } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'email',
    });

    if (verifyErr) {
      return { error: 'Code de vérification incorrect ou expiré.' };
    }

    // Une fois vérifié, on a une session. On met à jour le mot de passe.
    if (verifyData.session) {
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) {
        return { error: translateAuthError(updateErr.message) };
      }
      // Déconnexion après reset
      await supabase.auth.signOut();
    }

    return { error: null };
  }

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    profile,
    loading,
    recoveryMode,
    exitRecoveryMode,
    completePasswordReset,
    signUp,
    signIn,
    signOut,
    updateAvatar,
    updatePseudo,
    updateEmail,
    sendPasswordReset,
    verifyResetCode,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function translateAuthError(msg: string): string {
  if (msg.includes('Invalid login credentials')) {
    return 'Identifiant ou mot de passe incorrect.';
  }
  if (msg.includes('User already registered')) {
    return 'Un compte existe déjà avec cet email.';
  }
  if (msg.includes('Password should be at least')) {
    return 'Le mot de passe doit faire au moins 6 caractères.';
  }
  if (msg.includes('Unable to validate email')) {
    return 'Email invalide.';
  }
  if (msg.includes('Email rate limit exceeded')) {
    return 'Trop de tentatives. Réessaie dans quelques minutes.';
  }
  return msg;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
