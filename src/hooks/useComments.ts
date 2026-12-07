import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { CommentWithAuthor } from '@/types/database';

export function useComments(resourceId: string | null) {
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchComments = useCallback(async () => {
    if (!resourceId) {
      setComments([]);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('comments')
      .select('*, author:profiles(*), attachments:comment_attachments(*)')
      .eq('resource_id', resourceId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('useComments', error);
      setComments([]);
    } else {
      setComments(data ?? []);
    }
    setLoading(false);
  }, [resourceId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  return { comments, loading, refetch: fetchComments };
}
