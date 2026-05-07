import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  RefreshCw,
  Route,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
  UserCheck,
  Users,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const API_ANALYZE = `${API_BASE}/api/analyze`;
const API_STATUS = `${API_BASE}/api/status`;

const runwayTabs = ['RWY 18L/36R', 'RWY 09/27', 'Taxiway A', 'Taxiway B', 'Apron Nord'];

const initialCameras = [
  { id: 'CAM-01', name: 'Seuil 18L', area: 'RWY 18L', health: 98, state: 'online', detections: 0 },
  { id: 'CAM-02', name: 'Centre piste', area: 'RWY 18L/36R', health: 87, state: 'online', detections: 0 },
  { id: 'CAM-03', name: 'Taxiway A', area: 'Taxiway A', health: 95, state: 'online', detections: 0 },
  { id: 'CAM-04', name: 'Seuil 36R', area: 'RWY 36R', health: 99, state: 'online', detections: 0 },
  { id: 'RAD-02', name: 'Apron Nord', area: 'Apron Nord', health: 74, state: 'warning', detections: 0 },
  { id: 'CAM-08', name: 'Maintenance', area: 'Hangar', health: 0, state: 'offline', detections: 0 },
];

const seedAlerts = [
  {
    id: 'A-1001',
    severity: 'information',
    status: 'active',
    title: 'RWY 18L — Système prêt',
    message: "Aucune alerte active tant que l'analyse n'est pas lancée.",
    confidence: 0,
    location: 'RWY 18L',
    time: '--:--',
    assignedTo: null,
  },
  {
    id: 'A-1002',
    severity: 'inspection',
    status: 'active',
    title: 'Contrôle piste standard',
    message: "Importez une image puis lancez l'analyse pour générer les alertes.",
    confidence: 0,
    location: 'Piste',
    time: '--:--',
    assignedTo: null,
  },
];

const initialTeams = [
  { id: 'T-A', name: 'Équipe Alpha', role: 'Inspection piste', status: 'Disponible', zone: 'RWY 18L', eta: '8 min' },
  { id: 'T-B', name: 'Équipe Bravo', role: 'Retrait FOD', status: 'Disponible', zone: 'Taxiway A', eta: '12 min' },
  { id: 'T-C', name: 'Équipe Charlie', role: 'Maintenance sol', status: 'En mission', zone: 'Apron Nord', eta: '18 min' },
  { id: 'T-D', name: 'Équipe Delta', role: 'Sécurité opérationnelle', status: 'Disponible', zone: 'RWY 09', eta: '10 min' },
];

function cx(...classes) {
  return classes.filter(Boolean).join(' ');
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

function severityTone(severity) {
  const normalized = String(severity || '').toLowerCase();
  if (normalized.includes('critique') || normalized.includes('critical')) return 'danger';
  if (normalized.includes('moyen') || normalized.includes('mod')) return 'warning';
  if (normalized.includes('résolu') || normalized.includes('safe')) return 'safe';
  if (normalized.includes('inspection')) return 'blue';
  return 'neutral';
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

function buildFallbackReport(result, alerts, runway) {
  const date = new Date().toLocaleString('fr-FR');
  const detections = result?.detections || [];
  const summary = result?.summary || {};
  const lines = [
    'AEROFOD VISION PRO - RAPPORT OPÉRATIONNEL',
    '=========================================',
    `Date : ${date}`,
    `Zone : ${runway}`,
    `Statut : ${summary.status || 'En attente'}`,
    `Niveau de risque : ${summary.risk_label || 'Non analysé'}`,
    `Objets détectés : ${summary.count ?? detections.length}`,
    `Confiance moyenne : ${summary.average_confidence || 0}%`,
    '',
    'Recommandation',
    '--------------',
    summary.recommendation || 'Lancer une analyse pour générer une recommandation.',
    '',
    'Détections',
    '----------',
    detections.length ? detections.map((d) => `#${d.id} | ${d.object} | ${d.confidence}% | ${d.zone} | ${d.severity}`).join('\n') : 'Aucune détection.',
    '',
    'Alertes actives',
    '---------------',
    alerts.map((a) => `${a.id} | ${a.title} | ${a.status} | ${a.assignedTo || 'Non assignée'}`).join('\n'),
  ];
  return lines.join('\n');
}

function StatusPill({ tone = 'blue', children }) {
  return <span className={cx('status-pill', tone)}>{children}</span>;
}

function SectionTitle({ kicker, title, icon: Icon, action }) {
  return (
    <div className="section-title">
      <div>
        <span>{kicker}</span>
        <h2>{title}</h2>
      </div>
      {action || (Icon ? <Icon size={20} /> : null)}
    </div>
  );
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

function Topbar({ activeRunway, setActiveRunway, clock, apiOnline, alertsCount, refreshStatus }) {
  return (
    <header className="topbar">
      <div className="brand-block">
        <button className="menu-button" onClick={() => document.body.classList.toggle('compact-nav')} type="button" aria-label="Basculer navigation">
          <Menu size={22} />
        </button>
        <div className="brand-mark">AEROFOD</div>
        <span>Vision Pro</span>
      </div>

      <nav className="runway-tabs" aria-label="Zones piste">
        {runwayTabs.map((tab) => (
          <button key={tab} className={cx(activeRunway === tab && 'active')} onClick={() => setActiveRunway(tab)} type="button">
            {tab}
          </button>
        ))}
      </nav>

      <div className="top-actions">
        <div className="clock-block">
          <strong>{clock}</strong>
          <span>UTC</span>
        </div>
        <button className="icon-action" onClick={refreshStatus} type="button" aria-label="Actualiser API">
          <RefreshCw size={18} />
        </button>
        <StatusPill tone={alertsCount > 0 ? 'warning' : 'safe'}>{alertsCount} alertes FOD</StatusPill>
        <StatusPill tone={apiOnline ? 'safe' : 'danger'}>{apiOnline ? 'API en direct' : 'API offline'}</StatusPill>
      </div>
    </header>
  );
}

function Rail({ activePage, setActivePage, cameras, alertsCount, setSelectedCamera }) {
  const navItems = [
    { key: 'dashboard', label: 'Tableau de bord', icon: Grid3X3 },
    { key: 'cameras', label: 'Caméras', icon: Camera, badge: cameras.length },
    { key: 'alerts', label: 'Alertes FOD', icon: ShieldAlert, badge: alertsCount },
    { key: 'reports', label: 'Rapports', icon: FileText },
    { key: 'teams', label: 'Équipes terrain', icon: Users },
    { key: 'settings', label: 'Paramètres', icon: Settings },
  ];

  return (
    <aside className="left-rail">
      <div className="rail-section-title">Navigation</div>
      <nav className="rail-nav">
        {navItems.map(({ key, label, icon: Icon, badge }) => (
          <button className={cx('rail-item', activePage === key && 'active')} key={key} type="button" onClick={() => setActivePage(key)}>
            <span className="rail-icon"><Icon size={19} /></span>
            <span>{label}</span>
            {badge !== undefined && <em>{badge}</em>}
          </button>
        ))}
      </nav>

      <div className="rail-divider" />
      <div className="rail-section-title">Capteurs actifs</div>
      <div className="sensor-stack">
        {cameras.map((camera) => (
          <button className="sensor-row" key={camera.id} type="button" onClick={() => { setSelectedCamera(camera.id); setActivePage('cameras'); }}>
            <i className={cx('sensor-dot', camera.state)} />
            <span>{camera.id} {camera.name}</span>
            <strong>{camera.state === 'offline' ? 'hors ligne' : `${camera.health}%`}</strong>
          </button>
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
    <div className="preview-shell panel-card">
      <div className="preview-toolbar">
        <div>
          <span>Source inspection</span>
          <strong>{file ? file.name : 'Fichier piste original'}</strong>
        </div>
        <StatusPill tone="blue">Image originale</StatusPill>
      </div>
      <div className="image-stage source">
        {previewUrl ? (
          mode === 'image' ? <img src={previewUrl} alt="Fichier piste original" /> : <video src={previewUrl} controls />
        ) : (
          <div className="empty-state">
            <UploadCloud size={42} />
            <strong>Importer une source piste</strong>
            <span>JPG, PNG, WEBP ou vidéo courte. L’analyse peut être lancée depuis le tableau de bord.</span>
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
    <div className="preview-shell panel-card">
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
            <Loader2 className="spin" size={46} />
            <strong>Analyse en cours</strong>
            <span>Traitement du fichier piste par le moteur de détection.</span>
          </div>
        ) : result?.image_result_base64 ? (
          <>
            <img src={`data:image/png;base64,${result.image_result_base64}`} alt="Résultat de détection" />
            <div className="result-hud top-left">Inspection piste</div>
            <div className="result-hud bottom-right">{summary?.average_confidence || 0}% confiance</div>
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
      <SectionTitle kicker="Contrôle mission" title="Analyse piste" icon={SlidersHorizontal} />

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
        Lancer l’analyse
      </button>
    </section>
  );
}

function AlertsPanel({ alerts, setActivePage, resolveAlert, assignFirstTeam }) {
  const activeAlerts = alerts.filter((alert) => alert.status !== 'resolved').slice(0, 4);
  return (
    <aside className="right-panel panel-card">
      <SectionTitle
        kicker="Alertes actives"
        title={activeAlerts.length ? `${activeAlerts.length} en cours` : 'En attente'}
        action={<Bell size={20} />}
      />
      <div className="alert-stack">
        {activeAlerts.map((alert) => (
          <article className={cx('alert-card', alert.severity)} key={alert.id}>
            <div className="alert-top">
              <StatusPill tone={severityTone(alert.severity)}>{alert.severity}</StatusPill>
              <span>{alert.time}</span>
            </div>
            <strong>{alert.title}</strong>
            <p>{alert.message}</p>
            <div className="progress"><i style={{ width: `${Math.max(alert.confidence || 25, 25)}%` }} /></div>
            <div className="alert-actions">
              <button type="button" onClick={() => assignFirstTeam(alert.id)}><Users size={15} /> Assigner</button>
              <button type="button" onClick={() => resolveAlert(alert.id)}><CheckCircle2 size={15} /> Résoudre</button>
            </div>
          </article>
        ))}
      </div>
      <button className="link-button" type="button" onClick={() => setActivePage('alerts')}>Voir toutes les alertes <ChevronRight size={16} /></button>
    </aside>
  );
}

function CameraTile({ camera, previewUrl, result, onSelect, selected, flag }) {
  const showResult = flag && result?.image_result_base64;
  return (
    <button className={cx('camera-tile', selected && 'selected', camera.state, flag && 'flagged')} onClick={() => onSelect(camera.id)} type="button">
      <div className="camera-head">
        <strong>{camera.id} · {camera.name}</strong>
        <StatusPill tone={camera.state === 'offline' ? 'danger' : camera.state === 'warning' ? 'warning' : 'safe'}>{camera.state === 'offline' ? 'Hors ligne' : 'En direct'}</StatusPill>
      </div>
      <div className="camera-feed">
        {showResult ? <img src={`data:image/png;base64,${result.image_result_base64}`} alt="Détection caméra" /> : previewUrl ? <img src={previewUrl} alt="Source caméra" /> : <div className="runway-placeholder"><span>{camera.area}</span></div>}
        {flag && <div className="fod-badge">FOD détecté</div>}
        <div className="camera-confidence">Santé {camera.health}%</div>
      </div>
    </button>
  );
}

function DashboardPage(props) {
  const {
    activeRunway,
    apiOnline,
    apiStatus,
    mode,
    setMode,
    confidence,
    setConfidence,
    forceDemo,
    setForceDemo,
    file,
    setFile,
    previewUrl,
    result,
    loading,
    error,
    analyze,
    alerts,
    setActivePage,
    cameras,
    setSelectedCamera,
    resolveAlert,
    assignFirstTeam,
    downloadReport,
  } = props;

  const summary = result?.summary;
  const tone = riskTone(summary?.risk_code);
  const activeAlerts = alerts.filter((a) => a.status !== 'resolved');

  return (
    <div className="dashboard-grid">
      <main className="main-zone">
        <section className="mission-hero panel-card">
          <div>
            <span className="section-kicker">Plateforme inspection piste</span>
            <h1>Détection professionnelle des objets étrangers FOD sur piste aéroportuaire</h1>
            <p>Interface opérationnelle pour charger une source piste, analyser les objets suspects, estimer le niveau de risque et générer une décision d’inspection claire.</p>
          </div>
          <div className="hero-status-card">
            <CircleDot size={22} />
            <span>État système</span>
            <strong>{apiOnline ? 'API opérationnelle' : 'API en attente'}</strong>
            <small>{apiStatus?.selected_model_name || 'Modèle par défaut'}</small>
          </div>
        </section>

        <section className="metric-grid">
          <MetricCard icon={ShieldCheck} label="Détections FOD" value={summary?.count ?? 0} detail={summary?.status || 'En attente'} tone={tone} />
          <MetricCard icon={Camera} label="Sources actives" value={`${cameras.filter((c) => c.state !== 'offline').length} / ${cameras.length}`} detail="Surveillance réseau" />
          <MetricCard icon={Gauge} label="Confiance moyenne" value={`${summary?.average_confidence || 0}%`} detail={`Seuil ${Math.round(confidence * 100)}%`} tone="purple" />
          <MetricCard icon={Cpu} label="Moteur analyse" value="YOLOv8" detail={apiStatus?.custom_model_detected ? 'best.pt' : apiStatus?.selected_model_name || 'en attente'} tone="green" />
        </section>

        <section className="mission-grid">
          <ControlPanel mode={mode} setMode={setMode} confidence={confidence} setConfidence={setConfidence} forceDemo={forceDemo} setForceDemo={setForceDemo} file={file} setFile={setFile} error={error} loading={loading} analyze={analyze} />
          <div className="viewer-grid">
            <FilePreview previewUrl={previewUrl} file={file} mode={mode} />
            <ResultPreview result={result} loading={loading} />
          </div>
        </section>

        <section className="bottom-grid">
          <div className={cx('decision-card panel-card', tone)}>
            <SectionTitle kicker="Décision opérationnelle" title="Recommandation" action={<StatusPill tone={tone}>{summary?.risk_label || 'En attente'}</StatusPill>} />
            <p>{summary?.recommendation || "Aucune analyse lancée. Importez un fichier piste puis lancez l’analyse pour obtenir une recommandation opérationnelle."}</p>
            <div className="decision-footer">
              <span>Inspection piste</span>
              <strong>{activeRunway}</strong>
              <button className="download-button" type="button" onClick={downloadReport}><Download size={16} /> Télécharger rapport</button>
            </div>
          </div>
          <div className="config-card panel-card">
            <SectionTitle kicker="Configuration système" title="Pipeline modèle" icon={Layers3} />
            <div className="config-list">
              <div><span>API</span><strong className={apiOnline ? 'ok' : 'bad'}>{apiOnline ? 'Online' : 'Offline'}</strong></div>
              <div><span>Ultralytics</span><strong>{apiStatus?.yolo_package_available ? 'Installé' : 'Non installé'}</strong></div>
              <div><span>Modèle</span><strong>{apiStatus?.selected_model_name || 'best.pt'}</strong></div>
              <div><span>Runway</span><strong>{activeRunway}</strong></div>
            </div>
          </div>
        </section>
      </main>
      <AlertsPanel alerts={alerts} setActivePage={setActivePage} resolveAlert={resolveAlert} assignFirstTeam={assignFirstTeam} />
    </div>
  );
}

function CamerasPage({ cameras, selectedCamera, setSelectedCamera, previewUrl, result, alerts, analyze, loading, setCameras }) {
  const selected = cameras.find((camera) => camera.id === selectedCamera) || cameras[0];
  const flaggedCameras = new Set(alerts.filter((a) => a.status !== 'resolved' && ['critical', 'moderate', 'danger', 'warning'].includes(a.severity)).map((_, idx) => idx % 2 === 0 ? 'CAM-01' : 'CAM-03'));

  function toggleMaintenance(id) {
    setCameras((items) => items.map((camera) => camera.id === id ? { ...camera, state: camera.state === 'offline' ? 'online' : 'offline', health: camera.state === 'offline' ? 82 : 0 } : camera));
  }

  function recalibrate(id) {
    setCameras((items) => items.map((camera) => camera.id === id ? { ...camera, health: Math.min(100, camera.health + 5), state: 'online' } : camera));
  }

  return (
    <main className="page-zone cameras-page">
      <section className="page-header panel-card">
        <div>
          <span className="section-kicker">Caméras piste</span>
          <h1>Centre de surveillance vidéo</h1>
          <p>Chaque caméra peut être sélectionnée, recalibrée ou placée en maintenance. La vue principale utilise les données de l’analyse courante.</p>
        </div>
        <button className="run-button compact" onClick={analyze} disabled={loading} type="button">{loading ? <Loader2 className="spin" size={17} /> : <Radar size={17} />} Scanner source chargée</button>
      </section>

      <section className="camera-control-grid">
        <div className="camera-board panel-card">
          <SectionTitle kicker="Vue caméras" title="Réseau actif" action={<StatusPill tone="blue">{cameras.length} sources</StatusPill>} />
          <div className="camera-grid">
            {cameras.map((camera) => (
              <CameraTile key={camera.id} camera={camera} previewUrl={previewUrl} result={result} selected={camera.id === selectedCamera} flag={flaggedCameras.has(camera.id)} onSelect={setSelectedCamera} />
            ))}
          </div>
        </div>

        <aside className="camera-detail panel-card">
          <SectionTitle kicker="Caméra sélectionnée" title={`${selected.id} · ${selected.name}`} icon={Camera} />
          <div className="detail-screen">
            {result?.image_result_base64 ? <img src={`data:image/png;base64,${result.image_result_base64}`} alt="Flux sélectionné" /> : previewUrl ? <img src={previewUrl} alt="Flux sélectionné" /> : <div className="runway-placeholder large"><span>{selected.area}</span></div>}
          </div>
          <div className="config-list">
            <div><span>Zone</span><strong>{selected.area}</strong></div>
            <div><span>État</span><strong>{selected.state}</strong></div>
            <div><span>Santé flux</span><strong>{selected.health}%</strong></div>
            <div><span>Détections associées</span><strong>{selected.detections}</strong></div>
          </div>
          <div className="dual-actions">
            <button className="download-button" type="button" onClick={() => recalibrate(selected.id)}><Activity size={16} /> Recalibrer</button>
            <button className="danger-button" type="button" onClick={() => toggleMaintenance(selected.id)}><Wrench size={16} /> Maintenance</button>
          </div>
        </aside>
      </section>
    </main>
  );
}

function AlertsPage({ alerts, resolveAlert, escalateAlert, assignFirstTeam, clearResolved }) {
  const [filter, setFilter] = useState('all');
  const filtered = alerts.filter((alert) => filter === 'all' || alert.status === filter || alert.severity === filter);

  return (
    <main className="page-zone">
      <section className="page-header panel-card">
        <div>
          <span className="section-kicker">Gestion FOD</span>
          <h1>Alertes actives et historique</h1>
          <p>Chaque alerte peut être escaladée, assignée à une équipe ou résolue. Les alertes générées par le modèle apparaissent ici automatiquement.</p>
        </div>
        <button className="download-button" type="button" onClick={clearResolved}><CheckCircle2 size={16} /> Nettoyer résolues</button>
      </section>

      <section className="filter-row panel-card">
        {['all', 'active', 'resolved', 'critical', 'moderate', 'information'].map((item) => (
          <button key={item} className={cx(filter === item && 'active')} type="button" onClick={() => setFilter(item)}>{item}</button>
        ))}
      </section>

      <section className="alerts-list panel-card">
        <SectionTitle kicker="Registre alertes" title={`${filtered.length} élément(s)`} icon={ShieldAlert} />
        <div className="cards-list">
          {filtered.map((alert) => (
            <article className={cx('wide-alert-card', alert.severity, alert.status)} key={alert.id}>
              <div className="wide-alert-main">
                <StatusPill tone={severityTone(alert.severity)}>{alert.severity}</StatusPill>
                <h3>{alert.title}</h3>
                <p>{alert.message}</p>
                <div className="wide-meta">
                  <span><MapPin size={14} /> {alert.location}</span>
                  <span><Clock3 size={14} /> {alert.time}</span>
                  <span><Gauge size={14} /> {alert.confidence || 0}%</span>
                  <span><Users size={14} /> {alert.assignedTo || 'Non assignée'}</span>
                </div>
              </div>
              <div className="wide-actions">
                <button type="button" onClick={() => escalateAlert(alert.id)}><AlertTriangle size={16} /> Escalader</button>
                <button type="button" onClick={() => assignFirstTeam(alert.id)}><UserCheck size={16} /> Assigner</button>
                <button type="button" onClick={() => resolveAlert(alert.id)}><CheckCircle2 size={16} /> Résoudre</button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

function ReportsPage({ result, history, alerts, activeRunway, downloadReport, clearHistory }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected = history[selectedIndex] || null;

  function downloadSelectedReport() {
    const source = selected?.result || result;
    const text = source?.report_text || buildFallbackReport(source, alerts, activeRunway);
    downloadTextFile(`AeroFOD-report-${Date.now()}.txt`, text);
  }

  return (
    <main className="page-zone reports-page">
      <section className="page-header panel-card">
        <div>
          <span className="section-kicker">Rapports opérationnels</span>
          <h1>Analyse, export et traçabilité</h1>
          <p>Les rapports sont générés à partir de la dernière analyse et peuvent être téléchargés pour une présentation, un portfolio ou un suivi d’inspection.</p>
        </div>
        <div className="dual-actions standalone">
          <button className="run-button compact" type="button" onClick={downloadReport}><Download size={16} /> Rapport actuel</button>
          <button className="download-button" type="button" onClick={clearHistory}><ClipboardList size={16} /> Réinitialiser historique</button>
        </div>
      </section>

      <section className="report-grid">
        <div className="panel-card report-viewer">
          <SectionTitle kicker="Rapport sélectionné" title={selected ? selected.filename : 'Dernière analyse'} icon={FileText} />
          <pre>{selected?.result?.report_text || result?.report_text || buildFallbackReport(result, alerts, activeRunway)}</pre>
          <button className="run-button compact" type="button" onClick={downloadSelectedReport}><Download size={16} /> Télécharger ce rapport</button>
        </div>
        <aside className="panel-card report-history">
          <SectionTitle kicker="Historique" title={`${history.length} analyse(s)`} icon={ClipboardList} />
          <div className="history-list">
            {history.length ? history.map((item, idx) => (
              <button type="button" key={item.id} className={cx(idx === selectedIndex && 'active')} onClick={() => setSelectedIndex(idx)}>
                <strong>{item.filename}</strong>
                <span>{item.time} · {item.result?.summary?.count || 0} détection(s)</span>
              </button>
            )) : <div className="empty-card">Aucune analyse enregistrée. Lance une détection pour créer un rapport.</div>}
          </div>
        </aside>
      </section>
    </main>
  );
}

function TeamsPage({ teams, setTeams, alerts, assignTeamToAlert, resolveAlert }) {
  const openAlerts = alerts.filter((a) => a.status !== 'resolved');
  const [selectedAlertId, setSelectedAlertId] = useState(openAlerts[0]?.id || '');

  useEffect(() => {
    if (!selectedAlertId && openAlerts[0]?.id) setSelectedAlertId(openAlerts[0].id);
  }, [openAlerts, selectedAlertId]);

  function toggleTeam(teamId) {
    setTeams((items) => items.map((team) => team.id === teamId ? { ...team, status: team.status === 'Disponible' ? 'En pause' : 'Disponible' } : team));
  }

  return (
    <main className="page-zone teams-page">
      <section className="page-header panel-card">
        <div>
          <span className="section-kicker">Coordination terrain</span>
          <h1>Équipes d’intervention piste</h1>
          <p>Assigne une équipe disponible à une alerte FOD, suis son état et ferme l’alerte une fois l’intervention terminée.</p>
        </div>
        <StatusPill tone="blue">{teams.filter((t) => t.status === 'Disponible').length} disponibles</StatusPill>
      </section>

      <section className="teams-grid">
        <div className="panel-card">
          <SectionTitle kicker="Équipes" title="Disponibilité terrain" icon={Users} />
          <div className="team-list">
            {teams.map((team) => (
              <article className="team-card" key={team.id}>
                <div>
                  <h3>{team.name}</h3>
                  <p>{team.role}</p>
                  <span>{team.zone} · ETA {team.eta}</span>
                </div>
                <StatusPill tone={team.status === 'Disponible' ? 'safe' : team.status === 'En mission' ? 'warning' : 'neutral'}>{team.status}</StatusPill>
                <button type="button" className="download-button" onClick={() => toggleTeam(team.id)}>{team.status === 'Disponible' ? 'Mettre en pause' : 'Rendre disponible'}</button>
              </article>
            ))}
          </div>
        </div>

        <aside className="panel-card assignment-card">
          <SectionTitle kicker="Assignation" title="Intervenir sur alerte" icon={UserCheck} />
          <label className="select-label">
            <span>Alerte à traiter</span>
            <select value={selectedAlertId} onChange={(e) => setSelectedAlertId(e.target.value)}>
              {openAlerts.map((alert) => <option key={alert.id} value={alert.id}>{alert.title}</option>)}
            </select>
          </label>
          <div className="assignment-buttons">
            {teams.map((team) => (
              <button key={team.id} type="button" disabled={team.status !== 'Disponible' || !selectedAlertId} onClick={() => assignTeamToAlert(team.id, selectedAlertId)}>
                <UserCheck size={16} /> {team.name}
              </button>
            ))}
          </div>
          <button className="run-button compact" type="button" disabled={!selectedAlertId} onClick={() => resolveAlert(selectedAlertId)}><CheckCircle2 size={16} /> Intervention terminée</button>
        </aside>
      </section>
    </main>
  );
}

function SettingsPage({ apiStatus, apiOnline, refreshStatus, confidence, setConfidence, forceDemo, setForceDemo, activeRunway, setActiveRunway }) {
  return (
    <main className="page-zone settings-page">
      <section className="page-header panel-card">
        <div>
          <span className="section-kicker">Paramètres système</span>
          <h1>Configuration opérationnelle</h1>
          <p>Contrôle l’API, le seuil de confiance, la zone active et les informations du modèle déployé.</p>
        </div>
        <button className="run-button compact" type="button" onClick={refreshStatus}><RefreshCw size={16} /> Vérifier API</button>
      </section>

      <section className="settings-grid">
        <div className="panel-card">
          <SectionTitle kicker="Connexion" title="Backend FastAPI" icon={Wifi} />
          <div className="config-list">
            <div><span>URL API</span><strong>{API_BASE}</strong></div>
            <div><span>État</span><strong className={apiOnline ? 'ok' : 'bad'}>{apiOnline ? 'Online' : 'Offline'}</strong></div>
            <div><span>Package vision</span><strong>{apiStatus?.yolo_package_available ? 'Ultralytics installé' : 'Non confirmé'}</strong></div>
            <div><span>Modèle sélectionné</span><strong>{apiStatus?.selected_model_name || 'best.pt'}</strong></div>
          </div>
        </div>

        <div className="panel-card">
          <SectionTitle kicker="Analyse" title="Seuils et moteur" icon={SlidersHorizontal} />
          <div className="range-card large">
            <div className="range-header"><span>Seuil de confiance</span><strong>{Math.round(confidence * 100)}%</strong></div>
            <input type="range" min="0.25" max="0.90" step="0.05" value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} />
          </div>
          <label className="check-row big"><input type="checkbox" checked={forceDemo} onChange={(e) => setForceDemo(e.target.checked)} /><span>Activer le mode secours Computer Vision</span></label>
          <label className="select-label"><span>Zone active</span><select value={activeRunway} onChange={(e) => setActiveRunway(e.target.value)}>{runwayTabs.map((r) => <option key={r}>{r}</option>)}</select></label>
        </div>
      </section>
    </main>
  );
}

function DetectionTable({ detections }) {
  return (
    <section className="table-card panel-card">
      <SectionTitle kicker="Journal détection" title="Objets détectés" action={<StatusPill tone="blue">{detections.length} ligne(s)</StatusPill>} />
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>ID</th><th>Objet</th><th>Confiance</th><th>Zone</th><th>Criticité</th><th>Méthode</th><th>BBox</th></tr>
          </thead>
          <tbody>
            {detections.length ? detections.map((item) => (
              <tr key={item.id}>
                <td><strong>#{item.id}</strong></td>
                <td>{item.object}</td>
                <td>{item.confidence}%</td>
                <td>{item.zone}</td>
                <td><span className={cx('severity', severityTone(item.severity))}>{item.severity}</span></td>
                <td>{item.method}</td>
                <td>{Array.isArray(item.bbox) ? item.bbox.join(', ') : '-'}</td>
              </tr>
            )) : <tr><td colSpan="7" className="empty-row">Aucune détection pour le moment.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [activeRunway, setActiveRunway] = useState('RWY 18L/36R');
  const [selectedCamera, setSelectedCamera] = useState('CAM-01');
  const [clock, setClock] = useState(formatClock(new Date()));
  const [mode, setMode] = useState('image');
  const [confidence, setConfidence] = useState(0.7);
  const [forceDemo, setForceDemo] = useState(false);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [result, setResult] = useState(null);
  const [apiStatus, setApiStatus] = useState(null);
  const [apiOnline, setApiOnline] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [alerts, setAlerts] = useState(seedAlerts);
  const [history, setHistory] = useState([]);
  const [cameras, setCameras] = useState(initialCameras);
  const [teams, setTeams] = useState(initialTeams);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(formatClock(new Date())), 1000);
    return () => window.clearInterval(interval);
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

  const refreshStatus = useCallback(async () => {
    try {
      const response = await fetch(API_STATUS, { cache: 'no-store' });
      if (!response.ok) throw new Error('API non disponible');
      const data = await response.json();
      setApiStatus(data);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
      setApiStatus(null);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
    const interval = window.setInterval(refreshStatus, 15000);
    return () => window.clearInterval(interval);
  }, [refreshStatus]);

  const detections = result?.detections || [];
  const activeAlertsCount = alerts.filter((a) => a.status !== 'resolved' && !['information', 'inspection'].includes(a.severity)).length;

  const analyze = useCallback(async () => {
    if (!file) {
      setError('Importe d’abord une image ou une vidéo de piste.');
      return;
    }

    setLoading(true);
    setError('');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mode', mode);
    formData.append('confidence', String(confidence));
    formData.append('force_demo', String(forceDemo));

    try {
      const response = await fetch(API_ANALYZE, { method: 'POST', body: formData });
      if (!response.ok) throw new Error(`Erreur API ${response.status}`);
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      setResult(data);
      setApiOnline(true);
      setApiStatus(data.runtime || apiStatus);

      const time = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const newAlerts = (data.detections || []).map((detection, index) => ({
        id: `FOD-${Date.now()}-${index + 1}`,
        severity: detection.severity === 'Critique' ? 'critical' : detection.severity === 'Moyen' ? 'moderate' : 'inspection',
        status: 'active',
        title: `${activeRunway} — ${detection.zone}`,
        message: `${detection.object} détecté. Méthode : ${detection.method}.`,
        confidence: Math.round(detection.confidence || 0),
        location: detection.zone,
        time,
        assignedTo: null,
        detection,
      }));

      if (newAlerts.length) {
        setAlerts((items) => [...newAlerts, ...items.filter((item) => !['information', 'inspection'].includes(item.severity))].slice(0, 14));
        setCameras((items) => items.map((camera, idx) => idx < 2 ? { ...camera, detections: camera.detections + 1, state: 'warning' } : camera));
      } else {
        setAlerts((items) => [
          { id: `SAFE-${Date.now()}`, severity: 'information', status: 'active', title: `${activeRunway} — Piste claire`, message: 'Aucun objet FOD détecté sur la source analysée.', confidence: 100, location: activeRunway, time, assignedTo: null },
          ...items,
        ].slice(0, 12));
      }

      setHistory((items) => [{ id: Date.now(), filename: file.name, time, result: data }, ...items].slice(0, 8));
    } catch (exc) {
      setApiOnline(false);
      setError(exc.message || 'Impossible de contacter le backend. Vérifie que FastAPI est lancé.');
    } finally {
      setLoading(false);
    }
  }, [activeRunway, apiStatus, confidence, file, forceDemo, mode]);

  const resolveAlert = useCallback((id) => {
    setAlerts((items) => items.map((alert) => alert.id === id ? { ...alert, status: 'resolved', severity: alert.severity === 'critical' ? 'resolved' : alert.severity } : alert));
  }, []);

  const escalateAlert = useCallback((id) => {
    setAlerts((items) => items.map((alert) => alert.id === id ? { ...alert, severity: 'critical', status: 'active', message: `${alert.message} Priorité augmentée par supervision.` } : alert));
  }, []);

  const assignTeamToAlert = useCallback((teamId, alertId) => {
    const team = teams.find((t) => t.id === teamId);
    if (!team) return;
    setTeams((items) => items.map((t) => t.id === teamId ? { ...t, status: 'En mission' } : t));
    setAlerts((items) => items.map((alert) => alert.id === alertId ? { ...alert, assignedTo: team.name, status: 'active' } : alert));
  }, [teams]);

  const assignFirstTeam = useCallback((alertId) => {
    const available = teams.find((team) => team.status === 'Disponible');
    if (available) assignTeamToAlert(available.id, alertId);
  }, [assignTeamToAlert, teams]);

  const clearResolved = useCallback(() => {
    setAlerts((items) => items.filter((alert) => alert.status !== 'resolved'));
  }, []);

  const clearHistory = useCallback(() => setHistory([]), []);

  const downloadReport = useCallback(() => {
    const text = result?.report_text || buildFallbackReport(result, alerts, activeRunway);
    downloadTextFile(`AeroFOD-report-${Date.now()}.txt`, text);
  }, [activeRunway, alerts, result]);

  const pageProps = {
    activeRunway,
    setActiveRunway,
    apiOnline,
    apiStatus,
    mode,
    setMode,
    confidence,
    setConfidence,
    forceDemo,
    setForceDemo,
    file,
    setFile,
    previewUrl,
    result,
    loading,
    error,
    analyze,
    alerts,
    setActivePage,
    cameras,
    setCameras,
    selectedCamera,
    setSelectedCamera,
    teams,
    setTeams,
    resolveAlert,
    escalateAlert,
    assignFirstTeam,
    assignTeamToAlert,
    clearResolved,
    history,
    clearHistory,
    downloadReport,
    refreshStatus,
  };

  const page = useMemo(() => {
    if (activePage === 'cameras') return <CamerasPage {...pageProps} />;
    if (activePage === 'alerts') return <AlertsPage {...pageProps} />;
    if (activePage === 'reports') return <ReportsPage {...pageProps} />;
    if (activePage === 'teams') return <TeamsPage {...pageProps} />;
    if (activePage === 'settings') return <SettingsPage {...pageProps} />;
    return <DashboardPage {...pageProps} />;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage, activeRunway, apiOnline, apiStatus, mode, confidence, forceDemo, file, previewUrl, result, loading, error, alerts, cameras, selectedCamera, teams, history]);

  return (
    <div className="app-shell">
      <div className="grid-background" />
      <Topbar activeRunway={activeRunway} setActiveRunway={setActiveRunway} clock={clock} apiOnline={apiOnline} alertsCount={activeAlertsCount} refreshStatus={refreshStatus} />
      <div className="layout-shell">
        <Rail activePage={activePage} setActivePage={setActivePage} cameras={cameras} alertsCount={activeAlertsCount} setSelectedCamera={setSelectedCamera} />
        {page}
      </div>
      {activePage === 'dashboard' && <DetectionTable detections={detections} />}
    </div>
  );
}
