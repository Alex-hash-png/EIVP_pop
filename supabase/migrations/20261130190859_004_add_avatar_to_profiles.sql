/*
# Avatar de profil + bucket avatars

## 1. Modification de la table `profiles`
- Ajout de la colonne `avatar_url` (text, nullable) : chemin du fichier avatar
  dans le bucket `avatars`, ou null si l'utilisateur n'a pas de photo.

## 2. Bucket de stockage `avatars`
- Création du bucket `avatars` (public pour lecture entre camarades).
- Politiques storage : lecture par tous les authentifiés, upload par authentifiés,
  suppression par authentifiés (le frontend contrôle le préfixe user_id).
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_url text;

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "storage_avatars_read" ON storage.objects;
CREATE POLICY "storage_avatars_read"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "storage_avatars_insert" ON storage.objects;
CREATE POLICY "storage_avatars_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'avatars');

DROP POLICY IF EXISTS "storage_avatars_delete" ON storage.objects;
CREATE POLICY "storage_avatars_delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'avatars');
