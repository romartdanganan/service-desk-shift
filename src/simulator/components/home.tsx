"use client";

import Link from "next/link";
import { DisplayMenu } from "@/src/components/display-menu";
import { PRACTICE_CALLS } from "../data/practice-calls";
import { HANDS_JOBS } from "../data/hands-jobs";
import { SITUATIONS } from "../data/situations";
import { clock } from "../format";
import { begin, beginAccountJobs, openPage, resumeGame, useSimulator } from "../store";
import type { Role, State } from "../types";
import { TEAM, ticketsFor } from "../world";

const PEOPLE: { role: Role | "alex"; about: string }[] = [
  { role: "jordan", about: "First line. Hear about every problem first." },
  { role: "sam", about: "Second line. Get onto the servers and fix what first line can’t." },
  { role: "casey", about: "Third line. Find out why it keeps happening, and stop it." },
  { role: "morgan", about: "The manager. Decide who does what, and what’s safe to change." },
  { role: "alex", about: "Not in IT. Report a problem, and see what it’s like to wait." },
];

const nameOf = (role: State["role"]) =>
  role === "calls" ? "Practice calls" : role === "alex" ? "Alex Rivera" : TEAM[role].name;

const PhoneDrawing = () => (
  <svg viewBox="0 0 120 64" aria-hidden="true">
    <path d="M22 30q0-20 38-20t38 20v7H78v-9q-18-6-36 0v9H22z" fill="#d5152e" />
    <path d="M44 34h32l14 24H30z" fill="#4a4d52" />
    <circle cx="60" cy="47" r="7" fill="#f7f5f0" />
  </svg>
);

const PlugDrawing = () => (
  <svg viewBox="0 0 120 64" aria-hidden="true">
    <path d="M0 50q22 0 26-18h12" fill="none" stroke="#7a4fd0" strokeWidth="7" />
    <rect x="34" y="20" width="30" height="24" rx="6" fill="#7a4fd0" />
    <rect x="64" y="25" width="13" height="14" rx="1.5" fill="#a9adb4" />
    <rect x="90" y="8" width="30" height="48" rx="6" fill="#4a4d52" />
    <rect x="90" y="22" width="10" height="20" rx="2" fill="#f2b632" />
  </svg>
);

export function Home() {
  const { scores, paused, practised, found } = useSimulator();
  const typed = SITUATIONS.filter(({ id }) => practised[id]).length;
  const faults = HANDS_JOBS.flatMap((job) => job.faults.map(({ id }) => found[job.id]?.includes(id)));
  const fixed = faults.filter(Boolean).length;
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

      <h2>Start here</h2>
      <ul className="starts">
        <li>
          <button type="button" onClick={() => begin("calls")}>
            <PhoneDrawing />
            <b>Practice calls</b>
            <span>
              {PRACTICE_CALLS.length} short problems by phone, email and chat. Pick any, or take five in a row.
            </span>
            <small>{solved ? `${solved} of ${PRACTICE_CALLS.length} solved` : "New to IT? Try this first"}</small>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => openPage("hands")}>
            <PlugDrawing />
            <b>Fix hardware with your hands</b>
            <span>Walk over to the desk, move the cables and parts yourself, and find the faulty one.</span>
            <small>{fixed ? `${fixed} of ${faults.length} faults found` : `${HANDS_JOBS.length} jobs, with a guide`}</small>
          </button>
        </li>
      </ul>

      <h2>Practise one thing</h2>
      <ul className="people">
        <li>
          <button type="button" onClick={() => openPage("prompt")}>
            <b>Command prompt</b>
            <span>Real situations where a command finds the answer, on computers that react to what you type.</span>
            <small>{typed ? `${typed} of ${SITUATIONS.length} solved` : `${SITUATIONS.length} situations`}</small>
          </button>
        </li>
        <li>
          <button type="button" onClick={beginAccountJobs}>
            <b>Accounts</b>
            <span>Reset passwords, unlock people and set up new starters. There’s always someone waiting.</span>
            <small>Never runs out</small>
          </button>
        </li>
      </ul>

      <h2>Or work a whole shift as someone</h2>
      <ul className="people">
        {PEOPLE.map(({ role, about }) => (
          <li key={role}>
            <button type="button" onClick={() => begin(role)}>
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
