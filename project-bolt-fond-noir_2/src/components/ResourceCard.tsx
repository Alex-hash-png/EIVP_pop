import { Link } from 'react-router-dom';
import {
  ExternalLink,
  FileText,
  Download,
  MessageSquare,
  Link2,
  Film,
  Music,
  Image as ImageIcon,
  File,
  HelpCircle,
  Paperclip,
} from 'lucide-react';
import type { ResourceWithRelations } from '@/types/database';
import { getCategoryIcon } from '@/lib/categories';
import { formatRelative, formatBytes, getDomainFromUrl, fileMimeLabel } from '@/lib/format';
import { RESOURCES_BUCKET } from '@/lib/supabase';

function resourceTypeIcon(type: string, mime: string | null) {
  if (type === 'question') return HelpCircle;
  if (type === 'link') return Link2;
  if (mime?.startsWith('video/')) return Film;
  if (mime?.startsWith('audio/')) return Music;
  if (mime?.startsWith('image/')) return ImageIcon;
  if (mime === 'application/pdf') return FileText;
  return File;
}

interface ResourceCardProps {
  resource: ResourceWithRelations;
}

export function ResourceCard({ resource }: ResourceCardProps) {
  const Icon = resourceTypeIcon(resource.type, resource.file_mime);
  const CatIcon = getCategoryIcon(resource.category?.icon ?? null);
  const attachCount = resource.attachments?.length ?? 0;

  return (
    <Link
      to={`/ressource/${resource.id}`}
      className="group block bg-white rounded-2xl border border-stone-200 hover:border-stone-300 hover:shadow-md transition-all p-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-stone-100 text-stone-500 shrink-0">
          <Icon className="w-5 h-5" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-stone-400 mb-1">
            <CatIcon className="w-3.5 h-3.5" />
            <span>{resource.category?.name ?? 'Sans catégorie'}</span>
          </div>

          <h3 className="font-semibold text-stone-900 group-hover:text-teal-700 transition-colors line-clamp-2">
            {resource.title}
          </h3>

          {resource.type === 'question' && resource.content ? (
            <p className="text-sm text-stone-500 mt-1 line-clamp-2">{resource.content}</p>
          ) : resource.description ? (
            <p className="text-sm text-stone-500 mt-1 line-clamp-2">{resource.description}</p>
          ) : null}

          <div className="flex items-center gap-3 mt-3 text-xs text-stone-400">
            <span className="font-medium text-stone-500">
              {resource.author?.pseudo ?? 'Anonyme'}
            </span>
            <span>·</span>
            <span>{formatRelative(resource.created_at)}</span>
            {resource.type === 'link' && resource.url && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 truncate max-w-[120px]">
                  <ExternalLink className="w-3 h-3" />
                  {getDomainFromUrl(resource.url)}
                </span>
              </>
            )}
            {resource.type === 'file' && resource.file_size != null && (
              <>
                <span>·</span>
                <span>{formatBytes(resource.file_size)}</span>
              </>
            )}
            {resource.type === 'question' && attachCount > 0 && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Paperclip className="w-3 h-3" />
                  {attachCount}
                </span>
              </>
            )}
            {(resource.comment_count ?? 0) > 0 && (
              <>
                <span className="ml-auto inline-flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  {resource.comment_count}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

export function ResourceFilePreview({ resource }: { resource: ResourceWithRelations }) {
  const Icon = resourceTypeIcon(resource.type, resource.file_mime);

  if (resource.type === 'link' && resource.url) {
    return (
      <a
        href={resource.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
      >
        <ExternalLink className="w-4 h-4" />
        Ouvrir le lien — {getDomainFromUrl(resource.url)}
      </a>
    );
  }

  if (resource.type === 'file' && resource.file_path) {
    return (
      <div className="flex items-center gap-3 bg-stone-50 border border-stone-200 rounded-xl p-4">
        <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-white border border-stone-200 text-stone-500">
          <Icon className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-stone-800 truncate">
            {resource.file_name ?? 'Fichier'}
          </div>
          <div className="text-xs text-stone-400">
            {fileMimeLabel(resource.file_mime)} · {formatBytes(resource.file_size)}
          </div>
        </div>
        <a
          href={`${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/${RESOURCES_BUCKET}/${resource.file_path}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-stone-800 hover:bg-stone-900 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Ouvrir</span>
        </a>
      </div>
    );
  }

  return null;
}
