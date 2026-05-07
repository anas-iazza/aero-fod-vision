from __future__ import annotations

import base64
import io
import os
import tempfile
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageDraw

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"
CUSTOM_MODEL_PATH = MODEL_DIR / "best.pt"
LOCAL_YOLO_PATH = MODEL_DIR / "yolov8n.pt"
DEFAULT_YOLO_MODEL = "yolov8n.pt"

app = FastAPI(
    title="AeroFOD Vision API",
    description="Backend FastAPI + YOLO pour la detection FOD sur piste aeroportuaire.",
    version="2.0.0",
)

def _allowed_origins() -> list[str]:
    """Return CORS origins for local and deployed frontends.

    In production, set ALLOWED_ORIGINS to your Vercel URL, for example:
    ALLOWED_ORIGINS=https://aerofod-vision.vercel.app

    During portfolio testing, the default "*" keeps deployment simple.
    """
    raw = os.getenv("ALLOWED_ORIGINS", "*").strip()
    if raw == "*" or not raw:
        return ["*"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins(),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}

# Classes COCO utiles pour une demonstration FOD avec yolov8n.pt.
# Avec un modele custom best.pt, toutes les classes du modele sont conservees.
COCO_FOD_RELEVANT = {
    "backpack",
    "umbrella",
    "handbag",
    "suitcase",
    "frisbee",
    "skateboard",
    "sports ball",
    "baseball bat",
    "bottle",
    "cup",
    "fork",
    "knife",
    "spoon",
    "bowl",
    "cell phone",
    "book",
    "scissors",
    "teddy bear",
    "hair drier",
    "toothbrush",
    "traffic light",
    "stop sign",
    "fire hydrant",
}


def _safe_extension(filename: str) -> str:
    _, ext = os.path.splitext(filename or "")
    return ext.lower()


def _pil_to_base64(image: Image.Image) -> str:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode("utf-8")


def _image_bytes_to_pil(content: bytes) -> Image.Image:
    return Image.open(io.BytesIO(content)).convert("RGB")


def _risk_from_count(count: int) -> Tuple[str, str, str]:
    if count == 0:
        return "SAFE", "Piste claire", "Aucun objet suspect detecte. Verification visuelle normale recommandee avant operation."
    if count <= 2:
        return "MODERATE", "Risque modere", "Inspection visuelle recommandee avant autorisation de mouvement avion."
    return "CRITICAL", "Risque critique", "Intervention immediate recommandee. Suspendre les operations jusqu'au retrait des objets."


def _zone_from_box(box: Tuple[int, int, int, int], width: int, height: int) -> str:
    x1, y1, x2, y2 = box
    cx = (x1 + x2) / 2
    cy = (y1 + y2) / 2
    horizontal = "gauche" if cx < width * 0.33 else "droite" if cx > width * 0.66 else "centrale"
    vertical = "proche" if cy > height * 0.66 else "lointaine" if cy < height * 0.33 else "milieu"
    return f"Zone {horizontal} - {vertical}"


def _severity_from_box(confidence: float, box: Tuple[int, int, int, int], image_size: Tuple[int, int]) -> str:
    width, height = image_size
    x1, y1, x2, y2 = box
    area_ratio = ((x2 - x1) * (y2 - y1)) / max(width * height, 1)
    if confidence >= 0.8 or area_ratio > 0.015:
        return "Critique"
    if confidence >= 0.55 or area_ratio > 0.006:
        return "Moyen"
    return "Faible"


def _selected_model_identifier() -> str:
    """Priorite : modele custom FOD, puis modele local, puis yolov8n telechargeable."""
    if CUSTOM_MODEL_PATH.exists():
        return str(CUSTOM_MODEL_PATH)
    if LOCAL_YOLO_PATH.exists():
        return str(LOCAL_YOLO_PATH)
    return DEFAULT_YOLO_MODEL


def _is_custom_model(model_identifier: str) -> bool:
    return Path(model_identifier).name.lower() == "best.pt"


@lru_cache(maxsize=2)
def _load_yolo_model(model_identifier: str):
    from ultralytics import YOLO  # type: ignore

    return YOLO(model_identifier)


def _yolo_runtime_status() -> Dict[str, Any]:
    try:
        import ultralytics  # type: ignore

        package_available = True
        version = getattr(ultralytics, "__version__", "installed")
    except Exception:
        package_available = False
        version = "not installed"

    model_identifier = _selected_model_identifier()
    return {
        "api": "ready",
        "yolo_package_available": package_available,
        "ultralytics_version": version,
        "custom_model_detected": CUSTOM_MODEL_PATH.exists(),
        "local_yolo_detected": LOCAL_YOLO_PATH.exists(),
        "selected_model": model_identifier,
        "selected_model_name": Path(model_identifier).name,
    }


def _draw_detection_overlay(
    image: Image.Image,
    detections_raw: List[Tuple[int, int, int, int, str, float]],
) -> Image.Image:
    result = image.convert("RGBA")
    overlay = Image.new("RGBA", result.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    for x1, y1, x2, y2, label, score in detections_raw:
        # Zone transparente + bordure technique
        draw.rectangle((x1, y1, x2, y2), outline=(0, 238, 255, 255), width=4, fill=(0, 238, 255, 22))
        corner = max(14, int(min(x2 - x1, y2 - y1) * 0.24))
        # Coins type HUD
        draw.line((x1, y1, x1 + corner, y1), fill=(255, 214, 102, 255), width=3)
        draw.line((x1, y1, x1, y1 + corner), fill=(255, 214, 102, 255), width=3)
        draw.line((x2, y1, x2 - corner, y1), fill=(255, 214, 102, 255), width=3)
        draw.line((x2, y1, x2, y1 + corner), fill=(255, 214, 102, 255), width=3)
        draw.line((x1, y2, x1 + corner, y2), fill=(255, 214, 102, 255), width=3)
        draw.line((x1, y2, x1, y2 - corner), fill=(255, 214, 102, 255), width=3)
        draw.line((x2, y2, x2 - corner, y2), fill=(255, 214, 102, 255), width=3)
        draw.line((x2, y2, x2, y2 - corner), fill=(255, 214, 102, 255), width=3)

        label_text = f"{label}  {score:.0%}"
        label_y = max(0, y1 - 30)
        label_width = max(160, min(340, len(label_text) * 9 + 26))
        draw.rounded_rectangle((x1, label_y, x1 + label_width, label_y + 25), radius=8, fill=(3, 12, 22, 235))
        draw.text((x1 + 10, label_y + 5), label_text, fill=(214, 252, 255, 255))

    composed = Image.alpha_composite(result, overlay)
    return composed.convert("RGB")


def _try_yolo_detection(image: Image.Image, confidence: float) -> Tuple[Image.Image, List[Dict[str, Any]], bool, str]:
    """Detection YOLO reelle.

    - Si backend/models/best.pt existe : modele custom FOD prioritaire.
    - Sinon : YOLOv8n pre-entraine COCO via ultralytics.
    - Si ultralytics ou le modele ne sont pas disponibles : fallback CV.
    """
    try:
        model_identifier = _selected_model_identifier()
        model = _load_yolo_model(model_identifier)
    except Exception as exc:
        return image, [], False, f"YOLO indisponible: {exc}"

    width, height = image.size
    np_image = np.array(image)
    is_custom = _is_custom_model(model_identifier)

    try:
        results = model.predict(np_image, conf=confidence, verbose=False)
    except Exception as exc:
        return image, [], False, f"YOLO erreur prediction: {exc}"

    raw: List[Tuple[int, int, int, int, str, float]] = []
    detections: List[Dict[str, Any]] = []

    for result in results:
        names = result.names
        for box in result.boxes:
            x1, y1, x2, y2 = box.xyxy[0].cpu().numpy().astype(int).tolist()
            score = float(box.conf[0].cpu().numpy())
            cls_id = int(box.cls[0].cpu().numpy())
            class_name = str(names.get(cls_id, "FOD"))
            class_name_lower = class_name.lower()

            # Avec yolov8n COCO, on garde surtout les objets pouvant simuler un FOD.
            # Avec un modele custom best.pt, aucune classe n'est filtree.
            area_ratio = ((x2 - x1) * (y2 - y1)) / max(width * height, 1)
            if not is_custom:
                if class_name_lower not in COCO_FOD_RELEVANT:
                    continue
                if area_ratio > 0.38:
                    continue

            bbox = (max(0, x1), max(0, y1), min(width, x2), min(height, y2))
            severity = _severity_from_box(score, bbox, (width, height))
            display_label = class_name if is_custom else f"FOD suspect · {class_name}"
            raw.append((*bbox, display_label, score))
            detections.append(
                {
                    "id": len(detections) + 1,
                    "object": display_label,
                    "class_name": class_name,
                    "confidence": round(score * 100, 2),
                    "zone": _zone_from_box(bbox, width, height),
                    "severity": severity,
                    "bbox": [int(v) for v in bbox],
                    "method": "YOLOv8" if not is_custom else "YOLO custom FOD",
                }
            )

    result_image = _draw_detection_overlay(image, raw) if raw else image.copy()
    method = f"YOLOv8 / {Path(model_identifier).name}"
    return result_image, detections, True, method


def _heuristic_detection(image: Image.Image, confidence: float) -> Tuple[Image.Image, List[Dict[str, Any]]]:
    """Mode secours gratuit sans YOLO, utile si ultralytics ou le modele ne sont pas installes."""
    original = np.array(image)
    height, width = original.shape[:2]

    gray = cv2.cvtColor(original, cv2.COLOR_RGB2GRAY)
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blur, 50, 150)
    thresh = cv2.adaptiveThreshold(
        blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 25, 8
    )
    mask = cv2.bitwise_or(edges, thresh)
    kernel = np.ones((3, 3), np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel, iterations=1)
    mask = cv2.dilate(mask, kernel, iterations=1)

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_area = max(35, int(width * height * 0.00003))
    max_area = max(250, int(width * height * 0.015))
    candidates: List[Tuple[int, int, int, int, float]] = []

    for contour in contours:
        area = cv2.contourArea(contour)
        if area < min_area or area > max_area:
            continue
        x, y, w, h = cv2.boundingRect(contour)
        if w < 5 or h < 5 or w > width * 0.35 or h > height * 0.35:
            continue
        aspect = w / max(h, 1)
        if aspect > 8 or aspect < 0.12:
            continue
        roi = gray[y : y + h, x : x + w]
        contrast = float(np.std(roi)) if roi.size else 0.0
        score = min(0.98, max(0.35, (contrast / 80.0) + 0.35))
        if score >= confidence:
            candidates.append((x, y, x + w, y + h, score))

    candidates = sorted(candidates, key=lambda item: item[4], reverse=True)[:8]
    raw = [(x1, y1, x2, y2, "FOD suspect", score) for x1, y1, x2, y2, score in candidates]
    result = _draw_detection_overlay(image, raw) if raw else image.copy()

    detections: List[Dict[str, Any]] = []
    for idx, (x1, y1, x2, y2, score) in enumerate(candidates, start=1):
        bbox = (x1, y1, x2, y2)
        detections.append(
            {
                "id": idx,
                "object": "FOD suspect",
                "class_name": "unknown",
                "confidence": round(score * 100, 2),
                "zone": _zone_from_box(bbox, width, height),
                "severity": _severity_from_box(score, bbox, (width, height)),
                "bbox": [int(x1), int(y1), int(x2), int(y2)],
                "method": "Computer Vision fallback",
            }
        )
    return result, detections


def _analyze_image(image: Image.Image, confidence: float, force_demo: bool = False) -> Tuple[Image.Image, List[Dict[str, Any]], str, str]:
    if not force_demo:
        yolo_image, yolo_detections, used_yolo, yolo_message = _try_yolo_detection(image.copy(), confidence)
        if used_yolo:
            return yolo_image, yolo_detections, yolo_message, "yolo"

    heuristic_image, heuristic_detections = _heuristic_detection(image.copy(), confidence)
    return heuristic_image, heuristic_detections, "Computer Vision fallback", "fallback"


def _extract_first_video_frame(content: bytes, suffix: str) -> Image.Image:
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    cap = cv2.VideoCapture(tmp_path)
    ok, frame = cap.read()
    cap.release()
    try:
        os.remove(tmp_path)
    except OSError:
        pass

    if not ok or frame is None:
        raise ValueError("Impossible de lire la video. Essayez un fichier MP4 court.")

    frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    return Image.fromarray(frame_rgb)


def _build_report(
    filename: str,
    source_type: str,
    method: str,
    detections: List[Dict[str, Any]],
    risk_label: str,
    avg_confidence: float,
    recommendation: str,
) -> str:
    lines = [
        "AEROFOD VISION - RAPPORT D'ANALYSE",
        "------------------------------------",
        f"Date d'analyse       : {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        f"Fichier analyse      : {filename}",
        f"Type de source       : {source_type}",
        f"Methode              : {method}",
        f"Objets detectes      : {len(detections)}",
        f"Confiance moyenne    : {avg_confidence}%",
        f"Niveau de risque     : {risk_label}",
        f"Recommandation       : {recommendation}",
        "",
        "DETAIL DES DETECTIONS",
        "---------------------",
    ]
    if not detections:
        lines.append("Aucune detection a reporter.")
    for d in detections:
        lines.append(
            f"ID {d['id']} | {d['object']} | {d['confidence']}% | {d['severity']} | {d['zone']} | bbox={d['bbox']}"
        )
    return "\n".join(lines)


@app.get("/")
def root() -> Dict[str, Any]:
    return {
        "service": "AeroFOD Vision API",
        "status": "online",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health() -> Dict[str, Any]:
    status = _yolo_runtime_status()
    return {"status": "ok", "service": "AeroFOD Vision API", **status}


@app.get("/api/status")
def api_status() -> Dict[str, Any]:
    return _yolo_runtime_status()


@app.post("/api/analyze")
async def analyze(
    file: UploadFile = File(...),
    mode: str = Form("image"),
    confidence: float = Form(0.45),
    force_demo: bool = Form(False),
) -> Dict[str, Any]:
    content = await file.read()
    ext = _safe_extension(file.filename or "")

    try:
        if ext in IMAGE_EXTENSIONS or mode == "image":
            image = _image_bytes_to_pil(content)
            source_type = "image"
        elif ext in VIDEO_EXTENSIONS or mode == "video":
            image = _extract_first_video_frame(content, ext or ".mp4")
            source_type = "video-keyframe"
        else:
            return {"error": "Format non supporte. Utilisez JPG, PNG, WEBP ou MP4."}
    except Exception as exc:
        return {"error": f"Lecture du fichier impossible: {exc}"}

    result_image, detections, method, engine = _analyze_image(image, confidence, force_demo)
    risk_code, risk_label, recommendation = _risk_from_count(len(detections))
    avg_confidence = round(float(np.mean([d["confidence"] for d in detections])) if detections else 0.0, 2)

    report_text = _build_report(
        filename=file.filename or "unknown",
        source_type=source_type,
        method=method,
        detections=detections,
        risk_label=risk_label,
        avg_confidence=avg_confidence,
        recommendation=recommendation,
    )

    return {
        "project": "AeroFOD Vision",
        "filename": file.filename,
        "source_type": source_type,
        "method": method,
        "engine": engine,
        "timestamp": datetime.now().isoformat(timespec="seconds"),
        "image_result_base64": _pil_to_base64(result_image),
        "detections": detections,
        "summary": {
            "count": len(detections),
            "risk_code": risk_code,
            "risk_label": risk_label,
            "average_confidence": avg_confidence,
            "recommendation": recommendation,
            "status": "Inspection requise" if detections else "Piste claire",
            "model": method,
        },
        "runtime": _yolo_runtime_status(),
        "report_text": report_text,
    }
