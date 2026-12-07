import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, LogOut, Plus, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useReceivedComments } from '@/hooks/useReceivedComments';
import { formatRelative } from '@/lib/format';

export function NavBar() {
  const { profile, signOut } = useAuth();
  const { unread, allReceived, markAllSeen, refetch } = useReceivedComments();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Rafraîchit les notifications au montage
  useEffect(() => {
    refetch();
  }, [refetch]);

  // Ferme le panneau au clic extérieur
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    if (notifOpen) {
      document.addEventListener('mousedown', handleClick);
      return () => document.removeEventListener('mousedown', handleClick);
    }
  }, [notifOpen]);

  function openNotifs() {
    setNotifOpen((prev) => !prev);
    if (!notifOpen) {
      // Marque comme vus à l'ouverture
      setTimeout(() => markAllSeen(), 800);
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-stone-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <img
              src="/EIVP_populaire_vf.jpg"
              alt="Logo EIVP"
              className="w-9 h-9 rounded-xl object-cover shadow-sm ring-1 ring-stone-900/10 transition-transform group-hover:scale-105"
            />
            <img
              src="/EIVP_populaire_black_vf.png"
              alt="EIVP Populaire"
              className="w-32 h-9 object-contain transition-transform group-hover:scale-105"
            />
          </Link>

          {/* Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={openNotifs}
                className="relative p-2 rounded-lg hover:bg-stone-100 text-stone-600 hover:text-stone-900 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unread.length > 0 && (
                  <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold text-white bg-red-500 rounded-full ring-2 ring-white">
                    {unread.length > 9 ? '9+' : unread.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-lg border border-stone-200 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100">
                    <h3 className="font-semibold text-stone-900 text-sm">Commentaires reçus</h3>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="p-1 rounded hover:bg-stone-100 text-stone-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto">
                    {allReceived.length === 0 ? (
                      <div className="px-4 py-10 text-center text-sm text-stone-400">
                        Aucun commentaire reçu pour l'instant.
                      </div>
                    ) : (
                      <ul className="divide-y divide-stone-50">
                        {allReceived.map((c) => (
                          <li key={c.id}>
                            <Link
                              to={`/ressource/${c.resource_id}`}
                              onClick={() => setNotifOpen(false)}
                              className="block px-4 py-3 hover:bg-stone-50 transition-colors"
                            >
                              <div className="flex items-center gap-2 text-xs text-stone-400 mb-1">
                                <span className="font-medium text-teal-700">
                                  {c.author?.pseudo ?? 'Quelqu\'un'}
                                </span>
                                <span>·</span>
                                <span>{formatRelative(c.created_at)}</span>
                                {unread.find((u) => u.id === c.id) && (
                                  <span className="ml-auto w-2 h-2 rounded-full bg-teal-500" />
                                )}
                              </div>
                              <p className="text-sm text-stone-700 line-clamp-2">{c.content}</p>
                              <p className="text-xs text-stone-400 mt-1 truncate">
                                sur « {c.resource.title} »
                              </p>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bouton partager */}
            <Link
              to="/partager"
              className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-3 sm:px-4 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Partager</span>
            </Link>

            {/* Profil + déconnexion */}
            <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-stone-200">
              <Link
                to="/profil"
                className="flex items-center justify-center w-8 h-8 rounded-full overflow-hidden bg-stone-200 text-stone-600 text-sm font-semibold hover:ring-2 hover:ring-teal-500 transition-all"
              >
                {profile?.avatar_url ? (
                  <img
                    src={`${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/avatars/${profile.avatar_url}`}
                    alt={profile.pseudo}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profile?.pseudo?.charAt(0).toUpperCase() ?? '?'
                )}
              </Link>
              <span className="hidden sm:inline text-sm font-medium text-stone-700 max-w-[120px] truncate">
                {profile?.pseudo}
              </span>
              <button
                onClick={signOut}
                className="p-2 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-700 transition-colors"
                aria-label="Se déconnecter"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
