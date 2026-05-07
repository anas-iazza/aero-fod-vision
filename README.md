# AeroFOD Vision — Runway FOD Detection Platform

![AeroFOD Vision Preview](docs/interface-preview.png)

**AeroFOD Vision** est une plateforme web professionnelle dédiée à la détection des objets étrangers **FOD** sur piste aéroportuaire. Le projet combine une interface React moderne, un backend FastAPI et un modèle YOLO personnalisé (`best.pt`) pour analyser des images ou vidéos de piste, détecter les objets suspects et générer une recommandation opérationnelle.

---

## Objectif du projet

Les objets étrangers présents sur une piste peuvent représenter un risque opérationnel important pour les avions, notamment lors du roulage, du décollage ou de l’atterrissage. Ce projet propose une solution de vision par ordinateur permettant de :

- importer une image ou une vidéo courte de piste ;
- détecter les objets étrangers FOD avec YOLO ;
- afficher les zones suspectes sur l’image ;
- calculer un niveau de risque ;
- produire une recommandation d’inspection ;
- exporter un rapport d’analyse.

---

## Fonctionnalités principales

- Interface web professionnelle **blanc + bleu clair**.
- Dashboard structuré : navigation, indicateurs, alertes, journal et rapport.
- Upload image ou vidéo.
- Détection par modèle YOLO personnalisé.
- Modèle intégré : `backend/models/best.pt`.
- Fallback Computer Vision si YOLO ou Ultralytics n’est pas disponible.
- Analyse du niveau de risque : piste claire, risque modéré ou risque critique.
- Résultat visuel avec bounding boxes.
- Journal détaillé des détections : classe, confiance, zone, méthode, bbox.
- Rapport texte téléchargeable.
- Backend prêt pour Render.
- Frontend prêt pour Vercel.

---

## Stack technique

| Partie | Technologie |
|---|---|
| Frontend | React + Vite |
| Interface | CSS custom professionnel |
| Backend | FastAPI |
| IA / Vision | YOLOv8 / Ultralytics |
| Image processing | OpenCV, Pillow, NumPy |
| Déploiement frontend | Vercel |
| Déploiement backend | Render |

---

## Structure du projet

```text
AeroFOD-Vision-GitHub-Ready/
│
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── runtime.txt
│   ├── .env.example
│   ├── models/
│   │   ├── best.pt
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
├── docs/
│   ├── architecture.md
│   ├── deployment.md
│   └── interface-preview.png
│
├── render.yaml
├── START_HERE.txt
├── .gitignore
├── LICENSE
└── README.md
```

---

## Lancement local

### 1. Backend FastAPI

Ouvre un terminal dans le dossier principal du projet :

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Vérifie que l’API fonctionne :

```text
http://127.0.0.1:8000/docs
```

Tu peux aussi vérifier l’état du modèle :

```text
http://127.0.0.1:8000/api/status
```

---

### 2. Frontend React

Ouvre un deuxième terminal :

```bash
cd frontend
npm install
npm run dev
```

Puis ouvre :

```text
http://127.0.0.1:5173
```

---

## Configuration frontend

Le frontend utilise l’URL API suivante par défaut :

```env
VITE_API_URL=http://127.0.0.1:8000
```

Pour modifier l’URL localement, crée un fichier `frontend/.env.local` :

```env
VITE_API_URL=http://127.0.0.1:8000
```

Pour Vercel, ajoute la variable d’environnement :

```env
VITE_API_URL=https://ton-backend-render.onrender.com
```

---

## Modèle YOLO

Le modèle personnalisé est déjà inclus ici :

```text
backend/models/best.pt
```

Le backend sélectionne automatiquement ce modèle avant le modèle générique `yolov8n.pt`.

Priorité de chargement :

1. `backend/models/best.pt`
2. `backend/models/yolov8n.pt`
3. `yolov8n.pt` téléchargé automatiquement par Ultralytics si possible

Si tu remplaces le modèle, garde le même nom :

```text
best.pt
```

---

## Mise en ligne sur GitHub

Dans le dossier principal :

```bash
git init
git add .
git commit -m "Initial AeroFOD Vision release"
git branch -M main
git remote add origin https://github.com/anas-iazza/aerofod-vision.git
git push -u origin main
```

Remplace l’URL du dépôt par ton vrai dépôt GitHub.

> Remarque : le fichier `best.pt` est inclus dans ce projet. S’il devient supérieur à environ 100 MB, utilise Git LFS.

---

## Déploiement du backend sur Render

Créer un **Web Service** sur Render avec ces paramètres :

```text
Root Directory : backend
Environment    : Python
Build Command  : pip install -r requirements.txt
Start Command  : uvicorn main:app --host 0.0.0.0 --port $PORT
```

Ou utiliser directement le fichier `render.yaml` fourni.

Après déploiement, vérifie :

```text
https://ton-backend.onrender.com/docs
```

---

## Déploiement du frontend sur Vercel

Créer un projet Vercel depuis le même dépôt GitHub :

```text
Framework Preset : Vite
Root Directory   : frontend
Build Command    : npm run build
Output Directory : dist
```

Ajoute cette variable d’environnement dans Vercel :

```env
VITE_API_URL=https://ton-backend.onrender.com
```

Puis lance le déploiement.

---

## Résolution des problèmes fréquents

### Erreur `Failed to fetch`

Causes possibles :

- le backend FastAPI n’est pas lancé ;
- mauvaise URL dans `VITE_API_URL` ;
- problème CORS ;
- backend Render endormi ou en redémarrage.

Solutions :

1. Ouvre `http://127.0.0.1:8000/docs` en local.
2. Vérifie `frontend/.env.local`.
3. Sur Vercel, vérifie `VITE_API_URL`.
4. Sur Render, vérifie les logs.

---

### Erreur `npm install` avec package-lock

Ce projet ne contient volontairement pas de `package-lock.json` généré dans un environnement externe. Lance simplement :

```bash
cd frontend
npm config set registry https://registry.npmjs.org/
npm install
npm run dev
```

---

### Ultralytics non installé

Dans le backend :

```bash
pip install ultralytics
```

Ou relance :

```bash
pip install -r requirements.txt
```

---

## Auteur

**IAZZA Anas**  
Élève ingénieur en Génie Aéronautique et Technologies de l’Espace  
Projet orienté sécurité aéronautique, vision par ordinateur et digitalisation industrielle.

---

## Licence

MIT License. Voir le fichier `LICENSE`.
