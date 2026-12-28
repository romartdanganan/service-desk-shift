import { describe, expect, it } from "vitest";
import type { AccountJob } from "./data/account-jobs";
import * as engine from "./engine";
import type { State } from "./types";

/** Keeps taking jobs until one of this kind turns up. */
function take(kind: AccountJob["kind"]): State {
  const order = ["reset", "unlock", "starter", "leaver", "access", "stranger", "mover", "back"];
  const state = engine.newState("calls");
  state.jobsDone = order.slice(0, order.indexOf(kind));
  engine.nextJob(state);
  expect(state.job!.kind).toBe(kind);
  return state;
}

function doJob(state: State) {
  const job = state.job!;
  const { person, kind, number, starter } = job;
  if (number) engine.checkIdentity(state, person, number);
  if (kind === "stranger") return engine.turnAway(state);
  if (kind === "reset" || kind === "unlock") engine.changeAccount(state, person, kind);
  if (kind === "leaver") engine.changeAccount(state, person, "disable");
  if (kind === "back") engine.changeAccount(state, person, "enable");
  if (starter) engine.createUser(state, { ...starter, login: person, mustChange: true });
  for (const group of job.remove ?? []) engine.removeFromGroup(state, person, group);
  for (const group of job.add ?? []) engine.addToGroup(state, person, group);
}

describe("account jobs", () => {
  it("never run out, and can always be done", () => {
    const state = engine.newState("calls");
    for (let count = 1; count <= 150; count++) {
      engine.nextJob(state);
      expect(engine.jobTodo(state).some(({ done }) => !done), state.job!.words).toBe(true);
      doJob(state);
      expect(state.job!.finished, `${state.job!.kind}: ${state.job!.words}`).toBeTruthy();
      expect(state.job!.finished).not.toMatch(/never checked|stranger can/);
      expect(state.jobsDone).toHaveLength(count);
    }
  });

  it("says so when you skip the identity check", () => {
    const state = take("reset");
    engine.changeAccount(state, state.job!.person, "reset");
    expect(state.job!.finished).toMatch(/never checked/);
  });

  it("lets a stranger in if you don't check, and won't turn away someone real", () => {
    const fooled = take("stranger");
    engine.changeAccount(fooled, fooled.job!.person, "reset");
    expect(fooled.job!.finished).toMatch(/a stranger can get into/);
    const real = take("unlock");
    engine.turnAway(real);
    expect(real.job!.finished).toBeUndefined();
  });

  it("lets you change anyone at any time, without being told off", () => {
    const state = engine.newState("calls");
    engine.changeAccount(state, "jamie", "reset");
    expect(state.notice!.text).toMatch(/fine for practice/);
    engine.createUser(state, { first: "Pat", last: "Lowe", login: "pat.lowe", department: "Sales", mustChange: true });
    engine.addToGroup(state, "pat.lowe", "Sales");
    expect(engine.isInGroup(state, "pat.lowe", "Sales")).toBe(true);
    expect(state.notice!.from).not.toBe("Morgan");
  });

  it("can be done by typing, too", () => {
    const state = take("unlock");
    const { person, number } = state.job!;
    engine.checkIdentity(state, person, number!);
    engine.typeCommand(state, `net user ${person} /domain /active:yes`, false);
    expect(state.job!.finished).toBeTruthy();
  });
});
