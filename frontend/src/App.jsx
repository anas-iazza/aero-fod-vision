import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  ClipboardList,
  Clock3,
  Cpu,
  Download,
  Eye,
  FileText,
  Gauge,
  Grid3X3,
  ImageUp,
  Layers3,
  Loader2,
  MapPin,
  Menu,
  Plane,
  Play,
  Radar,
  Route,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const API_ANALYZE = `${API_BASE}/api/analyze`;
const API_STATUS = `${API_BASE}/api/status`;

const navItems = [
  { label: 'Tableau de bord', icon: Grid3X3, active: true },
  { label: 'Caméras', icon: Camera, badge: '12' },
  { label: 'Alertes FOD', icon: ShieldAlert, badge: '2' },
  { label: 'Rapports', icon: FileText },
  { label: 'Équipes terrain', icon: Users },
  { label: 'Paramètres', icon: Settings },
];

const runwayTabs = ['RWY 18L/36R', 'RWY 09/27', 'Taxiway A', 'Taxiway B', 'Apron Nord'];

const sensorList = [
  ['CAM-01 Seuil 18L', '98%', 'online'],
  ['CAM-02 Centre piste', '87%', 'online'],
  ['CAM-03 Taxiway A', '95%', 'online'],
  ['LIDAR-01 Berme N', '100%', 'online'],
  ['RADAR-02 Apron', '74%', 'warning'],
  ['CAM-08 Maintenance', 'hors ligne', 'offline'],
];

function cx(...classes) {
  return classes.filter(Boolean).join(' ');
}

function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatClock(date) {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function riskTone(code) {
  if (code === 'CRITICAL') return 'danger';
  if (code === 'MODERATE') return 'warning';
  if (code === 'SAFE') return 'safe';
  return 'neutral';
}

function StatusPill({ tone = 'blue', children }) {
  return <span className={cx('status-pill', tone)}>{children}</span>;
}

function MetricCard({ icon: Icon, label, value, detail, tone = 'blue' }) {
  return (
    <article className={cx('metric-card', tone)}>
      <div className="metric-icon"><Icon size={22} /></div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </article>
  );
}

function Rail() {
  return (
    <aside className="left-rail">
      <div className="rail-section-title">Navigation</div>
      <nav className="rail-nav">
        {navItems.map(({ label, icon: Icon, active, badge }) => (
          <button className={cx('rail-item', active && 'active')} key={label} type="button">
            <span className="rail-icon"><Icon size={19} /></span>
            <span>{label}</span>
            {badge && <em>{badge}</em>}
          </button>
        ))}
      </nav>

      <div className="rail-divider" />
      <div className="rail-section-title">Capteurs actifs</div>
      <div className="sensor-stack">
        {sensorList.map(([name, value, state]) => (
          <div className="sensor-row" key={name}>
            <i className={cx('sensor-dot', state)} />
            <span>{name}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <div className="rail-footer-card">
        <span>Système</span>
        <strong>Opérationnel</strong>
        <small>Surveillance piste prête</small>
      </div>
    </aside>
  );
}

function FilePreview({ previewUrl, file, mode }) {
  return (
    <div className="preview-shell">
      <div className="preview-toolbar">
        <div>
          <span>Source inspection</span>
          <strong>{file ? file.name : 'Aucun fichier chargé'}</strong>
        </div>
        <StatusPill tone="blue">Image originale</StatusPill>
      </div>
      <div className="image-stage source">
        {previewUrl ? (
          mode === 'image' ? <img src={previewUrl} alt="Fichier piste original" /> : <video src={previewUrl} controls />
        ) : (
          <div className="empty-state">
            <UploadCloud size={42} />
            <strong>Importer une image de piste</strong>
            <span>JPG, PNG, WEBP ou première image vidéo</span>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultPreview({ result, loading }) {
  const summary = result?.summary;
  const tone = riskTone(summary?.risk_code);
  return (
    <div className="preview-shell">
      <div className="preview-toolbar">
        <div>
          <span>Résultat inspection</span>
          <strong>Détection FOD</strong>
        </div>
        <StatusPill tone={tone}>{summary?.risk_label || 'Non analysé'}</StatusPill>
      </div>
      <div className={cx('image-stage result', tone)}>
        {loading ? (
          <div className="empty-state loading">
            <Loader2 size={46} />
            <strong>Analyse en cours</strong>
            <span>Traitement du fichier piste par le moteur de détection</span>
          </div>
        ) : result?.image_result_base64 ? (
          <>
            <img src={`data:image/png;base64,${result.image_result_base64}`} alt="Résultat de détection" />
            <div className="result-hud top-left">Inspection piste</div>
            <div className="result-hud bottom-right">{summary?.average_confidence || 0}% confiance moyenne</div>
          </>
        ) : (
          <div className="empty-state">
            <Radar size={42} />
            <strong>Résultat en attente</strong>
            <span>Le rendu annoté apparaîtra ici après l’analyse.</span>
          </div>
        )}
      </div>
    </div>
  );
}

function ControlPanel({ mode, setMode, confidence, setConfidence, forceDemo, setForceDemo, file, setFile, error, loading, analyze }) {
  const confidenceLabel = `${Math.round(confidence * 100)}%`;
  const accept = mode === 'image' ? 'image/*' : 'video/*';

  function handleFileChange(event) {
    const selected = event.target.files?.[0];
    if (selected) setFile(selected);
  }

  return (
    <section className="control-card panel-card">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">Contrôle mission</span>
          <h2>Analyse piste</h2>
        </div>
        <SlidersHorizontal size={20} />
      </div>

      <div className="segmented">
        <button className={cx(mode === 'image' && 'active')} onClick={() => setMode('image')} type="button">Image</button>
        <button className={cx(mode === 'video' && 'active')} onClick={() => setMode('video')} type="button">Vidéo</button>
      </div>

      <div className="range-card">
        <div className="range-header">
          <span>Seuil de confiance</span>
          <strong>{confidenceLabel}</strong>
        </div>
        <input type="range" min="0.25" max="0.90" step="0.05" value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} />
      </div>

      <label className="check-row">
        <input type="checkbox" checked={forceDemo} onChange={(e) => setForceDemo(e.target.checked)} />
        <span>Mode secours Computer Vision</span>
      </label>

      <label className="upload-area">
        <input type="file" accept={accept} onChange={handleFileChange} />
        <div className="upload-icon"><UploadCloud size={31} /></div>
        <strong>Importer un fichier piste</strong>
        <span>{mode === 'image' ? 'JPG, PNG, WEBP' : 'MP4, MOV, AVI'}</span>
      </label>

      {file && (
        <div className="selected-file">
          <ImageUp size={18} />
          <div>
            <span>Fichier sélectionné</span>
            <strong>{file.name}</strong>
          </div>
        </div>
      )}

      {error && <div className="error-box"><AlertTriangle size={18} /><span>{error}</span></div>}

      <button className="run-button" onClick={analyze} disabled={loading || !file} type="button">
        {loading ? <Loader2 className="spin" size={18} /> : <Play size={18} />}
        {loading ? 'Analyse en cours' : 'Lancer l’analyse'}
      </button>
    </section>
  );
}

function AlertsPanel({ result }) {
  const detections = result?.detections || [];
  const hasDetections = detections.length > 0;
  const defaultAlerts = [
    ['Information', 'RWY 18L — Système prêt', 'Aucune alerte active tant que l’analyse n’est pas lancée.', 'blue'],
    ['Inspection', 'Contrôle piste standard', 'Importez une image puis lancez l’analyse pour générer les alertes.', 'neutral'],
  ];

  return (
    <aside className="right-panel">
      <div className="panel-heading compact">
        <div>
          <span className="section-kicker">Alertes actives</span>
          <h2>{hasDetections ? `${detections.length} événement${detections.length > 1 ? 's' : ''}` : 'En attente'}</h2>
        </div>
        <Bell size={19} />
      </div>

      <div className="alert-stack">
        {hasDetections ? detections.slice(0, 5).map((item) => {
          const tone = item.severity === 'Critique' ? 'danger' : item.severity === 'Moyen' ? 'warning' : 'blue';
          return (
            <div className={cx('alert-card', tone)} key={item.id}>
              <div className="alert-head">
                <span>{item.severity}</span>
                <strong>{item.zone}</strong>
                <small>{item.confidence}%</small>
              </div>
              <p>{item.object}</p>
              <div className="confidence-line"><i style={{ width: `${Math.min(100, item.confidence)}%` }} /></div>
            </div>
          );
        }) : defaultAlerts.map(([level, zone, text, tone]) => (
          <div className={cx('alert-card', tone)} key={zone}>
            <div className="alert-head"><span>{level}</span><strong>{zone}</strong><small>--:--</small></div>
            <p>{text}</p>
            <div className="confidence-line"><i style={{ width: tone === 'blue' ? '68%' : '36%' }} /></div>
          </div>
        ))}
      </div>

      <div className="mini-map panel-card">
        <div className="panel-heading compact">
          <div>
            <span className="section-kicker">Vue aérienne</span>
            <h2>Zones piste</h2>
          </div>
          <MapPin size={18} />
        </div>
        <div className="map-canvas">
          <div className="runway main" />
          <div className="runway secondary" />
          <div className="taxiway" />
          <span className="map-marker marker-1">RWY 18L</span>
          <span className="map-marker marker-2">TWY A</span>
          <span className="map-marker marker-3">APRON</span>
        </div>
      </div>

      <div className="action-stack">
        <button className="action danger" type="button"><AlertTriangle size={18} /> Fermer piste</button>
        <button className="action blue" type="button"><Users size={18} /> Déployer équipe</button>
      </div>
    </aside>
  );
}

function DetectionTable({ detections }) {
  return (
    <section className="table-card panel-card">
      <div className="panel-heading compact">
        <div>
          <span className="section-kicker">Detection log</span>
          <h2>Objets détectés</h2>
        </div>
        <ClipboardList size={20} />
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Objet</th>
              <th>Confiance</th>
              <th>Criticité</th>
              <th>Zone</th>
              <th>Méthode</th>
              <th>BBox</th>
            </tr>
          </thead>
          <tbody>
            {detections?.length ? detections.map((d) => (
              <tr key={d.id}>
                <td>{String(d.id).padStart(2, '0')}</td>
                <td><strong>{d.object}</strong></td>
                <td>{d.confidence}%</td>
                <td><span className={cx('severity', d.severity === 'Critique' ? 'danger' : d.severity === 'Moyen' ? 'warning' : 'safe')}>{d.severity}</span></td>
                <td>{d.zone}</td>
                <td>{d.method}</td>
                <td>{d.bbox?.join(', ')}</td>
              </tr>
            )) : (
              <tr>
                <td colSpan="7" className="empty-row">Aucune détection enregistrée. Lancez une analyse pour remplir le journal opérationnel.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SystemConfig({ status, confidence }) {
  const apiReady = status?.api === 'ready';
  const yoloReady = Boolean(status?.yolo_package_available);
  const customModel = Boolean(status?.custom_model_detected);
  return (
    <section className="config-card panel-card">
      <div className="panel-heading compact">
        <div>
          <span className="section-kicker">Configuration système</span>
          <h2>Pipeline modèle</h2>
        </div>
        <Cpu size={20} />
      </div>
      <div className="config-list">
        <div><span>API</span><strong className={apiReady ? 'ok' : 'bad'}>{apiReady ? 'Connectée' : 'Hors ligne'}</strong></div>
        <div><span>Ultralytics</span><strong>{yoloReady ? status?.ultralytics_version || 'Installé' : 'Non installé'}</strong></div>
        <div><span>Modèle</span><strong>{customModel ? 'best.pt' : status?.selected_model_name || 'yolov8n.pt'}</strong></div>
        <div><span>Seuil</span><strong>{Math.round(confidence * 100)}%</strong></div>
      </div>
    </section>
  );
}

function DecisionPanel({ result, loading, canDownload, onDownload }) {
  const summary = result?.summary;
  const tone = riskTone(summary?.risk_code);
  return (
    <section className={cx('decision-card panel-card', tone)}>
      <div className="panel-heading compact">
        <div>
          <span className="section-kicker">Décision opérationnelle</span>
          <h2>Recommandation</h2>
        </div>
        <StatusPill tone={tone}>{loading ? 'Traitement' : summary?.risk_label || 'En attente'}</StatusPill>
      </div>
      <p>{summary?.recommendation || 'Aucune analyse lancée. Importez un fichier piste puis lancez l’analyse pour obtenir une recommandation opérationnelle.'}</p>
      <div className="decision-footer">
        <span>Inspection piste</span>
        <strong>{summary?.status || 'Standard'}</strong>
        <button className="download-button" onClick={onDownload} disabled={!canDownload} type="button"><Download size={16} /> Rapport</button>
      </div>
    </section>
  );
}

function App() {
  const [mode, setMode] = useState('image');
  const [confidence, setConfidence] = useState(0.70);
  const [forceDemo, setForceDemo] = useState(false);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetch(API_STATUS)
      .then((res) => res.json())
      .then(setStatus)
      .catch(() => setStatus({ api: 'offline', yolo_package_available: false }));
  }, []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const summary = result?.summary;
  const detections = result?.detections || [];
  const canDownload = Boolean(result?.report_text);
  const activeRiskTone = riskTone(summary?.risk_code);

  const metricData = useMemo(() => ([
    {
      icon: ShieldAlert,
      label: 'Détections FOD',
      value: summary ? summary.count : 0,
      detail: summary ? summary.status : 'En attente',
      tone: activeRiskTone,
    },
    {
      icon: Camera,
      label: 'Sources actives',
      value: '11 / 12',
      detail: '1 en maintenance',
      tone: 'blue',
    },
    {
      icon: Gauge,
      label: 'Confiance moyenne',
      value: `${summary?.average_confidence || 0}%`,
      detail: `Seuil ${Math.round(confidence * 100)}%`,
      tone: 'purple',
    },
    {
      icon: Activity,
      label: 'Moteur analyse',
      value: status?.custom_model_detected ? 'Custom FOD' : 'YOLOv8',
      detail: status?.selected_model_name || 'best.pt',
      tone: 'green',
    },
  ]), [summary, confidence, activeRiskTone, status]);

  async function analyze() {
    if (!file) return;
    setLoading(true);
    setError('');
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('mode', mode);
    formData.append('confidence', confidence.toString());
    formData.append('force_demo', forceDemo ? 'true' : 'false');

    try {
      const response = await fetch(API_ANALYZE, { method: 'POST', body: formData });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || 'Erreur pendant l’analyse.');
      setResult(data);
      if (data.runtime) setStatus(data.runtime);
    } catch (err) {
      setError(err.message || 'Impossible de contacter le backend FastAPI. Vérifiez que uvicorn est lancé sur le port 8000.');
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!result?.report_text) return;
    downloadTextFile(`aerofod_rapport_${Date.now()}.txt`, result.report_text);
  }

  return (
    <main className="app-shell">
      <div className="grid-background" />
      <header className="topbar">
        <div className="brand-line">
          <button className="icon-button" type="button"><Menu size={22} /></button>
          <div className="logo-word"><span>AERO</span>FOD</div>
          <strong>Vision Pro</strong>
        </div>

        <nav className="runway-tabs">
          {runwayTabs.map((tab, index) => <button key={tab} className={index === 0 ? 'active' : ''} type="button">{tab}</button>)}
        </nav>

        <div className="top-status">
          <span className="clock">{formatClock(clock)} <small>UTC</small></span>
          <StatusPill tone="warning">{detections.length || 0} alertes FOD</StatusPill>
          <StatusPill tone={status?.api === 'ready' ? 'safe' : 'danger'}>{status?.api === 'ready' ? 'En direct' : 'API offline'}</StatusPill>
        </div>
      </header>

      <div className="layout-grid">
        <Rail />

        <section className="main-zone">
          <div className="mission-hero panel-card">
            <div>
              <span className="section-kicker">Plateforme inspection piste</span>
              <h1>Détection professionnelle des objets étrangers FOD sur piste aéroportuaire</h1>
              <p>Interface opérationnelle pour charger une source piste, analyser les objets suspects, estimer le niveau de risque et produire une décision d’inspection claire.</p>
            </div>
            <div className="hero-status-card">
              <CircleDot size={18} />
              <span>État système</span>
              <strong>{status?.api === 'ready' ? 'API connectée' : 'API en attente'}</strong>
              <small>{status?.custom_model_detected ? 'Modèle FOD best.pt détecté' : 'Modèle par défaut'}</small>
            </div>
          </div>

          <div className="metric-grid">
            {metricData.map((metric) => <MetricCard key={metric.label} {...metric} />)}
          </div>

          <div className="mission-grid">
            <ControlPanel
              mode={mode}
              setMode={setMode}
              confidence={confidence}
              setConfidence={setConfidence}
              forceDemo={forceDemo}
              setForceDemo={setForceDemo}
              file={file}
              setFile={setFile}
              error={error}
              loading={loading}
              analyze={analyze}
            />

            <div className="viewer-grid">
              <FilePreview previewUrl={previewUrl} file={file} mode={mode} />
              <ResultPreview result={result} loading={loading} />
            </div>
          </div>

          <div className="bottom-grid">
            <DecisionPanel result={result} loading={loading} canDownload={canDownload} onDownload={handleDownload} />
            <SystemConfig status={status} confidence={confidence} />
          </div>

          <DetectionTable detections={detections} />
        </section>

        <AlertsPanel result={result} />
      </div>
    </main>
  );
}

export default App;
