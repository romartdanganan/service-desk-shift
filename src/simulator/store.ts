"use client";

import { useSyncExternalStore } from "react";
import type { Practised } from "./data/situations";
import { newState, nextJob } from "./engine";
import type { Found } from "./hands";
import type { MailState, Role, State } from "./types";

// Where the running game lives. It's kept in this browser tab only, so a
// refresh carries on where you left off and nothing is sent anywhere.

const GAME_KEY = "desk-game-3";
const PAUSED_KEY = "desk-paused-3";
const SCORES_KEY = "desk-calls-solved";
const PROMPT_KEY = "desk-prompt";
const HANDS_KEY = "desk-hands";
const MAIL_KEY = "desk-mail";

export type Scores = Record<string, "solved" | "clean">;
type Snapshot = {
  game: State | null;
  paused: State | null;
  scores: Scores;
  practised: Practised;
  /** Which faults you've found and fixed by hand, for each job. */
  found: Found;
  mail: MailState;
  /** Practice pages of their own, outside the work computer. */
  page: "prompt" | "hands" | null;
};

const EMPTY: Snapshot = { game: null, paused: null, scores: {}, practised: {}, found: {}, mail: {}, page: null };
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

/** A game saved before an update may be missing whatever the update added. */
const upToDate = (saved: State): State => ({ ...newState(saved.role), ...saved, waiting: null });

function getSnapshot(): Snapshot {
  if (!loaded) {
    loaded = true;
    const game = read<State | null>(session, GAME_KEY, null);
    const paused = read<State | null>(session, PAUSED_KEY, null);
    snapshot = {
      game: game && upToDate(game),
      paused: paused && upToDate(paused),
      scores: read<Scores>(local, SCORES_KEY, {}),
      practised: read<Practised>(local, PROMPT_KEY, {}),
      found: read<Found>(local, HANDS_KEY, {}),
      mail: read<MailState>(local, MAIL_KEY, {}),
      page: null,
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

export function openPage(page: Snapshot["page"]) {
  publish({ ...snapshot, page });
  window.scrollTo({ top: 0 });
}

/** Straight into Directory, with someone waiting. */
export function beginAccountJobs() {
  begin("calls");
  update((draft) => {
    draft.tool = "directory";
    nextJob(draft);
  });
}

/** Getting it yourself always counts, and looking later never takes that away. */
export function recordPractice(id: string, looked: boolean) {
  const practised: Practised = {
    ...snapshot.practised,
    [id]: looked && snapshot.practised[id] !== "own" ? "shown" : "own",
  };
  publish({ ...snapshot, practised });
  write(local, PROMPT_KEY, practised);
}

export function recordFound(job: string, fault: string) {
  const found: Found = { ...snapshot.found, [job]: [...new Set([...(snapshot.found[job] ?? []), fault])] };
  publish({ ...snapshot, found });
  write(local, HANDS_KEY, found);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSimulator = () => useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
