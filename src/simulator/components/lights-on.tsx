"use client";

import { useEffect, useRef, useState } from "react";
import { DisplayMenu } from "@/src/components/display-menu";
import { FLOORS, type Floor, type Light } from "../data/lights-on";
import { PAY } from "../desk";
import { correction, ownLights } from "../lights";
import { go, turnOn, useSimulator } from "../store";
import { Explain } from "./explain";

/** A game for learning commands: one floor of a dark building is one fault. */
export function LightsOn() {
  const { desk, game } = useSimulator();
  const [open, setOpen] = useState<{ floor: Floor; round: number } | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) title.current?.focus({ preventScroll: true });
  }, [open]);

  const start = (floor: Floor) => setOpen((was) => ({ floor, round: (was?.round ?? 0) + 1 }));

  return (
    <main className="home lights">
      <div className="home-top">
        <button type="button" className="link back" onClick={() => (open ? setOpen(null) : go(null))}>
          ← {open ? "All floors" : game ? "Back to work" : "Start page"}
        </button>
        <DisplayMenu />
      </div>
      {open ? (
        <Night key={open.round} floor={open.floor} onFloor={start} />
      ) : (
        <>
          <h1 ref={title} tabIndex={-1}>
            Lights on
          </h1>
          <p className="lede">
            It’s late, and three people are stuck in a dark building. Type commands to find what’s wrong. Each one you
            work out turns on a window, and what it shows is the clue for the next.
          </p>
          <Building current={null} at={0} />
          <ul className="people floors">
            {FLOORS.map((floor, index) => (
              <li key={floor.id}>
                <button type="button" onClick={() => start(floor)}>
                  <b>Floor {index + 1}</b>
                  <span>{floor.title}</span>
                  <small>{ownLights(floor, desk.lit)} of 6 lit</small>
                </button>
              </li>
            ))}
          </ul>
          <p className="soft">Nothing is timed. There’s a hint for every window, and wrong guesses cost nothing.</p>
        </>
      )}
    </main>
  );
}

type Past = { command: string; output: string; means: string };

function Night({ floor, onFloor }: { floor: Floor; onFloor: (floor: Floor) => void }) {
  const { desk } = useSimulator();
  const [at, setAt] = useState(0);
  const [past, setPast] = useState<Past[]>([]);
  const [text, setText] = useState("");
  const [help, setHelp] = useState<"none" | "hint" | "answer">("none");
  const [wrong, setWrong] = useState<{ typed: string; message: string; count: number } | null>(null);
  const [dim, setDim] = useState<string[]>([]);
  const screen = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const light: Light | undefined = floor.lights[at];

  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    screen.current?.scrollTo({ top: screen.current.scrollHeight });
    // On a phone the whole page scrolls, so keep the place you type in view.
    if (past.length || wrong) screen.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [past.length, wrong, help]);

  function run(event: React.FormEvent) {
    event.preventDefault();
    if (!light || !text.trim()) return;
    const message = correction(light, text);
    if (message) {
      setWrong({ typed: text.trim(), message, count: (wrong?.count ?? 0) + 1 });
      setText("");
      return;
    }
    const shown = help === "answer";
    turnOn(light.id, shown);
    if (shown) setDim([...dim, light.id]);
    setPast([...past, { command: text.trim(), output: light.output, means: light.means }]);
    setAt(at + 1);
    setText("");
    setHelp("none");
    setWrong(null);
  }

  const next = FLOORS.find((other) => other !== floor && ownLights(other, desk.lit) < 6);

  return (
    <>
      <h1 className="floor-title">{floor.title}</h1>
      <p className="soft">{floor.story}</p>
      <Building current={floor} at={at} />
      <div className="night-terminal" ref={screen}>
        <div role="log">
          {past.map((entry, index) => (
            <div key={index}>
              <pre>
                <span>C:\&gt;</span> <b>{entry.command}</b>
                {`\n${entry.output}`}
              </pre>
              <p className="night-means">
                <Explain>{entry.means}</Explain>
              </p>
            </div>
          ))}
          {wrong && (
            <div key={wrong.count}>
              <pre>
                <span>C:\&gt;</span> <b>{wrong.typed}</b>
              </pre>
              <p className="night-means">{wrong.message}</p>
            </div>
          )}
        </div>
        {light ? (
          <>
            <h2>
              <Explain>{light.want}</Explain>
            </h2>
            {help !== "none" && (
              <p className="night-hint" role="status">
                {help === "hint" ? (
                  light.hint
                ) : (
                  <>
                    Type <code>{light.example}</code>
                  </>
                )}
              </p>
            )}
            <form onSubmit={run}>
              <label htmlFor="night-command">C:\&gt;</label>
              <input
                id="night-command"
                ref={input}
                type="text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                aria-label="Type a command"
              />
              <button className="run">Run</button>
            </form>
            {help !== "answer" && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  setHelp(help === "none" ? "hint" : "answer");
                  input.current?.focus({ preventScroll: true });
                }}
              >
                {help === "none" ? "Give me a hint" : "Show me the command"}
              </button>
            )}
          </>
        ) : (
          <div className="night-end">
            <h2>{floor.ending}</h2>
            <p>
              {dim.length
                ? `You looked at ${dim.length} of the 6, so ${dim.length === 1 ? "that window is" : "those windows are"} dim. Go again to light ${dim.length === 1 ? "it" : "them"} yourself.`
                : `All six on your own. Each new window paid $${PAY.light}.`}
            </p>
            <div className="bar">
              {dim.length > 0 && (
                <button type="button" className="run" onClick={() => onFloor(floor)}>
                  Go again
                </button>
              )}
              {next && (
                <button type="button" className={dim.length ? "link" : "run"} onClick={() => onFloor(next)}>
                  Next: {next.title.toLowerCase()}
                </button>
              )}
              <button type="button" className={dim.length || next ? "link" : "run"} onClick={() => go("desk")}>
                See your desk
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

const COLOURS = { own: "#ffd772", shown: "#8b7a4d", dark: "#1f2949" };

/** The building, ground floor at the bottom. The window you're working on has someone in it. */
function Building({ current, at }: { current: Floor | null; at: number }) {
  const { desk } = useSimulator();
  const total = FLOORS.flatMap((floor) => floor.lights).filter(({ id }) => desk.lit[id] === "own").length;
  return (
    <svg
      viewBox="0 0 860 250"
      className="building"
      role="img"
      aria-label={`An office building at night. ${total} of 18 windows are lit.`}
    >
      <rect width="860" height="250" fill="#141b33" />
      <circle cx="764" cy="50" r="20" fill="#f3efe2" />
      <g fill="#f3efe2">
        {[40, 118, 176, 640, 702, 830].map((x, index) => (
          <circle key={x} cx={x} cy={24 + ((index * 29) % 62)} r="1.6" />
        ))}
      </g>
      <path d="M0 250v-96h54v26h40V96h60v154zM860 250V132h-46v-22h-52v60h-36v80z" fill="#222c4d" />
      <rect x="196" y="26" width="468" height="224" fill="#3a4770" />
      <path d="M186 26h488v10H186zM300 26V8h26v18z" fill="#4c5b8a" />
      {FLOORS.toReversed().map((floor, row) => (
        <g key={floor.id}>
          <text x="216" y={76 + row * 68} fill="#dfe4f5" fontSize="17" fontWeight="600">
            {FLOORS.length - row}
          </text>
          {floor.lights.map((light, column) => {
            const x = 246 + column * 68;
            const y = 48 + row * 68;
            const here = current === floor && column === at;
            // Only what you've done this time round is lit on the floor you're on.
            const done = current !== floor || column < at;
            const colour = done ? COLOURS[desk.lit[light.id] ?? "dark"] : COLOURS.dark;
            return (
              <g key={light.id}>
                <rect className="pane" x={x} y={y} width="48" height="46" fill={here ? "#33406b" : colour} />
                {here && (
                  <g className="waiting">
                    <circle cx={x + 24} cy={y + 19} r="7" fill="#ffd772" />
                    <path d={`M${x + 11} ${y + 46}q0-17 13-17t13 17z`} fill="#ffd772" />
                  </g>
                )}
                <path d={`M${x + 24} ${y}v46`} stroke="#3a4770" strokeWidth={here ? 0 : 3} />
                {here && <rect x={x - 3} y={y - 3} width="54" height="52" fill="none" stroke="#fff" strokeWidth="3" />}
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}
