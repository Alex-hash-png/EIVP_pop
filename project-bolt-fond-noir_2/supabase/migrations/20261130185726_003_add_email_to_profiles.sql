/*
# Ajout colonne email dans profiles

Permet la connexion par pseudo : au moment du login, si l'identifiant
saisi n'est pas un email, on cherche le profil par pseudo pour récupérer
l'email associé, puis on utilise cet email pour l'authentification Supabase.

## 1. Modification de la table `profiles`
- Ajout de la colonne `email` (text, nullable) — l'email de l'utilisateur,
  copié depuis auth.users au moment de l'inscription.

## 2. Sécurité
- La colonne `email` est incluse dans le SELECT déjà accordé à `authenticated`.
- Aucune nouvelle politique nécessaire : les policies existantes sur `profiles`
  contrôlent déjà l'accès.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email text;

CREATE INDEX IF NOT EXISTS idx_profiles_pseudo ON profiles(pseudo);
