import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { ResourceWithRelations } from '@/types/database';

interface UseResourcesOptions {
  categoryId?: string | null;
  search?: string;
}

export function useResources(options: UseResourcesOptions = {}) {
  const { categoryId = null, search = '' } = options;
  const [resources, setResources] = useState<ResourceWithRelations[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchResources = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('resources')
      .select('*, category:categories(*), author:profiles(*)')
      .order('created_at', { ascending: false });

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    if (search.trim()) {
      query = query.or(
        `title.ilike.%${search.trim()}%,description.ilike.%${search.trim()}%,content.ilike.%${search.trim()}%`
      );
    }

    const { data, error } = await query;

    if (error) {
      console.error('useResources', error);
      setResources([]);
      setLoading(false);
      return;
    }

    const resourcesWithCount: ResourceWithRelations[] = [];
    for (const r of data ?? []) {
      const { count } = await supabase
        .from('comments')
        .select('id', { count: 'exact', head: true })
        .eq('resource_id', r.id);
      resourcesWithCount.push({ ...r, comment_count: count ?? 0 });
    }

    setResources(resourcesWithCount);
    setLoading(false);
  }, [categoryId, search]);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  return { resources, loading, refetch: fetchResources };
}
