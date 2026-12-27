"use client";

import { useEffect, useRef, useState } from "react";
import { DisplayMenu } from "@/src/components/display-menu";
import { DESK_ITEMS, type DeskItem } from "../data/desk-items";
import { PAY, budget, notes } from "../desk";
import { buy, go, sendBack, useSimulator } from "../store";
import { DeskPicture } from "./desk-picture";

/** Your own desk: spend what you've earned, and read what people left. */
export function DeskPage() {
  const { desk, scores, game } = useSimulator();
  const [said, setSaid] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const money = budget(scores, desk);
  const wall = notes(scores).toReversed();

  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  const item = (thing: DeskItem) => {
    const mine = desk.owned.includes(thing.id);
    const short = thing.price - money;
    return (
      <li key={thing.id}>
        <span>
          <b>{thing.name}</b>
          <span className="soft">{thing.about}</span>
        </span>
        <button
          type="button"
          className="btn quiet"
          disabled={!mine && short > 0}
          aria-label={mine ? `Send back the ${thing.name.toLowerCase()}` : undefined}
          onClick={() => {
            if (mine) sendBack(thing.id);
            else buy(thing.id);
            setSaid(mine ? `${thing.name} sent back. $${thing.price} returned.` : `${thing.name} is on your desk.`);
          }}
        >
          {mine ? "Send back" : short > 0 ? `$${short} more needed` : `Get it, $${thing.price}`}
        </button>
      </li>
    );
  };

  return (
    <main className="home desk-page">
      <div className="home-top">
        <button type="button" className="link back" onClick={() => go(null)}>
          ← {game ? "Back to work" : "Start page"}
        </button>
        <DisplayMenu />
      </div>
      <div className="desk-head">
        <h1 ref={title} tabIndex={-1}>
          Your desk
        </h1>
        <p>
          <b>${money}</b> to spend
        </p>
      </div>
      <DeskPicture desk={desk} scores={scores} />
      <p className="hidden-label" role="status">
        {said}
      </p>
      <p className="soft desk-pay">
        A ticket solved without a slip pays ${PAY.clean}, or ${PAY.solved} with one. Each window in{" "}
        <button type="button" className="link" onClick={() => go("lights")}>
          Lights on
        </button>{" "}
        pays ${PAY.light}. Anything can go back for its full price.
      </p>

      <h2>Helps you work</h2>
      <ul className="shop">{DESK_ITEMS.filter((thing) => thing.useful).map(item)}</ul>
      <h2>Makes it yours</h2>
      <ul className="shop">{DESK_ITEMS.filter((thing) => !thing.useful).map(item)}</ul>

      <h2>On your wall</h2>
      {wall.length ? (
        <ul className="wall">
          {wall.map((note) => (
            <li key={note.id}>
              <p>{note.text}</p>
              <b>{note.from}</b>
              <small>{note.about}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="soft">Nothing yet. Solve someone’s problem without a slip and they’ll leave you a note.</p>
      )}
    </main>
  );
}
