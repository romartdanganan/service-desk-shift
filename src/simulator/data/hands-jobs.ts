import { isOnline, lookOf, othersFine, type Device, type End, type Found, type Plug, type Socket, type Thing, type View, type World } from "../hands";

// The jobs in Hands on. Each one is a place with devices, sockets and
// cables. What's wrong is picked when you start, so knowing the answer
// from last time doesn't help. Coordinates are for a 1000 by 600 drawing.

type Fault = { id: string; answer: string; because: string; breaks: (world: World) => void };

export type HandsJob = {
  id: string;
  person: string;
  title: string;
  says: string;
  goal: string;
  views: { id: View; name: string }[];
  faults: Fault[];
  hints: string[];
  tester?: boolean;
  works: (world: World) => boolean;
  notYet: string;
  thanks: string;
  /** Asked at the end instead of ‘what was wrong?’ */
  question?: { question: string; options: string[]; right: number; because: string };
  make: () => Pick<World, "devices" | "sockets" | "things">;
};

const COLOUR: Record<Plug, string> = {
  mains: "#4a4d52",
  power: "#4a4d52",
  hdmi: "#7a4fd0",
  displayport: "#0f8a6d",
  usbc: "#c2571a",
  usb: "#8a6d1f",
  network: "#1d6fd1",
  memory: "#1f7a4a",
};

const loose = (type: Plug): End => ({ type, at: null, x: 0, y: 0 });

/** A cable, plugged in at both ends unless it's in the bag. */
const cable = (name: string, from: [Plug, string?], to: [Plug, string?], extra: Partial<Thing> = {}): Thing => ({
  name,
  where: from[1] || to[1] ? "desk" : "bag",
  colour: COLOUR[to[0]],
  ends: [from, to].map(([type, at]) => ({ ...loose(type), at: at ?? null })),
  ...extra,
});
const powerLead = (name: string, outlet?: string, inlet?: string) => cable(name, ["mains", outlet], ["power", inlet]);

/** Puts every plug where its socket is. */
function settle(world: Pick<World, "devices" | "sockets" | "things">) {
  for (const thing of Object.values(world.things)) {
    for (const end of thing.ends) {
      if (end.at) Object.assign(end, { x: world.sockets[end.at].x, y: world.sockets[end.at].y });
    }
  }
  return world;
}

const socket = (on: string, view: View, type: Plug, x: number, y: number, label: string, extra: Partial<Socket> = {}): Socket => ({
  on, view, type, x, y, label, ...extra,
});

const laptop: Device = { name: "The laptop", kind: "laptop", view: "desk", x: 60, y: 210, w: 240, h: 185 };
const strip = (x: number, view: View = "desk", on = true): Device => ({ name: "The power strip", kind: "strip", view, x, y: 496, w: 340, h: 44, on });
const outlets = (x: number, view: View = "desk") =>
  Object.fromEntries([1, 2, 3, 4].map((at) => [`outlet-${at}`, socket("strip", view, "mains", x + 40 + (at - 1) * 64, 516, `outlet ${at}`, { up: true })]));

const screen = (name: string, x: number, spare = false): Device => ({ name, kind: "screen", view: "desk", x, y: 50, w: 230, h: 140, spare });
const screenSockets = (id: string, x: number, type: "hdmi" | "displayport", name: string) => ({
  [`${id}-video`]: socket(id, "desk", type, x + 72, 206, `${name}’s ${type === "hdmi" ? "HDMI" : "DisplayPort"} socket`),
  [`${id}-power`]: socket(id, "desk", "power", x + 162, 206, `${name}’s power socket`),
});

const NAMES: Record<string, string> = { usbc: "USB-C", hdmi: "HDMI", displayport: "DisplayPort", usb: "USB", network: "network", power: "power" };
function dockPorts(x: number, gap: number, types: Plug[]): Record<string, Socket> {
  const count: Partial<Record<Plug, number>> = {};
  return Object.fromEntries(
    types.map((type, index) => {
      const at = (count[type] = (count[type] ?? 0) + 1);
      const many = types.filter((other) => other === type).length > 1;
      return [`dock-${type}${many ? at : ""}`, socket("dock", "desk", type, x + index * gap, 368, `the dock’s ${NAMES[type]}${many ? ` ${at}` : ""} socket`)];
    }),
  );
}

export const HANDS_JOBS: HandsJob[] = [
  {
    id: "screen",
    person: "Mina",
    title: "The screen that stays black",
    says: "My second screen won’t come on. It worked yesterday. The cleaners were in last night, if that helps?",
    goal: "Get a picture on both screens.",
    views: [{ id: "desk", name: "Mina’s desk" }],
    hints: [
      "Look before you touch. Is screen 2’s power light on? ‘No signal’ and completely dark mean different things.",
      "Screen 1 works, so its cable and its dock socket are good. That gives you good parts to test with.",
      "Change one thing at a time. Swap the two HDMI cables. If the fault moves to screen 1, it’s in the cable.",
      "If it doesn’t move, try screen 2’s cable in another HDMI socket on the dock. If that’s no better, only the screen is left.",
    ],
    make: () =>
      settle({
        devices: {
          laptop: { ...laptop },
          screen1: screen("Screen 1", 370),
          screen2: screen("Screen 2", 660, true),
          dock: { name: "The dock", kind: "dock", view: "desk", x: 385, y: 330, w: 370, h: 62 },
          strip: strip(400),
        },
        sockets: {
          "laptop-usbc": socket("laptop", "desk", "usbc", 286, 385, "the laptop’s USB-C socket"),
          ...screenSockets("screen1", 370, "hdmi", "Screen 1"),
          ...screenSockets("screen2", 660, "hdmi", "Screen 2"),
          ...dockPorts(424, 73, ["usbc", "hdmi", "hdmi", "hdmi", "power"]),
          ...outlets(400),
        },
        things: {
          usbc: cable("USB-C cable", ["usbc", "laptop-usbc"], ["usbc", "dock-usbc"]),
          hdmi1: cable("HDMI cable A", ["hdmi", "screen1-video"], ["hdmi", "dock-hdmi1"], { mark: "A" }),
          hdmi2: cable("HDMI cable B", ["hdmi", "screen2-video"], ["hdmi", "dock-hdmi2"], { mark: "B" }),
          power1: powerLead("Screen 1’s power lead", "outlet-1", "screen1-power"),
          power2: powerLead("Screen 2’s power lead", "outlet-3", "screen2-power"),
          power3: powerLead("The dock’s power lead", "outlet-2", "dock-power"),
          spare: cable("Spare HDMI cable", ["hdmi"], ["hdmi"], { mark: "S" }),
        },
      }),
    faults: [
      { id: "cable", answer: "The HDMI cable", because: "A fault that follows the cable is in the cable. Cables fail far more often than screens, so test them first.", breaks: ({ things }) => void (things.hdmi2.broken = true) },
      { id: "loose", answer: "Its power lead wasn’t all the way in", because: "‘Completely dark’ is about power, and ‘No signal’ is about the picture. Someone vacuumed under the desk and nudged the lead.", breaks: ({ things }) => void (things.power2.ends[1].half = true) },
      { id: "socket", answer: "One socket on the dock", because: "The same cable and screen worked in another socket, so the socket is dead. Put a label on it, and log it for a new dock.", breaks: ({ sockets }) => void (sockets["dock-hdmi2"].dead = true) },
      { id: "panel", answer: "The screen itself", because: "Good cable, good socket, still no picture, so only the screen is left. You proved it before you replaced it.", breaks: ({ devices }) => void (devices.screen2.broken = true) },
    ],
    works: (world) => lookOf(world, "screen1") === "picture" && lookOf(world, "screen2") === "picture",
    notYet: "Not yet. I still don’t have both screens.",
    thanks: "Both screens! You didn’t even have to take my laptop away.",
  },
  {
    id: "network",
    person: "Hollis",
    title: "The desk with no network",
    says: "I moved to this desk today and there’s no internet at all. Everyone around me is fine.",
    goal: "Get Hollis’s computer online, and don’t cut anyone else off.",
    views: [
      { id: "desk", name: "Hollis’s desk" },
      { id: "cupboard", name: "Network cupboard" },
    ],
    tester: true,
    hints: [
      "Start at the desk. Which number is on the wall socket the cable goes into? That number is also in the cupboard.",
      "In the cupboard, find the same number on the patch panel. A lead should go from it to the switch below, and that port’s light should be green.",
      "If a switch port stays dark, try the lead in one of the empty ports, 7 or 8.",
      "If the cupboard looks right, suspect the cable at the desk. Unplug both ends and use the tester on it.",
    ],
    make: () => {
      const people: Record<number, string> = { 11: "Riley", 12: "Teo", 13: "Mina", 15: "Priya", 16: "Dara" };
      const ports = [11, 12, 13, 14, 15, 16, 17, 18];
      const x = (index: number) => 150 + index * 100;
      return settle({
        devices: {
          tower: { name: "Hollis’s computer", kind: "tower", view: "desk", x: 640, y: 175, w: 130, h: 220 },
          wall: { name: "The wall sockets", kind: "wall", view: "desk", x: 150, y: 462, w: 190, h: 78 },
          panel: { name: "The patch panel", kind: "panel", view: "cupboard", x: 90, y: 80, w: 820, h: 100 },
          switch: { name: "The network switch", kind: "switch", view: "cupboard", x: 90, y: 360, w: 820, h: 100 },
        },
        sockets: {
          "tower-net": socket("tower", "desk", "network", 700, 300, "the computer’s network socket"),
          "wall-14": socket("wall", "desk", "network", 200, 510, "2-14", { up: true, wiredTo: "panel-14" }),
          "wall-17": socket("wall", "desk", "network", 290, 510, "2-17", { up: true, wiredTo: "panel-17" }),
          ...Object.fromEntries(ports.map((port, index) => [`panel-${port}`, socket("panel", "cupboard", "network", x(index), 142, `2-${port}`, { person: people[port] })])),
          ...Object.fromEntries(ports.map((_, index) => [`switch-${index + 1}`, socket("switch", "cupboard", "network", x(index), 398, `port ${index + 1}`, { up: true })])),
        },
        things: {
          desk: cable("Desk cable", ["network", "tower-net"], ["network", "wall-14"]),
          ...Object.fromEntries(
            [11, 12, 13, 14, 15, 16].map((port, index) => [
              `lead-${port}`,
              cable(`The lead for 2-${port}`, ["network", `panel-${port}`], ["network", `switch-${index + 1}`], { where: "cupboard", colour: ["#1d6fd1", "#c2571a", "#0f8a6d"][index % 3] }),
            ]),
          ),
          spare: cable("Spare network cable", ["network"], ["network"], { mark: "S" }),
        },
      });
    },
    faults: [
      { id: "patch", answer: "Its lead in the cupboard was unplugged", because: "The wall socket’s wire ends at the patch panel. Until a lead joins it to the switch, that socket goes nowhere.", breaks: ({ things }) => void Object.assign(things["lead-14"].ends[0], { at: null, x: 478, y: 262 }) },
      { id: "cable", answer: "The cable at the desk", because: "Everything in the cupboard was right, so the fault was before the wall. The tester found a broken wire you’d never see.", breaks: ({ things }) => void (things.desk.broken = true) },
      { id: "port", answer: "A dead port on the switch", because: "The lead and the panel were fine, but port 4’s light stayed off whatever was in it. Label it, and tell the network team.", breaks: ({ sockets }) => void (sockets["switch-4"].dead = true) },
      { id: "wall", answer: "It was in the wrong wall socket", because: "2-17 was never joined to anything in the cupboard. The numbers on the wall are there to tell you.", breaks: ({ things, sockets }) => void Object.assign(things.desk.ends[1], { at: "wall-17", x: sockets["wall-17"].x }) },
    ],
    works: (world) => isOnline(world, "tower") && othersFine(world),
    notYet: "Still nothing here.",
    thanks: "I’m online! What’s in that cupboard, anyway?",
  },
  {
    id: "beeps",
    person: "Ivo",
    title: "The computer that only beeps",
    says: "I press the button and it just beeps at me. Three long ones. We moved it to the new desk this morning, and it went over a bump.",
    goal: "Get it starting with all 16 GB of memory.",
    views: [{ id: "inside", name: "Inside Ivo’s computer" }],
    hints: [
      "On this computer, three long beeps means memory. The memory sticks are the tall green boards in the slots.",
      "Before you touch anything inside: power lead out, then a hand on the bare metal of the case.",
      "It was moved this morning, so check both sticks are all the way in. Then put the power back and try it.",
      "Still beeping? Leave one stick in and start it. Then try the other one on its own, in the same slot. That tells you which is bad, or if it’s the slot.",
    ],
    make: () =>
      settle({
        devices: {
          case: { name: "Ivo’s computer", kind: "case", view: "inside", x: 60, y: 40, w: 560, h: 430, on: true },
          strip: strip(630, "inside"),
        },
        sockets: {
          ...Object.fromEntries([1, 2, 3, 4].map((at) => [`slot-${at}`, socket("case", "inside", "memory", 356 + at * 44, 175, `slot ${at}`)])),
          "case-power": socket("case", "inside", "power", 108, 420, "the computer’s power socket"),
          ...outlets(630, "inside"),
        },
        things: {
          power: { ...powerLead("The power lead", "outlet-1", "case-power"), where: "inside" },
          a: { name: "Memory stick A", ends: [{ ...loose("memory"), at: "slot-1" }], where: "inside", colour: COLOUR.memory, mark: "A" },
          b: { name: "Memory stick B", ends: [{ ...loose("memory"), at: "slot-2" }], where: "inside", colour: COLOUR.memory, mark: "B" },
          spare: { name: "Spare memory stick", ends: [loose("memory")], where: "bag", colour: COLOUR.memory, mark: "S" },
        },
      }),
    faults: [
      { id: "loose", answer: "A stick had worked loose", because: "The bump did it. Pushing parts back in fixes a surprising number of ‘dead’ computers, so always try it before you order anything.", breaks: ({ things }) => void (things.b.ends[0].half = true) },
      { id: "stick", answer: "One stick had failed", because: "Each stick on its own, in the same slot, shows which one is bad. Guessing would have meant buying two.", breaks: ({ things }) => void (things[Math.random() < 0.5 ? "a" : "b"].broken = true) },
      { id: "slot", answer: "One slot had failed", because: "Both sticks worked somewhere else, so the slot was to blame. It’s fine to use another slot, but write it down.", breaks: ({ sockets }) => void (sockets["slot-2"].dead = true) },
    ],
    works: (world) => lookOf(world, "case") === "ready",
    notYet: "It isn’t right yet, is it?",
    thanks: "No beeps! I’d already started writing out an order for a new one.",
  },
  {
    id: "starter",
    person: "Aroha",
    title: "A new starter’s empty desk",
    says: "Aroha starts tomorrow at nine. Here’s the desk, and here’s a box of everything that came with it. Good luck!",
    goal: "Get both screens, the keyboard, the mouse and the network working.",
    views: [{ id: "desk", name: "The new desk" }],
    hints: [
      "Start with power. Plug in the dock and both screens, then look at the switch on the power strip.",
      "The laptop needs just one cable, USB-C to the dock. Everything else plugs into the dock.",
      "Screen 1 takes HDMI and screen 2 takes DisplayPort. Look at the shape of each socket.",
      "One cable in the box is a dud. If something stays dark and it’s plugged in right, try the other one of that kind.",
    ],
    tester: true,
    make: () =>
      settle({
        devices: {
          laptop: { ...laptop },
          screen1: screen("Screen 1", 370),
          screen2: screen("Screen 2", 660),
          dock: { name: "The dock", kind: "dock", view: "desk", x: 350, y: 330, w: 590, h: 62 },
          wall: { name: "The wall sockets", kind: "wall", view: "desk", x: 60, y: 462, w: 190, h: 78 },
          strip: strip(560, "desk", false),
        },
        sockets: {
          "laptop-usbc": socket("laptop", "desk", "usbc", 286, 385, "the laptop’s USB-C socket"),
          ...screenSockets("screen1", 370, "hdmi", "Screen 1"),
          ...screenSockets("screen2", 660, "displayport", "Screen 2"),
          ...dockPorts(388, 73, ["usbc", "hdmi", "hdmi", "displayport", "usb", "usb", "network", "power"]),
          "wall-20": socket("wall", "desk", "network", 110, 510, "2-20", { up: true, live: true }),
          "wall-21": socket("wall", "desk", "network", 200, 510, "2-21", { up: true, live: true }),
          ...outlets(560),
        },
        things: {
          usbc1: cable("USB-C cable", ["usbc"], ["usbc"]),
          usbc2: cable("Another USB-C cable", ["usbc"], ["usbc"]),
          hdmi1: cable("HDMI cable", ["hdmi"], ["hdmi"]),
          hdmi2: cable("Another HDMI cable", ["hdmi"], ["hdmi"]),
          dp: cable("DisplayPort cable", ["displayport"], ["displayport"]),
          net1: cable("Network cable", ["network"], ["network"]),
          net2: cable("Another network cable", ["network"], ["network"]),
          power1: powerLead("Power lead 1"),
          power2: powerLead("Power lead 2"),
          power3: powerLead("Power lead 3"),
          keyboard: { name: "Keyboard", ends: [loose("usb")], where: "bag", colour: COLOUR.usb },
          mouse: { name: "Mouse", ends: [loose("usb")], where: "bag", colour: COLOUR.usb },
        },
      }),
    faults: [
      { id: "hdmi", answer: "", because: "", breaks: ({ things }) => void (things.hdmi1.broken = true) },
      { id: "usbc", answer: "", because: "", breaks: ({ things }) => void (things.usbc1.broken = true) },
      { id: "net", answer: "", because: "", breaks: ({ things }) => void (things.net1.broken = true) },
    ],
    works: (world) =>
      lookOf(world, "screen1") === "picture" &&
      lookOf(world, "screen2") === "picture" &&
      isOnline(world, "dock") &&
      [world.things.keyboard, world.things.mouse].every(({ ends }) => ends[0].at),
    notYet: "Something still isn’t working. Look at each screen and light in turn.",
    thanks: "Everything was ready when I sat down. Best first day ever!",
    question: {
      question: "The desk works. What would you do before you leave?",
      options: ["Tidy up and go", "Sign in and use everything for a minute, as Aroha will", "Leave a note with your number"],
      right: 1,
      because: "A light that’s on isn’t the same as a desk that works. Two minutes now saves a bad first morning, and a call at nine.",
    },
  },
];

/** Starts a job with a fault you haven't found yet, if there are any left. */
export function startJob(job: HandsJob, found: Found, random = Math.random): World {
  const left = job.faults.filter(({ id }) => !found[job.id]?.includes(id));
  const from = left.length ? left : job.faults;
  const fault = from[Math.floor(random() * from.length)];
  const world: World = { job: job.id, fault: fault.id, ...job.make(), earthed: false, notes: [], says: "" };
  fault.breaks(world);
  return world;
}

export function questionFor(job: HandsJob, world: World) {
  if (job.question) return job.question;
  const right = job.faults.findIndex(({ id }) => id === world.fault);
  return {
    question: "It works. So what was wrong?",
    options: job.faults.map(({ answer }) => answer),
    right,
    because: job.faults[right].because,
  };
}
