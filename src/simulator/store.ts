"use client";

import { useSyncExternalStore } from "react";
import type { Lit } from "./data/lights-on";
import { EMPTY_DESK, budget, type ItemId, type MyDesk } from "./desk";
import { light } from "./lights";
import type { State } from "./types";

// Where the running game lives. It's kept in this browser tab only, so a
// refresh carries on where you left off and nothing is sent anywhere.

const GAME_KEY = "desk-game-2";
const PAUSED_KEY = "desk-paused";
const SCORES_KEY = "desk-calls-solved";
const MY_DESK_KEY = "desk-mine";

export type Scores = Record<string, "solved" | "clean">;
/** Pages outside the work computer. `null` is the start page, or the game if one is open. */
export type Place = "desk" | "lights" | null;
type Snapshot = {
  game: State | null;
  paused: State | null;
  scores: Scores;
  desk: MyDesk;
  place: Place;
  /** What the ticket you just finished added to your desk budget. */
  paid: { ticket: string; amount: number } | null;
};

const EMPTY: Snapshot = { game: null, paused: null, scores: {}, desk: EMPTY_DESK, place: null, paid: null };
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
      desk: { ...EMPTY_DESK, ...read<Partial<MyDesk>>(local, MY_DESK_KEY, {}) },
      place: null,
      paid: null,
    };
  }
  return snapshot;
}

export function setGame(game: State | null) {
  clearTimeout(timer);
  publish({ ...snapshot, game });
  write(session, GAME_KEY, game);
}

/** Goes back to the start page and keeps the game, so it can be picked up again. */
export function pauseGame() {
  const paused = snapshot.game && { ...snapshot.game, waiting: null };
  setGame(null);
  publish({ ...snapshot, paused });
  write(session, PAUSED_KEY, paused);
}

export function resumeGame() {
  setGame(snapshot.paused);
  publish({ ...snapshot, paused: null });
  write(session, PAUSED_KEY, null);
}

/** Runs an engine function on a copy of the game, then shows the result. */
export function update<T>(change: (draft: State) => T): T | undefined {
  if (!snapshot.game) return undefined;
  const draft = structuredClone(snapshot.game);
  const outcome = change(draft);
  publish({ ...snapshot, game: draft });
  write(session, GAME_KEY, draft);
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
  const amount = budget(scores, snapshot.desk) - budget(snapshot.scores, snapshot.desk);
  publish({ ...snapshot, scores, paid: { ticket: id, amount } });
  write(local, SCORES_KEY, scores);
}

/* ---------- your desk ---------- */

export function go(place: Place) {
  publish({ ...snapshot, place });
  window.scrollTo({ top: 0 });
}

function saveDesk(desk: MyDesk) {
  publish({ ...snapshot, desk });
  write(local, MY_DESK_KEY, desk);
}

export function buy(id: ItemId) {
  const { desk, scores } = snapshot;
  const next = { ...desk, owned: [...desk.owned, id] };
  if (desk.owned.includes(id) || budget(scores, next) < 0) return;
  saveDesk(next);
}

/** Sent back for all of its money, so there's no wrong choice. */
export function sendBack(id: ItemId) {
  saveDesk({ ...snapshot.desk, owned: snapshot.desk.owned.filter((item) => item !== id) });
}

export function turnOn(id: string, shown: boolean) {
  const lit: Lit = light(snapshot.desk.lit, id, shown);
  saveDesk({ ...snapshot.desk, lit });
}

export const owns = (id: ItemId) => snapshot.desk.owned.includes(id);

/** How long people take to answer. A proper headset helps. */
export const replyDelay = () => (owns("headset") ? 250 : 850);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSimulator = () => useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
