/**
 * Library:         lib_bejson_Gaming_dialog_engine.js
 * Family:          Gaming
 * Module Purpose:  JavaScript Mirror - BEJSON 105a Branching Dialogue Graph Runner with Conditional Nodes, Choices & Token Interpolation
 * Architecture:    SNES-inspired Control-Token Dialogue Engine bound to WorldStateManager (O(1) Field Map Cache)
 * Version:         1.0.0
 * Release_Version: 300
 * Date:            2026-12-12
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   7b41c92a-3f55-4b78-9d21-105a00000103
 */

import { bejsonCore } from './lib_bejson_Gaming_core_adapter.js';
import { E_GAMING_DIALOG_NOT_FOUND } from './lib_bejson_Gaming_bejson_errors.js';

export class BejsonDialogEngine {
  constructor() {
    this.graphs = new Map();
    this.activeGraph = null;
    this.activeNode = null;
    this.visibleChoices = [];
    this.activeCtx = null;
    this.onChangeListener = null;
  }

  loadFromDocument(doc) {
    this.graphs.clear();
    if (!doc || !Array.isArray(doc.Values)) return;
    bejsonCore.buildFieldMapCache('dialogs', doc.Fields);

    for (const row of doc.Values) {
      const slug = String(bejsonCore.getFieldValue('dialogs', row, 'dlg_slug_code') || '').trim();
      if (!slug) continue;
      let nodes = [];
      try {
        const raw = bejsonCore.getFieldValue('dialogs', row, 'dlg_nodes_json');
        nodes = raw ? JSON.parse(String(raw)) : [];
      } catch (err) {
        console.warn(`[DialogEngine JS] Failed parsing dlg_nodes_json for '${slug}':`, err);
      }

      this.graphs.set(slug, {
        uuid: String(bejsonCore.getFieldValue('dialogs', row, 'dlg_uuid') || ''),
        presentation: String(bejsonCore.getFieldValue('dialogs', row, 'dlg_presentation_type') || 'STANDARD_BOX'),
        slug,
        entryNodeId: String(bejsonCore.getFieldValue('dialogs', row, 'dlg_entry_node_id') || (nodes[0]?.id ?? '')),
        nodes
      });
    }
  }

  setOnChangeListener(cb) {
    this.onChangeListener = cb;
  }

  isOpen() {
    return this.activeGraph !== null && this.activeNode !== null;
  }

  openDialog(slug, worldState, ctx) {
    const graph = this.graphs.get(slug);
    if (!graph || graph.nodes.length === 0) {
      console.warn(`[${E_GAMING_DIALOG_NOT_FOUND}] Dialog graph '${slug}' not found`);
      return false;
    }

    this.activeGraph = graph;
    this.activeCtx = ctx;

    const entryIdx = Math.max(0, graph.nodes.findIndex(n => n.id === graph.entryNodeId));
    let resolved = null;
    for (let i = entryIdx; i < graph.nodes.length; i++) {
      const candidate = graph.nodes[i];
      if (worldState.evaluateCondition(candidate.condition, ctx)) {
        resolved = candidate;
        break;
      }
    }

    if (!resolved) {
      this.close();
      return false;
    }

    this.enterNode(resolved, worldState, ctx);
    return true;
  }

  enterNode(node, worldState, ctx) {
    this.activeNode = node;
    if (node.on_enter_vfx) {
      worldState.applyEffect(
        {
          op: 'TRIGGER_VFX',
          vfx_slug: node.on_enter_vfx,
          duration_sec: node.on_enter_vfx_duration_sec
        },
        ctx
      );
    }
    if (node.on_enter_effects && node.on_enter_effects.length > 0) {
      worldState.applyEffects(node.on_enter_effects, ctx);
    }
    this.visibleChoices = (node.choices || []).filter(ch =>
      worldState.evaluateCondition(ch.condition, ctx)
    );
    this.emitSnapshot(worldState, ctx);
  }

  advance(worldState, ctx) {
    if (!this.activeGraph || !this.activeNode) return;
    const evalCtx = ctx || this.activeCtx;
    if (!evalCtx) return;

    if (this.visibleChoices.length > 0) {
      this.selectChoice(0, worldState, evalCtx);
      return;
    }

    const nextId = this.activeNode.next_node;
    if (!nextId) {
      this.close();
      return;
    }
    this.jumpToNode(nextId, worldState, evalCtx);
  }

  selectChoice(choiceIdx, worldState, ctx) {
    if (!this.activeGraph || !this.activeNode) return;
    const evalCtx = ctx || this.activeCtx;
    if (!evalCtx) return;
    const choice = this.visibleChoices[choiceIdx];
    if (!choice) return;

    if (choice.effects && choice.effects.length > 0) {
      worldState.applyEffects(choice.effects, evalCtx);
    }

    if (!choice.next_node) {
      this.close();
      return;
    }
    this.jumpToNode(choice.next_node, worldState, evalCtx);
  }

  jumpToNode(nodeId, worldState, ctx) {
    if (!this.activeGraph) return;
    const targetIdx = this.activeGraph.nodes.findIndex(n => n.id === nodeId);
    if (targetIdx < 0) {
      this.close();
      return;
    }
    for (let i = targetIdx; i < this.activeGraph.nodes.length; i++) {
      const candidate = this.activeGraph.nodes[i];
      if (worldState.evaluateCondition(candidate.condition, ctx)) {
        this.enterNode(candidate, worldState, ctx);
        return;
      }
    }
    this.close();
  }

  close() {
    this.activeGraph = null;
    this.activeNode = null;
    this.visibleChoices = [];
    this.activeCtx = null;
    if (this.onChangeListener) this.onChangeListener(null);
  }

  getSnapshot(worldState, ctx) {
    if (!this.activeGraph || !this.activeNode) return null;
    const evalCtx = ctx || this.activeCtx;
    const interpolated = this.interpolateTokens(this.activeNode.text, worldState, evalCtx);
    return {
      graphSlug: this.activeGraph.slug,
      presentation: this.activeGraph.presentation,
      nodeId: this.activeNode.id,
      speaker: this.activeNode.speaker,
      speakerBadgeHex: this.activeNode.speaker_badge_hex || '#DE2626',
      fullText: interpolated,
      speedMs: this.activeNode.speed_ms ?? 22,
      choices: this.visibleChoices.map((ch, idx) => ({
        index: idx,
        label: this.interpolateTokens(ch.label, worldState, evalCtx)
      })),
      hasNextNode: Boolean(this.activeNode.next_node)
    };
  }

  emitSnapshot(worldState, ctx) {
    if (this.onChangeListener) this.onChangeListener(this.getSnapshot(worldState, ctx));
  }

  interpolateTokens(rawText, worldState, ctx) {
    const tracked = worldState.getTrackedQuestSummary();
    const tokens = {
      player_name: String(worldState.getVar('player_name', 'Shadow Link')),
      storyline: String(worldState.getStorylineStep()),
      rupees: String(ctx?.rupees ?? 0),
      quest_title: tracked?.title || 'Unknown Quest'
    };
    return String(rawText || '').replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
      tokens[k] !== undefined ? tokens[k] : `{${k}}`
    );
  }
}

export const dialogEngine = new BejsonDialogEngine();
export default dialogEngine;
