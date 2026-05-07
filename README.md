---
title: AeroFOD Vision API
emoji: 🛫
colorFrom: blue
colorTo: cyan
sdk: docker
pinned: false
license: mit
---

# AeroFOD Vision — Runway FOD Detection Platform

![AeroFOD Vision Preview](docs/interface-preview.png)

**AeroFOD Vision** est une plateforme web professionnelle pour la détection des objets étrangers **FOD** sur piste aéroportuaire. Le projet regroupe une interface **React/Vite**, un backend **FastAPI**, un modèle **YOLO personnalisé** (`best.pt`) et une configuration **Hugging Face Spaces Docker** prête à déployer.

> Version finale fonctionnelle : aucun bouton principal de navigation n’est statique. Chaque section possède une action dédiée et une page professionnelle complète.


---

## Objectif

Les objets étrangers présents sur les pistes représentent un risque pour les opérations aériennes. Ce projet propose une solution de vision par ordinateur permettant de :

- importer une image ou une vidéo courte de piste ;
- détecter automatiquement les objets étrangers FOD ;
- afficher les zones suspectes avec bounding boxes ;
- calculer un niveau de risque opérationnel ;
- générer une recommandation d'inspection ;
- exporter un rapport d'analyse.

---

## Fonctionnalités

- Interface web professionnelle **blanc + bleu clair** avec design opérationnel détaillé.
- Dashboard complet avec navigation réellement interactive : tableau de bord, caméras, alertes, rapports, équipes et paramètres.
- Tous les boutons de la sidebar ont un rôle : changement de page, sélection caméra, assignation équipe, résolution d’alerte, export de rapport et configuration.
- Upload image / vidéo courte.
- Backend FastAPI prêt pour Docker.
- Modèle YOLO intégré : `backend/models/best.pt`.
- Détection FOD avec confidence score, zone et criticité.
- Fallback Computer Vision si YOLO n'est pas disponible.
- Rapport d'analyse téléchargeable côté interface.
- Déploiement backend prêt pour **Hugging Face Spaces Docker**.
- Déploiement frontend prêt pour **Vercel**.

---

## Stack technique

| Partie | Technologie |
|---|---|
| Frontend | React + Vite |
| Design | CSS custom professionnel |
| Backend | FastAPI |
| IA / Vision | YOLOv8 / Ultralytics |
| Traitement image | OpenCV, Pillow, NumPy |
| Backend hosting | Hugging Face Spaces Docker |
| Frontend hosting | Vercel |

---

## Structure du projet

```text
AeroFOD-Vision-Full-Functional/
│
├── Dockerfile                         # Hugging Face Spaces Docker
├── .dockerignore
├── README.md
├── START_HERE.txt
├── LICENSE
│
├── backend/
│   ├── __init__.py
│   ├── main.py                        # API FastAPI
│   ├── requirements.txt
│   ├── runtime.txt
│   ├── .env.example
│   ├── models/
│   │   ├── best.pt                    # Modèle YOLO intégré
│   │   └── README.md
│   └── samples/
│       └── README.md
│
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── .npmrc
│   ├── .env.example
│   ├── .env.production.example
│   ├── public/
│   │   └── logo.svg
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       └── styles.css
│
└── docs/
    ├── architecture.md
    ├── deployment.md
    ├── huggingface-spaces-docker.md
    └── interface-preview.png
```

---

## Lancement local

### 1. Backend FastAPI

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Tester l'API :

```text
http://127.0.0.1:8000/docs
```

Tester le statut du modèle :

```text
http://127.0.0.1:8000/api/status
```

### 2. Frontend React

Dans un deuxième terminal :

```bash
cd frontend
npm install
npm run dev
```

Ouvrir :

```text
http://127.0.0.1:5173
```

---

## Déploiement backend — Hugging Face Spaces Docker

### Méthode recommandée

1. Créer un Space sur Hugging Face.
2. Choisir **SDK: Docker**.
3. Choisir le hardware gratuit **CPU basic**.
4. Pousser ce projet dans le Space.

Commandes :

```bash
git init
git add .
git commit -m "Initial AeroFOD Vision Hugging Face Docker release"
git branch -M main
git remote add hf https://huggingface.co/spaces/TON_USERNAME/aerofod-vision-api
git push -u hf main
```

Remplacer `TON_USERNAME` par ton identifiant Hugging Face.

Quand le build est terminé, tester :

```text
https://TON_USERNAME-aerofod-vision-api.hf.space/docs
```

Le backend expose :

```text
GET  /
GET  /health
GET  /api/status
POST /api/analyze
```

Guide détaillé : [`docs/huggingface-spaces-docker.md`](docs/huggingface-spaces-docker.md)

---

## Déploiement frontend — Vercel

Dans Vercel :

```text
Framework Preset : Vite
Root Directory   : frontend
Build Command    : npm run build
Output Directory : dist
```

Ajouter la variable d'environnement :

```env
VITE_API_URL=https://TON_USERNAME-aerofod-vision-api.hf.space
```

Puis cliquer sur **Deploy**.

---

## Modèle YOLO

Le modèle personnalisé est déjà intégré ici :

```text
backend/models/best.pt
```

Le backend sélectionne automatiquement :

1. `backend/models/best.pt`
2. `backend/models/yolov8n.pt`
3. `yolov8n.pt` téléchargé automatiquement par Ultralytics si nécessaire

Pour remplacer le modèle, garde le même nom :

```text
best.pt
```

---

## Commandes GitHub

```bash
git init
git add .
git commit -m "Initial AeroFOD Vision release"
git branch -M main
git remote add origin https://github.com/anas-iazza/aero-fod-vision.git
git push -u origin main
```

---

## Notes importantes

- Le build Docker peut prendre plusieurs minutes car `ultralytics` installe aussi ses dépendances IA.
- Pour une démo gratuite, privilégie l'analyse d'images plutôt que les longues vidéos.
- Si le frontend affiche `Failed to fetch`, vérifie que `VITE_API_URL` pointe bien vers ton Space Hugging Face.
- Le backend autorise CORS par défaut pour faciliter la démonstration portfolio.

---

## Licence

MIT License.
