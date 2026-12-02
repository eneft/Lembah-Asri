import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Game, type PerformanceStats } from '../world/Game';
import { Sun, BookOpen, Settings, Sprout, Droplets, Wheat, Wrench, ChevronDown } from 'lucide-react';

const farmIcons = {
  hoe: new URL('./assets/tile-hoe.webp', import.meta.url).href,
  water: new URL('./assets/tile-water.webp', import.meta.url).href,
  sow: new URL('./assets/tile-seed.webp', import.meta.url).href,
  harvest: new URL('./assets/tile-crop.webp', import.meta.url).href
};
import { downloadWorldJSON } from '../world/worldExport';
import { isUnifiedTerrainPreview } from '../world/unifiedTerrainPreview';
import type { FarmHUD } from '../world/homeFarm';
import { farmKeys, farmLabels, type FarmAction } from '../world/farmPlots';
const toolLabels: Record<FarmAction,string> = {hoe:'Cangkul',water:'Gembor',sow:'Benih',harvest:'Panen'};
import { CONTROL_MODE_KEY, parseControlPreference, resolveControlMode, type ControlPreference } from './controlMode';

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game>();
  const joystickRef = useRef<HTMLDivElement>(null);
  const joystickThumbRef = useRef<HTMLDivElement>(null);
  const runActiveRef = useRef(false);
  const [runActive, setRunActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState('');
  const [farm, setFarm] = useState<FarmHUD | null>(null);
  const [equippedTool,setEquippedTool]=useState<FarmAction>('hoe');
  const [showPerformance, setShowPerformance] = useState(false);
  const [performanceSample, setPerformanceSample] = useState<PerformanceStats>();
  const [error, setError] = useState('');
  const [developerMode, setDeveloperMode] = useState(() => new URLSearchParams(window.location.search).get('dev') === '1');
  const [settingsOpen, setSettingsOpen] = useState(developerMode);
  const [journalOpen, setJournalOpen] = useState(false);
  const chapter = farm?.chapter;
  const showInteraction = !!farm && (farm.id >= 0 || !!chapter?.task);
  const inChapter = new URLSearchParams(window.location.search).get('bab') === 'pulang';
  const [controlPreference, setControlPreference] = useState<ControlPreference>(() => {
    try { return parseControlPreference(window.localStorage.getItem(CONTROL_MODE_KEY)); }
    catch { return 'auto'; }
  });
  const [coarsePointer, setCoarsePointer] = useState(
    () => window.matchMedia('(pointer: coarse)').matches
  );
  const [compactScreen, setCompactScreen] = useState(
    () => window.matchMedia('(max-width: 700px)').matches
  );
  const controlMode = resolveControlMode(controlPreference, coarsePointer, compactScreen);
  const terrainPreview = isUnifiedTerrainPreview(window.location.search);

  // Auto mode follows actual browser capabilities. Explicit Desktop/Tablet
  // always wins, even on hybrid Windows PCs with touch + mouse at once.
  useEffect(() => {
    const coarse = window.matchMedia('(pointer: coarse)');
    const compact = window.matchMedia('(max-width: 700px)');
    const update = () => {
      setCoarsePointer(coarse.matches);
      setCompactScreen(compact.matches);
    };
    update();
    coarse.addEventListener('change', update);
    compact.addEventListener('change', update);
    return () => {
      coarse.removeEventListener('change', update);
      compact.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    if (!host.current) return;
    let game: Game | undefined;
    let active = true;
    Game.create(host.current).then(instance => {
      if (!active) { instance.dispose(); return; }
      game = instance;
      gameRef.current = instance;
      instance.setTouchRun(runActiveRef.current);
      instance.setFarmListener(setFarm);
      instance.setToolListener(setEquippedTool);
      setReady(true);
    }).catch(reason => setError(String(reason)));
    return () => { active = false; gameRef.current = undefined; game?.dispose(); };
  }, []);

  const moveStick = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = joystickRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const radius = bounds.width * 0.34;
    const dx = event.clientX - (bounds.left + bounds.width / 2);
    const dy = event.clientY - (bounds.top + bounds.height / 2);
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    const x = dx * scale / radius;
    const y = dy * scale / radius;
    // Update the thumb directly; re-rendering all React HUD on every pointer
    // move causes compositor flashes/stutter on mobile WebGL surfaces.
    if (joystickThumbRef.current) {
      joystickThumbRef.current.style.transform = `translate(calc(-50% + ${x * 34}px), calc(-50% + ${y * 34}px))`;
    }
    gameRef.current?.setTouchMove(x, y);
  };

  const releaseStick = () => {
    if (joystickThumbRef.current) joystickThumbRef.current.style.transform = 'translate(-50%, -50%)';
    gameRef.current?.setTouchMove(0, 0);
  };

  const togglePerformance = () => {
    const next = !showPerformance;
    setShowPerformance(next);
    gameRef.current?.setPerformanceMonitor(next ? setPerformanceSample : undefined);
    if (!next) setPerformanceSample(undefined);
  };

  const toggleDeveloperMode = () => {
    if (developerMode) {
      gameRef.current?.setPerformanceMonitor(undefined);
      setShowPerformance(false);
      setPerformanceSample(undefined);
    }
    setDeveloperMode(!developerMode);
  };

  const chooseControlMode = (next: ControlPreference) => {
    // Changing modes mid-play must not leave the avatar walking or sprinting.
    releaseStick();
    runActiveRef.current = false;
    setRunActive(false);
    gameRef.current?.setTouchRun(false);
    setControlPreference(next);
    try { window.localStorage.setItem(CONTROL_MODE_KEY, next); }
    catch { /* Storage-disabled browsers retain the choice for this session. */ }
  };

  // RUN is toggleable on touch, leaving a finger free to jump while steering.
  const toggleRun = () => {
    const next = !runActiveRef.current;
    runActiveRef.current = next;
    setRunActive(next);
    gameRef.current?.setTouchRun(next);
  };

  const exportAtlas = async () => {
    const game=gameRef.current;
    if(!game||exporting)return;
    setExporting(true);setExportNotice('Menyiapkan atlas terrain PNG...');
    try{
      const blob=await game.exportTerrainAtlasPNG();
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;a.download='Lembah-Asri-World-Albedo.png';a.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),60_000);
      setExportNotice('Atlas terrain PNG disiapkan.');
    }catch(reason){
      setExportNotice('Export gagal: '+(reason instanceof Error?reason.message:String(reason)));
    }finally{setExporting(false);}
  };

  const exportBlender = async () => {
    const game = gameRef.current;
    if (!game || exporting) return;
    setExporting(true);
    setExportNotice('Menyiapkan GLB Blender dan tekstur...');
    try {
      await new Promise<void>(resolve => window.setTimeout(resolve, 0));
      const { downloadWorldGLB } = await import('../world/worldGlbExport');
      downloadWorldGLB(await game.exportWorldGLB());
      setExportNotice('File World GLB disiapkan. Buka melalui Blender → Import glTF 2.0.');
    } catch (reason) {
      console.error('[LembahAsri] World GLB export failed', reason);
      setExportNotice('Export gagal: ' + (reason instanceof Error ? reason.message : String(reason)));
    } finally { setExporting(false); }
  };

  const exportWorld = async () => {
    const game = gameRef.current;
    if (!game || exporting) return;
    setExporting(true);
    setExportNotice('Menyiapkan scene dan tekstur...');
    try {
      // Let React paint the busy state before serializing the scene.
      await new Promise<void>(resolve => window.setTimeout(resolve, 0));
      downloadWorldJSON(await game.exportWorldJSON());
      setExportNotice('File World JSON disiapkan.');
    } catch (reason) {
      console.error('[LembahAsri] World export failed', reason);
      setExportNotice('Export gagal: ' + (reason instanceof Error ? reason.message : String(reason)));
    } finally { setExporting(false); }
  };

  return <main className="game-shell" data-control-mode={controlMode} data-game-ready={ready ? 'true' : 'false'} data-developer-mode={developerMode ? 'true' : 'false'}>
    <div className="game-canvas" ref={host} />
    <div className="player-journal">
      <button type="button" className="journal-toggle" aria-expanded={journalOpen} aria-controls="player-journal-content"
        onClick={() => setJournalOpen(open => !open)}>
        <BookOpen size={19} aria-hidden="true"/>
        <span><small>CATATAN PERJALANAN</small><b>{inChapter ? 'Pulang ke Rumah' : 'Rumah Masa Kecil'}</b></span>
        <ChevronDown size={15} aria-hidden="true"/>
      </button>
      {journalOpen && <section id="player-journal-content" className="journal-content" aria-label="Catatan perjalanan">
        <p>{chapter?.goal ?? 'Jelajahi rumah masa kecil dan dekati bedeng untuk mulai berkebun.'}</p>
        {!inChapter && ready && <a href="?masterplan=0&bab=pulang">Mulai bab Pulang ke Rumah</a>}
        {ready && <p style={{marginTop:8}}><a href={'?masterplan=play'+(inChapter?'&bab=pulang':'')}>Jelajahi masterplan baru</a></p>}
        {inChapter && <a href="?masterplan=0">Kembali ke eksplorasi bebas</a>}
        {!ready && <small>{error ? 'Gagal memuat dunia' : 'Memuat dunia...'}</small>}
      </section>}
    </div>
    {farm && showInteraction && <section className="farm-panel" aria-label="Rawat kebun">
      <div className="farm-location">{farm.chapter && <>Hari {farm.chapter.day} · {farm.chapter.location} </>}
        {farm.id >= 0 && <>Bedeng {farm.row} · Titik {farm.spot}</>}</div>
      {farm.chapter && <>
        <small>Benih {farm.chapter.seeds} · Air {farm.chapter.water}/4 · Panen {farm.harvests}</small>
        {farm.chapter.task && <div className="farm-actions"><button type="button"
          onClick={() => gameRef.current?.interactChapter(farm.chapter?.task)}>{farm.chapter.label} <kbd>E</kbd></button></div>}
      </>}
      <strong aria-live="polite">{farm.description}</strong>
      {farm.actions.length > 0 && <div className="farm-actions">
        {farm.actions.map(action => {
          const icon = farmIcons[action];
          return <button type="button" key={action}
            onClick={() => { gameRef.current?.selectTool(action); gameRef.current?.useFarmAction(action, farm.id); }}>
            <img className="farm-item-art" src={icon} alt="" aria-hidden="true" draggable={false}/>
            <span>{farm.chapter && action === 'sow' ? 'Tanam kangkung' : farmLabels[action]}</span>

          </button>;
        })}
      </div>}
      {!farm.chapter && farm.harvests > 0 && <small>Hasil panen · {farm.harvests} sawi</small>}
      {farm.chapter && farm.id >= 0 && <small>{farm.chapter.goal}</small>}
      {!farm.saved && <small>Progres tersimpan selama sesi ini.</small>}
    </section>}
    <aside className="player-status" aria-label="Status hari">
      <div className="calendar-hud">
        <Sun size={30} strokeWidth={1.7} aria-hidden="true"/>
        <div><small>Musim Kemarau{chapter ? ' · Hari ' + chapter.day : ''}</small><strong>Pagi</strong></div>
        <button type="button" className="hud-settings" aria-label="Pengaturan" aria-expanded={settingsOpen}
          aria-controls="player-settings" onClick={() => setSettingsOpen(open => !open)}><Settings size={19} aria-hidden="true"/></button>
      </div>
      {chapter && <div className="chapter-supplies" aria-label="Bekal hari ini">
        <span title="Benih"><Sprout size={17} aria-hidden="true"/><b>{chapter.seeds}</b></span>
        <span title="Air"><Droplets size={17} aria-hidden="true"/><b>{chapter.water}/4</b></span>
        <span title="Hasil panen"><Wheat size={17} aria-hidden="true"/><b>{farm?.harvests ?? 0}</b></span>
      </div>}
      {!ready && <small className="load-indicator" role="status">{error ? 'Dunia gagal dimuat' : 'Memuat dunia...'}</small>}
      {settingsOpen && <section id="player-settings" className="settings-panel" aria-label="Pengaturan permainan">
      <b>Pengaturan</b>
      <div className="control-mode-picker">
        <label htmlFor="lembah-control-mode">Kontrol</label>
        <select id="lembah-control-mode" aria-label="Mode kontrol"
          value={controlPreference}
          onChange={event => chooseControlMode(event.currentTarget.value as ControlPreference)}>
          <option value="auto">Otomatis</option>
          <option value="desktop">Desktop</option>
          <option value="tablet">Tablet</option>
        </select>
      </div>
      <button type="button" className="dev-mode-toggle" aria-pressed={developerMode} onClick={toggleDeveloperMode}>
        <Wrench size={15} aria-hidden="true"/> Developer Mode <span>{developerMode ? 'ON' : 'OFF'}</span>
      </button>
      </section>}
      {developerMode && <section className="developer-panel" aria-label="Developer Mode">
      <b>Developer Mode</b>
      <small>{ready ? '3D WORLD READY' : error ? 'ENGINE ERROR' : 'LOADING 3D CHARACTER'}</small>
      {ready && <button type="button" className="perf-toggle" disabled={exporting}
        onClick={() => void exportBlender()} title="Unduh environment GLB untuk Blender">
        Export World GLB — Blender
      </button>}
      {ready && <button type="button" className="perf-toggle" disabled={exporting}
        onClick={() => void exportWorld()} title="Unduh scene visual untuk Three.js Editor">
        {exporting ? 'Exporting...' : 'Export World JSON'}
      </button>}
      {ready && terrainPreview &&
        <button type="button" className="perf-toggle" disabled={exporting}
          onClick={()=>void exportAtlas()}>Export Terrain Atlas PNG</button>}
      {exportNotice && <small role="status" className="perf-reading">{exportNotice}</small>}
      <button
        type="button" className="perf-toggle" disabled={!ready} aria-pressed={showPerformance}
        onClick={togglePerformance} title="Tampilkan FPS untuk pemeriksaan performa"
      >{showPerformance ? 'FPS ON' : 'FPS'}</button>
      {showPerformance && performanceSample &&
        <small className="perf-reading">{performanceSample.fps} FPS · {performanceSample.drawCalls} draw · {performanceSample.triangles.toLocaleString('id-ID')} tris</small>}
      </section>}
    </aside>
    {error && <div className="error">{error}</div>}
    {ready && <section className="tool-strip" aria-label="Peralatan aktif" data-equipped-tool={equippedTool}>
      <div className="tool-slots" role="group" aria-label="Pilih alat">
        {farmKeys.map((tool,i)=><button type="button" className="tool-slot" key={tool}
          aria-label={'Pilih '+toolLabels[tool]} title={toolLabels[tool]+' ('+(i+1)+')'}
          aria-pressed={equippedTool===tool} disabled={inChapter&&!chapter?.hasKit}
          onClick={()=>gameRef.current?.selectTool(tool)}>
          <img src={farmIcons[tool]} alt="" draggable={false}/><small>{toolLabels[tool]}</small><kbd aria-hidden="true">{i+1}</kbd>
        </button>)}
      </div>
    </section>}
    <footer className="controls"><b>WASD</b> Bergerak <b>Mouse</b> Kamera <b>Shift</b> Lari <b>Space</b> Lompat <b>1–4</b> Pilih alat <b>F</b> Action</footer>
    <div className="mobile-joystick" ref={joystickRef}
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); moveStick(event); }}
      onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) moveStick(event); }}
      onPointerUp={releaseStick} onPointerCancel={releaseStick} onLostPointerCapture={releaseStick}
      aria-label="Joystick untuk bergerak">
      <div className="joystick-ring"><span className="joystick-direction up">▲</span><span className="joystick-direction down">▼</span><span className="joystick-direction left">◀</span><span className="joystick-direction right">▶</span>
        <div className="joystick-thumb" ref={joystickThumbRef} />
      </div>
    </div>
    <button
      type="button"
      className={`mobile-run${runActive ? ' is-running' : ''}`}
      aria-label={runActive ? 'Matikan lari' : 'Aktifkan lari'}
      aria-pressed={runActive}
      onPointerDown={event => { event.preventDefault(); toggleRun(); }}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) toggleRun();
        }
      }}
    >RUN</button>
    <button
      type="button"
      className="mobile-jump"
      aria-label="Lompat"
      onPointerDown={event => { event.preventDefault(); gameRef.current?.triggerJump(); }}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) gameRef.current?.triggerJump();
        }
      }}
    >JUMP</button>
    {ready && <button type="button" className="tool-action" aria-label="Action" disabled={inChapter&&!chapter?.hasKit}
      title={toolLabels[equippedTool]+' — F'}
      onClick={()=>gameRef.current?.triggerToolAction()}>
      <strong>ACTION</strong><span>{inChapter&&!chapter?.hasKit?'Ambil bekal':toolLabels[equippedTool]}</span><kbd aria-hidden="true">F</kbd>
    </button>}
    {developerMode && <div className="crosshair">＋</div>}
  </main>;
}
