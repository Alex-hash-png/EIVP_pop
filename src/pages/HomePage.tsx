import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, FolderOpen, ChevronRight } from 'lucide-react';
import { useCategories } from '@/hooks/useCategories';
import { useResources } from '@/hooks/useResources';
import { ResourceCard } from '@/components/ResourceCard';
import { getCategoryIcon } from '@/lib/categories';
import type { Category } from '@/types/database';

const RECO_SLUG = 'recommandations';

export function HomePage() {
  const { categories, loading: catLoading } = useCategories();

  const [selectedRoot, setSelectedRoot] = useState<string | null>(null);
  const [selectedSub, setSelectedSub] = useState<string | null>(null);
  const [selectedSubSub, setSelectedSubSub] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const rootCats = useMemo(() => categories.filter((c) => c.parent_id === null), [categories]);
  const subcats = useMemo(
    () => categories.filter((c) => c.parent_id === selectedRoot),
    [categories, selectedRoot]
  );
  const subsubcats = useMemo(
    () => categories.filter((c) => c.parent_id === selectedSub),
    [categories, selectedSub]
  );

  const activeCategoryId = selectedSubSub ?? selectedSub ?? selectedRoot;

  const { resources, loading } = useResources({ categoryId: activeCategoryId, search });

  const selectedRootCat = useMemo(
    () => categories.find((c) => c.id === selectedRoot) ?? null,
    [categories, selectedRoot]
  );
  const selectedSubCat = useMemo(
    () => categories.find((c) => c.id === selectedSub) ?? null,
    [categories, selectedSub]
  );

  const isReco = selectedRootCat?.slug === RECO_SLUG;

  function selectRoot(cat: Category | null) {
    setSelectedRoot(cat?.id ?? null);
    setSelectedSub(null);
    setSelectedSubSub(null);
  }

  function selectSub(cat: Category | null) {
    setSelectedSub(cat?.id ?? null);
    setSelectedSubSub(null);
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <img
          src="/EIVP_populaire_black_vf.png"
          alt="EIVP Populaire"
          className="w-64 sm:w-80 h-auto object-contain"
        />
        <p className="text-stone-500 mt-1">
          Tout ce que tes camarades ont partagé — cours, compétences, recommandations et plus.
        </p>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher une ressource par titre ou description..."
          className="w-full pl-11 pr-4 py-3 rounded-xl border border-stone-200 bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
        />
      </div>

      {/* Root categories */}
      {!catLoading && (
        <div className="flex flex-wrap gap-2 mb-4">
          <button
            onClick={() => selectRoot(null)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
              !selectedRoot
                ? 'bg-black text-white'
                : 'bg-white border border-stone-200 text-stone-600 hover:border-stone-300'
            }`}
          >
            Tout
          </button>
          {rootCats.map((cat) => {
            const Icon = getCategoryIcon(cat.icon);
            const active = selectedRoot === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => selectRoot(cat)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium transition-all ${
                  active
                    ? 'bg-black text-white'
                    : 'bg-white border border-stone-200 text-stone-600 hover:border-stone-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {cat.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Sub-categories */}
      {selectedRoot && subcats.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4 pl-1">
          <button
            onClick={() => selectSub(null)}
            className={`text-sm px-3 py-1 rounded-lg transition-all ${
              !selectedSub
                ? 'text-teal-700 font-medium underline underline-offset-4'
                : 'text-stone-400 hover:text-stone-600'
            }`}
          >
            Toutes
          </button>
          {subcats.map((sub) => (
            <button
              key={sub.id}
              onClick={() => selectSub(sub)}
              className={`text-sm px-3 py-1 rounded-lg transition-all ${
                selectedSub === sub.id
                  ? 'text-teal-700 font-medium underline underline-offset-4'
                  : 'text-stone-400 hover:text-stone-600'
              }`}
            >
              {sub.name}
            </button>
          ))}
        </div>
      )}

      {/* Sub-sub-categories (only for Recommandations, when a sub is selected and has children) */}
      {isReco && selectedSub && subsubcats.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6 pl-5">
          <button
            onClick={() => setSelectedSubSub(null)}
            className={`text-xs px-2.5 py-1 rounded-lg transition-all ${
              !selectedSubSub
                ? 'text-teal-700 font-medium underline underline-offset-4'
                : 'text-stone-400 hover:text-stone-600'
            }`}
          >
            Toutes
          </button>
          {subsubcats.map((ss) => (
            <button
              key={ss.id}
              onClick={() => setSelectedSubSub(ss.id)}
              className={`text-xs px-2.5 py-1 rounded-lg transition-all ${
                selectedSubSub === ss.id
                  ? 'text-teal-700 font-medium underline underline-offset-4'
                  : 'text-stone-400 hover:text-stone-600'
              }`}
            >
              {ss.name}
            </button>
          ))}
        </div>
      )}

      {/* Breadcrumb */}
      {selectedRootCat && (
        <div className="flex items-center gap-1.5 text-sm text-stone-400 mb-6">
          <Link to="/" className="hover:text-stone-600">Accueil</Link>
          {selectedRootCat && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <button
                onClick={() => selectSub(null)}
                className="hover:text-stone-600"
              >
                {selectedRootCat.name}
              </button>
            </>
          )}
          {selectedSubCat && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-stone-700 font-medium">{selectedSubCat.name}</span>
            </>
          )}
        </div>
      )}

      {/* Resources */}
      {loading ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-stone-200 p-5 animate-pulse">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-xl bg-stone-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-20 bg-stone-100 rounded" />
                  <div className="h-4 w-3/4 bg-stone-100 rounded" />
                  <div className="h-3 w-1/2 bg-stone-100 rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : resources.length === 0 ? (
        <div className="text-center py-20">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-stone-100 text-stone-300 mb-4">
            <FolderOpen className="w-8 h-8" />
          </div>
          <h3 className="font-semibold text-stone-700">Aucune ressource ici pour l'instant</h3>
          <p className="text-sm text-stone-400 mt-1 max-w-sm mx-auto">
            Sois le premier à partager une ressource dans cette catégorie.
          </p>
          <Link
            to="/partager"
            className="inline-flex items-center gap-1.5 mt-4 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Partager une ressource
          </Link>
        </div>
      ) : (
        <>
          <div className="text-sm text-stone-400 mb-3">
            {resources.length} ressource{resources.length > 1 ? 's' : ''}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {resources.map((r) => (
              <ResourceCard key={r.id} resource={r} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
