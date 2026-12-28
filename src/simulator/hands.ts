// Hands on: jobs you walk over to and fix by moving cables and parts.
// Nothing here is scripted. Power, picture and network follow the cables
// from socket to socket, so swapping two cables really does move a fault,
// which is how you find it.

export type Plug = "mains" | "power" | "hdmi" | "displayport" | "usbc" | "usb" | "network" | "memory";
export type View = "desk" | "cupboard" | "inside";
type Place = View | "bag" | "faulty";

export type Socket = {
  type: Plug;
  /** The device it's part of. */
  on: string;
  view: View;
  x: number;
  y: number;
  label: string;
  /** Cables leave upwards instead of down. */
  up?: boolean;
  dead?: boolean;
  /** For a wall socket: the port it's wired to in the cupboard, or whether it's simply live. */
  wiredTo?: string;
  live?: boolean;
  /** For a port in the cupboard: someone else's desk is on the other end. */
  person?: string;
};

export type End = { type: Plug; at: string | null; x: number; y: number; /** Not pushed all the way in. */ half?: boolean };

/** Anything you can pick up. A cable has two ends. Memory and a keyboard have one. */
export type Thing = { name: string; ends: End[]; where: Place; colour: string; broken?: boolean; mark?: string };

export type Device = {
  name: string;
  kind: "laptop" | "screen" | "dock" | "strip" | "tower" | "wall" | "panel" | "switch" | "case";
  view: View;
  x: number;
  y: number;
  w: number;
  h: number;
  broken?: boolean;
  on?: boolean;
  /** You could swap it for the spare you brought. */
  spare?: boolean;
  swapped?: boolean;
};

export type World = {
  job: string;
  fault: string;
  devices: Record<string, Device>;
  sockets: Record<string, Socket>;
  things: Record<string, Thing>;
  /** You've touched bare metal, so static from your hands can't hurt anything. */
  earthed: boolean;
  /** What you've looked at closely, and where you've been. */
  seen: string[];
  /** Cables you've had on the tester. */
  tested: string[];
  /** Bad cables you’ve plugged in at both ends, and each way the memory has been tried with what it did. */
  tried: string[];
  /** Things worth talking about afterwards. */
  notes: string[];
  /** What just happened. */
  says: string;
};

/** Faults found and fixed so far, for each job. */
export type Found = Record<string, string[]>;

export const PLUG_NAMES: Record<Plug, string> = {
  mains: "Power outlet",
  power: "Power",
  hdmi: "HDMI",
  displayport: "DisplayPort",
  usbc: "USB-C",
  usb: "USB",
  network: "Network",
  memory: "Memory slot",
};

/* ---------- following cables ---------- */

export function plugIn(world: World, socket: string): { thing: string; end: number } | null {
  for (const [thing, { ends }] of Object.entries(world.things)) {
    const end = ends.findIndex(({ at }) => at === socket);
    if (end >= 0) return { thing, end };
  }
  return null;
}

/** The socket at the other end of a good cable that's pushed in at both ends. */
export function across(world: World, socket: string): string | null {
  const plug = plugIn(world, socket);
  if (!plug) return null;
  const { ends, broken } = world.things[plug.thing];
  return broken || ends.length < 2 || ends.some(({ half }) => half) ? null : ends[1 - plug.end].at;
}

const deviceAt = (world: World, socket: string | null) => (socket ? world.devices[world.sockets[socket].on] : null);
export const socketsOn = (world: World, device: string, type?: Plug) =>
  Object.keys(world.sockets).filter((id) => world.sockets[id].on === device && (!type || world.sockets[id].type === type));

const hasPower = (world: World, device: string) => {
  const outlet = socketsOn(world, device, "power").map((id) => across(world, id)).find(Boolean) ?? null;
  return deviceAt(world, outlet)?.on === true;
};

/** From a port in the cupboard to the network switch. */
export const reachesSwitch = (world: World, port: string) => {
  const end = across(world, port);
  return deviceAt(world, end)?.kind === "switch" && !world.sockets[end!].dead;
};

function onNetwork(world: World, device: string): boolean {
  return socketsOn(world, device, "network").some((id) => {
    const wall = across(world, id);
    if (deviceAt(world, wall)?.kind !== "wall") return false;
    const { wiredTo, live } = world.sockets[wall!];
    return wiredTo ? reachesSwitch(world, wiredTo) : Boolean(live);
  });
}

/** The light beside a port on the network switch. */
export function portLit(world: World, port: string): boolean {
  if (world.sockets[port].dead) return false;
  const panel = across(world, port);
  if (deviceAt(world, panel)?.kind !== "panel") return false;
  if (world.sockets[panel!].person) return true;
  const wall = Object.keys(world.sockets).find((id) => world.sockets[id].wiredTo === panel);
  return Boolean(wall && deviceAt(world, across(world, wall)));
}

export type Look = "off" | "no signal" | "picture" | "no network" | "beeping" | "half" | "ready";

/** How something looks right now. */
export function lookOf(world: World, id: string): Look {
  const device = world.devices[id];
  switch (device.kind) {
    case "laptop":
      return "picture";
    case "dock":
      if (!hasPower(world, id)) return "off";
      return socketsOn(world, id, "usbc").some((port) => deviceAt(world, across(world, port))?.kind === "laptop") ? "ready" : "no signal";
    case "screen": {
      if (!hasPower(world, id)) return "off";
      if (device.broken) return "no signal";
      const shows = [...socketsOn(world, id, "hdmi"), ...socketsOn(world, id, "displayport")].some((input) => {
        const source = across(world, input);
        const from = source && world.sockets[source].on;
        return from && !world.sockets[source].dead && world.devices[from].kind === "dock" && lookOf(world, from) === "ready";
      });
      return shows ? "picture" : "no signal";
    }
    case "tower":
      return onNetwork(world, id) ? "ready" : "no network";
    case "case": {
      if (!hasPower(world, id) || !device.on) return "off";
      const sticks = Object.values(world.things).filter(({ ends }) => ends[0].type === "memory" && ends[0].at);
      const bad = sticks.some(({ broken, ends: [end] }) => broken || end.half || world.sockets[end.at!].dead);
      return bad || !sticks.length ? "beeping" : sticks.length > 1 ? "ready" : "half";
    }
    case "strip":
      return device.on ? "ready" : "off";
    default:
      return "ready";
  }
}

export const isOnline = onNetwork;

/** What you'd notice if you looked closely. */
export function describe(world: World, id: string): string {
  const device = world.devices[id];
  const look = lookOf(world, id);
  const { name } = device;
  switch (device.kind) {
    case "screen":
      return {
        off: `${name} is completely dark. Even its power light is off.`,
        "no signal": `${name} has power, but it says ‘No signal’.`,
        picture: `${name} is showing a picture.`,
      }[look as "off"];
    case "dock":
      return {
        off: "The dock’s power light is off.",
        "no signal": "The dock has power, but it isn’t talking to the laptop.",
        ready: `The dock has power and is connected to the laptop.${socketsOn(world, id, "network").length ? (onNetwork(world, id) ? " Its network light is green." : " Its network light is off.") : ""}`,
      }[look as "off"];
    case "tower":
      return look === "ready" ? "The light beside the network socket is green. It’s online." : "The light beside the network socket is off. The screen says ‘No network’.";
    case "case":
      return {
        off: hasPower(world, id) ? "The computer is off." : "The computer is off, and has no power.",
        beeping: "Three long beeps, again and again. The screen stays black.",
        half: "It starts, but says it has 8 GB of memory. It should have 16.",
        ready: "It starts, and says it has 16 GB of memory.",
      }[look as "off"];
    case "laptop":
      return "The laptop is on, and its own screen is fine.";
    case "strip":
      return device.on ? "The power strip is on." : "The switch on the power strip is off.";
    case "wall":
      return `Network sockets in the wall, marked ${socketsOn(world, id).map((socket) => world.sockets[socket].label).join(" and ")}.`;
    case "panel":
      return "The patch panel. Each port is the other end of a socket in a wall, with the same number.";
    case "switch":
      return "The network switch joins everyone together. A green light means something is working on the other end.";
  }
}

/* ---------- moving things ---------- */

const note = (world: World, text: string) => {
  if (!world.notes.includes(text)) world.notes.push(text);
};

export const isFree = (world: World, socket: string) => !plugIn(world, socket);
export const fits = (world: World, thing: string, end: number, socket: string) =>
  world.things[thing].ends[end].type === world.sockets[socket].type && isFree(world, socket);

/** Memory is the one thing you can hurt, so it has rules. Returns what's stopping you. */
function notSafe(world: World, thing: string): string | null {
  if (world.things[thing].ends[0].type !== "memory") return null;
  const box = Object.keys(world.devices).find((id) => world.devices[id].kind === "case")!;
  if (socketsOn(world, box, "power").some((id) => plugIn(world, id))) {
    note(world, "You reached inside while the power lead was still in. Take it out first, every time.");
    return "Stop. The power lead is still in the back. Take it out before you touch anything inside.";
  }
  if (!world.earthed) return "Touch the bare metal of the case first. A tiny spark from your fingers, too small to feel, can kill memory.";
  return null;
}

/** Everyone whose desk is working, going by the cupboard. */
const othersOnline = (world: World) =>
  Object.keys(world.sockets).filter((id) => world.sockets[id].person && reachesSwitch(world, id)).map((id) => world.sockets[id].person!);

/** Which stick is in which slot, such as "a@slot-1 b@slot-2". */
export const memoryIn = (world: World) =>
  Object.entries(world.things)
    .filter(([, { ends }]) => ends[0].type === "memory" && ends[0].at)
    .map(([id, { ends }]) => `${id}@${ends[0].at}`)
    .sort()
    .join(" ");

export function see(world: World, what: string) {
  if (!world.seen.includes(what)) world.seen.push(what);
}

/** Makes a change, then says what's different because of it. */
function change(world: World, did: string, action: () => void) {
  const looks = () => Object.fromEntries(Object.keys(world.devices).map((id) => [id, describe(world, id)]));
  const before = looks();
  const online = othersOnline(world);
  action();
  const after = looks();
  for (const [id, { ends, broken }] of Object.entries(world.things)) {
    if (broken && ends.length > 1 && ends.every(({ at }) => at)) world.tried.push(id);
  }
  const box = Object.keys(world.devices).find((id) => world.devices[id].kind === "case");
  if (box && lookOf(world, box) !== "off") world.tried.push(`${memoryIn(world)}=${lookOf(world, box)}`);
  const cut = online.filter((person) => !othersOnline(world).includes(person));
  for (const person of cut) note(world, `You cut ${person} off for a moment. Check the number twice before you pull a cable in the cupboard.`);
  const seen = cut.length
    ? [`${cut[0]} just lost the network, in the middle of a call. Put that one back.`]
    : Object.keys(after).filter((id) => after[id] !== before[id] && world.devices[id].kind !== "strip").map((id) => after[id]);
  world.says = [did, ...(seen.length ? seen : ["Nothing else changed."])].join(" ");
}

export function connect(world: World, thing: string, end: number, socket: string) {
  if (!fits(world, thing, end, socket)) return void (world.says = "That doesn’t fit there.");
  const stop = notSafe(world, thing);
  if (stop) return void (world.says = stop);
  const { x, y, view, label } = world.sockets[socket];
  change(world, `${world.things[thing].name} is in ${label}.`, () => {
    world.things[thing].where = view;
    world.things[thing].ends[end] = { type: world.sockets[socket].type, at: socket, x, y };
  });
}

/** Lets go of a plug that isn't over a socket it can use. */
export function dropAt(world: World, thing: string, end: number, x: number, y: number) {
  const { where, ends } = world.things[thing];
  const over = Object.values(world.sockets).find((socket) => socket.view === where && Math.hypot(socket.x - x, socket.y - y) < 30);
  const from = ends[end].at;
  if (over && over !== world.sockets[from ?? ""]) {
    world.says = over.type === ends[end].type ? "There’s already a plug in there. Take that one out first." : "That doesn’t fit there. The sockets it fits are lit up.";
    return;
  }
  pullOut(world, thing, end, x, y);
}

/** Pulls one end out and leaves it hanging where you let go. */
export function pullOut(world: World, thing: string, end: number, x?: number, y?: number) {
  const plug = world.things[thing].ends[end];
  if (!plug.at) {
    if (x !== undefined && y !== undefined) Object.assign(plug, { x, y });
    return;
  }
  const stop = notSafe(world, thing);
  if (stop) return void (world.says = stop);
  const { label, up } = world.sockets[plug.at];
  change(world, `Out of ${label}.`, () => {
    world.things[thing].ends[end] = { type: plug.type, at: null, x: x ?? plug.x + 26, y: y ?? plug.y + (up ? -70 : 70) };
  });
}

export function pushIn(world: World, thing: string, end: number) {
  const plug = world.things[thing].ends[end];
  const stop = notSafe(world, thing);
  if (stop) return void (world.says = stop);
  if (!plug.half) return void (world.says = "It’s already all the way in.");
  world.tried.push("pushed");
  change(world, "Click. It wasn’t all the way in.", () => void delete plug.half);
}

/** Takes something out of the bag, or puts it away. */
export function move(world: World, thing: string, where: Place) {
  const item = world.things[thing];
  if (item.ends.some(({ at }) => at)) return void (world.says = "Unplug it first.");
  const outAlready = Object.values(world.things).filter((other) => other.where === where && other.ends.every(({ at }) => !at)).length;
  item.where = where;
  if (where === "bag" || where === "faulty") {
    world.says = `${item.name} is ${where === "bag" ? "in your bag" : "with the faulty parts"}.`;
    return;
  }
  item.ends.forEach((end, index) => {
    end.x = 300 + ((outAlready * 130) % 560) + index * 80;
    end.y = where === "cupboard" ? 545 : 568;
  });
  world.says = `${item.name} is out.`;
}

export function press(world: World, id: string) {
  const device = world.devices[id];
  if (device.kind === "case" && !hasPower(world, id)) return void (world.says = "You press it and nothing happens. There’s no power lead in it.");
  change(world, device.on ? "Off." : "On.", () => void (device.on = !device.on));
}

export function swap(world: World, id: string) {
  const device = world.devices[id];
  if (!device.broken) note(world, `${device.name} was fine, so you swapped it for nothing. Try the cheap, quick things first: cables, then sockets.`);
  change(world, `${device.name} is now the spare one.`, () => Object.assign(device, { broken: false, spare: false, swapped: true }));
}

export function touchMetal(world: World) {
  world.earthed = true;
  world.says = "You hold the bare metal for a second. Any static has gone.";
}

/** A cable tester checks all eight wires. It needs both ends. */
export function test(world: World, thing: string): boolean | null {
  const item = world.things[thing];
  if (item.ends.some(({ at }) => at)) {
    world.says = "The tester needs both ends of the cable. Unplug them first.";
    return null;
  }
  world.tested.push(thing);
  world.says = item.broken
    ? "The tester’s lights go 1, 2, 4, 5, 6, 7, 8. Number 3 never lights. A wire inside is broken."
    : "The tester’s lights go 1 to 8 in order. This cable is good.";
  return !item.broken;
}

/* ---------- finishing ---------- */

/** Everyone else in the cupboard still has to be connected. */
export const othersFine = (world: World) =>
  Object.keys(world.sockets).every((id) => !world.sockets[id].person || reachesSwitch(world, id));

/** What to say about how it was done, once it works. */
export function review(world: World): string[] {
  const left = Object.values(world.things).filter(({ broken, where }) => broken && where !== "faulty");
  const wrongly = Object.values(world.things).filter(({ broken, where }) => !broken && where === "faulty");
  return [
    ...world.notes,
    ...left.map(({ name, where }) =>
      where === "bag"
        ? `The bad one, ${name}, is in your bag. Put faulty parts to one side, or they’ll catch the next person.`
        : `The bad one, ${name}, is still lying there. Take it away, or someone will use it again.`,
    ),
    ...wrongly.map(({ name }) => `${name} is with the faulty parts, but there was nothing wrong with it.`),
  ];
}
