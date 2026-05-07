"""Telecharge le modele YOLOv8n dans backend/models/yolov8n.pt.
Lance : python download_yolo_model.py
"""
from pathlib import Path
import shutil

from ultralytics import YOLO

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"
MODEL_DIR.mkdir(exist_ok=True)

print("Telechargement/chargement de yolov8n.pt...")
model = YOLO("yolov8n.pt")
source = Path(getattr(model, "ckpt_path", "yolov8n.pt"))
target = MODEL_DIR / "yolov8n.pt"

if source.exists() and source.resolve() != target.resolve():
    shutil.copy2(source, target)
    print(f"Modele copie vers: {target}")
else:
    print("Modele YOLO pret.")

print("Pour un modele FOD personnalise, place le fichier best.pt dans backend/models/.")
