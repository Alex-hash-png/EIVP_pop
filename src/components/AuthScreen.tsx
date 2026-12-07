import { useState, type FormEvent } from 'react';
import { Loader2, MessageSquare, Mail, ArrowLeft, KeyRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

type Mode = 'signin' | 'signup' | 'forgot';

export function AuthScreen() {
  const { signIn, signUp, sendPasswordReset, verifyResetCode, recoveryMode, completePasswordReset } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');

  const [pseudo, setPseudo] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Forgot password flow
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Arrivée via le lien de l'email de réinitialisation :
  // on affiche directement l'écran "nouveau mot de passe".
  if (recoveryMode) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <img
              src="/EIVP_populaire_vf.jpg"
              alt="Logo EIVP"
              className="inline-block w-16 h-16 rounded-2xl object-cover mb-4 shadow-lg shadow-stone-900/20 ring-1 ring-stone-900/10"
            />
            <h1 className="text-2xl font-bold text-stone-900">Nouveau mot de passe</h1>
            <p className="text-stone-500 mt-2 text-sm">
              Choisis ton nouveau mot de passe pour terminer la réinitialisation.
            </p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-6 sm:p-8">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                setBusy(true);
                const { error: err } = await completePasswordReset(newPassword);
                if (err) setError(err);
                setBusy(false);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Nouveau mot de passe
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="6 caractères minimum"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>

              {error && <ErrorBox text={error} />}

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-xl transition-colors"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Enregistrer le nouveau mot de passe
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
    setInfoMsg(null);
    setResetStep('request');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setBusy(true);

    if (mode === 'signup') {
      const { error: err } = await signUp(email, password, pseudo);
      if (err) setError(err);
    } else if (mode === 'signin') {
      const { error: err } = await signIn(identifier, password);
      if (err) setError(err);
    }

    setBusy(false);
  }

  async function handleForgotRequest(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setBusy(true);

    // Résoudre l'email si on a saisi un pseudo
    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotIdentifier.trim());
    let emailForReset = forgotIdentifier.trim();
    if (!looksLikeEmail) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('email')
        .eq('pseudo', forgotIdentifier.trim())
        .maybeSingle();
      if (!prof?.email) {
        setError('Aucun compte trouvé avec ce pseudo.');
        setBusy(false);
        return;
      }
      emailForReset = prof.email;
    }

    setResetEmail(emailForReset);
    const { error: err } = await sendPasswordReset(forgotIdentifier);
    if (err) {
      setError(err);
    } else {
      setResetStep('verify');
      setInfoMsg('Un code de vérification a été envoyé à ton adresse email.');
    }
    setBusy(false);
  }

  async function handleForgotVerify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setBusy(true);

    const { error: err } = await verifyResetCode(resetEmail, resetCode, newPassword);
    if (err) {
      setError(err);
    } else {
      setInfoMsg('Mot de passe réinitialisé avec succès. Tu peux maintenant te connecter.');
      setResetStep('request');
      setMode('signin');
      setForgotIdentifier('');
      setResetCode('');
      setNewPassword('');
    }
    setBusy(false);
  }

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo / titre */}
        <div className="text-center mb-8">
          <img
            src="/EIVP_populaire_vf.jpg"
            alt="Logo EIVP"
            className="inline-block w-16 h-16 rounded-2xl object-cover mb-4 shadow-lg shadow-stone-900/20 ring-1 ring-stone-900/10"
          />
          <img
            src="/EIVP_populaire_black_vf.png"
            alt="EIVP Populaire"
            className="inline-block w-64 sm:w-72 h-auto object-contain mb-5"
          />
                    <p className="text-stone-500 mt-2 text-sm">
            Partage et consulte les ressources de ta promotion — Génie Urbain
          </p>
        </div>

        {/* Carte auth */}
        <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-6 sm:p-8">
          {/* Mode forgot — pas d'onglets, bouton retour */}
          {mode === 'forgot' ? (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 transition-colors mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à la connexion
            </button>
          ) : (
            <div className="flex gap-2 p-1 bg-stone-100 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                  mode === 'signin'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-500 hover:text-stone-700'
                }`}
              >
                Se connecter
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                  mode === 'signup'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-500 hover:text-stone-700'
                }`}
              >
                Créer un compte
              </button>
            </div>
          )}

          {/* --- FORGOT PASSWORD --- */}
          {mode === 'forgot' && resetStep === 'request' && (
            <form onSubmit={handleForgotRequest} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-stone-900 mb-1">Mot de passe oublié</h2>
                <p className="text-sm text-stone-500 mb-4">
                  Saisis ton pseudo ou ton email. Tu recevras un code de vérification par email.
                </p>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Pseudo ou email
                </label>
                <input
                  type="text"
                  required
                  value={forgotIdentifier}
                  onChange={(e) => setForgotIdentifier(e.target.value)}
                  placeholder="Ton pseudo ou ton email"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>

              {error && <ErrorBox text={error} />}
              {infoMsg && <InfoBox text={infoMsg} />}

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-xl transition-colors"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Envoyer le code
              </button>
            </form>
          )}

          {mode === 'forgot' && resetStep === 'verify' && (
            <form onSubmit={handleForgotVerify} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-stone-900 mb-1">Vérification</h2>
                <p className="text-sm text-stone-500 mb-4">
                  Saisis le code reçu par email et ton nouveau mot de passe.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Code de vérification
                </label>
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Code à 6 ou 8 chiffres"
                  maxLength={8}
                  inputMode="numeric"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all text-center tracking-widest text-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Nouveau mot de passe
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="6 caractères minimum"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>

              {error && <ErrorBox text={error} />}
              {infoMsg && <InfoBox text={infoMsg} />}

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-xl transition-colors"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Réinitialiser le mot de passe
              </button>
            </form>
          )}

          {/* --- SIGN IN / SIGN UP --- */}
          {mode === 'signin' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Pseudo ou email
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Ton pseudo ou ton email"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Mot de passe
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6 caractères minimum"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>

              {error && <ErrorBox text={error} />}

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-xl transition-colors"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Se connecter
              </button>

              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="w-full inline-flex items-center justify-center gap-1.5 text-sm text-stone-500 hover:text-teal-700 transition-colors pt-1"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Mot de passe oublié ?
              </button>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Pseudo
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={pseudo}
                  onChange={(e) => setPseudo(e.target.value)}
                  placeholder="Ton nom visible par les camarades"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@etu.u-pec.fr"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Mot de passe
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6 caractères minimum"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>

              {error && <ErrorBox text={error} />}

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-xl transition-colors"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Créer mon compte
              </button>
            </form>
          )}

          {mode !== 'forgot' && (
            <p className="text-xs text-stone-400 text-center mt-6">
              Pas de vérification d'email. Choisis un pseudo et c'est parti.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ErrorBox({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
      <MessageSquare className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}

function InfoBox({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 text-sm text-teal-700 bg-teal-50 border border-teal-200 rounded-xl px-4 py-3">
      <Mail className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}
