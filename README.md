# Sillage — Atelier olfactif

Site de réservation pour l'atelier olfactif de parfum.

## Lancer en local

```bash
npm install
npm run dev
```

## Déployer sur Vercel

1. Pousser ce projet sur GitHub :
   ```bash
   git init
   git add .
   git commit -m "Site Sillage"
   git branch -M main
   git remote add origin <URL_DE_TON_REPO_GITHUB>
   git push -u origin main
   ```
2. Aller sur [vercel.com](https://vercel.com) → **Add New Project** → connecter le repo GitHub
3. Vercel détecte Vite automatiquement (Build command: `vite build`, Output: `dist`) → cliquer **Deploy**
4. Le site est en ligne en ~1 minute, avec une URL du type `sillage.vercel.app`

## À personnaliser avant mise en ligne

Dans `src/App.jsx`, en haut du fichier :
- `WHATSAPP_NUMBER` : numéro WhatsApp de l'atelier
- `PRIX_ATELIER`, `ACOMPTE` : tarifs
- `ADMIN_PASSWORD` : mot de passe de l'espace atelier (à changer !)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` : déjà configurés
