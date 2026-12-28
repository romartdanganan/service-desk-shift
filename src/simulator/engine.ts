import { holds, live, newTicketState, factsIn } from "./conditions";
import { understand } from "./conversation";
import { DOES, makeJob } from "./data/account-jobs";
import { MAIL } from "./data/mail";
import type { Action, DirectoryJob, MailState, Requirement, Role, SettingsForm, State, Step, Ticket, TicketState, Tool } from "./types";
import { runCommand } from "./terminal";
import {
  GROUPS,
  TEAM,
  connectedMachine,
  currentTicket,
  firstName,
  fixBy,
  getTicket,
  groupsOf,
  accountOf,
  loginName,
  nameOf,
  peopleIn,
  personById,
  ticketsFor,
} from "./world";

// Everything the player can do. Each function changes the draft it's
// given; store.ts hands it a copy, so nothing here touches React.

export const START_OF_DAY = 540;

export function newState(role: Role | "alex", mail: MailState = {}): State {
  const state: State = {
    role,
    now: START_OF_DAY,
    lastStep: 0,
    tool: "tickets",
    current: null,
    showList: true,
    ringing: null,
    tickets: {},
    groups: {},
    addedGroups: [],
    accounts: {},
    created: {},
    mail,
    job: null,
    jobsDone: [],
    message: null,
    chats: {},
    restored: {},
    contact: null,
    person: null,
    group: null,
    identityResult: null,
    system: null,
    monitoringTab: "systems",
    panel: null,
    machine: null,
    tab: 0,
    article: null,
    terminal: [],
    remoteTerminal: [],
    notice: null,
    form: null,
    openHint: null,
    waiting: null,
    shift: null,
    alex: null,
  };
  if (role === "alex") {
    state.alex = { stage: "pick", report: 0, told: [], log: [], questions: 0, sharedPassword: false };
  } else if (role !== "calls") {
    for (const ticket of ticketsFor(role)) state.tickets[ticket.id] = newTicketState();
    state.ringing = ticketsFor(role).find((ticket) => ticket.rings)?.id ?? null;
  }
  return state;
}

/* ---------- small helpers ---------- */

export const progressOf = (state: State): TicketState | null =>
  state.current ? state.tickets[state.current] : null;

export function spend(state: State, minutes: number) {
  state.now += minutes;
  state.lastStep = minutes;
}

export const notify = (state: State, from: string, text: string) => {
  state.notice = { from, text };
};

function record(state: State, text: string) {
  progressOf(state)?.log.push({ at: state.now, text });
}

function learn(state: State, lesson: string) {
  const progress = progressOf(state);
  if (progress && !progress.lessons.includes(lesson)) progress.lessons.push(lesson);
}

const playerName = (state: State) =>
  state.role === "calls" || state.role === "alex" ? "You" : TEAM[state.role].name;

function markFixed(state: State) {
  const ticket = currentTicket(state)!;
  const progress = progressOf(state)!;
  if (progress.flags.fixed || !ticket.fixedWhen || !holds(progress, ticket.fixedWhen)) return;
  progress.flags.fixed = true;
  if (ticket.fixRestores) state.restored[ticket.fixRestores] = state.now;
}

function unmet(state: State, requires: Requirement[] | undefined): Requirement | undefined {
  const progress = progressOf(state)!;
  return requires?.find((requirement) => !holds(progress, requirement.condition));
}

function mustAssignFirst(state: State): boolean {
  if (progressOf(state)?.status !== "new") return false;
  notify(state, "One moment.", "Assign the ticket to yourself first, so nobody else works on it.");
  return true;
}

/* ---------- moving around ---------- */

export function openTool(state: State, tool: Tool) {
  if (state.tool !== tool) state.tab = 0;
  if (tool !== "directory") state.group = null;
  if (tool === "tickets" && !state.current) state.showList = true;
  if (tool === "mail" && byEmail(currentTicket(state))) state.message = null;
  state.tool = tool;
  state.notice = null;
}

export function openTicket(state: State, id: string) {
  Object.assign(state, {
    current: id,
    showList: false,
    tool: "tickets",
    form: null,
    contact: null,
    message: null,
    openHint: null,
    notice: null,
    machine: null,
    person: null,
    group: null,
    identityResult: null,
    tab: 0,
    panel: null,
    system: null,
    monitoringTab: "systems",
    article: null,
    remoteTerminal: [],
  } satisfies Partial<State>);
}

export function showList(state: State) {
  state.showList = true;
  state.tool = "tickets";
  state.form = null;
  state.notice = null;
}

/** The step the guide is on, or null when the ticket is closed. */
export function currentStep(state: State): (Step & { index: number }) | null {
  const ticket = currentTicket(state);
  const progress = progressOf(state);
  if (!ticket || !progress || progress.status === "done") return null;
  const index = ticket.steps.findIndex((step) => !holds(progress, step.doneWhen));
  if (index < 0) return null;
  const step = ticket.steps[index];
  // On a ticket that came by email, you talk to people by email.
  if (step.tool === "phone" && byEmail(ticket)) {
    return { ...step, tool: "mail", how: step.how.replace("Phone and chat", "Mail"), index };
  }
  return { ...step, index };
}

export const byEmail = (ticket: Ticket | null) => ticket?.channel === "EMAIL";

/** Where you talk to the person who reported this. */
export const talkTool = (ticket: Ticket): Tool => (byEmail(ticket) ? "mail" : "phone");

/** True when the answer to this step is on screen but hasn't been pinned. */
export function foundButNotPinned(progress: TicketState, step: Step): boolean {
  const facts = factsIn(step.doneWhen);
  return facts.some((f) => progress.onScreen.includes(f)) && !facts.some((f) => progress.pins.includes(f));
}

export function nextTicket(state: State): Ticket | undefined {
  if (state.role === "alex" || state.role === "calls") return undefined;
  return ticketsFor(state.role)
    .filter((ticket) => state.tickets[ticket.id].status !== "done")
    .sort((a, b) => fixBy(a) - fixBy(b))[0];
}

export function togglePin(state: State, fact: string) {
  const pins = progressOf(state)!.pins;
  const at = pins.indexOf(fact);
  if (at < 0) pins.push(fact);
  else pins.splice(at, 1);
}

/** Keeps track of which facts are on the screen right now. */
export function markOnScreen(state: State, ticket: string, fact: string, visible: boolean) {
  const progress = state.tickets[ticket];
  if (!progress) return;
  progress.onScreen = progress.onScreen.filter((item) => item !== fact);
  if (visible) progress.onScreen.push(fact);
}

/* ---------- talking to people ---------- */

export const chatKey = (state: State, person: string) => `${state.current}:${person}`;

function addMessage(state: State, person: string, message: State["chats"][string][number]) {
  (state.chats[chatKey(state, person)] ??= []).push(message);
}

export function take(state: State) {
  const progress = progressOf(state)!;
  if (progress.status !== "new") return;
  progress.status = "open";
  record(state, `${playerName(state)} took this ticket.`);
}

/** Returns true when the caller still has to say what's wrong. */
export function answer(state: State): boolean {
  const id = state.ringing!;
  state.ringing = null;
  openTicket(state, id);
  take(state);
  const ticket = getTicket(id);
  const person = ticket.reporter;
  progressOf(state)!.flags.met = true;
  state.tool = talkTool(ticket);
  spend(state, 1);
  if (ticket.channel && ticket.channel !== "PHONE") {
    const kind = ticket.channel === "CHAT" ? "chat" : "email";
    record(state, `Opened ${firstName(person)}’s ${kind}.`);
    addMessage(state, person, { from: person, text: ticket.opening! });
    return false;
  }
  const first = state.role === "alex" ? "" : TEAM[state.role].first;
  addMessage(state, person, {
    from: "me",
    text: first ? `IT service desk, this is ${first}. How can I help?` : "IT service desk. How can I help?",
  });
  record(state, `Answered ${firstName(person)}’s call.`);
  return true;
}

export function callerExplains(state: State) {
  const ticket = currentTicket(state)!;
  addMessage(state, ticket.reporter, { from: ticket.reporter, text: ticket.opening! });
}

export function sayHello(state: State) {
  take(state);
  const { reporter } = currentTicket(state)!;
  progressOf(state)!.flags.met = true;
  spend(state, 1);
  const first = state.role === "alex" ? "" : TEAM[state.role].first;
  addMessage(state, reporter, {
    from: "me",
    text: `Hi ${firstName(reporter)}, it’s ${first} from IT. I’ve got your ticket and I’m looking at it now.`,
  });
}

export function helloBack(state: State) {
  const { reporter } = currentTicket(state)!;
  addMessage(state, reporter, { from: reporter, text: "Great, thank you. Ask me anything." });
}

/** The player speaks. Returns what happens when the reply arrives. */
export function say(state: State, person: string, typed: string, line?: number): (state: State) => void {
  const ticket = currentTicket(state)!;
  const reply = line === undefined ? understand(state, person, typed) : { line };
  if ("text" in reply) {
    addMessage(state, person, { from: "me", text: typed });
    spend(state, 1);
    return (later) => addMessage(later, person, { from: person, text: reply.text });
  }
  const spoken = ticket.lines[reply.line];
  addMessage(state, person, { from: "me", text: typed || spoken.text, line: reply.line });
  spend(state, spoken.minutes ?? 2);
  return (later) => {
    const progress = progressOf(later)!;
    addMessage(later, person, { from: person, text: spoken.answer, fact: spoken.fact });
    if (spoken.flag) progress.flags[spoken.flag] = true;
    if (spoken.restores) later.restored[spoken.restores] = later.now;
    if (spoken.log) record(later, spoken.log);
    if (spoken.flag === "tested") record(later, ticket.testedLog ?? `${firstName(person)} confirmed it’s working.`);
    if (spoken.lesson) {
      learn(later, spoken.lesson);
      notify(later, "Careful.", spoken.lesson);
    }
    markFixed(later);
  };
}

/* ---------- using the tools ---------- */

export function perform(state: State, action: Action): string {
  if (mustAssignFirst(state)) return state.notice!.text;
  const missing = unmet(state, action.requires);
  if (missing) {
    spend(state, 1);
    if (missing.lesson) learn(state, missing.lesson);
    notify(state, "Not yet.", missing.message);
    return missing.message;
  }
  spend(state, action.minutes ?? 2);
  if (action.lesson) learn(state, action.lesson);
  else if (action.flag) {
    progressOf(state)!.flags[action.flag] = true;
    if (action.log) record(state, action.log);
    if (action.restores) state.restored[action.restores] = state.now;
  }
  markFixed(state);
  notify(state, action.from ?? "Done.", action.reply ?? "");
  return action.reply ?? "";
}

export function saveSettings(state: State, form: SettingsForm, key: string, chosen: Record<string, number>) {
  const progress = progressOf(state)!;
  const keep = () => {
    for (const field of form.fields) progress.values[key + field.id] = chosen[field.id];
  };
  // Requests to a person keep what was typed, even when they say no.
  if (form.from) keep();
  if (mustAssignFirst(state)) return;
  spend(state, 2);
  const missing = unmet(state, form.requires);
  if (missing) return notify(state, "Not yet.", missing.message);
  for (const field of form.fields) {
    const mistake = form.mistakes?.[field.id]?.[chosen[field.id]];
    if (mistake) {
      if (form.mistakeLesson) learn(state, form.mistakeLesson);
      return notify(state, mistake.from ?? form.from ?? "Not saved.", mistake.message);
    }
  }
  if (Object.entries(form.correct).some(([id, option]) => chosen[id] !== option)) {
    return notify(state, form.from ?? "Not saved.", form.unchanged);
  }
  keep();
  progress.flags[form.flag] = true;
  if (form.log) record(state, form.log);
  markFixed(state);
  notify(state, form.from ?? "Saved.", form.success);
}

export function connect(state: State, index: number): boolean {
  if (mustAssignFirst(state)) return false;
  const machine = currentTicket(state)!.remote![index];
  if (machine.unreachable) {
    notify(state, "Can’t connect.", machine.unreachable);
    return false;
  }
  return true;
}

export function connected(state: State, index: number) {
  state.machine = index;
  state.tab = 0;
  state.remoteTerminal = [];
  spend(state, 2);
}

export function typeCommand(state: State, typed: string, remote: boolean) {
  const text = typed.trim();
  if (!text) return;
  const entries = remote ? state.remoteTerminal : state.terminal;
  if (/^(cls|clear)$/i.test(text)) {
    entries.length = 0;
    return;
  }
  const machine = remote ? connectedMachine(state) : null;
  const known = (remote ? machine?.commands : currentTicket(state)?.commands)?.find((command) =>
    command.matches.test(text.toLowerCase().replace(/[“”"']/g, "").replace(/\s+/g, " ")),
  );
  if (!known) {
    entries.push({ command: text, ...runCommand(state, text, remote) });
    return;
  }
  spend(state, 1);
  const progress = progressOf(state)!;
  let explanation = live(known.explanation ?? "", progress);
  const output = live(known.output, progress);
  if (known.action) {
    explanation = perform(state, known.action);
    state.notice = null;
  }
  if (known.sets && (!known.setsWhen || holds(progress, known.setsWhen))) progress.flags[known.sets] = true;
  entries.push({ command: text, output, explanation, fact: known.fact });
}

/* ---------- accounts ---------- */

export function checkIdentity(state: State, person: string, typed: string) {
  spend(state, 1);
  const { name, staffNumber } = personById(person);
  if (!typed.trim()) {
    state.identityResult = { person, text: "Type the number they gave you." };
  } else if (typed.trim() !== staffNumber) {
    if (state.job?.person === person && typed.trim() === state.job.number) state.job.checked = true;
    state.identityResult = { person, text: "That doesn’t match. Check the number they gave you." };
  } else {
    state.identityResult = { person, text: `It matches. You’re talking to ${name}.` };
    if (state.job?.person === person && staffNumber === state.job.number) state.job.checked = true;
    if (person === currentTicket(state)?.reporter) {
      progressOf(state)!.flags.verified = true;
      record(state, `Checked ${name}’s identity.`);
    }
  }
}

export function saveRecoveryEmail(state: State, person: string, typed: string) {
  spend(state, 1);
  const recovery = currentTicket(state)?.recovery;
  const progress = progressOf(state);
  if (!recovery || !progress || person !== recovery.person) {
    return notify(state, "Not saved.", "Nobody has asked to change this address.");
  }
  if (!progress.flags.verified) {
    learn(state, "You nearly changed an account before checking who was calling. That’s how attackers get in.");
    return notify(state, "Stop.", `You haven’t checked it’s really ${firstName(person)} yet. Do the identity check first.`);
  }
  if (typed.trim().toLowerCase() !== recovery.correct) {
    return notify(state, "Check that.", `Ask ${firstName(person)} which address to use, and type it exactly.`);
  }
  progress.flags.mail = true;
  record(state, `Corrected ${firstName(person)}’s recovery email.`);
  notify(state, "Saved.", "Now send the reset link.");
}

export function addToGroup(state: State, person: string, group: string) {
  if (asked(state, person, "group", group)) {
    if (mustAssignFirst(state)) return;
    state.groups[person] = [...groupsOf(state, person), group];
    spend(state, 1);
    notify(state, "Saved.", `${nameOf(state, person)} is now in ${group}.`);
    return settle(state);
  }
  if (state.current && mustAssignFirst(state)) return;
  if (!state.current) {
    state.groups[person] = [...groupsOf(state, person), group];
    spend(state, 1);
    return nobodyAsked(state, person);
  }
  state.groups[person] = [...groupsOf(state, person), group];
  state.addedGroups.push(`${person}:${group}`);
  spend(state, 3);
  const access = currentTicket(state)?.groupAccess;
  const progress = progressOf(state);
  if (!access || !progress) {
    if (progress) learn(state, "You added access that nobody asked for. Extra access is how leaks happen.");
    return notify(state, "Morgan", "Did someone ask for that access? Let’s only add people when there’s a ticket for it.");
  }
  if (person !== access.person || group !== access.group) {
    learn(state, "You added access that nobody asked for. Extra access is how leaks happen.");
    return notify(state, "Saved.", `${nameOf(state, person)} is now in ${group}. Was that the right group?`);
  }
  progress.flags.fixed = true;
  record(state, `Added ${personById(person).name} to ${group}.`);
  if (progress.flags.approved) {
    return notify(state, "Saved.", `${firstName(person)} is in ${group}. It takes effect next time they sign in.`);
  }
  learn(state, access.lesson);
  notify(state, access.from, access.reply);
}

export function removeFromGroup(state: State, person: string, group: string) {
  const undoing = state.addedGroups.includes(`${person}:${group}`);
  state.groups[person] = groupsOf(state, person).filter((name) => name !== group);
  state.addedGroups = state.addedGroups.filter((added) => added !== `${person}:${group}`);
  spend(state, 1);
  const access = currentTicket(state)?.groupAccess;
  if (access?.person === person && access.group === group) delete progressOf(state)!.flags.fixed;
  if (!undoing && !asked(state, person, "group", group)) return nobodyAsked(state, person);
  notify(state, "Removed.", `${nameOf(state, person)} is no longer in ${group}.`);
  settle(state);
}

/* Resets, unlocks, leavers and new starters: Directory lets you do these to
   anyone, as the real one does. What matters is whether someone asked. */

function openTasks(state: State) {
  const progress = progressOf(state);
  const ticket = progress?.status === "done" ? [] : (currentTicket(state)?.directory ?? []);
  const mail = MAIL.filter(({ id, scam, task }) => task && !scam && !/right|wrong/.test(state.mail[id] ?? ""));
  const job = openJob(state);
  return [
    ...ticket,
    ...mail.map(({ task }) => task!),
    ...(job ? [{ person: job.person, does: DOES[job.kind], groups: [...(job.add ?? []), ...(job.remove ?? [])] }] : []),
  ];
}

const asked = (state: State, person: string, job: DirectoryJob, group?: string) =>
  openTasks(state).some(
    (task) => task.person === person && task.does.includes(job) && (!group || !task.groups || task.groups.includes(group)),
  );

/** Doing what a scam asked for is how it works, so that email is lost. */
function fellFor(state: State, person: string, job: DirectoryJob): boolean {
  const scam = MAIL.find(
    ({ id, scam, task }) =>
      scam && task?.person === person && task.does.includes(job) && ["read", "doing"].includes(state.mail[id]),
  );
  if (!scam) return false;
  state.mail[scam.id] = "wrong";
  notify(state, "Security", `That email about ${nameOf(state, person)} was a scam. We’ve locked the account just in time. Open it again to see the signs.`);
  return true;
}

function nobodyAsked(state: State, person: string) {
  // With no ticket open you're practising, so nothing is wrong. It's still worth knowing.
  if (!state.current) {
    return notify(state, "Saved.", `You changed ${nameOf(state, person)}’s account. Nobody asked for it, which is fine for practice. At work, write down who asked and why.`);
  }
  learn(state, "You changed an account that nobody asked you to change. Every change needs a reason you can point to.");
  notify(state, "Morgan", `I can see a change to ${nameOf(state, person)}’s account. Who asked for that? There should always be a ticket or an email.`);
}

/** Ticks off anything that's now done, on the ticket and in the inbox. */
function settle(state: State) {
  const progress = progressOf(state);
  if (progress && progress.status !== "done") {
    for (const task of currentTicket(state)?.directory ?? []) {
      if (progress.flags[task.flag] || !task.done(state)) continue;
      progress.flags[task.flag] = true;
      if (task.log) record(state, task.log);
    }
    markFixed(state);
  }
  for (const { id, from, scam, task } of MAIL) {
    if (scam || !task || /right|wrong/.test(state.mail[id] ?? "") || !task.done(state)) continue;
    state.mail[id] = "right";
    if (task.thanks) notify(state, from, task.thanks);
  }
  const job = openJob(state);
  if (job && job.kind !== "stranger" && jobTodo(state).every(({ done, optional }) => done || optional)) {
    finishJob(
      state,
      job.rushed
        ? `That’s sorted, but you never checked it was really ${nameOf(state, job.person)}. Check the staff number first, every time.`
        : "All done, just as they asked.",
    );
  }
}

/* ---------- account jobs ---------- */

export const openJob = (state: State) => (state.job && !state.job.finished ? state.job : null);

export function nextJob(state: State, random = Math.random) {
  const job = makeJob(state.jobsDone.length, state.jobsDone, random);
  state.job = job;
  // Set the scene: put the account in the state they're ringing about.
  const { person } = job;
  delete state.groups[person];
  if (job.kind === "unlock") state.accounts[person] = { locked: true };
  else if (job.kind === "back") state.accounts[person] = { disabled: true };
  else if (job.kind === "starter") {
    delete state.created[person];
    delete state.accounts[person];
  } else state.accounts[person] = {};
  Object.assign(state, { person: null, group: null, identityResult: null, notice: null } satisfies Partial<State>);
}

/** What the job still needs, worked out from the account itself. */
export function jobTodo(state: State): { text: string; done: boolean; optional?: boolean }[] {
  const job = state.job!;
  const account = accountOf(state, job.person);
  const groups = groupsOf(state, job.person);
  const made = state.created[job.person];
  const { starter } = job;
  return [
    ...(job.number ? [{ text: "Check their staff number", done: Boolean(job.checked), optional: true }] : []),
    ...(job.kind === "unlock" ? [{ text: "Unlock the account", done: !account.locked }] : []),
    ...(job.kind === "reset" || job.kind === "stranger" ? [{ text: "Reset the password", done: Boolean(account.reset) }] : []),
    ...(job.kind === "leaver" ? [{ text: "Disable the account", done: Boolean(account.disabled) }] : []),
    ...(job.kind === "back" ? [{ text: "Enable the account", done: !account.disabled }] : []),
    ...(starter
      ? [
          { text: "Make the account, spelled correctly", done: Boolean(made) },
          { text: `Put them in ${starter.department}`, done: made?.department === starter.department },
        ]
      : []),
    ...(job.add ?? []).map((name) => ({ text: `Add ${name}`, done: groups.includes(name) })),
    ...(job.remove ?? []).map((name) => ({ text: `Remove ${name}`, done: !groups.includes(name) })),
  ];
}

function finishJob(state: State, text: string) {
  state.job!.finished = text;
  state.jobsDone.push(state.job!.person);
}

/** Says no to whoever is asking. Right for someone who isn't who they say. */
export function turnAway(state: State) {
  const job = openJob(state)!;
  spend(state, 1);
  if (job.kind !== "stranger") {
    return notify(state, "Hold on.", job.checked ? "Their number matched, so it’s really them. They need your help." : "You haven’t checked their number yet. It might really be them.");
  }
  const name = nameOf(state, job.person);
  finishJob(
    state,
    job.checked
      ? `Well done. That wasn’t ${name}. The number didn’t match, so nobody got in. At work, tell Security someone tried.`
      : `You were right, that wasn’t ${name}. Next time check the number, so you know instead of guessing.`,
  );
}

export function changeAccount(state: State, person: string, job: "unlock" | "reset" | "disable" | "enable") {
  if (state.current && mustAssignFirst(state)) return;
  const name = nameOf(state, person);
  const account = accountOf(state, person);
  spend(state, 1);
  if (job === "unlock" && !account.locked) return notify(state, "Nothing to do.", `${name}’s account isn’t locked.`);
  state.accounts[person] = {
    ...state.accounts[person],
    ...{ unlock: { locked: false }, reset: { reset: true }, disable: { disabled: true }, enable: { disabled: false } }[job],
  };
  if (openJob(state)?.person === person && state.job!.number && (job === "reset" || job === "unlock")) {
    if (state.job!.kind === "stranger") {
      return finishJob(state, `That wasn’t ${name}, and now a stranger can get into the account. The staff number they gave didn’t match. Check it before you change anything.`);
    }
    if (!state.job!.checked) state.job!.rushed = true;
  }
  if (job === "enable") {
    notify(state, "Enabled.", `${name} can sign in again.`);
    return settle(state);
  }
  if (fellFor(state, person, job)) return;
  if (!asked(state, person, job)) return nobodyAsked(state, person);
  const done = {
    unlock: `${name} can sign in with their own password.`,
    reset: `${name} has a temporary password, and must choose their own at the next sign-in.`,
    disable: `${name} can’t sign in any more. Their files are still there.`,
  }[job];
  notify(state, "Saved.", done);
  settle(state);
}

export type NewUser = { first: string; last: string; login: string; department: string; mustChange: boolean };

/** Returns the new account's id, or null when it wasn't made. */
export function createUser(state: State, user: NewUser): string | null {
  if (state.current && mustAssignFirst(state)) return null;
  const tidy = (text: string) => text.trim().replace(/\s+/g, " ");
  const name = `${tidy(user.first)} ${tidy(user.last)}`;
  const login = user.login.trim().toLowerCase();
  if (!tidy(user.first) || !tidy(user.last)) {
    notify(state, "Not saved.", "A new account needs a first and a last name.");
    return null;
  }
  if (!/^[a-z][a-z'-]*\.[a-z'-]+$/.test(login)) {
    notify(state, "Not saved.", "Sign-in names here are first name, full stop, last name, such as alex.rivera.");
    return null;
  }
  const people = peopleIn(state);
  if (people[login] || Object.values(people).some((person) => loginName(person) === login)) {
    notify(state, "Not saved.", `${login} already exists.`);
    return null;
  }
  if (!user.mustChange) {
    notify(state, "Not saved.", "Tick ‘must change password’. Otherwise you’d know their password for as long as they use it.");
    return null;
  }
  spend(state, 4);
  state.created[login] = {
    name,
    job: "New starter",
    department: user.department,
    password: "Temporary. Must be changed at first sign-in",
    groups: ["All staff"],
  };
  state.person = login;
  if (asked(state, login, "create")) {
    notify(state, "Created.", `${name} has an account. Now add the groups they need.`);
    settle(state);
  } else {
    learn(state, "You made an account nobody asked for. Unused accounts are an easy way in.");
    const text = `Who is ${name}? Check the spelling, and only make accounts someone has asked for.`;
    if (state.current || openJob(state)?.starter) notify(state, "Morgan", text);
    else notify(state, "Created.", `${name} has an account. Now add the groups they need.`);
  }
  return login;
}

/** Only for accounts you made by mistake. */
export function deleteUser(state: State, person: string) {
  delete state.created[person];
  delete state.groups[person];
  delete state.accounts[person];
  state.person = null;
  spend(state, 1);
  notify(state, "Deleted.", "That was only possible because the account was new and empty.");
}

/* ---------- the inbox ---------- */

const AT_ONCE = 4;

/** A few emails at a time. Each one you deal with lets another in. */
export function inbox(state: State) {
  const handled = MAIL.filter(({ id }) => /right|wrong/.test(state.mail[id] ?? "")).length;
  return MAIL.slice(0, AT_ONCE + handled).reverse();
}

export const unread = (state: State) => inbox(state).filter(({ id }) => !state.mail[id]).length;

export function openMail(state: State, id: string) {
  state.message = id;
  state.notice = null;
  state.mail[id] ??= "read";
}

export function judge(state: State, id: string, scam: boolean) {
  const mail = MAIL.find((item) => item.id === id)!;
  spend(state, 1);
  if (scam !== Boolean(mail.scam)) state.mail[id] = "wrong";
  else state.mail[id] = mail.task && !mail.scam ? "doing" : "right";
  settle(state);
}

export function emptyInbox(state: State) {
  state.mail = {};
  state.message = null;
  state.accounts = {};
  state.created = {};
  if (!state.current) state.groups = {};
}

export const isInGroup = (state: State, person: string, group: string) => groupsOf(state, person).includes(group);
export const groupNames = Object.keys(GROUPS);

/* ---------- writing on the ticket ---------- */

export function addNote(state: State, text: string, kind: "work" | "comment") {
  if (!text.trim()) return;
  spend(state, 1);
  progressOf(state)!.log.push({ at: state.now, text: text.trim(), kind });
}

/* ---------- finishing ---------- */

/** Returns true when second line picks it up and will reply shortly. */
export function escalate(state: State): boolean {
  const progress = progressOf(state)!;
  const { escalation } = currentTicket(state)!;
  state.form = null;
  spend(state, 5);
  if (!escalation) {
    spend(state, 15);
    learn(state, "You passed on something first line can fix. It came back, and the person waited longer.");
    notify(state, "Sam", "You can fix this one yourself. Have another look at what you’ve found so far.");
    return false;
  }
  if (progress.flags.fixed) {
    notify(state, "Sam", "This one’s already running again.");
    return false;
  }
  if (escalation.evidence.filter((fact) => progress.pins.includes(fact)).length < escalation.minimum) {
    spend(state, 10);
    learn(state, "You escalated without enough evidence, so second line had to ask. Good notes save everyone time.");
    notify(state, "Sam", "What have you found so far? I need to know who’s affected and what changed before I can start.");
    return false;
  }
  record(state, "Escalated to second line, with evidence.");
  return true;
}

export function secondLineFixes(state: State) {
  const { escalation } = currentTicket(state)!;
  spend(state, 8);
  progressOf(state)!.flags.fixed = true;
  state.restored[escalation!.restores] = state.now;
  record(state, escalation!.log);
  notify(state, "Sam", escalation!.reply);
}

const BLAMING =
  /please (don|keep|store|type|be careful|use less|charge|ring|plan|you)|your end|careful|policy is|against policy|next time|failed the|someone else fixed|very busy|on you if|HR should/i;

export function resolve(state: State, choice: number, filed?: { category: number; code: number }) {
  const ticket = currentTicket(state)!;
  const progress = progressOf(state)!;
  const closing = ticket.closings[choice];
  const name = firstName(ticket.reporter);
  spend(state, 2);
  state.form = null;
  if (!progress.flags.fixed) {
    spend(state, 8);
    learn(state, "You closed the ticket before it was fixed, and it had to be reopened.");
    notify(state, name, "It’s still not working! I’ve asked for the ticket to be reopened.");
    return;
  }
  if (!progress.flags.tested) {
    learn(state, "You closed it before the person had tried it. Always ask them to check first.");
  }
  if (!closing.best) {
    learn(
      state,
      BLAMING.test(closing.text)
        ? `Your last message sounded like you were blaming ${name}. Say what happened, not whose fault it was.`
        : `Your last message left ${name} guessing. Say what happened in plain words.`,
    );
  }
  if (filed) Object.assign(progress.values, filed);
  progress.reply = closing.reply;
  progress.status = "done";
  state.notice = null;
  record(state, "Resolved.");
  if (state.shift) state.shift.results[ticket.id] = !progress.lessons.length && !progress.helped;
}

export const wasClean = (progress: TicketState) => !progress.lessons.length && !progress.helped;

/* ---------- practice calls ---------- */

export function startCall(state: State, id: string) {
  const { shift, jobsDone } = state;
  Object.assign(state, newState("calls", state.mail), { shift, jobsDone });
  state.tickets[id] = newTicketState();
  state.ringing = id;
}

export function startShift(state: State, ids: string[]) {
  state.shift = { ids, index: 0, results: {}, ended: false };
  startCall(state, ids[0]);
}

export function nextCall(state: State) {
  const shift = state.shift!;
  if (shift.index < shift.ids.length - 1) {
    shift.index += 1;
    startCall(state, shift.ids[shift.index]);
  } else {
    shift.ended = true;
    state.current = null;
    showList(state);
  }
}

export function askForHelp(state: State) {
  const progress = progressOf(state)!;
  const step = currentStep(state)!;
  progress.helped = true;
  progress.hintedStep = step.index;
  state.openHint = `${state.current}:${step.index}`;
}



