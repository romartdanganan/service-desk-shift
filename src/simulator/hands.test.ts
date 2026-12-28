import { describe, expect, it } from "vitest";
import { HANDS_JOBS, questionFor, startJob } from "./data/hands-jobs";
import * as hands from "./hands";
import type { World } from "./hands";

const job = (id: string) => HANDS_JOBS.find((item) => item.id === id)!;
/** Starts a job with the fault you name. */
function start(id: string, fault: string): World {
  const others = job(id).faults.map((item) => item.id).filter((item) => item !== fault);
  const world = startJob(job(id), { [id]: others });
  expect(world.fault).toBe(fault);
  return world;
}
const works = (world: World) => job(world.job).works(world);

function open(world: World) {
  hands.pullOut(world, "power", 1);
  hands.touchMetal(world);
}
const close = (world: World) => hands.connect(world, "power", 1, "case-power");

describe("hands on", () => {
  const all = HANDS_JOBS.flatMap((item) => item.faults.map(({ id }) => [item.id, id] as const));

  it.each(all)("%s starts broken when the fault is %s, with everything in a real socket", (id, fault) => {
    const world = start(id, fault);
    expect(works(world)).toBe(false);
    const used = Object.values(world.things).flatMap(({ ends }) => ends.flatMap(({ at }) => at ?? []));
    expect(new Set(used).size).toBe(used.length);
    for (const at of used) expect(world.sockets).toHaveProperty(at);
    const { options, right } = questionFor(job(id), world);
    expect(options[right]).toBeTruthy();
  });

  it("finds a bad cable by swapping it: the fault moves with it", () => {
    const world = start("screen", "cable");
    hands.pullOut(world, "hdmi1", 1);
    hands.pullOut(world, "hdmi2", 1);
    hands.connect(world, "hdmi1", 1, "dock-hdmi2");
    hands.connect(world, "hdmi2", 1, "dock-hdmi1");
    expect(hands.lookOf(world, "screen2")).toBe("no signal");
    hands.pullOut(world, "hdmi1", 0);
    hands.pullOut(world, "hdmi2", 0);
    hands.connect(world, "hdmi1", 0, "screen2-video");
    hands.connect(world, "hdmi2", 0, "screen1-video");
    expect([hands.lookOf(world, "screen1"), hands.lookOf(world, "screen2")]).toEqual(["no signal", "picture"]);
    for (const end of [0, 1]) hands.pullOut(world, "hdmi2", end);
    hands.connect(world, "spare", 0, "screen1-video");
    hands.connect(world, "spare", 1, "dock-hdmi1");
    expect(works(world)).toBe(true);
    expect(hands.review(world).join()).toMatch(/still lying there/);
    hands.move(world, "hdmi2", "faulty");
    expect(hands.review(world)).toEqual([]);
  });

  it("fixes the other faults on that desk", () => {
    const loose = start("screen", "loose");
    expect(hands.lookOf(loose, "screen2")).toBe("off");
    hands.pushIn(loose, "power2", 1);
    expect(works(loose)).toBe(true);

    const dead = start("screen", "socket");
    hands.connect(dead, "hdmi2", 1, "dock-hdmi3");
    expect(works(dead)).toBe(true);

    const panel = start("screen", "panel");
    hands.connect(panel, "hdmi2", 1, "dock-hdmi3");
    expect(works(panel)).toBe(false);
    hands.swap(panel, "screen2");
    expect(works(panel)).toBe(true);
    expect(hands.review(panel)).toEqual([]);
  });

  it("gets the desk online without leaving anyone cut off", () => {
    const patch = start("network", "patch");
    hands.connect(patch, "lead-14", 0, "panel-14");
    expect(works(patch)).toBe(true);
    hands.pullOut(patch, "lead-11", 0);
    expect(patch.says).toMatch(/Riley just lost the network/);
    expect(works(patch)).toBe(false);

    const port = start("network", "port");
    expect(hands.portLit(port, "switch-4")).toBe(false);
    hands.connect(port, "lead-14", 1, "switch-7");
    expect(works(port)).toBe(true);
    expect(hands.portLit(port, "switch-7")).toBe(true);

    const wall = start("network", "wall");
    hands.connect(wall, "desk", 1, "wall-14");
    expect(works(wall)).toBe(true);

    const cable = start("network", "cable");
    expect(hands.test(cable, "desk")).toBeNull();
    hands.pullOut(cable, "desk", 0);
    hands.pullOut(cable, "desk", 1);
    expect(hands.test(cable, "desk")).toBe(false);
    hands.connect(cable, "spare", 0, "tower-net");
    hands.connect(cable, "spare", 1, "wall-14");
    expect(works(cable)).toBe(true);
  });

  it("won't let you touch memory with the power in, or before you touch metal", () => {
    const world = start("beeps", "loose");
    hands.pushIn(world, "b", 0);
    expect(world.says).toMatch(/power lead is still in/);
    hands.pullOut(world, "power", 1);
    hands.pushIn(world, "b", 0);
    expect(world.says).toMatch(/bare metal/);
    hands.touchMetal(world);
    hands.pushIn(world, "b", 0);
    close(world);
    expect(works(world)).toBe(true);
  });

  it("finds a bad stick or slot by trying one at a time", () => {
    const slot = start("beeps", "slot");
    open(slot);
    hands.connect(slot, "b", 0, "slot-3");
    close(slot);
    expect(works(slot)).toBe(true);

    const stick = start("beeps", "stick");
    const bad = stick.things.a.broken ? "a" : "b";
    open(stick);
    hands.pullOut(stick, bad, 0);
    close(stick);
    expect(hands.lookOf(stick, "case")).toBe("half");
    open(stick);
    hands.connect(stick, "spare", 0, "slot-4");
    close(stick);
    expect(works(stick)).toBe(true);
  });

  it.each(job("starter").faults.map(({ id }) => id))("builds a new desk from the box, with a dud %s", (fault) => {
    const world = start("starter", fault);
    const good = (one: string, two: string) => (world.things[one].broken ? two : one);
    const join = (thing: string, from: string, to: string) => {
      hands.connect(world, thing, 0, from);
      hands.connect(world, thing, 1, to);
    };
    join("power1", "outlet-1", "dock-power");
    join("power2", "outlet-2", "screen1-power");
    join("power3", "outlet-3", "screen2-power");
    join(good("usbc1", "usbc2"), "laptop-usbc", "dock-usbc");
    join(good("hdmi1", "hdmi2"), "screen1-video", "dock-hdmi1");
    join("dp", "screen2-video", "dock-displayport");
    join(good("net1", "net2"), "dock-network", "wall-20");
    hands.connect(world, "keyboard", 0, "dock-usb1");
    hands.connect(world, "mouse", 0, "dock-usb2");
    expect(works(world)).toBe(false);
    hands.press(world, "strip");
    expect(works(world)).toBe(true);
  });

  it("only lets a plug into a free socket of its own kind", () => {
    const world = start("screen", "cable");
    expect(hands.fits(world, "spare", 0, "dock-usbc")).toBe(false);
    expect(hands.fits(world, "spare", 0, "dock-hdmi1")).toBe(false);
    expect(hands.fits(world, "spare", 0, "dock-hdmi3")).toBe(true);
  });
});
