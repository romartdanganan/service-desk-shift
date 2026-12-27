"use client";

import { useEffect, useRef, useState } from "react";
import { DisplayMenu } from "@/src/components/display-menu";
import { HANDS_JOBS, questionFor, startJob, type HandsJob } from "../data/hands-jobs";
import * as hands from "../hands";
import type { View, World } from "../hands";
import { openPage, recordFound, useSimulator } from "../store";
import { Explain } from "./explain";
import { Scene, type Picked } from "./hands-scene";
import { WhyQuestion } from "./why-question";

/** Hands on: jobs you have to walk over to and fix yourself. */
export function HandsOn() {
  const { found, game } = useSimulator();
  const [open, setOpen] = useState<{ job: HandsJob; round: number } | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) title.current?.focus({ preventScroll: true });
  }, [open]);

  const start = (job: HandsJob) => {
    setOpen((was) => ({ job, round: (was?.round ?? 0) + 1 }));
    window.scrollTo({ top: 0 });
  };

  return (
    <main className={`home practice${open ? " hands" : ""}`}>
      <div className="home-top">
        <button type="button" className="link back" onClick={() => (open ? setOpen(null) : openPage(null))}>
          ← {open ? "All jobs" : game ? "Back to work" : "Start page"}
        </button>
        <DisplayMenu />
      </div>
      {open ? (
        <Bench key={open.round} job={open.job} onOpen={start} />
      ) : (
        <>
          <h1 ref={title} tabIndex={-1}>
            Hands on
          </h1>
          <p className="lede">
            Some jobs can’t be done from your chair. Walk over, move the cables and parts yourself, and work out which
            one is to blame. What’s wrong changes every time.
          </p>
          <ul className="people">
            {HANDS_JOBS.map((job) => {
              const count = found[job.id]?.length ?? 0;
              return (
                <li key={job.id}>
                  <button type="button" onClick={() => start(job)}>
                    <b>{job.person}</b>
                    <span>{job.title}</span>
                    <small>{count ? `${count} of ${job.faults.length} faults found` : `${job.faults.length} possible faults`}</small>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="soft">Drag a plug to a socket, or tap one and then the other. Nothing is timed.</p>
        </>
      )}
    </main>
  );
}

function Bench({ job, onOpen }: { job: HandsJob; onOpen: (job: HandsJob) => void }) {
  const { found } = useSimulator();
  const [world, setWorld] = useState<World>(() => startJob(job, found));
  const [view, setView] = useState<View>(job.views[0].id);
  const [picked, setPicked] = useState<Picked>(null);
  const [hints, setHints] = useState(0);
  const [done, setDone] = useState(false);

  // A new starter isn’t here yet, so HR asks for them.
  const asking = job.id === "starter" ? "Harper" : job.person;

  const act = (action: (world: World) => void) => {
    const next = structuredClone(world);
    action(next);
    setWorld(next);
  };

  function check() {
    if (!job.works(world)) {
      const cut = job.tester && !hands.othersFine(world);
      return act((next) => void (next.says = cut ? "It isn’t finished while someone else is cut off. Look at the lights in the cupboard." : `${asking}: “${job.notYet}”`));
    }
    recordFound(job.id, world.fault);
    setDone(true);
  }

  const stored = (where: "bag" | "faulty") => Object.entries(world.things).filter(([, thing]) => thing.where === where);
  const swapped = Object.values(world.devices).filter(({ swapped }) => swapped);
  const remaining = job.faults.length - (found[job.id]?.length ?? 0);

  return (
    <>
      <h1 className="practice-title">{job.title}</h1>
      <div className="bench">
        <div>
          {job.views.length > 1 && (
            <div className="tabs places">
              {job.views.map(({ id, name }) => (
                <button key={id} type="button" aria-current={id === view} onClick={() => setView(id)}>
                  {name}
                </button>
              ))}
            </div>
          )}
          <Scene
            world={world}
            view={view}
            picked={picked}
            onPick={setPicked}
            onConnect={(thing, end, socket) => act((next) => hands.connect(next, thing, end, socket))}
            onDrop={(thing, end, x, y) => act((next) => hands.dropAt(next, thing, end, x, y))}
          />
          <div className="stores">
            {(["bag", "faulty"] as const).map((where) => (
              <section key={where}>
                <h2>{where === "faulty" ? "Faulty parts" : job.id === "starter" ? "The box" : "Your bag"}</h2>
                {stored(where).map(([id, { name }]) => (
                  <button
                    key={id}
                    type="button"
                    className="btn quiet"
                    onClick={() => {
                      act((next) => hands.move(next, id, view));
                      setPicked({ thing: id, end: 0 });
                    }}
                  >
                    {name}
                  </button>
                ))}
                {where === "faulty" && swapped.map(({ name }) => <span key={name}>{name}, the old one</span>)}
                {!stored(where).length && !(where === "faulty" && swapped.length) && <span className="soft">Empty</span>}
              </section>
            ))}
          </div>
        </div>

        <div className="bench-side">
          {done ? (
            <WhyQuestion {...questionFor(job, world)} thanks={job.thanks} person={job.person} notes={hands.review(world)}>
              <button type="button" className="btn" onClick={() => onOpen(job)}>
                {remaining > 0 ? "Again, with a different fault" : "Play it again"}
              </button>
              {HANDS_JOBS[HANDS_JOBS.indexOf(job) + 1] && (
                <button type="button" className="btn quiet" onClick={() => onOpen(HANDS_JOBS[HANDS_JOBS.indexOf(job) + 1])}>
                  Next job
                </button>
              )}
            </WhyQuestion>
          ) : (
            <>
              <div className="caller">
                <p>
                  <b>{asking}</b> {job.says}
                </p>
                <p className="soft">{job.goal}</p>
              </div>
              <p className="happened" role="status">
                {world.says || "Tap anything to look at it closely."}
              </p>
              <Chosen world={world} picked={picked} tester={job.tester} act={act} />
              <div className="bar">
                <button type="button" className="btn" onClick={check}>
                  {job.id === "starter" ? "I think it’s ready" : `Ask ${job.person} to check`}
                </button>
              </div>
              {hints > 0 && (
                <ol className="hints">
                  {job.hints.slice(0, hints).map((hint) => (
                    <li key={hint}>
                      <Explain>{hint}</Explain>
                    </li>
                  ))}
                </ol>
              )}
              {hints < job.hints.length && (
                <button type="button" className="link" onClick={() => setHints(hints + 1)}>
                  {hints ? "Another hint" : "Give me a hint"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** What you've picked, and what you can do with it. */
function Chosen({
  world,
  picked,
  tester,
  act,
}: {
  world: World;
  picked: Picked;
  tester?: boolean;
  act: (action: (world: World) => void) => void;
}) {
  if (!picked) return null;
  if ("device" in picked) {
    const id = picked.device;
    const device = world.devices[id];
    return (
      <section className="chosen">
        <h2>{device.name}</h2>
        <p>
          <Explain>{hands.describe(world, id)}</Explain>
        </p>
        <div className="bar">
          {(device.kind === "strip" || device.kind === "case") && (
            <button type="button" className="btn quiet" onClick={() => act((next) => hands.press(next, id))}>
              {device.kind === "case" ? "Press the power button" : device.on ? "Switch it off" : "Switch it on"}
            </button>
          )}
          {device.kind === "case" && !world.earthed && (
            <button type="button" className="btn quiet" onClick={() => act(hands.touchMetal)}>
              Touch the bare metal
            </button>
          )}
          {device.spare && (
            <button type="button" className="btn quiet" onClick={() => act((next) => hands.swap(next, id))}>
              Swap it for the spare screen
            </button>
          )}
        </div>
      </section>
    );
  }

  const { thing, end } = picked;
  const item = world.things[thing];
  const plug = item.ends[end];
  const free = item.ends.every(({ at }) => !at);
  if (item.where === "bag" || item.where === "faulty") return null;
  return (
    <section className="chosen">
      <h2>{item.name}</h2>
      <p>
        {item.ends.length > 1 && `${hands.PLUG_NAMES[plug.type]} end: `}
        {plug.at ? `in ${world.sockets[plug.at].label}.` : "not plugged in. The sockets it fits are lit up."}
      </p>
      <div className="bar">
        {plug.at && (
          <>
            <button type="button" className="btn quiet" onClick={() => act((next) => hands.pushIn(next, thing, end))}>
              Push it in firmly
            </button>
            <button type="button" className="btn quiet" onClick={() => act((next) => hands.pullOut(next, thing, end))}>
              Unplug it
            </button>
          </>
        )}
        {tester && plug.type === "network" && (
          <button type="button" className="btn quiet" onClick={() => act((next) => void hands.test(next, thing))}>
            Use the cable tester
          </button>
        )}
        {free && (
          <>
            <button type="button" className="btn quiet" onClick={() => act((next) => hands.move(next, thing, "bag"))}>
              Put it away
            </button>
            <button type="button" className="btn quiet" onClick={() => act((next) => hands.move(next, thing, "faulty"))}>
              Put it with the faulty parts
            </button>
          </>
        )}
      </div>
    </section>
  );
}
