//! The face (canvas tasks §6). Assembles the shell: core handles, the canvas,
//! the pointing verb, undo/redo, and the timing strip.
//!
//! The shell holds no document state. Everything rendered is derived, per frame, from
//! the two core handles (`log` for the raw stream, `hist` for the committed document).
//! `selection` is ephemeral view state, named as such, never read back into an op.

import {
  HistoryEngine,
  LogEngine,
  RefusalError,
  canonicalizeLog,
  coalesceEvents,
  foldEvents,
  initWasm,
  refusalFromThrown,
  type State,
} from './binding.ts';
import { drawScene } from './painter.ts';
import { Gesture } from './gesture.ts';
import { hitBox, nextBoxPath, renderScene, getAnimTracks, type AnimTrack } from './render.ts';
import { timingStrip } from './timing.ts';
import { propose } from '../golem/index.ts';

// UI State
let selection: string | null = null;
let gesture: Gesture | null = null;
let activeRefusal: { rule: string; path: string } | null = null;
let isPlaying = false;
let animationFrameId: number | null = null;
let lastFrameTime = 0;

// Chat state
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  state?: State;
  error?: string;
}

let chatMessages: ChatMessage[] = [];
let currentChatId: string | null = null;
let isProcessing = false;

// Playback state
const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
const ctx = canvas.getContext('2d')!;

const undoBtn = document.querySelector<HTMLButtonElement>('#undo')!;
const redoBtn = document.querySelector<HTMLButtonElement>('#redo')!;
const saveBtn = document.querySelector<HTMLButtonElement>('#save-btn')!;
const openBtn = document.querySelector<HTMLButtonElement>('#open-btn')!;
const emptyHint = document.querySelector<HTMLElement>('#empty-hint')!;

// Play/Stop buttons & icons
const playBtn = document.querySelector<HTMLButtonElement>('#play-btn')!;
const playIcon = document.querySelector<SVGElement>('#play-icon')!;
const stopIcon = document.querySelector<SVGElement>('#stop-icon')!;

// Timeline DOM elements
const timelineDisplay = document.querySelector<HTMLElement>('#timeline-time-display')!;
const timelineTracks = document.querySelector<HTMLElement>('#timeline-tracks')!;
const timelineRuler = document.querySelector<HTMLElement>('#timeline-ruler')!;
const timelineRulerTicks = document.querySelector<HTMLElement>('#timeline-ruler-ticks')!;
const timelinePlayhead = document.querySelector<HTMLElement>('#timeline-playhead')!;

const eventCount = document.querySelector<HTMLElement>('#event-count')!;
const opCount = document.querySelector<HTMLElement>('#op-count')!;

const stripName = document.querySelector<HTMLElement>('#strip-name')!;
const stripDuration = document.querySelector<HTMLElement>('#strip-duration')!;
const stripEvents = document.querySelector<HTMLElement>('#strip-events')!;
const stripGap = document.querySelector<HTMLElement>('#strip-gap')!;
const stripHistory = document.querySelector<HTMLElement>('#strip-history')!;

// Chat DOM elements
const chatAreaEl = document.querySelector<HTMLElement>('#chat-area')!;
const chatMessagesContainer = document.querySelector<HTMLElement>('#chat-messages')!;
const chatInput = document.querySelector<HTMLTextAreaElement>('#chat-input')!;
const chatSendBtn = document.querySelector<HTMLButtonElement>('#chat-send-btn')!;
const chatEmpty = document.querySelector<HTMLElement>('#chat-empty')!;
const chatList = document.querySelector<HTMLElement>('#chat-list')!;
const sidebarNewChat = document.querySelector<HTMLElement>('#sidebar-new-chat')!;
const newChatBtn = document.querySelector<HTMLButtonElement>('#new-chat-btn')!;
const canvasToggleBtn = document.querySelector<HTMLButtonElement>('#canvas-toggle-btn')!;

// Layout elements
const stageEl = document.querySelector<HTMLElement>('#stage')!;
const timelineEl = document.querySelector<HTMLElement>('#timeline')!;

let lastMaxDuration = 0;
let lastTracksJson = '';

// Generate unique IDs
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

// Format time for display
function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

// Escape HTML
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Format state for display
function formatState(state: State): string {
  const entries = Object.entries(state);
  if (entries.length === 0) return 'Empty state';
  
  const lines: string[] = [];
  for (const [path, fields] of entries) {
    const fieldStr = Object.entries(fields)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
    lines.push(`${path}: { ${fieldStr} }`);
  }
  return lines.join('\n');
}

// Render a single message
function renderMessage(message: ChatMessage): HTMLElement {
  const div = document.createElement('div');
  div.className = `message ${message.role}`;
  div.id = `message-${message.id}`;

  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = message.role === 'user' ? 'U' : 'G';

  const content = document.createElement('div');
  content.className = 'message-content';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  
  if (message.error) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message.error;
    content.appendChild(errorDiv);
  } else if (message.role === 'assistant' && message.state) {
    // Render state as code block
    const pre = document.createElement('pre');
    pre.textContent = formatState(message.state);
    bubble.appendChild(pre);
    
    // Also show the content if present
    if (message.content) {
      const p = document.createElement('p');
      p.textContent = message.content;
      bubble.insertBefore(p, pre);
    }
  } else {
    // Render content as markdown-like
    bubble.innerHTML = escapeHtml(message.content);
  }

  content.appendChild(bubble);

  const time = document.createElement('span');
  time.className = 'message-time';
  time.textContent = formatTime(message.timestamp);

  content.appendChild(time);
  div.appendChild(avatar);
  div.appendChild(content);

  return div;
}

// Render typing indicator
function renderTypingIndicator(): HTMLElement {
  const div = document.createElement('div');
  div.className = 'typing-indicator';
  div.id = 'typing-indicator';
  
  const dots = document.createElement('div');
  dots.className = 'typing-dots';
  for (let i = 0; i < 3; i++) {
    const span = document.createElement('span');
    dots.appendChild(span);
  }
  
  const text = document.createElement('span');
  text.textContent = 'Golem is thinking...';
  
  div.appendChild(dots);
  div.appendChild(text);
  
  return div;
}

// Update chat display
function updateChatDisplay(): void {
  // Clear existing messages
  chatMessagesContainer.innerHTML = '';
  
  if (chatMessages.length === 0) {
    chatEmpty.hidden = false;
    return;
  }
  
  chatEmpty.hidden = true;
  
  // Render all messages
  for (const msg of chatMessages) {
    chatMessagesContainer.appendChild(renderMessage(msg));
  }
  
  // If processing, show typing indicator
  if (isProcessing) {
    const typingIndicator = document.getElementById('typing-indicator');
    if (!typingIndicator) {
      chatMessagesContainer.appendChild(renderTypingIndicator());
    }
  }
  
  // Scroll to bottom
  chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
}

// Add a message to chat
function addChatMessage(message: ChatMessage): void {
  chatMessages.push(message);
  updateChatDisplay();
}

// Start a new chat
function newChat(): void {
  chatMessages = [];
  currentChatId = generateId();
  isProcessing = false;
  updateChatDisplay();
  updateChatList();
  
  // Clear the input
  chatInput.value = '';
  chatInput.focus();
}

// Update chat list in sidebar
function updateChatList(): void {
  chatList.innerHTML = '';
  
  // For now, just show current chat
  const item = document.createElement('div');
  item.className = 'chat-item active';
  
  const icon = document.createElement('svg');
  icon.className = 'chat-item-icon';
  icon.setAttribute('width', '18');
  icon.setAttribute('height', '18');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '2');
  icon.setAttribute('stroke-linecap', 'round');
  icon.setAttribute('stroke-linejoin', 'round');
  icon.innerHTML = '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>';
  
  const title = document.createElement('span');
  title.className = 'chat-item-title';
  title.textContent = currentChatId ? 'Current Chat' : 'New Chat';
  
  item.appendChild(icon);
  item.appendChild(title);
  chatList.appendChild(item);
}

function renderRuler(maxDuration: number): void {
  if (maxDuration === lastMaxDuration) return;
  lastMaxDuration = maxDuration;
  
  timelineRulerTicks.innerHTML = '';
  const step = 100;
  const scale = 0.2;
  for (let t = 0; t <= maxDuration; t += step) {
    const isMajor = t % 500 === 0;
    const tick = document.createElement('div');
    tick.className = `timeline-ruler-tick ${isMajor ? 'major' : ''}`;
    tick.style.left = `${t * scale}px`;
    
    if (isMajor) {
      const label = document.createElement('span');
      label.className = 'timeline-ruler-tick-label';
      label.textContent = `${t}ms`;
      tick.appendChild(label);
    }
    timelineRulerTicks.appendChild(tick);
  }
}

function renderTracks(state: State, maxDuration: number, tracks: readonly AnimTrack[]): void {
  const tracksJson = JSON.stringify(tracks);
  if (tracksJson === lastTracksJson) return;
  lastTracksJson = tracksJson;
  
  timelineTracks.innerHTML = '';
  const scale = maxDuration > 0 ? maxDuration / 1000 : 0.2;
  
  for (const track of tracks) {
    const row = document.createElement('div');
    row.className = 'timeline-track';
    
    const labelCol = document.createElement('div');
    labelCol.className = 'timeline-track-label';
    labelCol.textContent = `${track.path}.${track.field}`;
    
    const contentCol = document.createElement('div');
    contentCol.className = 'timeline-track-content';
    
    const motionFields = state[`motion:${track.path}.${track.field}`];
    if (motionFields && motionFields['active'] === 1) {
      const duration = motionFields['duration'] ?? 1000;
      const range = document.createElement('div');
      range.className = 'timeline-track-range';
      range.style.left = '0px';
      range.style.width = `${duration * scale}px`;
      contentCol.appendChild(range);
    }
    
    row.appendChild(labelCol);
    row.appendChild(contentCol);
    timelineTracks.appendChild(row);
  }
}

function render(): void {
  const state = hist.state();
  const scene = renderScene(state);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  canvas.width = Math.round(width * devicePixelRatio);
  canvas.height = Math.round(height * devicePixelRatio);
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

  drawScene(ctx, scene, selection === null ? null : { path: selection }, width, height);

  undoBtn.disabled = !hist.canUndo();
  redoBtn.disabled = !hist.canRedo();
  emptyHint.hidden = Object.keys(state).length > 0;
  renderStrip();

  // Render clock displays & playhead
  const clock = state['expr/clock']?.['value'] ?? 0;
  timelineDisplay.textContent = `${clock} ms`;
  
  const PX_PER_MS = 0.2;
  timelinePlayhead.style.left = `${clock * PX_PER_MS}px`;
  
  const tracks = getAnimTracks(state);
  const maxDuration = Math.max(5000, ...tracks.map(t => t.duration));
  
  renderRuler(maxDuration);
  renderTracks(state, maxDuration, tracks);
}

function renderStrip(): void {
  const stripEl = document.querySelector<HTMLElement>('#strip')!;
  const strip = timingStrip(log.events());
  const last = strip.rows.at(-1);

  if (activeRefusal !== null) {
    stripEl.classList.add('refusal');
    stripName.textContent = `Refusal: ${activeRefusal.rule} at ${activeRefusal.path}`;
    stripDuration.textContent = '—';
    stripEvents.textContent = '—';
    stripGap.textContent = '—';
    stripHistory.textContent = `${strip.rows.length} op${strip.rows.length === 1 ? '' : 's'} committed`;
    eventCount.textContent = `${strip.eventCount} events`;
    opCount.textContent = `${strip.opsCount} ops`;
    return;
  }

  stripEl.classList.remove('refusal');
  eventCount.textContent = `${strip.eventCount} events`;
  opCount.textContent = `${strip.opsCount} ops`;

  if (last === undefined) {
    stripName.textContent = '—';
    stripDuration.textContent = '—';
    stripEvents.textContent = '—';
    stripGap.textContent = '—';
  } else {
    stripName.textContent = last.name;
    stripDuration.textContent = `${last.duration} ms`;
    stripEvents.textContent = `${last.events} ev`;
    stripGap.textContent = Number.isFinite(strip.lastGap)
      ? `${strip.lastGap} ms gap`
      : '—';
  }
  stripHistory.textContent = `${strip.rows.length} op${strip.rows.length === 1 ? '' : 's'} committed`;
}

function commit(): void {
  const ops = coalesceEvents(log.events());
  const last = ops.at(-1);
  if (last !== undefined) {
    hist.commit(last.name, last);
  }
}

function appendSink(kind: 'mark_open' | 'set' | 'mark_close', path: string, fields: Readonly<Record<string, number>>): void {
  log.append(Date.now(), 'human', kind, path, fields);
}

function pointOf(event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function pointerDown(event: PointerEvent): void {
  if (event.button !== 0) return;
  activeRefusal = null;
  const { x, y } = pointOf(event);
  const scene = renderScene(hist.state());
  const hit = hitBox(scene, x, y);

  let path: string;
  let fieldsFor: (x: number, y: number) => Readonly<Record<string, number>>;

  if (hit === null) {
    path = nextBoxPath(hist.state());
    const anchor = { x, y };
    fieldsFor = (px, py) => ({
      x: anchor.x,
      y: anchor.y,
      w: Math.max(1, px - anchor.x),
      h: Math.max(1, py - anchor.y),
    });
  } else {
    path = hit.path;
    fieldsFor = (px, py) => ({ x: px, y: py });
  }

  selection = path;
  canvas.setPointerCapture(event.pointerId);

  gesture = new Gesture(
    appendSink,
    fieldsFor,
    () => {
      commit();
      gesture = null;
      render();
    },
  );
  gesture.down(path, x, y);
  render();
}

function pointerMove(event: PointerEvent): void {
  if (gesture === null) return;
  const { x, y } = pointOf(event);
  gesture.move(x, y);
  render();
}

function pointerUp(): void {
  if (gesture === null) return;
  gesture.up();
}

function startPlayback(): void {
  if (isPlaying) return;
  isPlaying = true;
  
  playIcon.style.display = 'none';
  stopIcon.style.display = 'block';
  playBtn.classList.add('playing');
  
  log.append(Date.now(), 'human', 'mark_open', 'expr/clock', {});
  
  lastFrameTime = performance.now();
  
  function loop(now: number): void {
    if (!isPlaying) return;
    
    const delta = now - lastFrameTime;
    lastFrameTime = now;
    
    const latestState = foldEvents(log.events());
    const prevClock = latestState['expr/clock']?.['value'] ?? 0;
    const newClock = Math.round(prevClock + delta);
    
    log.append(Date.now(), 'human', 'set', 'expr/clock', { value: newClock });
    render();
    
    animationFrameId = requestAnimationFrame(loop);
  }
  
  animationFrameId = requestAnimationFrame(loop);
}

function stopPlayback(): void {
  if (!isPlaying) return;
  isPlaying = false;
  
  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
  
  playIcon.style.display = 'block';
  stopIcon.style.display = 'none';
  playBtn.classList.remove('playing');
  
  log.append(Date.now(), 'human', 'mark_close', 'expr/clock', {});
  commit();
  
  render();
}

function togglePlay(): void {
  if (isPlaying) {
    stopPlayback();
  } else {
    startPlayback();
  }
}

// Playhead dragging
let isDraggingPlayhead = false;

timelineRuler.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  isDraggingPlayhead = true;
  timelineRuler.setPointerCapture(e.pointerId);
  
  if (isPlaying) {
    stopPlayback();
  }
  
  log.append(Date.now(), 'human', 'mark_open', 'expr/clock', {});
  updatePlayheadFromPointer(e);
});

timelineRuler.addEventListener('pointermove', (e) => {
  if (!isDraggingPlayhead) return;
  e.stopPropagation();
  updatePlayheadFromPointer(e);
});

const endPlayheadDrag = () => {
  if (!isDraggingPlayhead) return;
  isDraggingPlayhead = false;
  log.append(Date.now(), 'human', 'mark_close', 'expr/clock', {});
  commit();
  render();
};

timelineRuler.addEventListener('pointerup', endPlayheadDrag);
timelineRuler.addEventListener('pointercancel', endPlayheadDrag);

function updatePlayheadFromPointer(e: PointerEvent): void {
  const rect = timelineRuler.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const scale = 0.2;
  const time = Math.max(0, Math.round(x / scale));
  
  log.append(Date.now(), 'human', 'set', 'expr/clock', { value: time });
  render();
}

function onKeyDown(event: KeyboardEvent): void {
  // Chat input handling
  if (event.target === chatInput) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendChatMessage();
      return;
    }
    if (event.key === 'Escape') {
      chatInput.blur();
      return;
    }
    // Allow Shift+Enter for new line
    return;
  }

  // Global shortcuts
  if (event.key === ' ' && document.activeElement !== chatInput) {
    event.preventDefault();
    togglePlay();
    return;
  }

  const mod = event.metaKey || event.ctrlKey;
  
  // New chat shortcut
  if (mod && event.key.toLowerCase() === 'n') {
    event.preventDefault();
    newChat();
    return;
  }
  
  // Canvas toggle shortcut
  if (mod && event.key.toLowerCase() === 'c') {
    event.preventDefault();
    toggleCanvas();
    return;
  }
  
  if (!mod || event.key.toLowerCase() !== 'z') return;
  event.preventDefault();
  activeRefusal = null;
  if (event.shiftKey) {
    if (hist.canRedo()) {
      hist.redo();
      render();
    }
  } else if (hist.canUndo()) {
    hist.undo();
    render();
  }
}

// Toggle between chat and canvas views
function toggleCanvas(): void {
  const isCanvasVisible = !stageEl.hidden;
  stageEl.hidden = isCanvasVisible;
  timelineEl.hidden = isCanvasVisible;
  chatAreaEl.hidden = !isCanvasVisible;
  
  // Update button icon
  const svg = canvasToggleBtn.querySelector('svg')!;
  if (stageEl.hidden) {
    svg.innerHTML = '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="9" x2="15" y2="15"></line><line x1="15" y1="9" x2="9" y2="15"></line>';
  } else {
    svg.innerHTML = '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>';
  }
  
  // Focus appropriate input
  if (stageEl.hidden) {
    chatInput.focus();
  } else {
    canvas.focus();
  }
}

// Send chat message
async function sendChatMessage(): Promise<void> {
  const text = chatInput.value.trim();
  if (!text || isProcessing) return;

  // Clear input
  chatInput.value = '';
  chatInput.style.height = 'auto';

  // Add user message
  addChatMessage({
    id: generateId(),
    role: 'user',
    content: text,
    timestamp: new Date(),
  });

  // Show typing indicator
  isProcessing = true;
  updateChatDisplay();

  // Disable input while processing
  chatInput.disabled = true;
  chatSendBtn.disabled = true;

  try {
    // Get current state
    const currentState = hist.state();
    
    // Call Golem to propose
    const op = await propose(text, currentState);
    
    // Apply the operation
    hist.commit(op.name, op);
    
    // Build response message
    const newState = hist.state();
    
    // Validation passed! Append mark_open, set events, mark_close under Golem writer
    const t = Date.now();
    log.append(t, 'golem', 'mark_open', op.name, {});
    for (const [path, fields] of Object.entries(op.fwd)) {
      const cleanFields: Record<string, number> = {};
      for (const [k, v] of Object.entries(fields)) {
        if (v !== null) {
          cleanFields[k] = v;
        }
      }
      log.append(t, 'golem', 'set', path, cleanFields);
    }
    log.append(t, 'golem', 'mark_close', op.name, {});
    
    // Add assistant response
    addChatMessage({
      id: generateId(),
      role: 'assistant',
      content: `Generated: ${op.name}`,
      state: newState,
      timestamp: new Date(),
    });

    // Update canvas
    render();
    
  } catch (err: unknown) {
    if (err instanceof RefusalError) {
      log.append(Date.now(), 'golem', 'set', `refusal:${err.refusal.rule}:${err.refusal.path}`, {});
      activeRefusal = { rule: err.refusal.rule, path: err.refusal.path };
      
      // Show refusal as error
      addChatMessage({
        id: generateId(),
        role: 'assistant',
        content: '',
        error: `Refusal: ${err.refusal.rule} at ${err.refusal.path}`,
        timestamp: new Date(),
      });
    } else {
      console.error("Golem error:", err);
      addChatMessage({
        id: generateId(),
        role: 'assistant',
        content: '',
        error: `Error: ${err instanceof Error ? err.message : String(err)}`,
        timestamp: new Date(),
      });
    }
  } finally {
    isProcessing = false;
    chatInput.disabled = false;
    chatSendBtn.disabled = false;
    chatInput.focus();
    updateChatDisplay();
    render();
  }
}

// Auto-resize textarea
chatInput.addEventListener('input', () => {
  chatInput.style.height = 'auto';
  chatInput.style.height = `${Math.min(chatInput.scrollHeight, 120)}px`;
});

// Event listeners
canvas.addEventListener('pointerdown', pointerDown);
canvas.addEventListener('pointermove', pointerMove);
canvas.addEventListener('pointerup', pointerUp);
canvas.addEventListener('pointercancel', pointerUp);
window.addEventListener('keydown', onKeyDown);

undoBtn.addEventListener('click', () => {
  if (hist.canUndo()) {
    hist.undo();
    render();
  }
});

redoBtn.addEventListener('click', () => {
  if (hist.canRedo()) {
    hist.redo();
    render();
  }
});

playBtn.addEventListener('click', () => {
  togglePlay();
});

saveBtn.addEventListener('click', async () => {
  if ('__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    const { save } = await import('@tauri-apps/plugin-dialog');
    const path = await save({ filters: [{ name: 'Valoric Log', extensions: ['ndjson'] }] });
    if (path) {
      await invoke('save_log', { path, content: log.events() });
    }
  } else {
    const blob = new Blob([log.events()], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'valoric.ndjson';
    a.click();
    URL.revokeObjectURL(url);
  }
});

openBtn.addEventListener('click', async () => {
  if ('__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    const { open } = await import('@tauri-apps/plugin-dialog');
    const path = await open({ filters: [{ name: 'Valoric Log', extensions: ['ndjson'] }] });
    if (path) {
      const content = await invoke<string>('load_log', { path: Array.isArray(path) ? path[0] : path });
      loadFromContent(content);
    }
  } else {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ndjson';
    input.addEventListener('change', async () => {
      if (input.files && input.files[0]) {
        const text = await input.files[0].text();
        loadFromContent(text);
      }
    });
    input.click();
  }
});

function loadFromContent(content: string) {
  if (isPlaying) {
    stopPlayback();
  }
  
  log.free();
  hist.free();
  activeRefusal = null;
  
  log = new LogEngine();
  hist = new HistoryEngine();

  // The store's parse law (DOCS/FORMAT.md §1, persist.ts loadDocument): a
  // corrupt COMPLETE line is a named refusal — the document exists but is
  // damaged, so this is never a silent truncation; only a torn trailing
  // line is dropped, by the core, never by this seam. The old per-line
  // empty catch swallowed both: a hand-edited document lost its offending
  // line with no name and no trace (lane 25 P1, T23).
  let canonical: string;
  try {
    canonical = canonicalizeLog(content);
  } catch (err) {
    // The core refuses a corrupt complete line by name with a byte offset
    // (FORMAT §1): the structured refusal is rendered as-is; a raw throw
    // never becomes the rule (the load law, refusalFromThrown).
    activeRefusal = refusalFromThrown(err, { rule: 'corrupt_log_line', path: '' });
    render();
    return;
  }

  const lines = canonical.trim().split('\n');
  for (const line of lines) {
    if (!line) continue;
    const ev = JSON.parse(line);
    log.append(ev.t, ev.w, ev.kind, ev.payload.path, ev.payload.fields);
  }
  
  const ops = coalesceEvents(log.events());
  for (const op of ops) {
    hist.commit(op.name, op);
  }
  
  render();
}

// Chat button handlers
newChatBtn.addEventListener('click', () => newChat());
sidebarNewChat.addEventListener('click', () => newChat());
canvasToggleBtn.addEventListener('click', () => toggleCanvas());
chatSendBtn.addEventListener('click', () => sendChatMessage());

// Initialize
async function init() {
  await initWasm();
  
  let logEngine = new LogEngine();
  let historyEngine = new HistoryEngine();
  
  // Set global references
  (window as unknown as Record<string, unknown>).log = logEngine;
  (window as unknown as Record<string, unknown>).hist = historyEngine;
  
  log = logEngine;
  hist = historyEngine;
  
  // Start with chat view visible
  chatAreaEl.hidden = false;
  stageEl.hidden = true;
  timelineEl.hidden = true;
  
  // Initialize chat
  newChat();
  updateChatList();
  
  render();
}

// Type assertions for global variables
let log: LogEngine;
let hist: HistoryEngine;

// Start the app
init().catch(console.error);
