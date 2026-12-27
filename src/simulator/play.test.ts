import { describe, expect, it } from "vitest";
import { factsIn, holds, live } from "./conditions";
import { availableLines } from "./conversation";
import { FILING } from "./data/filing";
import { GLOSSARY } from "./data/glossary";
import { MAIL } from "./data/mail";
import * as engine from "./engine";
import { openTicket as open } from "./test-helpers";
import type { Action, Command, DirectoryTask, State, Tab, Ticket } from "./types";
import {
  FACTS,
  PRIORITY,
  TEAM,
  TICKETS,
  accountOf,
  connectedMachine,
  currentTicket,
  groupsOf,
  panelsFor,
  peopleIn,
  personById,
  priorityFor,
  systemsFor,
} from "./world";

// Plays every ticket the way a careful person would: do what the guide
// asks, try whatever each tool offers, and leave the wrong options alone.
// If a step can't be finished, the ticket's data is broken.

const progress = (state: State) => engine.progressOf(state)!;

/** Is this a sensible thing to do now, rather than wrong or too early? */
function sensible(state: State, action: Action) {
  const ready = (action.requires ?? []).every(({ condition }) => holds(progress(state), condition));
  return ready && !action.lesson && !(action.flag && progress(state).flags[action.flag]);
}

function act(state: State, actions: Action[] = []) {
  for (const action of actions) if (sensible(state, action)) engine.perform(state, action);
}

function runCommands(state: State, commands: Command[] = [], remote: boolean) {
  for (const { example, action } of commands) {
    if (!action || sensible(state, action)) engine.typeCommand(state, example, remote);
  }
}

function workThroughTab(state: State, tab: Tab, key: string) {
  live(tab.rows ?? [], progress(state));
  if (tab.form && (tab.form.requires ?? []).every(({ condition }) => holds(progress(state), condition))) {
    engine.saveSettings(state, tab.form, key, tab.form.correct);
  }
  act(state, tab.actions);
}

function talk(state: State, ticket: Ticket) {
  if (!progress(state).flags.met && !ticket.rings && ticket.role !== "calls") {
    engine.sayHello(state);
    engine.helloBack(state);
  }
  for (const person of [ticket.reporter, ...(ticket.contacts ?? [])]) {
    const said = new Set<number>();
    for (;;) {
      const line = availableLines(ticket, progress(state), person).find((item) => !item.lesson && !said.has(item.index));
      if (!line) break;
      said.add(line.index);
      engine.say(state, person, "", line.index)(state);
    }
  }
}

function lookUpPeople(state: State, ticket: Ticket) {
  engine.checkIdentity(state, ticket.reporter, personById(ticket.reporter).staffNumber ?? "");
  const { recovery, groupAccess } = ticket;
  if (recovery) engine.saveRecoveryEmail(state, recovery.person, recovery.correct);
  const step = engine.currentStep(state);
  if (groupAccess && /^(Add|Put)/.test(step?.title ?? "")) {
    engine.addToGroup(state, groupAccess.person, groupAccess.group);
  }
  for (const actions of Object.values(ticket.accountActions ?? {})) act(state, actions);
  for (const task of ticket.directory ?? []) doTask(state, task);
}

/** Does what a ticket or an email asks for in Directory. */
function doTask(state: State, { person, does, groups = [] }: Pick<DirectoryTask, "person" | "does" | "groups">) {
  for (const job of does) {
    if (job === "create" && !state.created[person]) {
      const [first, last] = person.split(".").map((part) => part[0].toUpperCase() + part.slice(1));
      engine.createUser(state, { first, last, login: person, department: "Sales", mustChange: true });
    }
    if (job === "group") {
      if (person in state.created || person === "nico") {
        for (const group of groups) {
          if (group === "Support") engine.removeFromGroup(state, person, group);
          else if (!engine.isInGroup(state, person, group)) engine.addToGroup(state, person, group);
        }
      }
    }
    if (job === "unlock" || job === "disable") engine.changeAccount(state, person, job);
  }
}

function tryEverything(state: State, ticket: Ticket) {
  talk(state, ticket);
  lookUpPeople(state, ticket);
  for (const system of systemsFor(state)) {
    if (!system.actionsIn || system.actionsIn === ticket.id) act(state, system.actions);
  }
  for (const tool of ["devices", "cloud"] as const) {
    panelsFor(state, tool).forEach((panel, at) =>
      panel.tabs.forEach((tab, index) => workThroughTab(state, tab, `${ticket.id}:${tool}${at}:${index}:`)),
    );
  }
  ticket.remote?.forEach((machine, at) => {
    if (machine.unreachable || !engine.connect(state, at)) return;
    engine.connected(state, at);
    runCommands(state, connectedMachine(state)?.commands, true);
    machine.tabs.forEach((tab, index) => workThroughTab(state, tab, `${ticket.id}:remote${at}:${index}:`));
  });
  runCommands(state, ticket.commands, false);
  for (const panel of ticket.panels ?? []) {
    const hidden = panel.hiddenWhen && holds(progress(state), panel.hiddenWhen);
    if (panel.form && !hidden) engine.saveSettings(state, panel.form, `${ticket.id}:${panel.name}:`, panel.form.correct);
  }
  if (ticket.escalation && engine.currentStep(state)?.tool === "tickets") {
    for (const fact of ticket.escalation.evidence) {
      if (!progress(state).pins.includes(fact)) engine.togglePin(state, fact);
    }
    if (engine.escalate(state)) engine.secondLineFixes(state);
  }
}

describe("every ticket", () => {
  it.each(TICKETS.map((ticket) => [ticket.id, ticket] as const))("%s can be finished cleanly", (_, ticket) => {
    const state = open(ticket);
    expect(currentTicket(state)).toBe(ticket);

    let previous = -1;
    let repeats = 0;
    for (;;) {
      const step = engine.currentStep(state);
      if (!step || step.title.startsWith("Close")) break;
      repeats = step.index === previous ? repeats + 1 : 0;
      expect(repeats, `stuck on "${step.title}"`).toBeLessThan(4);
      previous = step.index;
      for (const fact of factsIn(step.doneWhen)) {
        if (!progress(state).pins.includes(fact)) engine.togglePin(state, fact);
      }
      tryEverything(state, ticket);
    }

    engine.resolve(state, ticket.closings.findIndex((closing) => closing.best));
    expect(progress(state).status).toBe("done");
    expect(progress(state).lessons).toEqual([]);
  });

  it.each(TICKETS.map((ticket) => [ticket.id, ticket] as const))("%s only mentions things that exist", (_, ticket) => {
    for (const person of [ticket.reporter, ...(ticket.contacts ?? [])]) expect(personById(person)).toBeDefined();
    for (const fact of ticket.steps.flatMap((step) => factsIn(step.doneWhen))) expect(FACTS).toHaveProperty(fact);
    for (const line of ticket.lines) if (line.fact) expect(FACTS).toHaveProperty(line.fact);
    expect(PRIORITY).toHaveProperty(String(ticket.priority));
    expect(ticket.closings.filter((closing) => closing.best)).toHaveLength(1);
  });
});

describe("mistakes", () => {
  it("won't close a ticket that isn't fixed", () => {
    const state = open(TICKETS.find((ticket) => ticket.id === "CALL-01")!);
    engine.resolve(state, 0);
    expect(progress(state).status).toBe("open");
    expect(state.notice).not.toBeNull();
  });
});

describe("directory", () => {
  it("lets you change anyone, but asks who wanted it", () => {
    const state = open(TICKETS.find((ticket) => ticket.id === "CALL-01")!);
    engine.changeAccount(state, "jamie", "disable");
    expect(accountOf(state, "jamie").disabled).toBe(true);
    expect(progress(state).lessons).toHaveLength(1);
    engine.typeCommand(state, "net user jamie.chen /domain", false);
    expect(state.terminal.at(-1)!.output).toMatch(/Account active {6}No/);
  });
  it("won't make the same account twice, or one with a password you'd both know", () => {
    const state = engine.newState("calls");
    const user = { first: "Jamie", last: "Chen", login: "jamie.chen", department: "Sales", mustChange: true };
    expect(engine.createUser(state, user)).toBeNull();
    expect(engine.createUser(state, { ...user, last: "Fox", login: "jamie.fox", mustChange: false })).toBeNull();
    expect(engine.createUser(state, { ...user, last: "Fox", login: "jamie.fox" })).toBe("jamie.fox");
    expect(peopleIn(state)["jamie.fox"].name).toBe("Jamie Fox");
  });
});

describe("the inbox", () => {
  const jobs = (state: State) => {
    for (const mail of MAIL) {
      expect(engine.inbox(state)).toContain(mail);
      engine.openMail(state, mail.id);
      engine.judge(state, mail.id, Boolean(mail.scam));
      if (mail.task && !mail.scam) doTask(state, mail.task);
      expect(state.mail[mail.id], mail.id).toBe("right");
    }
  };

  it("can be finished with every email right, and nobody complaining", () => {
    const state = engine.newState("calls");
    jobs(state);
    expect(state.notice?.from).not.toBe("Morgan");
    expect(engine.unread(state)).toBe(0);
  });

  it("remembers what was done on the next call", () => {
    const state = engine.newState("calls");
    jobs(state);
    engine.startCall(state, "CALL-01");
    expect(accountOf(state, "imani").locked).toBe(false);
    expect(accountOf(state, "tao").disabled).toBe(true);
    expect(groupsOf(state, "nico")).toEqual(["All staff", "Sales"]);
    expect(groupsOf(state, "marlo.finch")).toContain("CRM users");
  });

  it("counts doing what a scam asked for as falling for it", () => {
    const state = engine.newState("calls");
    engine.openMail(state, "reset");
    engine.changeAccount(state, "morgan", "reset");
    expect(state.mail.reset).toBe("wrong");
  });

  it("only calls it genuine when it comes from our address, or says so", () => {
    for (const mail of MAIL) {
      if (mail.address.endsWith("@acmeco.example")) expect(mail.scam, mail.id).toBeFalsy();
      expect(mail.why.length).toBeGreaterThan(1);
    }
  });
});

describe("filing", () => {
  it.each(TICKETS.map((ticket) => [ticket.id, ticket] as const))("%s has a category and a sensible priority", (id, ticket) => {
    expect(FILING[id].categories.length).toBeGreaterThan(0);
    expect(priorityFor(ticket.impact, ticket.urgency)).toBe(ticket.priority);
  });
});

describe("the terminal", () => {
  it("answers every command the knowledge base teaches", () => {
    const state = open(TICKETS.find((ticket) => ticket.id === "CALL-02")!);
    const typed = ["ping crm.acmeco.example", "nslookup files.acmeco.example", "tracert crm.acmeco.example", "net use",
      "tasklist", "systeminfo", "ipconfig", "ipconfig /all", "ipconfig/flushdns", "gpupdate /force", "gpresult /r"];
    for (const command of typed) {
      engine.typeCommand(state, command, false);
      expect(state.terminal.at(-1)!.output, command).not.toBe("");
    }
  });
});

describe("the team and glossary", () => {
  it("has work for everyone", () => {
    for (const role of Object.keys(TEAM)) expect(TICKETS.some((ticket) => ticket.role === role)).toBe(true);
  });
  it("explains every word in at most 40 words", () => {
    for (const { term, meaning } of Object.values(GLOSSARY)) {
      expect(meaning.split(" ").length, term).toBeLessThanOrEqual(40);
    }
  });
});
