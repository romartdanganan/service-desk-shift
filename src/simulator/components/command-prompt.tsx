"use client";

import { useEffect, useRef, useState } from "react";
import { DisplayMenu } from "@/src/components/display-menu";
import { SITUATIONS, isSolved, nextClue, type Situation } from "../data/situations";
import { COMMANDS, newMachine, tidy, type, type Machine } from "../machine";
import { openPage, recordPractice, useSimulator } from "../store";
import { Explain } from "./explain";
import { WhyQuestion } from "./why-question";

/** Command prompt practice: ten situations, each on a computer that really reacts. */
export function CommandPrompt() {
  const { practised, game } = useSimulator();
  const [open, setOpen] = useState<{ situation: Situation; round: number } | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) title.current?.focus({ preventScroll: true });
  }, [open]);

  const start = (situation: Situation) => {
    setOpen((was) => ({ situation, round: (was?.round ?? 0) + 1 }));
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="home practice">
      <div className="home-top">
        <button type="button" className="link back" onClick={() => (open ? setOpen(null) : openPage(null))}>
          ← {open ? "All situations" : game ? "Back to work" : "Start page"}
        </button>
        <DisplayMenu />
      </div>
      {open ? (
        <Session key={open.round} situation={open.situation} onOpen={start} />
      ) : (
        <>
          <h1 ref={title} tabIndex={-1}>
            Command prompt
          </h1>
          <p className="lede">
            {SITUATIONS.length} situations where typing a command is the quickest way to the answer. Each computer really
            reacts, so you can try anything, in any order.
          </p>
          <ul className="people">
            {SITUATIONS.map((situation) => (
              <li key={situation.id}>
                <button type="button" onClick={() => start(situation)}>
                  <b>{situation.person}</b>
                  <span>{situation.title}</span>
                  <small>
                    {{ own: "Solved on your own", shown: "Solved with help" }[practised[situation.id]!] ?? ""}
                  </small>
                </button>
              </li>
            ))}
          </ul>
          <p className="soft">New to this? Start at the top. Nothing is timed, and you can’t break anything.</p>
        </>
      )}
    </main>
  );
}

type Entry = { command: string; output: string; note?: string };

function Session({ situation, onOpen }: { situation: Situation; onOpen: (situation: Situation) => void }) {
  const [machine, setMachine] = useState<Machine>(() => newMachine(situation.computer));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState("");
  /** How far back the up arrow has gone. 0 is a new command. */
  const [back, setBack] = useState(0);
  /** 0: on your own. 1: what to find out. 2: how. 3: the command itself. */
  const [help, setHelp] = useState(0);
  const [looked, setLooked] = useState(false);
  const [solved, setSolved] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const typed = entries.map(({ command }) => tidy(command));
  const clue = nextClue(situation, machine, typed);
  const prompt = `C:\\Users\\${machine.user}>`;

  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    screen.current?.scrollTo({ top: screen.current.scrollHeight });
  }, [entries.length]);

  function run(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setText("");
    setBack(0);
    if (/^(cls|clear)$/.test(tidy(text))) return setEntries([]);
    const next = structuredClone(machine);
    const reply = type(next, text);
    const all = [...entries, { command: text.trim(), ...reply }];
    const now = all.map(({ command }) => tidy(command));
    setMachine(next);
    setEntries(all);
    if (nextClue(situation, next, now) !== clue) setHelp(0);
    if (!solved && isSolved(situation, next, now)) {
      setSolved(true);
      recordPractice(situation.id, looked);
    }
  }

  function recall(event: React.KeyboardEvent) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const next = Math.max(0, Math.min(entries.length, back + (event.key === "ArrowUp" ? 1 : -1)));
    setBack(next);
    setText(next ? entries[entries.length - next].command : "");
  }

  const at = SITUATIONS.indexOf(situation);
  const following = SITUATIONS[at + 1];

  return (
    <>
      <h1 className="practice-title">{situation.title}</h1>
      <div className="caller">
        <p>
          <b>{situation.person}</b> {situation.says}
        </p>
        <p className="soft">{situation.goal}</p>
      </div>

      <div className="terminal practice-terminal">
        <div className="terminal-screen" ref={screen}>
          <div role="log">
            {entries.map((entry, index) => (
              <div key={index}>
                <pre>
                  <span>{prompt}</span> <b>{entry.command}</b>
                  {entry.output && `\n${entry.output}`}
                </pre>
                {entry.note && (
                  <p className="terminal-note">
                    <Explain>{entry.note}</Explain>
                  </p>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={run}>
            <label htmlFor="command">{prompt}</label>
            <input
              id="command"
              ref={input}
              type="text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={recall}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label={`Type a command on ${machine.name}`}
            />
            <button className="run">Run</button>
          </form>
        </div>
      </div>

      {solved ? (
        <WhyQuestion {...situation.why} thanks={situation.thanks} person={situation.person}>
          {following ? (
            <button type="button" className="btn" onClick={() => onOpen(following)}>
              Next: {following.title}
            </button>
          ) : (
            <p>That was the last one.</p>
          )}
          <button type="button" className="btn quiet" onClick={() => onOpen(situation)}>
            Do this one again
          </button>
        </WhyQuestion>
      ) : (
        clue && (
          <section className="helper" aria-live="polite">
            {help > 0 && (
              <h2>
                <Explain>{clue.want}</Explain>
              </h2>
            )}
            {help === 2 && <p>{clue.hint}</p>}
            {help === 3 && (
              <p>
                Type <code>{clue.example}</code>
              </p>
            )}
            {help < 3 && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  setHelp(help + 1);
                  if (help === 2) setLooked(true);
                  input.current?.focus({ preventScroll: true });
                }}
              >
                {["What should I find out next?", "Give me a hint", "Show me the command"][help]}
              </button>
            )}
          </section>
        )
      )}

      <details className="more commands">
        <summary>Commands this computer knows</summary>
        <dl>
          {Object.entries(COMMANDS).map(([name, { does }]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{does}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}
