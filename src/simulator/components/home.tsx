"use client";

import Link from "next/link";
import { DisplayMenu } from "@/src/components/display-menu";
import { PRACTICE_CALLS } from "../data/practice-calls";
import { FLOORS, LIGHTS } from "../data/lights-on";
import { budget } from "../desk";
import { newState } from "../engine";
import { clock } from "../format";
import { go, resumeGame, setGame, useSimulator } from "../store";
import type { Role, State } from "../types";
import { TEAM, ticketsFor } from "../world";
import { DeskPicture } from "./desk-picture";

const PEOPLE: { role: Role | "alex"; about: string }[] = [
  { role: "jordan", about: "First line. Hear about every problem first." },
  { role: "sam", about: "Second line. Get onto the servers and fix what first line can’t." },
  { role: "casey", about: "Third line. Find out why it keeps happening, and stop it." },
  { role: "morgan", about: "The manager. Decide who does what, and what’s safe to change." },
  { role: "alex", about: "Not in IT. Report a problem, and see what it’s like to wait." },
];

const nameOf = (role: State["role"]) =>
  role === "calls" ? "Practice calls" : role === "alex" ? "Alex Rivera" : TEAM[role].name;

export function Home() {
  const { scores, paused, desk } = useSimulator();
  const lit = LIGHTS.filter((light) => desk.lit[light.id] === "own").length;
  const solved = PRACTICE_CALLS.filter((call) => scores[call.id]).length;
  return (
    <main className="home">
      <div className="home-top">
        <a href="https://www.romartdanganan.com/#projects" className="back">
          ← Romart’s projects
        </a>
        <DisplayMenu />
      </div>
      <h1>Sit down at an IT analyst’s computer.</h1>
      <p className="lede">
        The phone rings, tickets come in, and the tools are in front of you. Find out what’s wrong and fix it. A guide
        tells you what each tool is for, and what to do next.
      </p>

      <button type="button" className="your-desk" onClick={() => go("desk")}>
        <DeskPicture desk={desk} scores={scores} />
        <span>
          <b>Your desk</b>
          <span>Solve tickets, earn money, and make it yours.</span>
          <small>${budget(scores, desk)} to spend</small>
        </span>
      </button>

      {paused && (
        <>
          <h2>Carry on</h2>
          <ul className="people">
            <li>
              <button type="button" onClick={resumeGame}>
                <b>{nameOf(paused.role)}</b>
                <span>Pick up where you left off.</span>
                <small>{clock(paused.now)}</small>
              </button>
            </li>
          </ul>
        </>
      )}

      <h2>Start small</h2>
      <ul className="people">
        <li>
          <button type="button" onClick={() => setGame(newState("calls"))}>
            <b>Practice calls</b>
            <span>
              {PRACTICE_CALLS.length} short problems by phone, email and chat. Pick any, or take five in a row.
            </span>
            <small>{solved ? `${solved} of ${PRACTICE_CALLS.length} solved` : "New to IT? Start here"}</small>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => go("lights")}>
            <b>Lights on</b>
            <span>
              A game for learning commands. Follow {FLOORS.length} faults through a dark building, one window at a time.
            </span>
            <small>{lit ? `${lit} of ${LIGHTS.length} lit` : "Never typed one? Start here"}</small>
          </button>
        </li>
      </ul>

      <h2>Or work a whole shift as someone</h2>
      <ul className="people">
        {PEOPLE.map(({ role, about }) => (
          <li key={role}>
            <button type="button" onClick={() => setGame(newState(role))}>
              <b>{nameOf(role)}</b>
              <span>{about}</span>
              <small>{role === "alex" ? "Two problems" : `${ticketsFor(role).length} tickets`}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="soft">Nothing here is real, so you can’t break anything.</p>

      <h2>Or run a whole service desk</h2>
      <p className="soft">
        The <Link href="/queue">full ticket system</Link> has incidents, requests, problems, changes, a knowledge base
        and reports, with nobody guiding you.
      </p>
    </main>
  );
}
