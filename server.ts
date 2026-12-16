/**
 * Library:         server.ts
 * Module Purpose:  Express Server & Gemini AI Studio API Proxy Handler
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Relational_ID:   105a0900-2026-1102-9999-000000000901
 * Version:         1.0.0
 * Release_Version: 300
 */

import express from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));

// Helper to assemble system context for Gemini AI Advisor
function getGameSystemContext(): string {
  let context = `[SWORD SLASHER 2 - GAME ENGINE & BEJSON 105 DATASET ARCHITECT ADVISOR CONTEXT]\n`;
  context += `Project Name: Sword Slasher RPG: Shadow Link's Awakening (Sword Slasher 2 / SS2)\n`;
  context += `BEJSON Specification: BEJSON 105 Schema v2.0.0-105 format (Integrity Era)\n`;
  context += `Release Version: 300\n`;
  context += `Architecture Mandates:\n`;
  context += `- 100% Decoupled BEJSON Game Data: All physics, tile maps, actor stats, items, audio specs, biomes, and quests exist strictly in BEJSON tables inside game_data/raw/ (or public/data/). Zero hardcoded game stats in engine code.\n`;
  context += `- Modular Runtime Engine Family: powered by lib_bejson_Gaming_* (engine, core_adapter, combat_engine, cutscene_vm, dialog_engine, world_state, spatial_world_engine, pathfinding, projectile_physics, screen_effects, shadow_engine, data_chunker).\n`;
  context += `- Single-File HTML Injection: raw tables compiled by Engines/Experimental/Compiler/Compile.py into compiled_game_bundle.105.bejson, injected into standalone-game.html.\n`;
  context += `- Experimental Testing Engine: Python/Flask server (Engines/PY/) for real-time data testing & compilation verification.\n\n`;

  // Read raw dataset names if available
  const publicDataDir = path.join(process.cwd(), 'public', 'data');
  if (fs.existsSync(publicDataDir)) {
    context += `[RAW BEJSON TABLES LISTING]\n`;
    const files = fs.readdirSync(publicDataDir, { recursive: true });
    for (const f of files) {
      if (typeof f === 'string' && (f.endsWith('.bejson') || f.endsWith('.json'))) {
        context += `- ${f}\n`;
      }
    }
  }

  return context;
}

const ALLOWED_ADVISOR_MODELS = new Set<string>([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);
const DEFAULT_ADVISOR_MODEL = 'gemini-4-hydrogen';

// /api/gemini/advisor - Gemini AI Studio Architect Advisor Endpoint
app.post('/api/gemini/advisor', async (req, res) => {
  try {
    const { prompt, model, customApiKey, enableExternalKeys } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Prompt string is required.' });
    }

    const apiKey = (enableExternalKeys && customApiKey) ? customApiKey : process.env.GEMINI_API_KEY;

    const ai = new GoogleGenAI({
      apiKey: apiKey || '',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const requestedModel = typeof model === 'string' ? model.trim() : '';
    const targetModel = ALLOWED_ADVISOR_MODELS.has(requestedModel)
      ? requestedModel
      : DEFAULT_ADVISOR_MODEL;
    const systemContext = getGameSystemContext();

    const response = await ai.models.generateContent({
      model: targetModel,
      contents: `${systemContext}\n\n[USER QUESTION / DEBUG QUERY]\n${prompt}`,
      config: {
        systemInstruction: `You are the lead Game Engine & BEJSON Data Architect Advisor for Sword Slasher 2 (SS2). You have full architectural awareness of the BEJSON 105 matrix schemas, AABB swept physics engine, 2.5D rendering layer rules, lib_bejson_Gaming_* library family, and offline Python/Flask compiler. Provide clear, concise, actionable technical advice and code recommendations. Keep your tone direct, expert, and grounded.`,
      },
    });

    return res.json({ text: response.text || 'No response text generated.', model: targetModel });
  } catch (error: unknown) {
    console.error('Gemini API Advisor Error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate response from Gemini AI Studio API.';
    return res.status(500).json({
      error: message,
    });
  }
});

const EXPORT_ARTIFACT_ALLOWLIST: Record<string, { relPath: string; contentType: string }> = {
  'compile-py': {
    relPath: path.join('Engines', 'Experimental', 'Compiler', 'Compile.py'),
    contentType: 'text/x-python; charset=utf-8',
  },
  'flask-app': {
    relPath: path.join('Engines', 'PY', 'app.py'),
    contentType: 'text/x-python; charset=utf-8',
  },
  'data-chunker': {
    relPath: path.join('Engines', 'Experimental', 'Compiler', 'data_chunker.py'),
    contentType: 'text/x-python; charset=utf-8',
  },
  'standalone-template': {
    relPath: path.join('Engines', 'Experimental', 'Compiler', 'standalone_template.html'),
    contentType: 'text/html; charset=utf-8',
  },
};

app.get('/api/export/:artifact', (req, res) => {
  const entry = EXPORT_ARTIFACT_ALLOWLIST[req.params.artifact];
  if (!entry) {
    return res.status(404).json({ error: 'Unknown export artifact.' });
  }
  const fullPath = path.resolve(process.cwd(), entry.relPath);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: `Artifact missing on disk: ${entry.relPath}` });
  }
  res.setHeader('Content-Type', entry.contentType);
  return res.sendFile(fullPath);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '127.0.0.1', port: 3000 },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) return next();
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e: unknown) {
        if (e instanceof Error) vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    app.use(express.static(path.join(process.cwd(), 'dist')));
    app.use((_req, res) => {
      res.sendFile(path.join(process.cwd(), 'dist', 'index.html'));
    });
  }

  app.listen(Number(PORT), '127.0.0.1', () => {
    console.log(`[Server] Sword Slasher 2 Express Server running on http://localhost:${PORT}`);
  });
}

startServer();
