import type { Floor, Light, Lit } from "./data/lights-on";

export const tidy = (typed: string) =>
  typed
    .toLowerCase()
    .replace(/[“”"']/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^([a-z]+)\.exe\b/, "$1");

/** Real commands people might try, so a wrong guess still teaches something. */
const DOES: Record<string, string> = {
  hostname: "shows the computer’s name",
  whoami: "shows who is signed in",
  ipconfig: "shows the computer’s network address",
  ping: "checks whether another computer answers",
  nslookup: "finds the address behind a name",
  tracert: "shows each stop on the way to another computer",
  net: "works with accounts, groups and network drives",
  netstat: "shows what the computer is connected to",
  systeminfo: "shows details about the computer",
  tasklist: "lists what’s running",
  taskkill: "closes a program",
  gpresult: "shows which of IT’s settings are in place",
  gpupdate: "fetches IT’s settings",
  shutdown: "turns the computer off, or restarts it",
  sfc: "checks Windows’ own files for damage",
  chkdsk: "checks the disk for errors",
  dir: "lists the files in a folder",
  cd: "moves to another folder",
};

/** What to say about an answer that isn't right, or null when it is. */
export function correction(light: Light, typed: string): string | null {
  const text = tidy(typed);
  if (light.accepts.test(text)) return null;
  const near = light.near?.find(([pattern]) => pattern.test(text));
  if (near) return near[1];
  const [name] = text.split(/[ /]/);
  if (name === light.example.split(" ")[0]) return "Right command, but what comes after it isn’t quite right.";
  if (Object.hasOwn(DOES, name)) return `That’s a real command. It ${DOES[name]}. You need a different one here.`;
  return "Windows doesn’t know that one. Check the spelling, or ask for a hint.";
}

/** Getting it yourself always counts, and looking later never takes that away. */
export const light = (lit: Lit, id: string, shown: boolean): Lit =>
  shown && lit[id] === "own" ? lit : { ...lit, [id]: shown ? "shown" : "own" };

export const ownLights = (floor: Floor, lit: Lit) => floor.lights.filter(({ id }) => lit[id] === "own").length;
