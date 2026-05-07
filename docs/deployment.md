# Déploiement AeroFOD Vision

Ce guide permet de déployer AeroFOD Vision avec un frontend sur Vercel et un backend sur Render.

## 1. Déployer le backend sur Render

1. Créer un nouveau Web Service.
2. Connecter le dépôt GitHub.
3. Configurer :

```text
Root Directory : backend
Environment    : Python
Build Command  : pip install -r requirements.txt
Start Command  : uvicorn main:app --host 0.0.0.0 --port $PORT
```

4. Ajouter éventuellement la variable :

```env
ALLOWED_ORIGINS=*
```

5. Tester :

```text
https://ton-backend.onrender.com/docs
```

## 2. Déployer le frontend sur Vercel

1. Importer le même dépôt GitHub.
2. Configurer :

```text
Framework Preset : Vite
Root Directory   : frontend
Build Command    : npm run build
Output Directory : dist
```

3. Ajouter la variable :

```env
VITE_API_URL=https://ton-backend.onrender.com
```

4. Déployer.

## 3. Test final

Ouvrir le lien Vercel, importer une image de piste et lancer l’analyse.
