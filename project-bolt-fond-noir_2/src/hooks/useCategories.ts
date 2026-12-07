import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Category } from '@/types/database';

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          console.error('useCategories', error);
        }
        setCategories(data ?? []);
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return { categories, loading };
}

export function useRootCategories(categories: Category[]) {
  return categories.filter((c) => c.parent_id === null);
}

export function useSubcategories(categories: Category[], parentId: string | null) {
  return categories.filter((c) => c.parent_id === parentId);
}

export function useCategoryMap(categories: Category[]) {
  return useCallback(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories])();
}
