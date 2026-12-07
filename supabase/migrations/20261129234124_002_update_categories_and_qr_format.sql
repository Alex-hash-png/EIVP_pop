/*
# Mise à jour catégories + format Questions/Réponses

## 1. Catégories — nouvelle arborescence
- "Cours & matières" renommé en "Lié aux cours" avec nouvelles sous-catégories
  (Construction/SI, Urbanisme, Environnement, Histoire, Sociologie, Architecture,
  Anglais, Stage, Projet).
- "Compétences transversales" avec nouvelles sous-catégories (Maths, Physique,
  Logiciels/Informatique, Autre).
- "Recommandations" restructurée en 3 niveaux : 9 sous-catégories thématiques,
  chacune (sauf "Musique") contenant 5 sous-sous-catégories (Livres, Vidéo,
  Podcast, Films & séries, Événements et lieux à visiter).
- "Questions / Réponses" et "Divers" inchangés (racines sans enfants).

## 2. Resources — nouveau type 'question' + colonne content
- Ajout de la colonne `content` (text, nullable) : corps de texte pour les questions.
- Contrainte `type` étendue à ('link', 'file', 'question').

## 3. Nouvelle table `resource_attachments`
- Fichiers multiples attachés à une ressource (pour les questions).
- `resource_id` (FK CASCADE), `user_id` (DEFAULT auth.uid()), file_path, file_name,
  file_size, file_mime.

## 4. Nouvelle table `comment_attachments`
- Fichiers multiples attachés à un commentaire/réponse.
- `comment_id` (FK CASCADE), `user_id` (DEFAULT auth.uid()), file_path, file_name,
  file_size, file_mime.

## 5. Sécurité
- RLS + GRANT sur resource_attachments et comment_attachments.
- SELECT par tous les authentifiés ; INSERT/DELETE par le propriétaire.
*/

-- ============================================================
-- 1. RESOURCES: ajout colonne content + étend le type
-- ============================================================
ALTER TABLE resources ADD COLUMN IF NOT EXISTS content text;

DO $$ BEGIN
  ALTER TABLE resources DROP CONSTRAINT IF EXISTS resources_type_check;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

ALTER TABLE resources ADD CONSTRAINT resources_type_check
  CHECK (type IN ('link', 'file', 'question'));

-- ============================================================
-- 2. TABLE resource_attachments
-- ============================================================
CREATE TABLE IF NOT EXISTS resource_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  file_mime text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE resource_attachments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON resource_attachments TO authenticated;

DROP POLICY IF EXISTS "rattachments_select_all" ON resource_attachments;
CREATE POLICY "rattachments_select_all"
ON resource_attachments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "rattachments_insert_own" ON resource_attachments;
CREATE POLICY "rattachments_insert_own"
ON resource_attachments FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "rattachments_delete_own" ON resource_attachments;
CREATE POLICY "rattachments_delete_own"
ON resource_attachments FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_rattachments_resource ON resource_attachments(resource_id);

-- ============================================================
-- 3. TABLE comment_attachments
-- ============================================================
CREATE TABLE IF NOT EXISTS comment_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  file_mime text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE comment_attachments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON comment_attachments TO authenticated;

DROP POLICY IF EXISTS "cattachments_select_all" ON comment_attachments;
CREATE POLICY "cattachments_select_all"
ON comment_attachments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "cattachments_insert_own" ON comment_attachments;
CREATE POLICY "cattachments_insert_own"
ON comment_attachments FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "cattachments_delete_own" ON comment_attachments;
CREATE POLICY "cattachments_delete_own"
ON comment_attachments FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_cattachments_comment ON comment_attachments(comment_id);

-- ============================================================
-- 4. CATÉGORIES — nettoyage et re-seed
-- ============================================================
-- Supprime les anciennes catégories (CASCADE supprime les enfants).
-- Si des ressources référencent une catégorie, le RESTRICT bloque la suppression.
DELETE FROM categories;

-- Racines
INSERT INTO categories (name, slug, icon, sort_order) VALUES
('Lié aux cours', 'lie-cours', 'BookOpen', 1),
('Compétences transversales', 'competences-transversales', 'GraduationCap', 2),
('Recommandations', 'recommandations', 'Star', 3),
('Questions / Réponses', 'questions-reponses', 'HelpCircle', 4),
('Divers', 'divers', 'Sparkles', 5)
ON CONFLICT (slug) DO NOTHING;

-- Sous-catégories : Lié aux cours
INSERT INTO categories (name, slug, parent_id, icon, sort_order)
SELECT v.name, v.slug, c.id, v.icon, v.sort_order
FROM (VALUES
  ('Construction/SI', 'cours-construction-si', 'HardHat', 1),
  ('Urbanisme', 'cours-urbanisme', 'Building2', 2),
  ('Environnement', 'cours-environnement', 'Leaf', 3),
  ('Histoire', 'cours-histoire', 'ScrollText', 4),
  ('Sociologie', 'cours-sociologie', 'Users', 5),
  ('Architecture', 'cours-architecture', 'Compass', 6),
  ('Anglais', 'cours-anglais', 'Languages', 7),
  ('Stage', 'cours-stage', 'Briefcase', 8),
  ('Projet', 'cours-projet', 'FolderKanban', 9)
) AS v(name, slug, icon, sort_order)
JOIN categories c ON c.slug = 'lie-cours'
ON CONFLICT (slug) DO NOTHING;

-- Sous-catégories : Compétences transversales
INSERT INTO categories (name, slug, parent_id, icon, sort_order)
SELECT v.name, v.slug, c.id, v.icon, v.sort_order
FROM (VALUES
  ('Maths', 'comp-maths', 'Sigma', 1),
  ('Physique', 'comp-physique', 'Atom', 2),
  ('Logiciels/Informatique', 'comp-logiciels', 'Laptop', 3),
  ('Autre', 'comp-autre', 'MoreHorizontal', 4)
) AS v(name, slug, icon, sort_order)
JOIN categories c ON c.slug = 'competences-transversales'
ON CONFLICT (slug) DO NOTHING;

-- Sous-catégories : Recommandations
INSERT INTO categories (name, slug, parent_id, icon, sort_order)
SELECT v.name, v.slug, c.id, v.icon, v.sort_order
FROM (VALUES
  ('Lié au génie urbain', 'reco-genie-urbain', 'Building2', 1),
  ('Art & culture', 'reco-art-culture', 'Palette', 2),
  ('Musique', 'reco-musique', 'Music', 3),
  ('Histoire, géographie et géopolitique', 'reco-histoire-geo', 'Globe', 4),
  ('Économie', 'reco-economie', 'TrendingUp', 5),
  ('Environnement', 'reco-environnement', 'Leaf', 6),
  ('Politique', 'reco-politique', 'Landmark', 7),
  ('Divertissement', 'reco-divertissement', 'Gamepad2', 8),
  ('Autre', 'reco-autre', 'MoreHorizontal', 9)
) AS v(name, slug, icon, sort_order)
JOIN categories c ON c.slug = 'recommandations'
ON CONFLICT (slug) DO NOTHING;

-- Sous-sous-catégories : copiées dans chaque sous-catégorie de Recommandations
-- SAUF "Musique" qui n'en a aucune.
INSERT INTO categories (name, slug, parent_id, icon, sort_order)
SELECT
  t.name,
  sub.slug || '-' || t.slug,
  sub.id,
  t.icon,
  t.sort_order
FROM (VALUES
  ('Livres', 'livres', 'BookMarked', 1),
  ('Vidéo', 'video', 'Film', 2),
  ('Podcast', 'podcast', 'Mic', 3),
  ('Films & séries', 'films-series', 'Clapperboard', 4),
  ('Événements et lieux à visiter', 'evenements-lieux', 'MapPin', 5)
) AS t(name, slug, icon, sort_order)
CROSS JOIN categories sub
WHERE sub.parent_id = (SELECT id FROM categories WHERE slug = 'recommandations')
  AND sub.slug <> 'reco-musique'
ON CONFLICT (slug) DO NOTHING;
