import {
  Download,
  FileText,
  Film,
  Music,
  Image as ImageIcon,
  File,
} from 'lucide-react';
import type { Attachment } from '@/types/database';
import { formatBytes, fileMimeLabel } from '@/lib/format';
import { RESOURCES_BUCKET } from '@/lib/supabase';

export function fileIcon(mime: string | null | undefined) {
  if (mime?.startsWith('video/')) return Film;
  if (mime?.startsWith('audio/')) return Music;
  if (mime?.startsWith('image/')) return ImageIcon;
  if (mime === 'application/pdf') return FileText;
  return File;
}

function fileUrl(path: string): string {
  return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/${RESOURCES_BUCKET}/${path}`;
}

interface AttachmentListProps {
  attachments: Attachment[];
}

export function AttachmentList({ attachments }: AttachmentListProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="space-y-2">
      {attachments.map((a) => {
        const Icon = fileIcon(a.file_mime);
        return (
          <div
            key={a.id}
            className="flex items-center gap-3 bg-stone-50 border border-stone-200 rounded-xl p-3"
          >
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-stone-200 text-stone-500 shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-stone-800 truncate">{a.file_name}</div>
              <div className="text-xs text-stone-400">
                {fileMimeLabel(a.file_mime)} · {formatBytes(a.file_size)}
              </div>
            </div>
            <a
              href={fileUrl(a.file_path)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-stone-600 hover:text-stone-900 text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-white transition-colors shrink-0"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Ouvrir</span>
            </a>
          </div>
        );
      })}
    </div>
  );
}
