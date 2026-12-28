import {
  across,
  isOnline,
  lookOf,
  memoryIn,
  othersFine,
  plugIn,
  portLit,
  reachesSwitch,
  socketsOn,
  type View,
  type World,
} from "./hands";

// Works out the next thing to do in a hands-on job from how things are
// right now, so it still makes sense after you've gone your own way. It
// follows the order a technician would: look, try the cheapest part,
// change one thing at a time. It never says what's wrong before you've
// seen it for yourself.

export type Do =
  | { look: string }
  | { go: View }
  | { take: string }
  | { plug: string; end: number; into: string }
  | { unplug: string; end: number }
  | { push: string; end: number }
  | { test: string }
  | { press: string }
  | { touch: string }
  | { swap: string }
  | { faulty: string }
  | { check: true };

export type Step = { say: string; do: Do };

const say = (text: string, action: Do): Step => ({ say: text, do: action });
const nameOf = (world: World, thing: string) => {
  const name = world.things[thing].name.replace(/^(The|Another) /, (word) => (word === "The " ? "the " : "the other "));
  const plain = /^(the |[A-Z]{2}|Screen |DisplayPort)/.test(name) ? name : name[0].toLowerCase() + name.slice(1);
  return /^the |’s | [A-Z\d]$/.test(plain) ? plain : `the ${plain}`;
};
const labelOf = (world: World, socket: string) => {
  const { label, on } = world.sockets[socket];
  const { kind } = world.devices[on];
  return kind === "wall" ? `wall socket ${label}` : kind === "panel" ? `${label} in the top row` : label;
};
const stored = (world: World, thing: string) => ["bag", "faulty"].includes(world.things[thing].where);

/** The step that gets one plug into one socket, or null when it's there. */
function plug(world: World, thing: string, end: number, into: string, why = ""): Step | null {
  if (world.things[thing].ends[end].at === into) return null;
  const inTheWay = plugIn(world, into);
  if (inTheWay) {
    return say(`${why}Drag ${nameOf(world, inTheWay.thing)} out of ${labelOf(world, into)}.`, { unplug: inTheWay.thing, end: inTheWay.end });
  }
  if (stored(world, thing)) {
    return say(`${why}Click ‘${world.things[thing].name}’ under the picture to take it out.`, { take: thing });
  }
  return say(`${why}Drag ${nameOf(world, thing)} into ${labelOf(world, into)}.`, { plug: thing, end, into });
}

/** Joins two sockets with a cable, whichever way round it already is. */
function join(world: World, thing: string, from: string, to: string, why = "", then = ""): Step | null {
  const { ends } = world.things[thing];
  const swapped = ends[0].type !== world.sockets[from].type || ends[0].at === to || ends[1].at === from;
  const [first, second] = swapped ? [1, 0] : [0, 1];
  const start = plug(world, thing, first, from, why);
  if (start) return start;
  const next = plug(world, thing, second, to);
  if (next && "plug" in next.do) next.say = `${then}Drag the other end of ${nameOf(world, thing)} into ${labelOf(world, to)}.`;
  return next;
}

function takeOut(world: World, thing: string, why = ""): Step | null {
  const end = world.things[thing].ends.findIndex(({ at }) => at);
  if (end < 0) return null;
  const { at } = world.things[thing].ends[end];
  const both = world.things[thing].ends.every((other) => other.at);
  const what = both || world.things[thing].ends.length < 2 ? `${why}Drag ${nameOf(world, thing)}` : "Drag its other end";
  return say(`${what} out of ${labelOf(world, at!)}, and let go anywhere.`, { unplug: thing, end });
}

const setAside = (world: World, thing: string, why = ""): Step | null =>
  world.things[thing].where === "faulty"
    ? null
    : (takeOut(world, thing, why) ??
      say(`${why}Click ${nameOf(world, thing)}, then ‘Put it with the faulty parts’, so nobody uses it again.`, { faulty: thing }));

const pushIn = (world: World, thing: string, end: number, why: string) =>
  say(`${why}Click ${nameOf(world, thing)}, then ‘Push it in firmly’.`, { push: thing, end });

const CHECK = (who: string) => say(who, { check: true });

/* ---------- one for each job ---------- */

function screenGuide(world: World): Step {
  if (!world.seen.includes("screen2")) {
    return say("Look before you touch. Click screen 2, the one on the right that isn’t working.", { look: "screen2" });
  }
  if (!world.devices.strip.on) return say("The power strip is off. Click it, then ‘Switch it on’.", { press: "strip" });
  // Put back anything that was working before.
  const back =
    join(world, "power3", "outlet-2", "dock-power", "The dock needs power. ") ??
    join(world, "usbc", "laptop-usbc", "dock-usbc", "The dock needs the laptop. ") ??
    join(world, "power1", "outlet-1", "screen1-power", "Screen 1 needs its power back. ") ??
    (lookOf(world, "screen1") === "picture" ? null : join(world, "hdmi1", "screen1-video", "dock-hdmi1", "Screen 1 needs its cable back. "));
  if (back) return back;

  if (lookOf(world, "screen2") === "off") {
    const lead = world.things.power2;
    const loose = lead.ends.findIndex(({ half }) => half);
    if (loose >= 0) return pushIn(world, "power2", loose, "Completely dark, with no power light, so it’s about power. One plug isn’t all the way in. ");
    return join(world, "power2", "outlet-3", "screen2-power", "Screen 2 has no power. ")!;
  }
  if (lookOf(world, "screen2") === "picture") {
    const bad = world.things.hdmi2.broken && setAside(world, "hdmi2", "It works, so the old cable was to blame. ");
    return bad || CHECK("Both screens work. Press ‘Ask Mina to check’.");
  }

  const dockEnd = across(world, "screen2-video");
  if (plugIn(world, "screen2-video")?.thing === "spare" && dockEnd) {
    if (dockEnd !== "dock-hdmi3") {
      const end = world.things.spare.ends.findIndex(({ at }) => at === dockEnd);
      return plug(world, "spare", end, "dock-hdmi3", "Still no signal with a good cable, so it isn’t the cable. Next, try another socket. ")!;
    }
    return say("Good cable, new socket, still no signal. Only the screen is left. Click screen 2, then ‘Swap it for the spare screen’.", { swap: "screen2" });
  }
  return (
    takeOut(world, "hdmi2", "It has power but no picture, so start with the cheapest part, the purple cable marked B. ") ??
    join(world, "spare", "screen2-video", "dock-hdmi2", "Now try a cable you know is good. ")!
  );
}

function networkGuide(world: World): Step {
  const { desk, "lead-14": lead } = world.things;
  if (!world.seen.includes("tower")) {
    return say("Start at the desk. Click Hollis’s computer, the tall box, to look at its network light.", { look: "tower" });
  }
  if (!othersFine(world)) {
    const cut = Object.keys(world.sockets).find((id) => world.sockets[id].person && !reachesSwitch(world, id))!;
    const port = cut.replace("panel-", "");
    const home = `switch-${Number(port) - 10}`;
    const step = join(world, `lead-${port}`, cut, home, `You cut ${world.sockets[cut].person} off. `);
    if (step) return step;
  }
  if (isOnline(world, "tower")) {
    const bad = desk.broken && setAside(world, "desk", "It works, so the old cable was to blame. ");
    return bad || CHECK("The light is green. Press ‘Ask Hollis to check’.");
  }
  if (desk.broken && world.tested.includes("desk")) {
    return setAside(world, "desk", "The tester found a broken wire. ") ?? join(world, "spare", "tower-net", "wall-14", "Use the good cable instead. ")!;
  }

  const wall = desk.ends.map(({ at }) => at).find((at) => at?.startsWith("wall")) ?? null;
  if (!world.seen.includes("cupboard")) {
    return wall
      ? say(`The light is off. Its cable goes into ${labelOf(world, wall)}. Remember that number, then click ‘Network cupboard’ above the picture.`, { go: "cupboard" })
      : join(world, "desk", "tower-net", "wall-14", "The computer needs its cable back. ")!;
  }
  if (wall === "wall-17") {
    const end = desk.ends.findIndex(({ at }) => at === "wall-17");
    return plug(world, "desk", end, "wall-14", "In the cupboard, nothing is plugged into 2-17, so that wall socket goes nowhere. 2-14 is connected. ")!;
  }
  const panelEnd = lead.ends.findIndex(({ at }) => at === "panel-14");
  if (panelEnd < 0) {
    const free = lead.ends.findIndex(({ at }) => !at);
    return plug(world, "lead-14", Math.max(free, 0), "panel-14", "The top row matches the numbers on the walls, and 2-14 has nothing in it. ")!;
  }
  const port = lead.ends[1 - panelEnd].at;
  if (!port?.startsWith("switch")) return plug(world, "lead-14", 1 - panelEnd, "switch-4", "The other end needs to be in the switch. ")!;
  const triedAnother = port === "switch-7" || port === "switch-8";
  if (!portLit(world, port) && !triedAnother) {
    const fixCable = desk.ends.some(({ at }) => !at) && join(world, "desk", "tower-net", "wall-14", "Plug the desk cable back in first. ");
    return fixCable || plug(world, "lead-14", 1 - panelEnd, "switch-7", `The lead for 2-14 is in, but the light under port ${port.slice(-1)} is off. Try a port nobody is using. `)!;
  }
  // The cupboard is right, so what's left is the cable at the desk.
  if (!world.tested.includes("desk")) {
    return (
      takeOut(world, "desk", "Still dark in another port, so the cupboard is fine. That leaves the cable at the desk. ") ??
      say("Click the desk cable, then ‘Use the cable tester’.", { test: "desk" })
    );
  }
  return join(world, "desk", "tower-net", "wall-14", "That cable is good, so plug it back in. ")!;
}

/** The step that gets the memory how you want it, safely, and starts the computer. */
function memory(world: World, want: Record<string, string>, why: string): Step {
  const box = world.devices.case;
  const powered = plugIn(world, "case-power");
  const right = memoryIn(world) === Object.entries(want).map(([stick, slot]) => `${stick}@${slot}`).sort().join(" ");
  const half = Object.keys(want).find((id) => world.things[id].ends[0].half);
  if (right && !half) {
    if (!world.devices.strip.on) return say("The power strip is off. Click it, then ‘Switch it on’.", { press: "strip" });
    const power = join(world, "power", "outlet-1", "case-power", "Now see what it does. ", "Now see what it does. ");
    if (power) return power;
    if (!box.on) return say("Click the computer, then ‘Press the power button’.", { press: "case" });
  }
  if (powered) {
    return say(`${why}Before you touch anything inside, drag the power lead out of the computer’s power socket.`, { unplug: powered.thing, end: powered.end });
  }
  if (!world.earthed) {
    return say("Static from your hands can kill memory. Click the computer, then ‘Touch the bare metal’.", { touch: "case" });
  }
  if (half) return pushIn(world, half, 0, "Look at the sticks. One is sitting crooked. ");
  for (const id of ["a", "b", "spare"]) {
    const { at } = world.things[id].ends[0];
    if (at && want[id] !== at) return takeOut(world, id, why)!;
  }
  for (const [id, slot] of Object.entries(want)) {
    const step = plug(world, id, 0, slot, why);
    if (step) return step;
  }
  return say("Click the computer to look at it.", { look: "case" });
}

function memoryGuide(world: World): Step {
  if (!world.seen.includes("case")) {
    return say("Click the computer, the big grey case, and listen to it.", { look: "case" });
  }
  const { a, b } = world.things;
  const did = (result: string) => world.tried.includes(result);
  const aBad = did("a@slot-1=beeping");
  const bBad = did("a@slot-1 b@slot-3=beeping");
  if (lookOf(world, "case") === "ready") {
    const bad = a.broken ? "a" : b.broken ? "b" : null;
    return (bad && setAside(world, bad, "It works, so the stick you took out was to blame. ")) || CHECK("It starts with 16 GB. Press ‘Ask Ivo to check’.");
  }
  if (a.ends[0].half || b.ends[0].half) {
    return memory(world, { a: "slot-1", b: "slot-2" }, "Three long beeps means a problem with the memory, the tall green sticks. ");
  }
  if (did("pushed") && a.ends[0].at && b.ends[0].at && !world.tried.some((result) => result.startsWith(`${memoryIn(world)}=`))) {
    return memory(world, { a: a.ends[0].at, b: b.ends[0].at }, "");
  }
  if (aBad) return memory(world, { spare: "slot-1", b: "slot-2" }, "It beeps with only stick A in, so A looks bad. Use the spare instead. ");
  if (bBad) return memory(world, { a: "slot-1", spare: "slot-3" }, "A works on its own, and it beeps again with B in, so B looks bad. Use the spare instead. ");
  if (did("a@slot-1=half")) return memory(world, { a: "slot-1", b: "slot-3" }, "Stick A works. Now try B in a different slot. ");
  return memory(world, { a: "slot-1" }, "Three long beeps means a problem with the memory. Try one stick on its own to find which. ");
}

function starterGuide(world: World): Step {
  const leads = ["power1", "power2", "power3"];
  const outlet = () => socketsOn(world, "strip").find((id) => !plugIn(world, id))!;
  for (const [inlet, name] of [["dock-power", "the dock"], ["screen1-power", "screen 1"], ["screen2-power", "screen 2"]]) {
    const why = `Power comes first. Next is ${name}. `;
    const there = plugIn(world, inlet);
    if (there) {
      if (world.things[there.thing].ends[0].at) continue;
      return plug(world, there.thing, 0, outlet(), why)!;
    }
    const free = leads.filter((id) => !world.things[id].ends[1].at);
    const lead = free.find((id) => world.things[id].ends[0].at) ?? free.find((id) => !stored(world, id)) ?? free[0];
    return plug(world, lead, 1, inlet, why)!;
  }
  if (!world.devices.strip.on) {
    return say("Everything is plugged in, but nothing is on. Click the power strip, then ‘Switch it on’.", { press: "strip" });
  }

  /** Uses whichever cable of this kind works. One of them might not. */
  const cable = (kinds: string[], from: string, to: string, works: boolean, why: string, dud: string): Step | null => {
    if (works) return null;
    const both = kinds.find((id) => world.things[id].ends.every(({ at }) => at));
    if (both) return kinds.length > 1 ? setAside(world, both, dud) : takeOut(world, both, dud);
    // One you've just found out about, on its way to the faulty parts.
    const lying = kinds.find((id) => world.tried.includes(id) && world.things[id].where !== "faulty");
    if (lying) return setAside(world, lying);
    const unused = kinds.filter((id) => world.things[id].where !== "faulty");
    const next = unused.find((id) => world.things[id].ends.some(({ at }) => at)) ?? unused.find((id) => !stored(world, id)) ?? unused[0];
    return join(world, next ?? kinds.find((id) => !world.things[id].broken)!, from, to, why);
  };
  const usb = () => socketsOn(world, "dock", "usb").find((id) => !plugIn(world, id))!;
  const dock = lookOf(world, "dock") === "ready";
  return (
    cable(["usbc1", "usbc2"], "laptop-usbc", "dock-usbc", dock, "The laptop needs one cable, to the dock. ", "Both ends are in, but the dock can’t see the laptop. This cable is a dud. ") ??
    cable(["hdmi1", "hdmi2"], "screen1-video", "dock-hdmi1", lookOf(world, "screen1") === "picture", "Screen 1 needs a picture. ", "Both ends are in, but there’s no picture. This cable is a dud. ") ??
    cable(["dp"], "screen2-video", "dock-displayport", lookOf(world, "screen2") === "picture", "Screen 2 has a different socket, DisplayPort. ", "") ??
    cable(["net1", "net2"], "dock-network", "wall-20", isOnline(world, "dock"), "Next is the network. ", "Both ends are in, but the network light on the dock is off. This cable is a dud. ") ??
    (world.things.keyboard.ends[0].at ? null : plug(world, "keyboard", 0, usb(), "Nearly there. ")) ??
    (world.things.mouse.ends[0].at ? null : plug(world, "mouse", 0, usb(), "Last one. ")) ??
    CHECK("Every screen and light is on. Press ‘I think it’s ready’.")
  );
}

const GUIDES: Record<string, (world: World) => Step> = {
  screen: screenGuide,
  network: networkGuide,
  beeps: memoryGuide,
  starter: starterGuide,
};

/** Where you have to be standing to do it. Null when it doesn't matter. */
function placeOf(world: World, action: Do): View | null {
  if ("look" in action) return world.devices[action.look].view;
  if ("plug" in action) return world.sockets[action.into].view;
  const thing = "unplug" in action ? action.unplug : "push" in action ? action.push : "test" in action ? action.test : "faulty" in action ? action.faulty : null;
  if (thing) return world.things[thing].where as View;
  return "take" in action && action.take === "spare" && world.job === "network" ? "desk" : null;
}

const PLACES: Record<View, string> = { desk: "Hollis’s desk", cupboard: "Network cupboard", inside: "" };

export function nextStep(world: World, view: View): Step {
  const step = GUIDES[world.job](world);
  const place = placeOf(world, step.do);
  if (!place || place === view) return step;
  // Keep the reason, and swap the instruction for how to get there.
  const why = step.say.split(/(?=Drag |Click )/)[0];
  return say(`${why}Click ‘${PLACES[place]}’ above the picture.`, { go: place });
}
