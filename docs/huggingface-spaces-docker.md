# Déploiement backend sur Hugging Face Spaces Docker

Ce projet est prêt pour héberger le backend FastAPI + YOLO sur **Hugging Face Spaces Docker**.

## 1. Créer le Space

1. Va sur Hugging Face.
2. Clique sur **New Space**.
3. Choisis un nom, par exemple : `aerofod-vision-api`.
4. Sélectionne **SDK: Docker**.
5. Choisis **Hardware: CPU basic** pour rester gratuit.
6. Crée le Space.

## 2. Pousser le projet vers le Space

Depuis le dossier principal du projet :

```bash
git init
git add .
git commit -m "Deploy AeroFOD Vision on Hugging Face Docker"
git branch -M main
git remote add origin https://huggingface.co/spaces/TON_USERNAME/aerofod-vision-api
git push -u origin main
```

Remplace `TON_USERNAME` par ton vrai identifiant Hugging Face.

## 3. Tester le backend

Quand le build est terminé, ouvre :

```text
https://TON_USERNAME-aerofod-vision-api.hf.space/docs
```

Tu dois voir la page Swagger FastAPI.

Tu peux aussi tester :

```text
https://TON_USERNAME-aerofod-vision-api.hf.space/api/status
```

## 4. Connecter le frontend Vercel

Dans Vercel, ajoute cette variable d'environnement :

```env
VITE_API_URL=https://TON_USERNAME-aerofod-vision-api.hf.space
```

Puis redéploie le frontend.

## Notes importantes

- Le modèle `best.pt` est déjà inclus dans `backend/models/best.pt`.
- Le Space Docker expose l'API sur le port `7860`.
- La première construction peut prendre plusieurs minutes car `ultralytics`, `torch` et `opencv` doivent être installés.
- Pour une démo portfolio, privilégie l'analyse d'images plutôt que de longues vidéos.
