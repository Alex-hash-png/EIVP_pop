import { useState, useEffect, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Trash2, Send, Loader2, MessageSquare, Calendar, User, Paperclip, X,
} from 'lucide-react';
import { supabase, RESOURCES_BUCKET } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useComments } from '@/hooks/useComments';
import { getCategoryIcon } from '@/lib/categories';
import { formatRelative, formatDate, formatBytes } from '@/lib/format';
import { ResourceFilePreview } from '@/components/ResourceCard';
import { AttachmentList } from '@/components/AttachmentList';
import type { ResourceWithRelations, CommentAttachment } from '@/types/database';

export function ResourceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [resource, setResource] = useState<ResourceWithRelations | null>(null);
  const [resourceAttachments, setResourceAttachments] = useState<CommentAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const { comments, loading: commentsLoading, refetch } = useComments(id ?? null);

  const [commentText, setCommentText] = useState('');
  const [commentFiles, setCommentFiles] = useState<File[]>([]);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    supabase
      .from('resources')
      .select('*, category:categories(*), author:profiles(*)')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error('ResourceDetailPage', error);
        setResource(data ?? null);
        setLoading(false);
      });

    // Fetch resource attachments (for questions)
    if (id) {
      supabase
        .from('resource_attachments')
        .select('*')
        .eq('resource_id', id)
        .then(({ data }) => setResourceAttachments((data as CommentAttachment[]) ?? []));
    }
  }, [id]);

  async function uploadFile(f: File): Promise<{
    file_path: string; file_name: string; file_size: number; file_mime: string | null;
  }> {
    if (!user) throw new Error('Non connecté');
    const ext = f.name.split('.').pop() ?? '';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const filePath = `${user.id}/${safeName}`;
    const { error: upErr } = await supabase.storage
      .from(RESOURCES_BUCKET)
      .upload(filePath, f, { cacheControl: '3600', upsert: false });
    if (upErr) throw new Error(`Upload échoué: ${upErr.message}`);
    return { file_path: filePath, file_name: f.name, file_size: f.size, file_mime: f.type || null };
  }

  async function handleComment(e: FormEvent) {
    e.preventDefault();
    if (!commentText.trim() && commentFiles.length === 0) return;
    if (!id) return;
    setPosting(true);
    setError(null);

    try {
      const { data: inserted, error: err } = await supabase
        .from('comments')
        .insert({ resource_id: id, content: commentText.trim() || null })
        .select('id')
        .single();

      if (err) throw new Error(err.message);

      if (commentFiles.length > 0) {
        const records = [];
        for (const f of commentFiles) {
          const up = await uploadFile(f);
          records.push({ comment_id: inserted.id, ...up });
        }
        const { error: attErr } = await supabase
          .from('comment_attachments')
          .insert(records);
        if (attErr) throw new Error(attErr.message);
      }

      setCommentText('');
      setCommentFiles([]);
      refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setPosting(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    const { error: err } = await supabase.from('comments').delete().eq('id', commentId);
    if (err) { setError(err.message); return; }
    refetch();
  }

  async function handleDeleteResource() {
    if (!resource || !id) return;
    if (!confirm('Supprimer cette ressource ? Cette action est définitive.')) return;

    if (resource.file_path) {
      await supabase.storage.from(RESOURCES_BUCKET).remove([resource.file_path]);
    }
    const paths = resourceAttachments.map((a) => a.file_path);
    if (paths.length) await supabase.storage.from(RESOURCES_BUCKET).remove(paths);

    const { error: err } = await supabase.from('resources').delete().eq('id', id);
    if (err) { setError(err.message); return; }
    window.location.href = '#/';
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-5 w-20 bg-stone-100 rounded" />
          <div className="h-8 w-3/4 bg-stone-100 rounded" />
          <div className="h-4 w-1/2 bg-stone-100 rounded" />
          <div className="h-24 bg-stone-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <p className="text-stone-500">Cette ressource n'existe pas ou a été supprimée.</p>
        <Link to="/" className="text-teal-600 hover:underline mt-3 inline-block">
          Retour à l'accueil
        </Link>
      </div>
    );
  }

  const CatIcon = getCategoryIcon(resource.category?.icon ?? null);
  const isOwner = user?.id === resource.user_id;
  const isQuestion = resource.type === 'question';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 transition-colors mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour
      </Link>

      <article className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 mb-6">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 bg-teal-50 rounded-full px-3 py-1 mb-4">
          <CatIcon className="w-3.5 h-3.5" />
          {resource.category?.name ?? 'Sans catégorie'}
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-stone-900 mb-3">{resource.title}</h1>

        {/* Question content */}
        {isQuestion && resource.content && (
          <div className="text-stone-700 whitespace-pre-wrap bg-stone-50 border border-stone-100 rounded-xl p-4 mb-5">
            {resource.content}
          </div>
        )}

        {/* Regular description */}
        {!isQuestion && resource.description && (
          <p className="text-stone-600 whitespace-pre-wrap mb-5">{resource.description}</p>
        )}

        {/* Link / single file */}
        {!isQuestion && (
          <div className="mb-5">
            <ResourceFilePreview resource={resource} />
          </div>
        )}

        {/* Question attachments */}
        {isQuestion && resourceAttachments.length > 0 && (
          <div className="mb-5">
            <AttachmentList attachments={resourceAttachments} />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 text-sm text-stone-400 pt-4 border-t border-stone-100">
          <span className="inline-flex items-center gap-1.5">
            <User className="w-4 h-4" />
            <span className="font-medium text-stone-600">
              {resource.author?.pseudo ?? 'Anonyme'}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-4 h-4" />
            {formatDate(resource.created_at)}
          </span>
          {isOwner && (
            <button
              onClick={handleDeleteResource}
              className="ml-auto inline-flex items-center gap-1.5 text-sm text-red-500 hover:text-red-700 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Supprimer
            </button>
          )}
        </div>
      </article>

      {/* Comments / Answers */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8">
        <div className="flex items-center gap-2 mb-5">
          <MessageSquare className="w-5 h-5 text-stone-400" />
          <h2 className="font-semibold text-stone-900">
            {isQuestion ? 'Réponses' : 'Commentaires'} {comments.length > 0 && `(${comments.length})`}
          </h2>
        </div>

        {/* Comment form with file attachments */}
        <form onSubmit={handleComment} className="mb-6">
          <textarea
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            rows={3}
            placeholder={isQuestion ? 'Écris ta réponse...' : 'Écris un commentaire...'}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all resize-none text-sm"
          />

          {/* Selected files preview */}
          {commentFiles.length > 0 && (
            <div className="mt-2 space-y-1.5">
              {commentFiles.map((f, i) => (
                <div key={i} className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                  <Paperclip className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  <span className="text-xs text-stone-600 truncate flex-1">{f.name}</span>
                  <span className="text-xs text-stone-400">{formatBytes(f.size)}</span>
                  <button
                    type="button"
                    onClick={() => setCommentFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    className="p-0.5 rounded text-stone-300 hover:text-red-500 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between mt-2">
            {error && <span className="text-xs text-red-600">{error}</span>}
            <div className="ml-auto flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 cursor-pointer px-3 py-2 rounded-lg hover:bg-stone-100 transition-colors">
                <Paperclip className="w-4 h-4" />
                <span className="hidden sm:inline">Joindre</span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    setCommentFiles((prev) => [...prev, ...files]);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="submit"
                disabled={posting || (!commentText.trim() && commentFiles.length === 0)}
                className="inline-flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
              >
                {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Publier
              </button>
            </div>
          </div>
        </form>

        {commentsLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="animate-pulse flex gap-3">
                <div className="w-8 h-8 rounded-full bg-stone-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 bg-stone-100 rounded" />
                  <div className="h-4 w-full bg-stone-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : comments.length === 0 ? (
          <p className="text-sm text-stone-400 text-center py-6">
            {isQuestion ? 'Aucune réponse pour l\'instant. Sois le premier à répondre !' : 'Aucun commentaire pour l\'instant. Lance la discussion !'}
          </p>
        ) : (
          <ul className="space-y-5">
            {comments.map((c) => {
              const isCommentOwner = user?.id === c.user_id;
              return (
                <li key={c.id} className="flex gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-stone-200 text-stone-600 text-xs font-semibold shrink-0">
                    {c.author?.pseudo?.charAt(0).toUpperCase() ?? '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-stone-800">
                        {c.author?.pseudo ?? 'Anonyme'}
                      </span>
                      <span className="text-xs text-stone-400">{formatRelative(c.created_at)}</span>
                      {isCommentOwner && (
                        <button
                          onClick={() => handleDeleteComment(c.id)}
                          className="ml-auto p-1 rounded text-stone-300 hover:text-red-500 transition-colors"
                          aria-label="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {c.content && (
                      <p className="text-sm text-stone-600 whitespace-pre-wrap mb-2">{c.content}</p>
                    )}
                    {c.attachments && c.attachments.length > 0 && (
                      <div className="mt-2">
                        <AttachmentList attachments={c.attachments} />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
