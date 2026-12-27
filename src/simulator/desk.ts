import { DESK_ITEMS, type DeskItem } from "./data/desk-items";
import { LIGHTS, type Lit } from "./data/lights-on";
import type { Scores } from "./store";
import { TICKETS, personById } from "./world";

// Your own desk: what you've earned, what you've bought, and the notes
// people left. The money is worked out from what you've finished, so
// doing the same ticket again can't earn it twice.

export type ItemId = DeskItem["id"];
export type MyDesk = { owned: ItemId[]; lit: Lit };

export const EMPTY_DESK: MyDesk = { owned: [], lit: {} };

export const STARTING_BUDGET = 60;
export const PAY = { clean: 40, solved: 25, light: 5 };

const known = new Set(TICKETS.map((ticket) => ticket.id));

export function earned(scores: Scores, lit: Lit): number {
  const tickets = Object.entries(scores).filter(([id]) => known.has(id));
  const lights = LIGHTS.filter((light) => lit[light.id] === "own").length;
  return (
    STARTING_BUDGET + tickets.reduce((total, [, result]) => total + PAY[result], 0) + lights * PAY.light
  );
}

const priceOf = (id: ItemId) => DESK_ITEMS.find((item) => item.id === id)?.price ?? 0;

export const budget = (scores: Scores, desk: MyDesk) =>
  earned(scores, desk.lit) - desk.owned.reduce((total, id) => total + priceOf(id), 0);

export type Note = { id: string; from: string; text: string; about: string };

/** The thank-you each person leaves on your wall when you solve theirs without a slip. */
export function notes(scores: Scores): Note[] {
  return TICKETS.filter((ticket) => scores[ticket.id] === "clean").map((ticket) => ({
    id: ticket.id,
    from: personById(ticket.reporter).name,
    text: ticket.closings.find((closing) => closing.best)?.reply ?? "Thank you.",
    about: ticket.title,
  }));
}
