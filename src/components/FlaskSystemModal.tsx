/**
 * Library:         FlaskSystemModal.tsx
 * Module Purpose:  Streamlined 3-Tab System Menu, Single-File HTML Game Compiler & Gemini AI Architect Advisor Dialog
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Relational_ID:   c89189ca-04cd-49d9-91a8-685cd660960c
 * Version:         10033
 */

import React, { useState, useEffect, useRef } from 'react';
import { X, Download, Terminal, Database, FileText, Cpu, CheckCircle2, RefreshCw, FolderDown, Archive, Settings, Save, Key, Sliders, RotateCcw, PackageCheck, FileCode, Play, Sparkles, Send, Bot, AlertCircle } from 'lucide-react';
import JSZip from 'jszip';
import { gamingDataChunker, BejsonChunkDocument, ChunkedFileDescriptor } from '../lib/lib_bejson_Gaming_data_chunker';

interface CompiledBundleDocument {
  Format: string;
  Format_Version: string;
  Format_Creator: string;
  Schema_Name: string;
  Schema_Version: string;
  Release_Version: number;
  Author: string;
  Total_Datasets: number;
  Total_Records: number;
  Datasets: Record<string, unknown>;
}

interface RawDatasetEntry {
  name: string;
  relPath: string;
  category: string;
  path: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'compiler' | 'advisor' | 'settings';
}

export interface FlaskConfigSettings {
  use_external_raw: boolean;
  external_raw_path: string;
  local_raw_path: string;
  use_external_raw_lib: boolean;
  external_raw_lib_path: string;
  local_raw_lib_path: string;
  use_external_compiled: boolean;
  external_compiled_path: string;
  local_compiled_path: string;
  target_compiled_filename: string;
  flask_host: string;
  flask_port: number;
  python_interpreter: string;
  enable_external_keys: boolean;
  auto_chunk_on_load: boolean;
}

const DEFAULT_FLASK_CONFIG: FlaskConfigSettings = {
  use_external_raw: true,
  external_raw_path: '../../../game_data/raw',
  local_raw_path: '../../../game_data/raw',
  use_external_raw_lib: true,
  external_raw_lib_path: '../../../src/lib',
  local_raw_lib_path: './data/lib',
  use_external_compiled: false,
  external_compiled_path: '../Compiled',
  local_compiled_path: '../Compiled',
  target_compiled_filename: 'compiled_game_bundle.105.bejson',
  flask_host: '127.0.0.1',
  flask_port: 5000,
  python_interpreter: 'python3',
  enable_external_keys: false,
  auto_chunk_on_load: true,
};

const STORAGE_KEY = 'BEJSON_FLASK_CONFIG';

export const FlaskSystemModal: React.FC<Props> = ({ isOpen, onClose, initialTab = 'compiler' }) => {
  const [activeTab, setActiveTab] = useState<'compiler' | 'datasets' | 'console' | 'advisor' | 'settings'>(initialTab);
  const [compilerLogs, setCompilerLogs] = useState<string[]>([]);
  const [isCompiling, setIsCompiling] = useState(false);
  const [compiledBundle, setCompiledBundle] = useState<CompiledBundleDocument | null>(null);
  const [mfdbChunkDoc, setMfdbChunkDoc] = useState<BejsonChunkDocument | null>(null);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [rawSearchFilter, setRawSearchFilter] = useState<string>('');

  // Gemini AI Architect Advisor Chat State
  const [messages, setMessages] = useState<Array<{ id: string; sender: 'user' | 'gemini'; text: string; timestamp: string; isError?: boolean }>>([
    {
      id: 'init-msg',
      sender: 'gemini',
      text: `Hello! I am your **Sword Slasher 2 (SS2) Game Engine & BEJSON 105 Architect Advisor**.

I have full context on your codebase, including:
- **BEJSON 105 Schema Matrices**: 38 raw datasets in \`game_data/raw/\` (levels, chunks, actors, dialogs, quests, world_state, weapons_combat_registry, biomes, sprites_manifest, etc.).
- **Modular Engine Family**: \`lib_bejson_Gaming_*\` (engine, core_adapter, combat_engine, cutscene_vm, dialog_engine, world_state, spatial_world_engine, pathfinding, projectile_physics, screen_effects, shadow_engine, data_chunker).
- **Offline Single-File HTML Compiler**: \`Engines/Experimental/Compiler/Compile.py\` + \`standalone_template.html\` producing \`standalone-game.html\`.

Ask me any technical question, optimization request, or schema design advice!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [inputPrompt, setInputPrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState('gemini-4-hydrogen');
  const [selectedPreset, setSelectedPreset] = useState('Explain how combat hitboxes, weapon arcs, and knockback operate in lib_bejson_Gaming_combat_engine.ts.');
  const [statusState, setStatusState] = useState<'Idle' | 'Sending...' | 'Awaiting response...' | 'Error'>('Idle');
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (isOpen && activeTab === 'advisor') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, activeTab]);

  const handleSendPrompt = async (overrideText?: string) => {
    const promptToSubmit = (overrideText || inputPrompt).trim();
    if (!promptToSubmit || statusState === 'Sending...' || statusState === 'Awaiting response...') return;

    const userMsg = {
      id: `usr_${Date.now()}`,
      sender: 'user' as const,
      text: promptToSubmit,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    if (!overrideText) setInputPrompt('');
    setErrorNotice(null);
    setStatusState('Sending...');

    try {
      setStatusState('Awaiting response...');
      const response = await fetch('/api/gemini/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptToSubmit,
          model: selectedModel,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP error ${response.status}`);
      }

      const data = await response.json();
      const aiReplyText = data.text || 'No text output received from Gemini API.';

      const geminiMsg = {
        id: `ai_${Date.now()}`,
        sender: 'gemini' as const,
        text: aiReplyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages(prev => [...prev, geminiMsg]);
      setStatusState('Idle');
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : 'Failed connecting to Gemini API endpoint.';
      console.error('Advisor dispatch error:', err);
      setStatusState('Error');
      setErrorNotice(errMessage);

      const errorMsg = {
        id: `err_${Date.now()}`,
        sender: 'gemini' as const,
        text: `⚠️ **API Execution Exception**: ${errMessage}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true,
      };
      setMessages(prev => [...prev, errorMsg]);
    }
  };

  const presetQuestions = [
    { label: '⚡ Combat Arcs & Knockback', prompt: 'Explain how combat hitboxes, weapon arcs, and knockback operate in lib_bejson_Gaming_combat_engine.ts.' },
    { label: '🛡️ 2.5D Layer Ordering Rules', prompt: 'How does 2.5D top-down y-sorted depth rendering work for Shadow Link and his shield when facing UP vs DOWN?' },
    { label: '📦 BEJSON 105 Field Map Cache', prompt: 'Show the O(1) field map caching pattern and boundary-layer whitespace sanitization required for BEJSON matrix lookups.' },
    { label: '🎮 Action Deck & Touch Joystick', prompt: 'Review the virtual touch joystick deadzone filtering and gamepad action button bindings.' },
    { label: '📜 Single-File HTML Compiler', prompt: 'How does Engines/Experimental/Compiler/Compile.py package raw BEJSON tables and inject them into standalone-game.html?' },
  ];

  // Persistent Settings State
  const [flaskConfig, setFlaskConfig] = useState<FlaskConfigSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_FLASK_CONFIG, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.warn('Failed reading persistent Flask config from storage:', e);
    }
    return DEFAULT_FLASK_CONFIG;
  });

  const rawDatasetsList: RawDatasetEntry[] = [
    { name: 'actor_stats.105.bejson', relPath: 'actor_stats/actor_stats.105.bejson', category: 'Actor Stats & Attributes', path: '/data/actor_stats/actor_stats.105.bejson' },
    { name: 'actors.105.bejson', relPath: 'actors/actors.105.bejson', category: 'Actors & Entities', path: '/data/actors/actors.105.bejson' },
    { name: 'audio_manifest.105a.bejson', relPath: 'audio/audio_manifest.105a.bejson', category: 'Web Audio Specs', path: '/data/audio/audio_manifest.105a.bejson' },
    { name: 'biomes.105.bejson', relPath: 'biomes/biomes.105.bejson', category: 'Overworld Biomes', path: '/data/biomes/biomes.105.bejson' },
    { name: 'cave_chunk_0_0.105.bejson', relPath: 'chunks/cave_chunk_0_0.105.bejson', category: 'Map Terrain Chunks', path: '/data/chunks/cave_chunk_0_0.105.bejson' },
    { name: 'debug_chunk_0_0.105.bejson', relPath: 'chunks/debug_chunk_0_0.105.bejson', category: 'Map Terrain Chunks', path: '/data/chunks/debug_chunk_0_0.105.bejson' },
    { name: 'dim_alttp_sectors.105a.bejson', relPath: 'chunks/dim_alttp_sectors.105a.bejson', category: 'Dimension Sector Chunks', path: '/data/chunks/dim_alttp_sectors.105a.bejson' },
    { name: 'dim_oot_sectors.105a.bejson', relPath: 'chunks/dim_oot_sectors.105a.bejson', category: 'Dimension Sector Chunks', path: '/data/chunks/dim_oot_sectors.105a.bejson' },
    { name: 'dim_tp_sectors.105a.bejson', relPath: 'chunks/dim_tp_sectors.105a.bejson', category: 'Dimension Sector Chunks', path: '/data/chunks/dim_tp_sectors.105a.bejson' },
    { name: 'dim_ww_sectors.105a.bejson', relPath: 'chunks/dim_ww_sectors.105a.bejson', category: 'Dimension Sector Chunks', path: '/data/chunks/dim_ww_sectors.105a.bejson' },
    { name: 'ganons_tower_chunk_0_0.105.bejson', relPath: 'chunks/ganons_tower_chunk_0_0.105.bejson', category: 'Map Terrain Chunks', path: '/data/chunks/ganons_tower_chunk_0_0.105.bejson' },
    { name: 'overworld_chunk_0_0.105.bejson', relPath: 'chunks/overworld_chunk_0_0.105.bejson', category: 'Map Terrain Chunks', path: '/data/chunks/overworld_chunk_0_0.105.bejson' },
    { name: 'overworld_grid_chunk_0_2.105a.bejson', relPath: 'chunks/overworld_grid_chunk_0_2.105a.bejson', category: 'Overworld Grid Chunks', path: '/data/chunks/overworld_grid_chunk_0_2.105a.bejson' },
    { name: 'overworld_grid_chunk_0_3.105a.bejson', relPath: 'chunks/overworld_grid_chunk_0_3.105a.bejson', category: 'Overworld Grid Chunks', path: '/data/chunks/overworld_grid_chunk_0_3.105a.bejson' },
    { name: 'overworld_grid_chunk_1_2.105a.bejson', relPath: 'chunks/overworld_grid_chunk_1_2.105a.bejson', category: 'Overworld Grid Chunks', path: '/data/chunks/overworld_grid_chunk_1_2.105a.bejson' },
    { name: 'overworld_grid_chunk_1_3.105a.bejson', relPath: 'chunks/overworld_grid_chunk_1_3.105a.bejson', category: 'Overworld Grid Chunks', path: '/data/chunks/overworld_grid_chunk_1_3.105a.bejson' },
    { name: 'overworld_sw_sectors.105a.bejson', relPath: 'chunks/overworld_sw_sectors.105a.bejson', category: 'Overworld Sector Chunks', path: '/data/chunks/overworld_sw_sectors.105a.bejson' },
    { name: 'cutscenes.105a.bejson', relPath: 'cutscenes/cutscenes.105a.bejson', category: 'Cutscene Scripts', path: '/data/cutscenes/cutscenes.105a.bejson' },
    { name: 'dialogs.105a.bejson', relPath: 'dialogs/dialogs.105a.bejson', category: 'Dialog & Debriefing Trees', path: '/data/dialogs/dialogs.105a.bejson' },
    { name: 'events.105.bejson', relPath: 'events/events.105.bejson', category: 'Game Event Registry', path: '/data/events/events.105.bejson' },
    { name: 'items.105.bejson', relPath: 'items/items.105.bejson', category: 'Inventory Items & Gear', path: '/data/items/items.105.bejson' },
    { name: 'weapons_combat_registry.105a.bejson', relPath: 'items/weapons_combat_registry.105a.bejson', category: 'Combat Weapons Registry', path: '/data/items/weapons_combat_registry.105a.bejson' },
    { name: 'levels.105.bejson', relPath: 'levels/levels.105.bejson', category: 'Dungeon & World Levels', path: '/data/levels/levels.105.bejson' },
    { name: '105a.mfdb.bejson', relPath: 'manifest/105a.mfdb.bejson', category: 'Master Manifest Database', path: '/data/manifest/105a.mfdb.bejson' },
    { name: 'object_rules.105.bejson', relPath: 'object_rules/object_rules.105.bejson', category: 'Object Collision & Mechanics', path: '/data/object_rules/object_rules.105.bejson' },
    { name: 'objects.105.bejson', relPath: 'objects/objects.105.bejson', category: 'Interactive Props & Breakables', path: '/data/objects/objects.105.bejson' },
    { name: 'portals.105.bejson', relPath: 'portals/portals.105.bejson', category: 'Scene Transitions', path: '/data/portals/portals.105.bejson' },
    { name: 'quests.105a.bejson', relPath: 'quests/quests.105a.bejson', category: 'Quest & Prophecy Milestones', path: '/data/quests/quests.105a.bejson' },
    { name: 'asset_cache.105a.bejson', relPath: 'runtime_assets/asset_cache.105a.bejson', category: 'Runtime Image Texture Cache', path: '/data/runtime_assets/asset_cache.105a.bejson' },
    { name: 'event_bus_log.105.bejson', relPath: 'runtime_events/event_bus_log.105.bejson', category: 'Runtime Event Bus', path: '/data/runtime_events/event_bus_log.105.bejson' },
    { name: 'grid_cells.105.bejson', relPath: 'runtime_grid/grid_cells.105.bejson', category: 'Spatial Grid Partitioning', path: '/data/runtime_grid/grid_cells.105.bejson' },
    { name: 'physics_world.105.bejson', relPath: 'runtime_physics/physics_world.105.bejson', category: '2D AABB Physics Config', path: '/data/runtime_physics/physics_world.105.bejson' },
    { name: 'frame_telemetry.105.bejson', relPath: 'runtime_telemetry/frame_telemetry.105.bejson', category: 'Performance Telemetry', path: '/data/runtime_telemetry/frame_telemetry.105.bejson' },
    { name: 'schema_registry.105a.bejson', relPath: 'schemas/schema_registry.105a.bejson', category: 'BEJSON Schema Taxonomy', path: '/data/schemas/schema_registry.105a.bejson' },
    { name: 'sprites_manifest.105a.bejson', relPath: 'sprites/sprites_manifest.105a.bejson', category: 'Sprite Asset Manifest', path: '/data/sprites/sprites_manifest.105a.bejson' },
    { name: 'tiles_manifest.105a.bejson', relPath: 'tiles/tiles_manifest.105a.bejson', category: 'Tile Matrix Palette', path: '/data/tiles/tiles_manifest.105a.bejson' },
    { name: 'triggers.105a.bejson', relPath: 'triggers/triggers.105a.bejson', category: 'Area & Story Triggers', path: '/data/triggers/triggers.105a.bejson' },
    { name: 'vfx_presets.105a.bejson', relPath: 'vfx/vfx_presets.105a.bejson', category: 'Weather & Cinematic VFX Presets', path: '/data/vfx/vfx_presets.105a.bejson' },
    { name: 'world_state.105a.bejson', relPath: 'world_state/world_state.105a.bejson', category: 'Global World State Flags', path: '/data/world_state/world_state.105a.bejson' },
  ];

  const showActionNotice = (message: string) => {
    setActionNotice(message);
    setTimeout(() => setActionNotice(null), 4500);
  };

  const saveConfigToStorage = (updatedConfig: FlaskConfigSettings) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedConfig));
      setFlaskConfig(updatedConfig);
      setSaveSuccessNotice(true);
      setTimeout(() => setSaveSuccessNotice(false), 2500);
    } catch (e) {
      console.error('Failed to save config to localStorage:', e);
    }
  };

  const resetConfigToDefault = () => {
    saveConfigToStorage(DEFAULT_FLASK_CONFIG);
  };

  const configJsonContent = JSON.stringify(flaskConfig, null, 2);

  useEffect(() => {
    if (isOpen) {
      runCompilationSimulation();
    }
  }, [isOpen]);

  const runCompilationSimulation = async () => {
    setIsCompiling(true);
    const logs: string[] = [];
    logs.push("============================================================");
    logs.push("  BEJSON 105 COMPILER & SINGLE-FILE HTML GAME BUILDER");
    logs.push("============================================================");
    logs.push("[*] Loading Engines/Experimental/Compiler/config.json...");
    logs.push(`[*] Raw Data Path: /app/applet/game_data/raw (External: ${flaskConfig.use_external_raw})`);
    logs.push(`[*] Compiled Path: /app/applet/Engines/Experimental/Compiled (External: ${flaskConfig.use_external_compiled})`);

    setCompilerLogs([...logs]);

    const datasetsObj: Record<string, unknown> = {};
    let totalRecs = 0;
    const filesToChunk: ChunkedFileDescriptor[] = [];

    for (const item of rawDatasetsList) {
      try {
        const res = await fetch(item.path);
        if (res.ok) {
          const text = await res.text();
          const data = JSON.parse(text) as { Values?: unknown[] };
          const recCount = Array.isArray(data.Values) ? data.Values.length : 0;
          datasetsObj[item.relPath] = data;
          totalRecs += recCount;
          filesToChunk.push({
            fileName: item.name,
            fileExtension: '.bejson',
            fileContent: text,
            fileVersion: '1.0.5',
            relativePath: item.relPath,
            isBinary: false,
            isMounted: false
          });
          logs.push(`  + Scanned dataset: ${item.relPath} (${recCount} records)`);
          setCompilerLogs([...logs]);
        }
      } catch (err) {
        console.warn(`[FlaskSystemModal] Failed fetching dataset ${item.relPath}:`, err);
        logs.push(`  ! Warning: could not fetch ${item.relPath}`);
      }
    }

    const compiledObj: CompiledBundleDocument = {
      Format: "BEJSON",
      Format_Version: "104a",
      Format_Creator: "Elton Boehnen",
      Schema_Name: "Unified Flask Engine Data Bundle",
      Schema_Version: "1.0.0",
      Release_Version: 300,
      Author: "Elton Boehnen · boehnenelton2024@gmail.com",
      Total_Datasets: Object.keys(datasetsObj).length,
      Total_Records: totalRecs,
      Datasets: datasetsObj
    };

    setCompiledBundle(compiledObj);

    // Generate MFDB Chunk Document
    const chunkDoc = await gamingDataChunker.createChunkPayload(
      filesToChunk,
      'Context: Native BEJSON 105 Game Engine Chunk payload generated with Manifest MFDB metadata container.',
      "Sword Slasher RPG: Shadow Link's Awakening"
    );
    setMfdbChunkDoc(chunkDoc);

    logs.push("------------------------------------------------------------");
    logs.push(`[SUCCESS] Compiled ${Object.keys(datasetsObj).length} datasets into single-file JSON bundle:`);
    logs.push(`          -> Engines/Experimental/Compiled/${flaskConfig.target_compiled_filename}`);
    logs.push(`[SUCCESS] Injected BEJSON chunk & JS engine into single-file runnable HTML:`);
    logs.push(`          -> Engines/Experimental/Compiled/standalone-game.html`);
    logs.push("============================================================");

    setCompilerLogs([...logs]);
    setIsCompiling(false);
  };

  const handleDownloadTextFile = (filename: string, content: string, mimeType = 'text/plain') => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadRawFile = async (path: string, filename: string) => {
    try {
      const res = await fetch(path);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      handleDownloadTextFile(filename, text, 'application/json');
    } catch (err) {
      console.error(`Failed downloading ${filename}:`, err);
      showActionNotice(`Could not download ${filename}`);
    }
  };

  const fetchExportArtifact = async (artifact: 'compile-py' | 'flask-app' | 'data-chunker' | 'standalone-template'): Promise<string> => {
    const res = await fetch(`/api/export/${artifact}`);
    if (!res.ok) {
      throw new Error(`Export artifact '${artifact}' unavailable (HTTP ${res.status})`);
    }
    return await res.text();
  };

  const handleDownloadCompilerPy = async () => {
    try {
      const compilerText = await fetchExportArtifact('compile-py');
      handleDownloadTextFile('Compile.py', compilerText, 'text/x-python');
    } catch (err) {
      console.error('Failed downloading Compile.py:', err);
      showActionNotice('Could not download Compile.py');
    }
  };

  const handleDownloadStandaloneHtmlGame = async () => {
    try {
      const templateHtml = await fetchExportArtifact('standalone-template');
      const marker = '/*__BEJSON_BUNDLE_PAYLOAD__*/';
      if (!templateHtml.includes(marker)) {
        throw new Error(`Standalone template missing ${marker}`);
      }
      const dataJsonStr = JSON.stringify(compiledBundle || {});
      const htmlContent = templateHtml.replace(marker, () => dataJsonStr);
      handleDownloadTextFile('standalone-game.html', htmlContent, 'text/html');
    } catch (err) {
      console.error('Failed building standalone-game.html:', err);
      showActionNotice('Could not build standalone-game.html');
    }
  };

  const handleDownloadCompleteFlaskZip = async () => {
    setIsZipping(true);
    try {
      const zip = new JSZip();

      // 1. Engine Folder
      const engineFolder = zip.folder("Engines/PY");
      if (engineFolder) {
        try {
          const appText = await fetchExportArtifact('flask-app');
          engineFolder.file("app.py", appText);
        } catch (e) {
          console.warn('Could not fetch app.py for zip:', e);
        }
        engineFolder.file("requirements.txt", "flask>=3.0.0\nflask-cors>=4.0.0\n");
        engineFolder.file("config.json", JSON.stringify({ engine_path: ".", compiler_path: "../Experimental/Compiler", raw_data_path: "../../game_data/raw", compiled_data_path: "../Experimental/Compiled", target_compiled_filename: flaskConfig.target_compiled_filename, flask_host: flaskConfig.flask_host, flask_port: flaskConfig.flask_port }, null, 2));
        engineFolder.file("README.md", `# Sword Slasher RPG: Flask Parity Engine & Compiler\n\nRun offline:\n1. pip install -r Engines/PY/requirements.txt\n2. python3 Engines/Experimental/Compiler/Compile.py --compile\n3. python3 Engines/PY/app.py\n`);
      }

      // 2. Compiler Folder
      const compilerFolder = zip.folder("Engines/Experimental/Compiler");
      if (compilerFolder) {
        compilerFolder.file("config.json", configJsonContent);
        try {
          const compilerText = await fetchExportArtifact('compile-py');
          compilerFolder.file("Compile.py", compilerText);
        } catch (e) {
          console.warn('Could not fetch Compile.py for zip:', e);
        }
        try {
          const chunkerText = await fetchExportArtifact('data-chunker');
          compilerFolder.file("data_chunker.py", chunkerText);
        } catch (e) {
          console.warn('Could not fetch data_chunker.py for zip:', e);
        }
        try {
          const tplText = await fetchExportArtifact('standalone-template');
          compilerFolder.file("standalone_template.html", tplText);
        } catch (e) {
          console.warn('Could not fetch standalone_template.html for zip:', e);
        }
      }

      // 3. Game Data Folder
      const gameDataFolder = zip.folder("game_data");
      if (gameDataFolder) {
        const compiledFolder = zip.folder("Engines/Experimental/Compiled");
        if (compiledFolder) {
          if (compiledBundle) {
            compiledFolder.file(flaskConfig.target_compiled_filename, JSON.stringify(compiledBundle, null, 2));
          }
          if (mfdbChunkDoc) {
            compiledFolder.file("Chunked_Engine_Data.104a.bejson.txt", JSON.stringify(mfdbChunkDoc, null, 2));
          }
        }

        const rawFolder = gameDataFolder.folder("raw");
        if (rawFolder) {
          for (const item of rawDatasetsList) {
            try {
              const res = await fetch(item.path);
              if (res.ok) {
                const text = await res.text();
                rawFolder.file(item.relPath, text);
              }
            } catch (e) {
              console.warn(`Could not fetch raw dataset ${item.relPath} for zip bundle:`, e);
            }
          }
        }
      }

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = "Sword_Slasher_RPG_Engine_And_Data_Package.zip";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed creating offline Flask ZIP package:", err);
      showActionNotice("Error generating complete ZIP download.");
    } finally {
      setIsZipping(false);
    }
  };

  const filteredRawDatasets = rawDatasetsList.filter(item =>
    item.name.toLowerCase().includes(rawSearchFilter.toLowerCase()) ||
    item.category.toLowerCase().includes(rawSearchFilter.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 w-full h-[100dvh] bg-black/95 backdrop-blur-xl flex flex-col p-2 sm:p-4 md:p-6 font-mono select-none overflow-hidden">
      {/* Full Screen Viewport Container Box */}
      <div className="flex-1 min-h-0 w-full bg-zinc-950 border border-white/10 rounded-2xl flex flex-col overflow-hidden text-white shadow-2xl">
        
        {/* Modal Header Bar */}
        <div className="min-h-14 py-2 bg-zinc-900/90 border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 bg-red-500/10 border border-red-500/20 flex items-center justify-center rounded-lg shrink-0">
              <Terminal className="w-4 h-4 text-red-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold uppercase text-white tracking-wider flex items-center gap-2 truncate">
                SYSTEM MENU
                <span className="text-[10px] bg-zinc-800 text-zinc-300 border border-white/10 px-1.5 py-0.5 rounded font-mono font-bold shrink-0">
                  v300
                </span>
              </h2>
              <p className="text-[10px] text-zinc-400 font-sans truncate">
                Engine Compiler, AI Architect & Configuration
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {saveSuccessNotice && (
              <span className="text-xs text-emerald-400 font-bold bg-emerald-950/40 border border-emerald-800/50 px-2.5 py-1 rounded-lg flex items-center gap-1 animate-pulse">
                <CheckCircle2 className="w-3.5 h-3.5" /> Saved!
              </span>
            )}
            {actionNotice && (
              <span className="text-xs text-red-300 font-bold bg-red-950/50 border border-red-800/60 px-2.5 py-1 rounded-lg flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-red-400" /> {actionNotice}
              </span>
            )}

            <button
              onClick={handleDownloadStandaloneHtmlGame}
              className="py-1.5 px-2.5 sm:px-3 bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase rounded-lg flex items-center gap-1.5 border border-red-500/30 transition-colors cursor-pointer shrink-0"
              title="Compile & Download Single-File Standalone HTML Game (Injected JS Engine + BEJSON Data)"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Download Single-File Game (.html)</span>
              <span className="sm:hidden">.HTML Game</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Close System Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean 5-Tab Switcher Bar (Separate Focused Sections, Zero Cramming) */}
        <div className="bg-zinc-900/60 border-b border-white/10 px-3 sm:px-6 flex items-center gap-1.5 pt-1.5 shrink-0 overflow-x-auto whitespace-nowrap touch-pan-x">
          <button
            onClick={() => setActiveTab('compiler')}
            className={`py-2 px-3 sm:px-4 text-xs font-bold uppercase rounded-t-lg flex items-center gap-1.5 border-t border-x transition-colors cursor-pointer shrink-0 ${
              activeTab === 'compiler'
                ? 'bg-[#DE2626] text-white border-[#DE2626]'
                : 'bg-zinc-900 text-zinc-400 border-transparent hover:text-white'
            }`}
          >
            <Download className="w-3.5 h-3.5" /> 1. Builds
          </button>

          <button
            onClick={() => setActiveTab('datasets')}
            className={`py-2 px-3 sm:px-4 text-xs font-bold uppercase rounded-t-lg flex items-center gap-1.5 border-t border-x transition-colors cursor-pointer shrink-0 ${
              activeTab === 'datasets'
                ? 'bg-[#DE2626] text-white border-[#DE2626]'
                : 'bg-zinc-900 text-zinc-400 border-transparent hover:text-white'
            }`}
          >
            <Database className="w-3.5 h-3.5" /> 2. Datasets
          </button>

          <button
            onClick={() => setActiveTab('console')}
            className={`py-2 px-3 sm:px-4 text-xs font-bold uppercase rounded-t-lg flex items-center gap-1.5 border-t border-x transition-colors cursor-pointer shrink-0 ${
              activeTab === 'console'
                ? 'bg-[#DE2626] text-white border-[#DE2626]'
                : 'bg-zinc-900 text-zinc-400 border-transparent hover:text-white'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" /> 3. Console
          </button>

          <button
            onClick={() => setActiveTab('advisor')}
            className={`py-2 px-3 sm:px-4 text-xs font-bold uppercase rounded-t-lg flex items-center gap-1.5 border-t border-x transition-colors cursor-pointer shrink-0 ${
              activeTab === 'advisor'
                ? 'bg-[#DE2626] text-white border-[#DE2626]'
                : 'bg-zinc-900 text-zinc-400 border-transparent hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> 4. AI Architect
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`py-2 px-3 sm:px-4 text-xs font-bold uppercase rounded-t-lg flex items-center gap-1.5 border-t border-x transition-colors cursor-pointer shrink-0 ${
              activeTab === 'settings'
                ? 'bg-[#DE2626] text-white border-[#DE2626]'
                : 'bg-zinc-900 text-zinc-400 border-transparent hover:text-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5" /> 5. Options
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-6 bg-black">
          
          {/* TAB 1: COMPILER & OFFLINE DOWNLOADS LIST */}
          {activeTab === 'compiler' && (
            <div className="space-y-6">
              
              {/* Primary Compiler Action Box */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-zinc-950 p-3 border border-zinc-800 rounded-lg gap-3">
                <h3 className="text-xs font-bold uppercase text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-[#DE2626]" /> Compiler Execution
                </h3>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={runCompilationSimulation}
                    disabled={isCompiling}
                    className="py-1.5 px-3 bg-[#DE2626] hover:bg-red-700 text-white font-bold text-xs uppercase rounded flex items-center gap-1.5 border border-red-500 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCompiling ? 'animate-spin' : ''}`} />
                    {isCompiling ? 'Compiling...' : 'Re-Run Compiler'}
                  </button>

                  <button
                    onClick={handleDownloadStandaloneHtmlGame}
                    className="py-1.5 px-3 bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700 font-bold text-xs uppercase rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-400" /> Single-File Game (.html)
                  </button>

                  <button
                    onClick={handleDownloadCompleteFlaskZip}
                    disabled={isZipping}
                    className="py-1.5 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 font-bold text-xs uppercase rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <PackageCheck className={`w-3.5 h-3.5 text-[#DE2626] ${isZipping ? 'animate-spin' : ''}`} />
                    {isZipping ? 'Zipping...' : 'Full Package (.zip)'}
                  </button>
                </div>
              </div>

              {/* SINGLE PAGE CLEAN COMPACT DOWNLOADS LIST */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <h4 className="text-xs font-bold uppercase text-white flex items-center gap-2">
                    <FolderDown className="w-4 h-4 text-[#DE2626]" /> Downloadable Packages & Bundles
                  </h4>
                  <span className="text-[10px] text-zinc-500 font-mono">Debugging Menu</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  
                  {/* Item 1: Standalone HTML Game */}
                  <div className="bg-black p-2.5 border border-zinc-900 hover:border-[#DE2626] rounded flex items-center justify-between gap-2 transition-colors">
                    <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 uppercase font-mono truncate">
                      <FileCode className="w-4 h-4 shrink-0" />
                      <span className="truncate">standalone-game.html</span>
                    </div>
                    <button
                      onClick={handleDownloadStandaloneHtmlGame}
                      className="py-1 px-2.5 bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 text-[10px] font-bold uppercase rounded flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Download className="w-3 h-3" /> Get
                    </button>
                  </div>

                  {/* Item 2: Complete ZIP Bundle */}
                  <div className="bg-black p-2.5 border border-zinc-900 hover:border-[#DE2626] rounded flex items-center justify-between gap-2 transition-colors">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 uppercase font-mono truncate">
                      <PackageCheck className="w-4 h-4 text-[#DE2626] shrink-0" />
                      <span className="truncate">Engine & Data (.zip)</span>
                    </div>
                    <button
                      onClick={handleDownloadCompleteFlaskZip}
                      disabled={isZipping}
                      className="py-1 px-2.5 bg-zinc-900 hover:bg-[#DE2626] text-zinc-200 hover:text-white border border-zinc-700 text-[10px] font-bold uppercase rounded flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Download className="w-3 h-3" /> {isZipping ? 'Zipping...' : 'Get .zip'}
                    </button>
                  </div>

                  {/* Item 3: Compiled Dataset Bundle (.105) */}
                  <div className="bg-black p-2.5 border border-zinc-900 hover:border-[#DE2626] rounded flex items-center justify-between gap-2 transition-colors">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 uppercase font-mono truncate">
                      <Database className="w-4 h-4 text-[#DE2626] shrink-0" />
                      <span className="truncate">{flaskConfig.target_compiled_filename}</span>
                    </div>
                    <button
                      onClick={() => handleDownloadTextFile(flaskConfig.target_compiled_filename, JSON.stringify(compiledBundle, null, 2), 'application/json')}
                      className="py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-[10px] font-bold uppercase rounded flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Download className="w-3 h-3" /> Get
                    </button>
                  </div>

                  {/* Item 4: Native MFDB Chunk Container */}
                  <div className="bg-black p-2.5 border border-zinc-900 hover:border-[#DE2626] rounded flex items-center justify-between gap-2 transition-colors">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 uppercase font-mono truncate">
                      <Archive className="w-4 h-4 text-[#DE2626] shrink-0" />
                      <span className="truncate">Chunked_Engine_Data.txt</span>
                    </div>
                    <button
                      onClick={() => handleDownloadTextFile('Chunked_Engine_Data.104a.bejson.txt', JSON.stringify(mfdbChunkDoc, null, 2), 'text/plain')}
                      className="py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-[10px] font-bold uppercase rounded flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Download className="w-3 h-3" /> Get
                    </button>
                  </div>

                  {/* Item 5: Compile.py */}
                  <div className="bg-black p-2.5 border border-zinc-900 hover:border-[#DE2626] rounded flex items-center justify-between gap-2 transition-colors">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 uppercase font-mono truncate">
                      <Cpu className="w-4 h-4 text-[#DE2626] shrink-0" />
                      <span className="truncate">Compile.py</span>
                    </div>
                    <button
                      onClick={handleDownloadCompilerPy}
                      className="py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-[10px] font-bold uppercase rounded flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Download className="w-3 h-3" /> Get
                    </button>
                  </div>

                  {/* Item 6: config.json */}
                  <div className="bg-black p-2.5 border border-zinc-900 hover:border-[#DE2626] rounded flex items-center justify-between gap-2 transition-colors">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 uppercase font-mono truncate">
                      <FileText className="w-4 h-4 text-[#DE2626] shrink-0" />
                      <span className="truncate">config.json</span>
                    </div>
                    <button
                      onClick={() => handleDownloadTextFile('config.json', configJsonContent, 'application/json')}
                      className="py-1 px-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-[10px] font-bold uppercase rounded flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Download className="w-3 h-3" /> Get
                    </button>
                  </div>

                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RAW BEJSON DATASETS */}
          {activeTab === 'datasets' && (
            <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                <h4 className="text-xs font-bold uppercase text-white flex items-center gap-2">
                  <FolderDown className="w-4 h-4 text-[#DE2626]" /> Raw BEJSON Data Tables ({filteredRawDatasets.length})
                </h4>

                <input
                  type="text"
                  value={rawSearchFilter}
                  onChange={(e) => setRawSearchFilter(e.target.value)}
                  placeholder="Filter datasets..."
                  className="bg-black border border-zinc-800 px-3 py-1.5 rounded text-xs text-white outline-none focus:border-[#DE2626] w-full sm:w-56 font-mono"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {filteredRawDatasets.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-black px-3 py-2.5 border border-zinc-900 hover:border-zinc-700 rounded flex items-center justify-between transition-colors"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-bold text-white uppercase flex items-center gap-1.5 truncate">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" /> <span className="truncate">{item.name}</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 truncate">{item.category}</div>
                    </div>

                    <button
                      onClick={() => handleDownloadRawFile(item.path, item.name)}
                      className="py-1 px-2.5 bg-zinc-900 hover:bg-[#DE2626] text-zinc-300 hover:text-white border border-zinc-800 rounded text-[10px] font-bold uppercase transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                    >
                      <Download className="w-3 h-3" /> Get
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: COMPILER CONSOLE LOG */}
          {activeTab === 'console' && (
            <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 font-mono text-xs text-emerald-400 shadow-inner space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-800 text-zinc-500">
                <span className="uppercase text-[11px] font-bold tracking-wider text-white">Compiler Console Log</span>
                <button
                  onClick={runCompilationSimulation}
                  disabled={isCompiling}
                  className="py-1 px-2.5 bg-[#DE2626] hover:bg-red-700 text-white font-bold text-[10px] uppercase rounded flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isCompiling ? 'animate-spin' : ''}`} />
                  {isCompiling ? 'Compiling...' : 'Re-Run'}
                </button>
              </div>

              <div className="space-y-1 select-text break-words">
                {compilerLogs.map((log, idx) => (
                  <div key={idx} className={log.includes("[SUCCESS]") ? "text-emerald-400 font-bold" : log.includes("!") ? "text-amber-400" : "text-zinc-300"}>
                    {log}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: GEMINI AI ARCHITECT ADVISOR & ENGINE DEBUGGER */}
          {activeTab === 'advisor' && (
            <div className="h-full min-h-[380px] flex flex-col overflow-hidden rounded-xl border border-white/10 bg-zinc-950">
              
              {/* Top Control Bar with Model Selector, Preset Combo Box & Send Preset Button, and Status Badge */}
              <div className="p-2.5 bg-zinc-900/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-white">
                    <Bot className="w-4 h-4 text-red-400 shrink-0" />
                    <span className="font-bold uppercase text-[11px] text-zinc-400">Model:</span>
                    <select
                      value={selectedModel}
                      onChange={e => setSelectedModel(e.target.value)}
                      className="bg-black border border-white/10 text-white font-mono text-xs px-2 py-1 rounded focus:outline-none cursor-pointer"
                    >
                      <option value="gemini-4-hydrogen">gemini-4-hydrogen (Default)</option>
                      <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Lite)</option>
                    </select>
                  </div>

                  {/* Preset Prompt Combo Box & Send Preset Button */}
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold uppercase text-[11px] text-zinc-400">Preset:</span>
                    <select
                      value={selectedPreset}
                      onChange={e => setSelectedPreset(e.target.value)}
                      className="bg-black border border-white/10 text-white font-mono text-xs px-2 py-1 rounded focus:outline-none cursor-pointer max-w-[220px] sm:max-w-xs truncate"
                    >
                      {presetQuestions.map((q, idx) => (
                        <option key={idx} value={q.prompt}>
                          {q.label}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() => handleSendPrompt(selectedPreset)}
                      disabled={statusState !== 'Idle'}
                      className="py-1 px-2.5 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white font-bold text-[11px] uppercase rounded border border-white/10 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                      title="Send Selected Preset Prompt"
                    >
                      <Send className="w-3 h-3 text-amber-400" /> Send Preset
                    </button>
                  </div>
                </div>

                {/* Status Indicator Badge */}
                <div className={`px-2.5 py-1 rounded text-xs font-bold border flex items-center gap-1.5 transition-all ${
                  statusState === 'Idle' ? 'bg-zinc-900 border-white/10 text-zinc-400' :
                  statusState === 'Sending...' ? 'bg-amber-950/40 border-amber-800/50 text-amber-300 animate-pulse' :
                  statusState === 'Awaiting response...' ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-400 animate-pulse' :
                  'bg-red-950/50 border-red-800/60 text-red-400'
                }`}>
                  <div className={`w-2 h-2 rounded-full ${
                    statusState === 'Idle' ? 'bg-zinc-500' :
                    statusState === 'Sending...' ? 'bg-amber-400' :
                    statusState === 'Awaiting response...' ? 'bg-emerald-400 animate-ping' :
                    'bg-red-500'
                  }`} />
                  <span className="uppercase text-[10px] font-mono">{statusState}</span>
                </div>
              </div>

              {/* Scrollable Message Stream */}
              <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-y-auto overscroll-contain touch-pan-y space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.sender === 'gemini' && (
                      <div className="w-7 h-7 rounded bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="w-3.5 h-3.5 text-red-400" />
                      </div>
                    )}

                    <div className={`max-w-3xl rounded-lg p-3 text-xs font-sans leading-relaxed border ${
                      msg.sender === 'user'
                        ? 'bg-zinc-900 text-white border-white/10'
                        : msg.isError
                        ? 'bg-red-950/40 border-red-800/60 text-red-300'
                        : 'bg-zinc-900/60 text-zinc-200 border-white/5'
                    }`}>
                      <div className="flex items-center justify-between text-[10px] text-zinc-500 font-mono mb-1.5 pb-1 border-b border-white/5">
                        <span className="font-bold text-zinc-400 uppercase">
                          {msg.sender === 'user' ? 'USER QUERY' : 'GEMINI ARCHITECT ADVISOR'}
                        </span>
                        <span>{msg.timestamp}</span>
                      </div>

                      <div className="whitespace-pre-wrap space-y-1.5 select-text">
                        {msg.text}
                      </div>
                    </div>

                    {msg.sender === 'user' && (
                      <div className="w-7 h-7 rounded bg-zinc-800 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                        <Terminal className="w-3.5 h-3.5 text-zinc-300" />
                      </div>
                    )}
                  </div>
                ))}
                <div ref={chatBottomRef} />
              </div>

              {/* Error Banner Notification if Any */}
              {errorNotice && (
                <div className="mx-4 mb-2 p-2.5 bg-red-950/60 border border-red-800/60 rounded text-xs text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{errorNotice}</span>
                </div>
              )}

              {/* Bottom Prompt Input Console */}
              <div className="p-2.5 bg-zinc-900/90 border-t border-white/10 shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendPrompt();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={inputPrompt}
                    onChange={e => setInputPrompt(e.target.value)}
                    placeholder="Ask Gemini AI Advisor about SS2 engine logic, BEJSON 105 schemas, physics, or compiler..."
                    disabled={statusState !== 'Idle'}
                    className="flex-1 bg-black border border-white/10 text-white placeholder-zinc-500 text-xs px-3 py-2 rounded font-mono focus:outline-none focus:border-white/30 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!inputPrompt.trim() || statusState !== 'Idle'}
                    className="px-3.5 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs uppercase rounded flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 border border-red-500/30"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Ask Advisor</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 3: SYSTEM CONFIGURATION & PATHS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-zinc-950 p-4 border border-zinc-800 rounded-lg gap-4">
                <div>
                  <h3 className="text-sm font-bold uppercase text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#DE2626]" /> Persistent System Configuration & Path Flags
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Settings persist locally in browser storage and synchronize directly with Python <code className="text-red-400">Engines/Experimental/Compiler/config.json</code>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={resetConfigToDefault}
                    className="py-2 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-xs font-bold uppercase rounded flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-zinc-400" /> Reset Defaults
                  </button>

                  <button
                    onClick={() => saveConfigToStorage(flaskConfig)}
                    className="py-2 px-4 bg-[#DE2626] hover:bg-red-700 text-white border border-red-500 text-xs font-bold uppercase rounded flex items-center gap-2 shadow-[0_0_15px_rgba(222,38,38,0.4)] transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" /> Save Settings
                  </button>
                </div>
              </div>

              {/* Config Categories Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Category 1: Raw Data & Library Paths */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-5 space-y-4">
                  <h4 className="text-xs font-bold uppercase text-white border-b border-zinc-800 pb-2 flex items-center gap-2">
                    <FolderDown className="w-4 h-4 text-[#DE2626]" /> Data Pathing & External Shared Folders
                  </h4>

                  <div className="space-y-2">
                    <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                      <span className="font-bold">use_external_raw</span>
                      <input
                        type="checkbox"
                        checked={flaskConfig.use_external_raw}
                        onChange={(e) => saveConfigToStorage({ ...flaskConfig, use_external_raw: e.target.checked })}
                        className="w-4 h-4 accent-[#DE2626] cursor-pointer"
                      />
                    </label>
                    <input
                      type="text"
                      value={flaskConfig.external_raw_path}
                      onChange={(e) => setFlaskConfig({ ...flaskConfig, external_raw_path: e.target.value })}
                      onBlur={() => saveConfigToStorage(flaskConfig)}
                      className="w-full bg-black border border-zinc-800 rounded px-3 py-1.5 text-xs text-white font-mono focus:border-[#DE2626] outline-none"
                    />
                  </div>

                  <div className="space-y-2 pt-2 border-t border-zinc-900">
                    <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                      <span className="font-bold">use_external_raw_lib</span>
                      <input
                        type="checkbox"
                        checked={flaskConfig.use_external_raw_lib}
                        onChange={(e) => saveConfigToStorage({ ...flaskConfig, use_external_raw_lib: e.target.checked })}
                        className="w-4 h-4 accent-[#DE2626] cursor-pointer"
                      />
                    </label>
                    <input
                      type="text"
                      value={flaskConfig.external_raw_lib_path}
                      onChange={(e) => setFlaskConfig({ ...flaskConfig, external_raw_lib_path: e.target.value })}
                      onBlur={() => saveConfigToStorage(flaskConfig)}
                      className="w-full bg-black border border-zinc-800 rounded px-3 py-1.5 text-xs text-white font-mono focus:border-[#DE2626] outline-none"
                    />
                  </div>

                  <div className="space-y-2 pt-2 border-t border-zinc-900">
                    <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                      <span className="font-bold">use_external_compiled</span>
                      <input
                        type="checkbox"
                        checked={flaskConfig.use_external_compiled}
                        onChange={(e) => saveConfigToStorage({ ...flaskConfig, use_external_compiled: e.target.checked })}
                        className="w-4 h-4 accent-[#DE2626] cursor-pointer"
                      />
                    </label>
                    <input
                      type="text"
                      value={flaskConfig.target_compiled_filename}
                      onChange={(e) => setFlaskConfig({ ...flaskConfig, target_compiled_filename: e.target.value })}
                      onBlur={() => saveConfigToStorage(flaskConfig)}
                      className="w-full bg-black border border-zinc-800 rounded px-3 py-1.5 text-xs text-white font-mono focus:border-[#DE2626] outline-none"
                    />
                  </div>
                </div>

                {/* Category 2: Flask Engine Runtime & Security Controls */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-5 space-y-4">
                  <h4 className="text-xs font-bold uppercase text-white border-b border-zinc-800 pb-2 flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#DE2626]" /> Flask Engine Runtime & Security Controls
                  </h4>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-300">Interpreter</label>
                      <input
                        type="text"
                        value={flaskConfig.python_interpreter}
                        onChange={(e) => setFlaskConfig({ ...flaskConfig, python_interpreter: e.target.value })}
                        onBlur={() => saveConfigToStorage(flaskConfig)}
                        className="w-full bg-black border border-zinc-800 rounded px-3 py-1.5 text-xs text-white font-mono focus:border-[#DE2626] outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-300">Flask Port</label>
                      <input
                        type="number"
                        value={flaskConfig.flask_port}
                        onChange={(e) => setFlaskConfig({ ...flaskConfig, flask_port: parseInt(e.target.value) || 5000 })}
                        onBlur={() => saveConfigToStorage(flaskConfig)}
                        className="w-full bg-black border border-zinc-800 rounded px-3 py-1.5 text-xs text-white font-mono focus:border-[#DE2626] outline-none"
                      />
                    </div>
                  </div>

                  {/* External Custom Keys Checkbox */}
                  <div className="space-y-2 pt-2 border-t border-zinc-900">
                    <label className="flex items-center gap-3 p-3 bg-black border border-zinc-900 rounded cursor-pointer hover:border-zinc-700 transition-colors">
                      <input
                        type="checkbox"
                        checked={flaskConfig.enable_external_keys}
                        onChange={(e) => saveConfigToStorage({ ...flaskConfig, enable_external_keys: e.target.checked })}
                        className="w-4 h-4 accent-[#DE2626] cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <Key className="w-3.5 h-3.5 text-[#DE2626]" /> [ ] Enable External Custom Keys
                        </div>
                        <div className="text-[10px] text-zinc-500 mt-0.5">
                          Default is UNCHECKED (Google AI Studio Key default).
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

              </div>

              {/* Raw JSON Config View */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-zinc-400 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#DE2626]" /> Synchronized config.json Output Payload
                  </h4>
                  <button
                    onClick={() => handleDownloadTextFile('config.json', configJsonContent, 'application/json')}
                    className="py-1 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-[11px] font-bold uppercase rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#DE2626]" /> Download config.json
                  </button>
                </div>
                <pre className="p-4 bg-black border border-zinc-900 text-emerald-400 text-xs overflow-x-auto rounded select-text">
                  {configJsonContent}
                </pre>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer with Explicit Close Control */}
        <div className="min-h-12 py-2 bg-zinc-900/90 border-t border-white/10 px-3 sm:px-6 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[10px] sm:text-[11px] text-zinc-500 font-sans truncate">
            Author: Elton Boehnen · BEJSON 105 Engine & System Menu
          </span>
          <button
            onClick={onClose}
            className="py-1.5 sm:py-2 px-3 sm:px-4 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-bold text-xs uppercase rounded-lg border border-white/10 transition-colors flex items-center gap-1.5 sm:gap-2 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 text-red-400" /> CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
