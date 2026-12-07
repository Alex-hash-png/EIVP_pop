import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Link2, Upload, File as FileIcon, X, HelpCircle, Paperclip } from 'lucide-react';
import { useCategories } from '@/hooks/useCategories';
import { getCategoryIcon } from '@/lib/categories';
import { supabase, RESOURCES_BUCKET } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { formatBytes } from '@/lib/format';
import type { ResourceType } from '@/types/database';

export function SharePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { categories } = useCategories();

  const [type, setType] = useState<ResourceType>('link');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [questionFiles, setQuestionFiles] = useState<File[]>([]);
  const [rootId, setRootId] = useState<string>('');
  const [subId, setSubId] = useState<string>('');
  const [subSubId, setSubSubId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const rootCats = useMemo(() => categories.filter((c) => c.parent_id === null), [categories]);
  const subcats = useMemo(
    () => categories.filter((c) => c.parent_id === rootId || null),
    [categories, rootId]
  );
  const subsubcats = useMemo(
    () => categories.filter((c) => c.parent_id === subId || null),
    [categories, subId]
  );

  const categoryId = subSubId || subId || rootId;

  async function uploadFile(f: File, userId: string): Promise<{
    file_path: string; file_name: string; file_size: number; file_mime: string | null;
  }> {
    const ext = f.name.split('.').pop() ?? '';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const filePath = `${userId}/${safeName}`;
    const { error: upErr } = await supabase.storage
      .from(RESOURCES_BUCKET)
      .upload(filePath, f, { cacheControl: '3600', upsert: false });
    if (upErr) throw new Error(`Upload échoué: ${upErr.message}`);
    return { file_path: filePath, file_name: f.name, file_size: f.size, file_mime: f.type || null };
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) { setError('Le titre est requis.'); return; }
    if (!categoryId) { setError('Choisis une catégorie.'); return; }

    if (type === 'link' && !url.trim()) { setError("L'URL est requise pour un lien."); return; }
    if (type === 'file' && !file) { setError('Sélectionne un fichier.'); return; }
    if (type === 'question' && !content.trim() && questionFiles.length === 0) {
      setError("Écris ta question ou joins au moins un fichier."); return;
    }

    setBusy(true);

    try {
      let filePath: string | null = null;
      let fileName: string | null = null;
      let fileSize: number | null = null;
      let fileMime: string | null = null;

      if (type === 'file' && file && user) {
        const up = await uploadFile(file, user.id);
        filePath = up.file_path;
        fileName = up.file_name;
        fileSize = up.file_size;
        fileMime = up.file_mime;
      }

      const insertData = {
        title: title.trim(),
        description: type === 'question' ? null : (description.trim() || null),
        content: type === 'question' ? (content.trim() || null) : null,
        type,
        url: type === 'link' ? url.trim() : null,
        file_path: filePath,
        file_name: fileName,
        file_size: fileSize,
        file_mime: fileMime,
        category_id: categoryId,
      };

      const { data: inserted, error: insErr } = await supabase
        .from('resources')
        .insert(insertData)
        .select('id')
        .single();

      if (insErr) throw new Error(insErr.message);

      // Upload des fichiers attachés à la question
      if (type === 'question' && questionFiles.length > 0 && user) {
        const records = [];
        for (const f of questionFiles) {
          const up = await uploadFile(f, user.id);
          records.push({ resource_id: inserted.id, ...up });
        }
        const { error: attErr } = await supabase
          .from('resource_attachments')
          .insert(records);
        if (attErr) throw new Error(attErr.message);
      }

      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour
      </Link>

      <h1 className="text-2xl font-bold text-stone-900 mb-1">Partager une ressource</h1>
      <p className="text-stone-500 text-sm mb-8">
        Un lien, un fichier, ou une question avec pièces jointes.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Type */}
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-2">Type</label>
          <div className="grid grid-cols-3 gap-3">
            <TypeButton
              active={type === 'link'}
              onClick={() => setType('link')}
              icon={Link2}
              label="Lien"
              hint="YouTube, Drive..."
            />
            <TypeButton
              active={type === 'file'}
              onClick={() => setType('file')}
              icon={Upload}
              label="Fichier"
              hint="PDF, image..."
            />
            <TypeButton
              active={type === 'question'}
              onClick={() => setType('question')}
              icon={HelpCircle}
              label="Question"
              hint="Texte + fichiers"
            />
          </div>
        </div>

        {/* Titre */}
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">Titre *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={type === 'question' ? 'Ex: Comment calculer le débit de pointe ?' : 'Ex: Cours sur les équations différentielles'}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
          />
        </div>

        {/* Description (pour lien/fichier) */}
        {type !== 'question' && (
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">
              Description <span className="text-stone-400 font-normal">(optionnel)</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Pourquoi cette ressource est utile ? Ce qu'elle couvre..."
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all resize-none"
            />
          </div>
        )}

        {/* Contenu de la question */}
        {type === 'question' && (
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">Ta question *</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              placeholder="Décris ta question en détail. Les camarades pourront y répondre avec du texte et des fichiers."
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all resize-none"
            />
          </div>
        )}

        {/* URL pour lien */}
        {type === 'link' && (
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">URL *</label>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
            />
          </div>
        )}

        {/* Fichier unique pour type 'file' */}
        {type === 'file' && (
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">Fichier *</label>
            {file ? (
              <FileChip file={file} onRemove={() => setFile(null)} />
            ) : (
              <FileDropzone onFiles={(files) => files[0] && setFile(files[0])} />
            )}
          </div>
        )}

        {/* Fichiers multiples pour question */}
        {type === 'question' && (
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">
              Fichiers joints <span className="text-stone-400 font-normal">(optionnel)</span>
            </label>
            <div className="space-y-2">
              {questionFiles.map((f, i) => (
                <FileChip
                  key={i}
                  file={f}
                  onRemove={() => setQuestionFiles((prev) => prev.filter((_, idx) => idx !== i))}
                />
              ))}
              <FileDropzone
                onFiles={(files) => setQuestionFiles((prev) => [...prev, ...files])}
                multi
              />
            </div>
          </div>
        )}

        {/* Catégories — 3 niveaux */}
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">Catégorie *</label>
          <select
            value={rootId}
            onChange={(e) => { setRootId(e.target.value); setSubId(''); setSubSubId(''); }}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
          >
            <option value="">Choisir une catégorie...</option>
            {rootCats.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>

          {subcats.length > 0 && (
            <select
              value={subId}
              onChange={(e) => { setSubId(e.target.value); setSubSubId(''); }}
              className="w-full px-4 py-2.5 mt-3 rounded-xl border border-stone-300 text-stone-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
            >
              <option value="">Sous-catégorie (optionnel)...</option>
              {subcats.map((sub) => (
                <option key={sub.id} value={sub.id}>{sub.name}</option>
              ))}
            </select>
          )}

          {subsubcats.length > 0 && (
            <select
              value={subSubId}
              onChange={(e) => setSubSubId(e.target.value)}
              className="w-full px-4 py-2.5 mt-3 rounded-xl border border-stone-300 text-stone-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
            >
              <option value="">Sous-sous-catégorie (optionnel)...</option>
              {subsubcats.map((ss) => (
                <option key={ss.id} value={ss.id}>{ss.name}</option>
              ))}
            </select>
          )}
        </div>

        {error && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-medium px-6 py-2.5 rounded-xl transition-colors"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {busy ? 'Publication...' : 'Publier'}
          </button>
          <Link
            to="/"
            className="text-sm text-stone-500 hover:text-stone-800 px-4 py-2.5 transition-colors"
          >
            Annuler
          </Link>
        </div>
      </form>
    </div>
  );
}

function TypeButton({
  active, onClick, icon: Icon, label, hint,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Link2;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center ${
        active ? 'border-teal-500 bg-teal-50' : 'border-stone-200 hover:border-stone-300'
      }`}
    >
      <Icon className={`w-5 h-5 ${active ? 'text-teal-600' : 'text-stone-400'}`} />
      <div className="text-sm font-medium text-stone-800">{label}</div>
      <div className="text-xs text-stone-400">{hint}</div>
    </button>
  );
}

function FileChip({ file, onRemove }: { file: File; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 rounded-xl p-3">
      <FileIcon className="w-5 h-5 text-teal-600 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-stone-800 truncate">{file.name}</div>
        <div className="text-xs text-stone-500">{formatBytes(file.size)}</div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="p-1.5 rounded-lg hover:bg-teal-100 text-stone-400 hover:text-stone-700 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function FileDropzone({ onFiles, multi }: { onFiles: (files: File[]) => void; multi?: boolean }) {
  return (
    <label className="flex flex-col items-center justify-center gap-2 py-6 border-2 border-dashed border-stone-300 rounded-xl cursor-pointer hover:border-teal-400 hover:bg-teal-50/50 transition-all">
      <div className="flex items-center gap-1.5 text-stone-400">
        {multi ? <Paperclip className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
        <span className="text-sm">
          {multi ? 'Ajouter des fichiers' : 'Clique pour sélectionner un fichier'}
        </span>
      </div>
      <span className="text-xs text-stone-400">Vidéo, audio, PDF, image, document...</span>
      <input
        type="file"
        multiple={multi}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = '';
        }}
      />
    </label>
  );
}
