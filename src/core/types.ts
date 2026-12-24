/** Shapes shared by the agent, the app's main process and its windows. */

export type Rect = [x: number, y: number, w: number, h: number];

export interface Picture { jpeg: string; w: number; h: number }

export interface ScreenElement {
  /** The helper's own id, once the agent has given the control a steadier number. */ handle?: number;
  id: number; role: string; name: string; value: string; rect: Rect; focused: boolean; enabled: boolean;
}

/** One look at the screen, as the native helper returns it. */
export interface Snapshot {
  app: string; pid: number; window: string; display: Rect; image?: Picture; elements: ScreenElement[];
}

/** One thing to do on the computer. A single flat shape, because small models handle it better than a union. */
export interface Step {
  do: 'click' | 'double_click' | 'right_click' | 'drag' | 'scroll' | 'type' | 'fill' | 'cells' | 'key' | 'open_app' | 'open_url' | 'wait' | 'wait_for';
  id?: number; name?: string; x?: number; y?: number; to_x?: number; to_y?: number;
  text?: string; keys?: string; dy?: number; dx?: number; seconds?: number; enter?: boolean;
}

/** Something Asku writes or draws on top of the screen. Coordinates are in the global screen space. */
export interface Mark {
  kind: 'note' | 'box' | 'circle' | 'arrow';
  text?: string; rect?: Rect; from?: [number, number]; to?: [number, number];
}

export type Guard = 'send' | 'delete' | 'pay' | 'system' | 'install';

export interface Approval { /** What the yes button says, when the usual word does not fit. */ yes?: string; guard: Guard; title: string; detail: string; preview: string }

export interface ToolSpec { name: string; description: string; parameters: Record<string, unknown> }
export interface ToolCall { id: string; name: string; args: Record<string, unknown>; /** Provider data that must be sent back untouched. */ extra?: unknown }

export type Turn =
  | { role: 'user'; text: string; image?: Picture }
  | { role: 'assistant'; text: string; calls: ToolCall[]; /** The provider's own items, replayed as they were. */ raw?: unknown }
  | { role: 'results'; results: { id: string; name: string; text: string }[]; image?: Picture };

export interface Usage { input: number; output: number; cached: number }
export interface Reply { text: string; calls: ToolCall[]; usage: Usage; raw?: unknown }

export interface Request {
  system: string; turns: Turn[]; tools: ToolSpec[]; signal?: AbortSignal; onText?: (soFar: string) => void;
  /** Worth a moment of thought first: several people or things in one breath, a correction, or a step that went wrong. */
  think?: boolean;
  /** The longest answer, in tokens. */
  max?: number;
}
export interface Provider { complete(request: Request): Promise<Reply> }

export interface LogStep { text: string; ms: number }
export interface LogEntry {
  id: string; at: number; task: string; outcome: 'done' | 'stopped' | 'failed'; reply: string; steps: LogStep[];
  ms: number; model: string; input: number; output: number; cost: number | null;
}
/**
 * One thing the person did while Asku watched (src/core/teach.ts). Controls are kept by role and name, never by where they
 * were. `yours` is a step he never repeats, such as a password: there he stops and hands over.
 */
export interface ShownStep {
  do: 'app' | 'url' | 'click' | 'double_click' | 'right_click' | 'type' | 'key' | 'scroll' | 'yours';
  app: string; role?: string; name?: string; text?: string; keys?: string; url?: string; dy?: number; why?: 'password' | 'card' | 'code' | 'unread';
}
export interface Route { id: string; name: string; task: string; hints: string[]; /** Shown once by the person, step by step. */ shown?: ShownStep[] }
