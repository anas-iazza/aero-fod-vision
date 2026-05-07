# Architecture technique — AeroFOD Vision

## Vue générale

```text
Utilisateur
   │
   ▼
Frontend React/Vite
   │  Upload image/vidéo + paramètres
   ▼
Backend FastAPI
   │  Chargement YOLO + analyse image
   ▼
Résultats JSON
   │
   ▼
Dashboard : image annotée, KPI, alertes, rapport
```

## Backend

Le backend reçoit un fichier via `/api/analyze`, charge le modèle YOLO, effectue la prédiction et renvoie :

- image annotée en base64 ;
- liste des détections ;
- confiance moyenne ;
- niveau de risque ;
- recommandation opérationnelle ;
- rapport texte.

## Frontend

Le frontend affiche un dashboard opérationnel avec :

- sidebar de navigation ;
- paramètres d’analyse ;
- KPI ;
- panneau de résultat ;
- journal des détections ;
- alertes opérationnelles ;
- export rapport.
