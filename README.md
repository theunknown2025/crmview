# Beatriz — Suivi Prestataires & TPME

Plateforme multi-tenant (Admin / Prestataire / Formateur) pour le suivi CRM, PMO, formation et livrables.

## Stack

- Frontend : React + Vite + TypeScript
- Backend : PocketBase (auth, collections, fichiers, API rules)

## Démarrage rapide

### 1. PocketBase

1. Téléchargez PocketBase : https://pocketbase.io/docs/
2. Placez le binaire dans `pocketbase/` (ou ailleurs)
3. Lancez :

```bash
cd pocketbase
./pocketbase serve
```

Sous Windows : `pocketbase.exe serve`

4. Ouvrez http://127.0.0.1:8090/_/ et créez le **superuser** admin PocketBase.
5. Installez et exécutez le bootstrap des collections :

```bash
cd pocketbase
npm install
node setup-collections.mjs --url http://127.0.0.1:8090 --email VOTRE_SUPERUSER --password VOTRE_MOT_DE_PASSE
```

6. Dans l’Admin UI PocketBase → Users → créez un utilisateur applicatif :
   - `role` = `admin`
   - `nom` / `prenom` renseignés
   - `active` = true
   - `prestataire_id` vide

7. Copiez `pb_hooks/main.pb.js` à côté de votre dossier `pb_data` (ou lancez PocketBase depuis `pocketbase/` pour charger les hooks).

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Ouvrez http://localhost:5173 et connectez-vous avec l’utilisateur `role=admin`.

Variable d’environnement : `frontend/.env`

```
VITE_POCKETBASE_URL=http://127.0.0.1:8090
```

## Déploiement Render

Deux services sont nécessaires :

1. **PocketBase** : Web Service Docker, instance payante + disque persistant
2. **Frontend** : Static Site

Les fichiers `pocketbase/Dockerfile` et `render.yaml` décrivent ce déploiement.

### Option A — Blueprint

1. Poussez le dépôt sur GitHub.
2. Dans Render : **New +** → **Blueprint**.
3. Sélectionnez le dépôt `crmview`.
4. Validez les deux services. PocketBase utilise le plan `0.5c-512mb` et un disque monté sur `/pb/pb_data`.
5. Après le premier démarrage, ouvrez `https://VOTRE-SERVICE-POCKETBASE.onrender.com/_/` et créez le superuser.
6. Les migrations dans `pb_migrations/` s’appliquent automatiquement au démarrage.
7. Créez ensuite un utilisateur applicatif `role=admin` dans l’Admin UI.

### Option B — création manuelle

**PocketBase**

- Language : `Docker`
- Root Directory : `pocketbase`
- Dockerfile Path : `./Dockerfile`
- Instance : `$7 / month`
- Persistent Disk : mount path `/pb/pb_data`, taille `1` GB
- Health Check Path : `/api/health`
- Laissez Docker Command vide

**Frontend**

- Type : Static Site
- Root Directory : `frontend`
- Build Command : `npm ci && npm run build`
- Publish Directory : `dist`
- Variable : `VITE_POCKETBASE_URL=https://VOTRE-SERVICE-POCKETBASE.onrender.com`
- Rewrite : `/*` → `/index.html`

Le disque persistant est obligatoire. Sans lui, la base SQLite et les fichiers uploadés sont perdus à chaque redéploiement.

## Rôles

| Rôle | Capacités |
|------|-----------|
| Admin | Crée les prestataires, dashboard, approuve CRM / PMO / livrables, définit les éléments de prestation |
| Prestataire | Personnel, CRM, PMO, Formation, Reporting, soumission livrables (périmètre isolé) |
| Formateur | Planning / présences (créé par le prestataire) |

## Modules métier

- **CRM** : cycle de vie + étapes / sous-étapes → soumission → approbation → verrouillage
- **PMO** : import Excel ou saisie manuelle des TPME → approbation → suivi de statut par étape
- **Formation** : groupes (Excel), modules, dispatching (max 4), planning drag & drop
- **Reporting** : feuille de présence, alerte rouge le jour J si non saisie, upload scan
- **Prestation** : éléments définis par l’admin, livrables soumis puis validés
- **Vérificateur ICE** (admin) : import Excel, sélection de la colonne ICE, contrôle sur icemaroc.com / managepro.ma / maroc.welipro.com

## Sécurité

- Isolation multi-tenant via `prestataire_id` + API Rules PocketBase
- CRM / listes PMO non modifiables ni suppressibles après `approved` (rules + hooks)
- Fichiers (preuves, livrables) stockés par PocketBase, accessibles uniquement aux utilisateurs authentifiés autorisés
- Pas de secrets applicatifs dans le frontend (uniquement l’URL publique PocketBase)

## Structure

```
frontend/     Application React
pocketbase/   Script de schéma + hooks
README.md
```
