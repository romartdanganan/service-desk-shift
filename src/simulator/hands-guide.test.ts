import { describe, expect, it } from "vitest";
import { HANDS_JOBS, startJob } from "./data/hands-jobs";
import * as hands from "./hands";
import type { View, World } from "./hands";
import { nextStep, type Do } from "./hands-guide";

const all = HANDS_JOBS.flatMap((job) => job.faults.map(({ id }) => [job.id, id] as const));
const start = (id: string, fault: string) => {
  const job = HANDS_JOBS.find((item) => item.id === id)!;
  return { job, world: startJob(job, { [id]: job.faults.map((item) => item.id).filter((item) => item !== fault) }) };
};

/** Does what the guide says, the way a click or a drag would. Returns where you're standing. */
function follow(world: World, view: View, action: Do): View {
  if ("look" in action) hands.see(world, action.look);
  else if ("take" in action) hands.move(world, action.take, view);
  else if ("plug" in action) hands.connect(world, action.plug, action.end, action.into);
  else if ("unplug" in action) hands.pullOut(world, action.unplug, action.end);
  else if ("push" in action) hands.pushIn(world, action.push, action.end);
  else if ("test" in action) hands.test(world, action.test);
  else if ("press" in action) hands.press(world, action.press);
  else if ("touch" in action) hands.touchMetal(world);
  else if ("swap" in action) hands.swap(world, action.swap);
  else if ("faulty" in action) hands.move(world, action.faulty, "faulty");
  else if ("go" in action) {
    hands.see(world, action.go);
    return action.go;
  }
  return view;
}

/** Follows the guide until it says to ask the person to check. */
function finish(world: World, view: View) {
  const steps: string[] = [];
  while (steps.length < 70) {
    const step = nextStep(world, view);
    steps.push(step.say);
    if ("check" in step.do) return steps;
    view = follow(world, view, step.do);
  }
  throw new Error(`Never finished: ${world.job}, ${world.fault}\n${steps.slice(-8).join("\n")}`);
}

/** Does something at random, as someone ignoring the guide might. */
function meddle(world: World, view: View) {
  const pick = <T,>(from: T[]) => from[Math.floor(Math.random() * from.length)];
  const thing = pick(Object.keys(world.things));
  const { ends, where } = world.things[thing];
  const end = Math.floor(Math.random() * ends.length);
  const here = where === "bag" || where === "faulty" ? view : where;
  if (where !== here) hands.move(world, thing, here);
  const sockets = Object.keys(world.sockets).filter((id) => world.sockets[id].view === here && hands.fits(world, thing, end, id));
  if (ends[end].at) hands.pullOut(world, thing, end);
  else if (sockets.length) hands.connect(world, thing, end, pick(sockets));
  if (Math.random() < 0.1) for (const id of ["strip", "case"]) if (world.devices[id]) hands.press(world, id);
}

describe("the guide in Hands on", () => {
  it.each(all)("fixes %s when the fault is %s, with nothing to pick you up on", (id, fault) => {
    const { job, world } = start(id, fault);
    const steps = finish(world, job.views[0].id);
    expect(job.works(world)).toBe(true);
    expect(hands.review(world)).toEqual([]);
    if (id !== "starter") expect(steps.length).toBeLessThan(26);
  });

  it.each(all)("still gets there after you've gone your own way: %s, %s", (id, fault) => {
    for (let round = 0; round < 60; round++) {
      const { job, world } = start(id, fault);
      for (let turn = 0; turn < round % 15; turn++) meddle(world, job.views[turn % job.views.length].id);
      finish(world, job.views[0].id);
      expect(job.works(world)).toBe(true);
    }
  });
});
