/*
# Autoriser la recherche de pseudo avant connexion

Problème : la politique `profiles_select_all` est limitée à `authenticated`.
Au moment de la connexion par pseudo, l'utilisateur n'est pas encore authentifié,
donc la requête sur `profiles` retourne zéro ligne et la connexion échoue.

Solution : ajouter une politique SELECT pour le rôle `anon` qui permet de
lire uniquement les colonnes `pseudo` et `email` (nécessaires pour résoudre
un pseudo en email avant l'authentification). On accorde SELECT sur ces deux
colonnes uniquement au rôle `anon`.

## Sécurité
- GRANT SELECT (pseudo, email) ON profiles TO anon
- Policy SELECT pour anon : USING (true) — l'accès est déjà limité aux colonnes
  par le GRANT column-scoped.
*/

GRANT SELECT (pseudo, email) ON profiles TO anon;

DROP POLICY IF EXISTS "profiles_select_anon" ON profiles;
CREATE POLICY "profiles_select_anon"
ON profiles FOR SELECT TO anon USING (true);
