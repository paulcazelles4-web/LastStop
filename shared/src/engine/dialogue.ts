import { evaluate, describe } from './conditions';
import { applyEffects } from './effects';
import type { DialogueChoice, DialogueGraph, DialogueNode, EngineSignal, WorldState } from './types';

export interface ChoiceView {
  id: string;
  text: string;
  locked: boolean;
  lockedHint?: string;
  cost?: number;
  hint?: string;
}

export interface DialogueView {
  nodeId: string;
  speaker: string;
  text: string;
  choices: ChoiceView[];
  /** True when the node has no choices and no `next`: the conversation is over after it. */
  last: boolean;
}

export function resolveText(node: DialogueNode, state: WorldState): string {
  if (typeof node.text === 'string') return node.text;
  for (const v of node.text) {
    if (evaluate(v.when, state)) return v.text;
  }
  return node.text[node.text.length - 1]?.text ?? '';
}

/**
 * Runs one DialogueGraph against a WorldState. The runner mutates the state
 * (effects, seen nodes) but holds no game logic of its own: all conditions and
 * consequences come from the data.
 */
export class DialogueRunner {
  private current: DialogueNode | null = null;
  readonly signals: EngineSignal[] = [];

  constructor(
    readonly graph: DialogueGraph,
    readonly state: WorldState,
  ) {}

  get ended(): boolean {
    return this.current === null;
  }

  start(): DialogueView | null {
    this.enter(this.graph.start);
    return this.view();
  }

  private enter(nodeId: string | undefined): void {
    if (!nodeId || this.state.dead || this.state.endingId) {
      this.current = null;
      return;
    }
    const node = this.graph.nodes[nodeId];
    if (!node) throw new Error(`Dialogue ${this.graph.id}: unknown node "${nodeId}"`);
    this.current = node;
    const key = `${this.graph.id}#${node.id}`;
    this.state.seenNodes[key] = (this.state.seenNodes[key] ?? 0) + 1;
    this.signals.push(...applyEffects(this.state, node.onEnter));
    // Router nodes are never shown: follow the first matching route at once.
    if (node.route) {
      const hit = node.route.find((r) => evaluate(r.when, this.state));
      this.enter(hit?.next ?? node.next);
    }
    // Note: when onEnter kills the player or sets an ending, the node is still
    // shown once; the host ends the conversation afterwards (see `finished`).
  }

  /** True when the world has reached a terminal state (death or ending). */
  get finished(): boolean {
    return Boolean(this.state.dead || this.state.endingId);
  }

  view(): DialogueView | null {
    const node = this.current;
    if (!node) return null;
    const choices: ChoiceView[] = [];
    for (const c of node.choices ?? []) {
      if (!evaluate(c.when, this.state)) continue;
      const lackMoney = c.cost !== undefined && this.state.money < c.cost;
      const lackReq = c.requires !== undefined && !evaluate(c.requires, this.state);
      choices.push({
        id: c.id,
        text: c.text,
        locked: lackMoney || lackReq,
        lockedHint: lackMoney ? `Not enough money (${c.cost})` : lackReq ? c.lockedHint ?? 'You are missing something.' : undefined,
        cost: c.cost,
        hint: c.hint,
      });
    }
    return {
      nodeId: node.id,
      speaker: node.speaker,
      text: resolveText(node, this.state),
      choices,
      last: !node.next && (node.choices?.length ?? 0) === 0,
    };
  }

  /** Pick a choice. Returns false if it is not available. */
  choose(choiceId: string): boolean {
    const node = this.current;
    if (!node) return false;
    const choice: DialogueChoice | undefined = node.choices?.find((c) => c.id === choiceId);
    if (!choice || !evaluate(choice.when, this.state)) return false;
    if (choice.requires && !evaluate(choice.requires, this.state)) return false;
    if (choice.cost !== undefined) {
      if (this.state.money < choice.cost) return false;
      this.state.money -= choice.cost;
    }
    this.signals.push(...applyEffects(this.state, choice.effects));
    this.enter(choice.next);
    return true;
  }

  /** Continue from a node that has no choices. */
  advance(): void {
    const node = this.current;
    if (!node) return;
    if ((node.choices?.length ?? 0) > 0) return;
    this.enter(node.next);
  }

  /** Debug helper: lists every choice of the current node with why it is (not) shown. */
  explain(): { id: string; shown: boolean; why: string }[] {
    const node = this.current;
    if (!node) return [];
    return (node.choices ?? []).map((c) => ({
      id: c.id,
      shown: evaluate(c.when, this.state),
      why: `when: ${describe(c.when)}${c.requires ? ` | requires: ${describe(c.requires)}` : ''}${c.cost ? ` | cost ${c.cost}` : ''}`,
    }));
  }

  drainSignals(): EngineSignal[] {
    return this.signals.splice(0, this.signals.length);
  }
}

/** Static validation of a graph: dangling `next`, unreachable nodes, missing start. */
export function validateGraph(graph: DialogueGraph): string[] {
  const errors: string[] = [];
  if (!graph.nodes[graph.start]) errors.push(`${graph.id}: start node "${graph.start}" missing`);
  const reachable = new Set<string>();
  const stack = [graph.start];
  while (stack.length) {
    const id = stack.pop()!;
    if (reachable.has(id)) continue;
    const n = graph.nodes[id];
    if (!n) continue;
    reachable.add(id);
    if (n.next) {
      if (!graph.nodes[n.next]) errors.push(`${graph.id}.${id}: next "${n.next}" missing`);
      stack.push(n.next);
    }
    for (const r of n.route ?? []) {
      if (!graph.nodes[r.next]) errors.push(`${graph.id}.${id}: route "${r.next}" missing`);
      stack.push(r.next);
    }
    for (const c of n.choices ?? []) {
      if (c.next) {
        if (!graph.nodes[c.next]) errors.push(`${graph.id}.${id}.${c.id}: next "${c.next}" missing`);
        stack.push(c.next);
      }
    }
  }
  for (const id of Object.keys(graph.nodes)) {
    if (!reachable.has(id)) errors.push(`${graph.id}: node "${id}" unreachable`);
    if (graph.nodes[id]!.id !== id) errors.push(`${graph.id}: node key "${id}" != node.id "${graph.nodes[id]!.id}"`);
  }
  return errors;
}
