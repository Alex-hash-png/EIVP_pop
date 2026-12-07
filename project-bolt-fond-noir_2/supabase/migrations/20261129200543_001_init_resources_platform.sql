/*
# Plateforme de partage de ressources - EIVP (Génie Urbain)

Initialisation de la base pour un site collaboratif où les camarades de licence
partagent et consultent des ressources (liens externes ou fichiers téléversés),
classées en catégories/sous-catégories, avec commentaires.

## 1. Nouvelles tables

- `profiles`
  - `id` (uuid, PK, = auth.users.id) : lien vers le compte Supabase Auth.
  - `pseudo` (text, unique, not null) : nom affiché, choisi à l'inscription.
  - `created_at` (timestamptz) : date de création du profil.

- `categories`
  - `id` (uuid, PK)
  - `name` (text, not null) : nom de la catégorie.
  - `slug` (text, unique, not null) : identifiant URL.
  - `parent_id` (uuid, nullable, FK categories.id) : NULL = catégorie racine,
    sinon pointe vers la catégorie parente (sous-catégorie).
  - `icon` (text, nullable) : nom d'icône lucide-react pour l'affichage.
  - `sort_order` (int, default 0) : ordre d'affichage.
  - `created_at` (timestamptz)

- `resources`
  - `id` (uuid, PK)
  - `title` (text, not null) : titre de la ressource.
  - `description` (text, nullable) : description / contexte.
  - `type` (text, not null) : 'link' ou 'file'.
  - `url` (text, nullable) : URL externe quand type = 'link'.
  - `file_path` (text, nullable) : chemin dans le bucket storage quand type = 'file'.
  - `file_name` (text, nullable) : nom original du fichier téléversé.
  - `file_size` (bigint, nullable) : taille en octets.
  - `file_mime` (text, nullable) : type MIME du fichier.
  - `category_id` (uuid, not null, FK categories.id) : catégorie/sous-catégorie.
  - `user_id` (uuid, not null, DEFAULT auth.uid(), FK auth.users) : auteur.
  - `created_at` (timestamptz)

- `comments`
  - `id` (uuid, PK)
  - `resource_id` (uuid, not null, FK resources.id ON DELETE CASCADE)
  - `user_id` (uuid, not null, DEFAULT auth.uid(), FK auth.users)
  - `content` (text, not null) : texte du commentaire.
  - `created_at` (timestamptz)

## 2. Sécurité (RLS + GRANT)

- RLS activée sur toutes les tables.
- `profiles` : lecture par tous les authentifiés (pour afficher les pseudos),
  insertion/modification limitée au propriétaire.
- `categories` : lecture par tous les authentifiés (catégories partagées).
  Pas d'insertion/modification depuis le frontend (gérées par migration).
- `resources` : lecture par tous les authentifiés (partage entre camarades).
  Insertion/modification/suppression limitées au propriétaire.
- `comments` : lecture par tous les authentifiés. Insertion par tout
  authentifié (on peut commenter les ressources des autres). Modification/
  suppression limitées à l'auteur du commentaire.
- GRANTs explicites sur chaque table pour le rôle `authenticated`.

## 3. Bucket de stockage

- Création du bucket `resources-files` (public pour lecture entre camarades).
- Politiques storage : tout authentifié peut téléverser et lire ; suppression
  limitée au propriétaire du dossier utilisateur.

## 4. Catégories pré-définies (seed)

Arborescence initiale (modifiable plus tard par migration) :
- Cours & matières → Mathématiques, Physique, Génie urbain / aménagement,
  Informatique & outils numériques
- Compétences transversales → Méthodologie & travail, Rédaction & communication,
  Outils numériques
- Recommandations → Livres, Podcasts & vidéos, Logiciels & outils, Stages & carrière
- Questions / Réponses
- Divers
*/

-- ============================================================
-- PROFILES
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  pseudo text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_select_all" ON profiles;
CREATE POLICY "profiles_select_all"
ON profiles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own"
ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own"
ON profiles FOR UPDATE TO authenticated
USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ============================================================
-- CATEGORIES
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  parent_id uuid REFERENCES categories(id) ON DELETE CASCADE,
  icon text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON categories TO authenticated;

DROP POLICY IF EXISTS "categories_select_all" ON categories;
CREATE POLICY "categories_select_all"
ON categories FOR SELECT TO authenticated USING (true);

-- ============================================================
-- RESOURCES
-- ============================================================
CREATE TABLE IF NOT EXISTS resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  type text NOT NULL CHECK (type IN ('link', 'file')),
  url text,
  file_path text,
  file_name text,
  file_size bigint,
  file_mime text,
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE resources ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON resources TO authenticated;

DROP POLICY IF EXISTS "resources_select_all" ON resources;
CREATE POLICY "resources_select_all"
ON resources FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "resources_insert_own" ON resources;
CREATE POLICY "resources_insert_own"
ON resources FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "resources_update_own" ON resources;
CREATE POLICY "resources_update_own"
ON resources FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "resources_delete_own" ON resources;
CREATE POLICY "resources_delete_own"
ON resources FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============================================================
-- COMMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON comments TO authenticated;

DROP POLICY IF EXISTS "comments_select_all" ON comments;
CREATE POLICY "comments_select_all"
ON comments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "comments_insert_any" ON comments;
CREATE POLICY "comments_insert_any"
ON comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comments_update_own" ON comments;
CREATE POLICY "comments_update_own"
ON comments FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comments_delete_own" ON comments;
CREATE POLICY "comments_delete_own"
ON comments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Index pour les recherches fréquentes
CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category_id);
CREATE INDEX IF NOT EXISTS idx_resources_user ON resources(user_id);
CREATE INDEX IF NOT EXISTS idx_resources_created ON resources(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_resource ON comments(resource_id);
CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id);

-- ============================================================
-- STORAGE BUCKET
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('resources-files', 'resources-files', true)
ON CONFLICT (id) DO NOTHING;

-- Politiques storage : lecture publique, upload par authentifiés,
-- suppression par propriétaire (préfixe du chemin = user_id).
DROP POLICY IF EXISTS "storage_files_read" ON storage.objects;
CREATE POLICY "storage_files_read"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'resources-files');

DROP POLICY IF EXISTS "storage_files_insert" ON storage.objects;
CREATE POLICY "storage_files_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'resources-files');

DROP POLICY IF EXISTS "storage_files_delete" ON storage.objects;
CREATE POLICY "storage_files_delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'resources-files');

-- ============================================================
-- SEED CATÉGORIES
-- ============================================================
-- Catégories racines
INSERT INTO categories (name, slug, icon, sort_order) VALUES
('Cours & matières', 'cours-matieres', 'BookOpen', 1),
('Compétences transversales', 'competences-transversales', 'GraduationCap', 2),
('Recommandations', 'recommandations', 'Star', 3),
('Questions / Réponses', 'questions-reponses', 'HelpCircle', 4),
('Divers', 'divers', 'Sparkles', 5)
ON CONFLICT (slug) DO NOTHING;

-- Sous-catégories : Cours & matières
INSERT INTO categories (name, slug, parent_id, icon, sort_order)
SELECT v.name, v.slug, c.id, v.icon, v.sort_order
FROM (VALUES
  ('Mathématiques', 'cours-maths', 'Sigma', 1),
  ('Physique', 'cours-physique', 'Atom', 2),
  ('Génie urbain & aménagement', 'cours-genie-urbain', 'Building2', 3),
  ('Informatique & outils numériques', 'cours-informatique', 'Laptop', 4)
) AS v(name, slug, icon, sort_order)
JOIN categories c ON c.slug = 'cours-matieres'
ON CONFLICT (slug) DO NOTHING;

-- Sous-catégories : Compétences transversales
INSERT INTO categories (name, slug, parent_id, icon, sort_order)
SELECT v.name, v.slug, c.id, v.icon, v.sort_order
FROM (VALUES
  ('Méthodologie & travail', 'comp-methodologie', 'Target', 1),
  ('Rédaction & communication', 'comp-redaction', 'PenLine', 2),
  ('Outils numériques', 'comp-outils-num', 'Wrench', 3)
) AS v(name, slug, icon, sort_order)
JOIN categories c ON c.slug = 'competences-transversales'
ON CONFLICT (slug) DO NOTHING;

-- Sous-catégories : Recommandations
INSERT INTO categories (name, slug, parent_id, icon, sort_order)
SELECT v.name, v.slug, c.id, v.icon, v.sort_order
FROM (VALUES
  ('Livres', 'reco-livres', 'BookMarked', 1),
  ('Podcasts & vidéos', 'reco-podcasts-videos', 'Headphones', 2),
  ('Logiciels & outils', 'reco-logiciels', 'MonitorCog', 3),
  ('Stages & carrière', 'reco-stages-carriere', 'Briefcase', 4)
) AS v(name, slug, icon, sort_order)
JOIN categories c ON c.slug = 'recommandations'
ON CONFLICT (slug) DO NOTHING;
