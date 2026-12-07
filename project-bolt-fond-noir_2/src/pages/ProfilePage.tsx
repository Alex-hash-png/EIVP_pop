import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Camera, Loader2, Mail, AtSign, Lock, Check, User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { formatDate } from '@/lib/format';

const AVATARS_BUCKET = 'avatars';

function avatarUrl(path: string | null): string | null {
  if (!path) return null;
  return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/${AVATARS_BUCKET}/${path}`;
}

export function ProfilePage() {
  const { profile, user, updateAvatar, updatePseudo, updateEmail } = useAuth();

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Pseudo edit
  const [editingPseudo, setEditingPseudo] = useState(false);
  const [newPseudo, setNewPseudo] = useState('');
  const [pseudoPassword, setPseudoPassword] = useState('');
  const [pseudoBusy, setPseudoBusy] = useState(false);
  const [pseudoMsg, setPseudoMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Email edit
  const [editingEmail, setEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    setAvatarError(null);
    const { error } = await updateAvatar(file);
    if (error) setAvatarError(error);
    setAvatarBusy(false);
    e.target.value = '';
  }

  async function handlePseudoSubmit(e: FormEvent) {
    e.preventDefault();
    setPseudoBusy(true);
    setPseudoMsg(null);
    const { error } = await updatePseudo(newPseudo, pseudoPassword);
    if (error) {
      setPseudoMsg({ type: 'err', text: error });
    } else {
      setPseudoMsg({ type: 'ok', text: 'Pseudo modifié avec succès.' });
      setEditingPseudo(false);
      setNewPseudo('');
      setPseudoPassword('');
    }
    setPseudoBusy(false);
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setEmailBusy(true);
    setEmailMsg(null);
    const { error } = await updateEmail(newEmail, emailPassword);
    if (error) {
      setEmailMsg({ type: 'err', text: error });
    } else {
      setEmailMsg({ type: 'ok', text: 'Email modifié avec succès.' });
      setEditingEmail(false);
      setNewEmail('');
      setEmailPassword('');
    }
    setEmailBusy(false);
  }

  if (!profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center text-stone-500">
        Profil indisponible.
      </div>
    );
  }

  const avatar = avatarUrl(profile.avatar_url);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour
      </Link>

      <h1 className="text-2xl font-bold text-stone-900 mb-8">Mon profil</h1>

      {/* Carte profil */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 mb-6">
        {/* Avatar + pseudo */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative shrink-0">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-stone-200 flex items-center justify-center">
              {avatar ? (
                <img src={avatar} alt={profile.pseudo} className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-stone-500">
                  {profile.pseudo.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={avatarBusy}
              className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center shadow-md transition-colors disabled:opacity-60"
              aria-label="Changer la photo"
            >
              {avatarBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-lg font-semibold text-stone-900">{profile.pseudo}</div>
            <div className="text-sm text-stone-500">{profile.email ?? '—'}</div>
            <div className="text-xs text-stone-400 mt-0.5">
              Membre depuis le {formatDate(profile.created_at)}
            </div>
          </div>
        </div>

        {avatarError && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2 mb-4">
            {avatarError}
          </div>
        )}

        {/* Infos */}
        <div className="space-y-4 pt-4 border-t border-stone-100">
          {/* Pseudo */}
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-stone-100 text-stone-400 shrink-0">
              <AtSign className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-stone-400">Pseudo</div>
              {editingPseudo ? (
                <form onSubmit={handlePseudoSubmit} className="mt-1 space-y-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={newPseudo}
                    onChange={(e) => setNewPseudo(e.target.value)}
                    placeholder="Nouveau pseudo"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
                    <input
                      type="password"
                      required
                      value={pseudoPassword}
                      onChange={(e) => setPseudoPassword(e.target.value)}
                      placeholder="Mot de passe (confirmation)"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={pseudoBusy}
                      className="inline-flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
                    >
                      {pseudoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      Confirmer
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEditingPseudo(false); setPseudoMsg(null); }}
                      className="text-sm text-stone-500 hover:text-stone-800 px-2 py-1.5"
                    >
                      Annuler
                    </button>
                  </div>
                  {pseudoMsg && (
                    <div className={`text-xs ${pseudoMsg.type === 'ok' ? 'text-teal-700' : 'text-red-600'}`}>
                      {pseudoMsg.text}
                    </div>
                  )}
                </form>
              ) : (
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-sm text-stone-800 font-medium">{profile.pseudo}</span>
                  <button
                    onClick={() => { setEditingPseudo(true); setPseudoMsg(null); }}
                    className="text-xs text-teal-600 hover:text-teal-800 font-medium"
                  >
                    Modifier
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Email */}
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-stone-100 text-stone-400 shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-stone-400">Email</div>
              {editingEmail ? (
                <form onSubmit={handleEmailSubmit} className="mt-1 space-y-2">
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Nouvel email"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
                    <input
                      type="password"
                      required
                      value={emailPassword}
                      onChange={(e) => setEmailPassword(e.target.value)}
                      placeholder="Mot de passe (confirmation)"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={emailBusy}
                      className="inline-flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
                    >
                      {emailBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      Confirmer
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEditingEmail(false); setEmailMsg(null); }}
                      className="text-sm text-stone-500 hover:text-stone-800 px-2 py-1.5"
                    >
                      Annuler
                    </button>
                  </div>
                  {emailMsg && (
                    <div className={`text-xs ${emailMsg.type === 'ok' ? 'text-teal-700' : 'text-red-600'}`}>
                      {emailMsg.text}
                    </div>
                  )}
                </form>
              ) : (
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-sm text-stone-800 font-medium truncate">
                    {profile.email ?? '—'}
                  </span>
                  <button
                    onClick={() => { setEditingEmail(true); setEmailMsg(null); }}
                    className="text-xs text-teal-600 hover:text-teal-800 font-medium"
                  >
                    Modifier
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* User ID (read-only, informational) */}
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-stone-100 text-stone-400 shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-stone-400">Identifiant unique</div>
              <div className="text-sm text-stone-500 font-mono mt-0.5 truncate">
                {user?.id ?? '—'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
