import type { DirectoryJob } from "../types";
import { STAFF } from "./staff";

// Small account jobs that never run out: someone walks up, rings or
// writes, and you sort it in Directory. Each one is made up on the spot
// from the staff list, so the same one rarely comes twice.

export type AccountJob = {
  kind: "reset" | "unlock" | "starter" | "leaver" | "mover" | "back" | "access" | "stranger";
  /** The account to work on. For a new starter, the sign-in name it should have. */
  person: string;
  from: string;
  /** How they got in touch. */
  how: string;
  words: string;
  /** The staff number they gave. When there is one, check it before you touch anything. */
  number?: string;
  add?: string[];
  remove?: string[];
  starter?: { first: string; last: string; department: string };
  /** You checked the number they gave. */
  checked?: boolean;
  /** You went ahead without checking. */
  rushed?: boolean;
  finished?: string;
};

export const DOES: Record<AccountJob["kind"], DirectoryJob[]> = {
  reset: ["reset"],
  unlock: ["unlock"],
  starter: ["create", "group"],
  leaver: ["disable"],
  mover: ["group"],
  back: ["enable"],
  access: ["group"],
  stranger: [],
};

const STARTERS: [first: string, last: string][] = [
  ["Hugo", "Baptiste"], ["Nadia", "Kowalski"], ["Finn", "Gallagher"], ["Aroha", "Ngata"], ["Soren", "Hayes"],
  ["Pilar", "Quintero"], ["Callum", "Reeve"], ["Mei", "Tanaka"], ["Jonah", "Achebe"], ["Freya", "Lund"],
];

/** Each team's own folder, and who can say yes to it. */
const TEAM_GROUPS: Record<string, { groups: string[]; manager: string }> = {
  Creative: { groups: ["Creative"], manager: "Sunny Kapoor" },
  Finance: { groups: ["Finance"], manager: "Priya Shah" },
  Operations: { groups: ["Operations"], manager: "Emery Scott" },
  Sales: { groups: ["Sales", "CRM users"], manager: "Jamie Chen" },
  Support: { groups: ["Support", "CRM users"], manager: "Drew Santos" },
};

const ORDER: AccountJob["kind"][] = ["reset", "unlock", "starter", "leaver", "access", "stranger", "mover", "back"];

const pick = <T,>(from: T[], random: () => number) => from[Math.floor(random() * from.length)];
const list = (names: string[]) => names.join(" and ");

/**
 * The next job. The first few come in a sensible order, then anything goes.
 * `busy` is everyone you've already dealt with, so nobody comes back too soon.
 */
export function makeJob(done: number, busy: string[], random = Math.random): AccountJob {
  const kind = ORDER[done] ?? pick(ORDER, random);
  if (kind === "starter") {
    const free = STARTERS.filter(([first, last]) => !busy.includes(`${first}.${last}`.toLowerCase()));
    if (!free.length) return makeJob(0, busy, random);
    const [first, last] = pick(free, random);
    const department = pick(Object.keys(TEAM_GROUPS), random);
    const { groups } = TEAM_GROUPS[department];
    return {
      kind,
      person: `${first}.${last}`.toLowerCase(),
      from: "Harper Nguyen, HR",
      how: "By email",
      words: `Hi, ${first} ${last} joins ${department} on Monday. Please make an account, with ${list(groups)}. ${last} is spelled ${last.toUpperCase().split("").join("-")}.`,
      add: groups,
      starter: { first, last, department },
    };
  }

  const everyone = Object.keys(STAFF);
  const free = everyone.filter((id) => !busy.includes(id));
  // Movers and people wanting access need a team to come from that isn't the one they're going to.
  const id = pick(free.length ? free : everyone, random);
  const person = STAFF[id];
  const first = person.name.split(" ")[0];
  const base = { kind, person: id, from: person.name, how: pick(["On the phone", "At your desk"], random) };

  switch (kind) {
    case "reset":
      return { ...base, number: person.staffNumber, words: `I’ve been away and I can’t remember my password at all. My staff number is ${person.staffNumber}.` };
    case "unlock":
      return { ...base, number: person.staffNumber, words: `I typed my password wrong too many times and now it says I’m locked out. I know the right one. My staff number is ${person.staffNumber}.` };
    case "stranger": {
      const wrong = person.staffNumber!.slice(0, 3) + String((Number(person.staffNumber!.slice(3)) + 37) % 100).padStart(2, "0");
      return { ...base, how: "On the phone", number: wrong, words: `It’s ${first}. I need my password reset right now, I’m about to go into a meeting. My staff number? Um, ${wrong}.` };
    }
    case "leaver":
      return { ...base, from: "Harper Nguyen, HR", how: "By email", words: `${person.name} in ${person.department} finished with us today. Please stop the account working, but keep it, because ${person.manager} may need some files.` };
    case "back":
      return { ...base, from: "Harper Nguyen, HR", how: "By email", words: `${person.name} is back from leave today. The account was switched off while they were away. Could you switch it on again?` };
    case "access":
    case "mover": {
      const [team, { groups, manager }] = pick(
        Object.entries(TEAM_GROUPS).filter(([name]) => name !== person.department),
        random,
      );
      if (kind === "access") {
        return { ...base, from: manager, how: "By email", add: [team], words: `${person.name} is helping my team this month and needs our ${team} folder. I own it, and I’m happy for them to have it.` };
      }
      const old = TEAM_GROUPS[person.department]?.groups.filter((name) => !groups.includes(name)) ?? [];
      const adding = groups.filter((name) => !person.groups?.includes(name));
      return {
        ...base,
        from: manager,
        how: "By email",
        add: adding,
        remove: old,
        words: `${person.name} moves from ${person.department} to my team, ${team}, today. Please add ${list(adding)}${old.length ? `, and take away ${list(old)}` : ""}.`,
      };
    }
  }
}
