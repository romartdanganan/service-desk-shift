"use client";

import { useSyncExternalStore } from "react";
import type { Lit } from "./data/lights-on";
import { newState } from "./engine";
import { light } from "./lights";
import type { MailState, Role, State } from "./types";

// Where the running game lives. It's kept in this browser tab only, so a
// refresh carries on where you left off and nothing is sent anywhere.

const GAME_KEY = "desk-game-3";
const PAUSED_KEY = "desk-paused-3";
const SCORES_KEY = "desk-calls-solved";
const LIGHTS_KEY = "desk-lights";
const MAIL_KEY = "desk-mail";

export type Scores = Record<string, "solved" | "clean">;
type Snapshot = {
  game: State | null;
  paused: State | null;
  scores: Scores;
  lit: Lit;
  mail: MailState;
  /** Lights on is a page of its own, outside the work computer. */
  playingLights: boolean;
};

const EMPTY: Snapshot = { game: null, paused: null, scores: {}, lit: {}, mail: {}, playingLights: false };
let snapshot = EMPTY;
let loaded = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function read<T>(storage: () => Storage, key: string, fallback: T): T {
  try {
    return (JSON.parse(storage().getItem(key) ?? "null") as T) ?? fallback;
  } catch {
    return fallback; // blocked or damaged storage: start fresh
  }
}

function write(storage: () => Storage, key: string, value: unknown) {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, JSON.stringify(value));
  } catch {
    // Private windows can refuse storage. The game still works without it.
  }
}

const session = () => window.sessionStorage;
const local = () => window.localStorage;

function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function getSnapshot(): Snapshot {
  if (!loaded) {
    loaded = true;
    const game = read<State | null>(session, GAME_KEY, null);
    snapshot = {
      game: game && { ...game, waiting: null },
      paused: read<State | null>(session, PAUSED_KEY, null),
      scores: read<Scores>(local, SCORES_KEY, {}),
      lit: read<Lit>(local, LIGHTS_KEY, {}),
      mail: read<MailState>(local, MAIL_KEY, {}),
      playingLights: false,
    };
  }
  return snapshot;
}

export function setGame(game: State | null) {
  clearTimeout(timer);
  publish({ ...snapshot, game });
  write(session, GAME_KEY, game);
}

/** Starts a shift or the practice calls. The inbox carries over, because it's shared. */
export const begin = (role: Role | "alex") => setGame(newState(role, snapshot.mail));

/** Goes back to the start page and keeps the game, so it can be picked up again. */
export function pauseGame() {
  const paused = snapshot.game && { ...snapshot.game, waiting: null };
  setGame(null);
  publish({ ...snapshot, paused });
  write(session, PAUSED_KEY, paused);
}

export function resumeGame() {
  setGame(snapshot.paused && { ...snapshot.paused, mail: snapshot.mail });
  publish({ ...snapshot, paused: null });
  write(session, PAUSED_KEY, null);
}

/** Runs an engine function on a copy of the game, then shows the result. */
export function update<T>(change: (draft: State) => T): T | undefined {
  if (!snapshot.game) return undefined;
  const draft = structuredClone(snapshot.game);
  const outcome = change(draft);
  publish({ ...snapshot, game: draft, mail: draft.mail });
  write(session, GAME_KEY, draft);
  write(local, MAIL_KEY, draft.mail);
  return outcome;
}

/** Shows that something is on its way, then makes the change after a moment. */
export function updateLater(waiting: string, delay: number, change: (draft: State) => void) {
  update((draft) => {
    draft.waiting = waiting;
  });
  clearTimeout(timer);
  timer = setTimeout(() => {
    update((draft) => {
      draft.waiting = null;
      change(draft);
    });
  }, delay);
}

export function recordScore(id: string, clean: boolean) {
  const best = clean || snapshot.scores[id] === "clean" ? "clean" : "solved";
  const scores: Scores = { ...snapshot.scores, [id]: best };
  publish({ ...snapshot, scores });
  write(local, SCORES_KEY, scores);
}

export function playLights(playingLights: boolean) {
  publish({ ...snapshot, playingLights });
  window.scrollTo({ top: 0 });
}

export function turnOn(id: string, shown: boolean) {
  const lit = light(snapshot.lit, id, shown);
  publish({ ...snapshot, lit });
  write(local, LIGHTS_KEY, lit);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSimulator = () => useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
