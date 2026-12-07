import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { CommentWithAuthor, Resource } from '@/types/database';

interface ReceivedComment extends CommentWithAuthor {
  resource: Pick<Resource, 'id' | 'title'>;
}

export function useReceivedComments() {
  const [unread, setUnread] = useState<ReceivedComment[]>([]);
  const [allReceived, setAllReceived] = useState<ReceivedComment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchReceived = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setUnread([]);
      setAllReceived([]);
      setLoading(false);
      return;
    }

    // Récupère les ressources de l'utilisateur
    const { data: myResources, error: rErr } = await supabase
      .from('resources')
      .select('id, title, user_id')
      .eq('user_id', user.id);

    if (rErr || !myResources || myResources.length === 0) {
      setUnread([]);
      setAllReceived([]);
      setLoading(false);
      return;
    }

    const resourceIds = myResources.map((r) => r.id);
    const resourceMap = new Map(myResources.map((r) => [r.id, r]));

    // Récupère les commentaires sur ces ressources, sauf les siens
    const { data: comments, error: cErr } = await supabase
      .from('comments')
      .select('*, author:profiles(*)')
      .in('resource_id', resourceIds)
      .neq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (cErr) {
      console.error('useReceivedComments', cErr);
      setUnread([]);
      setAllReceived([]);
      setLoading(false);
      return;
    }

    const enriched: ReceivedComment[] = (comments ?? []).map((c) => ({
      ...c,
      resource: resourceMap.get(c.resource_id) ?? { id: c.resource_id, title: 'Ressource supprimée' },
    }));

    setAllReceived(enriched);

    // Marque comme non-lus les commentaires créés dans les dernières 24h
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const seenIds = loadSeenIds();
    const fresh = enriched.filter(
      (c) => !seenIds.has(c.id) && new Date(c.created_at).getTime() > oneDayAgo
    );
    setUnread(fresh);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchReceived();
  }, [fetchReceived]);

  const markAllSeen = useCallback(() => {
    const ids = new Set(allReceived.map((c) => c.id));
    saveSeenIds(ids);
    setUnread([]);
  }, [allReceived]);

  return { unread, allReceived, loading, refetch: fetchReceived, markAllSeen };
}

const STORAGE_KEY = 'eivp_seen_comment_ids';

function loadSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(arr);
  } catch {
    return new Set();
  }
}

function saveSeenIds(ids: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // ignore quota errors
  }
}
