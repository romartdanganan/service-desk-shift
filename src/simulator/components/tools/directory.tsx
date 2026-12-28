"use client";

import { useState } from "react";
import { live } from "../../conditions";
import {
  addToGroup,
  changeAccount,
  checkIdentity,
  createUser,
  deleteUser,
  groupNames,
  isInGroup,
  jobTodo,
  nextJob,
  progressOf,
  removeFromGroup,
  saveRecoveryEmail,
  turnAway,
} from "../../engine";
import { update } from "../../store";
import type { State } from "../../types";
import { GROUPS, accountOf, currentTicket, groupsOf, loginName, peopleIn, personById } from "../../world";
import { Explain } from "../explain";
import { Actions, PinButton, SideList, showChosen, type ToolProps } from "../parts";

export function Directory({ state }: ToolProps) {
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  // While you're on a ticket, the ticket comes first.
  const free = !state.current || progressOf(state)?.status === "done";
  if (state.group) return <GroupPage state={state} name={state.group} />;
  const people = peopleIn(state);
  const matches = Object.entries(people).filter(([, person]) =>
    `${person.name} ${person.department}`.toLowerCase().includes(search.toLowerCase()),
  );
  // Grouped by department, as organisational units are. Whoever you're helping comes first.
  const reporter = currentTicket(state)?.reporter;
  const heading = (id: string) => (id === reporter ? "On this ticket" : people[id].department);
  matches.sort(
    ([a, one], [b, two]) =>
      Number(b === reporter) - Number(a === reporter) ||
      heading(a).localeCompare(heading(b)) ||
      one.name.localeCompare(two.name),
  );
  const status = (id: string) => {
    const account = accountOf(state, id);
    return account.disabled ? "Disabled" : account.locked ? "Locked" : undefined;
  };
  return (
    <>
    {free && <AccountJobs state={state} />}
    <div className="columns">
      <SideList
        items={matches.map(([id, person]) => ({
          id,
          title: person.name,
          heading: heading(id),
          detail: status(id),
          chosen: id === state.person && !adding,
        }))}
        onChoose={(id) => {
          setAdding(false);
          update((draft) => {
            draft.person = id;
            draft.identityResult = null;
            draft.notice = null;
          });
        }}
      >
        <label htmlFor="find" className="hidden-label">
          Find someone
        </label>
        <input
          id="find"
          type="text"
          autoComplete="off"
          placeholder="Find someone"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <button type="button" className="new-user" aria-current={adding} onClick={(event) => {
            setAdding(true);
            showChosen(event.currentTarget);
          }}>
          + New user
        </button>
        {!matches.length && <p className="soft">Nobody by that name.</p>}
      </SideList>
      {adding ? (
        <NewUser state={state} onDone={() => setAdding(false)} />
      ) : state.person && people[state.person] ? (
        <Account key={state.person} state={state} id={state.person} />
      ) : (
        <div className="pad soft">Choose someone to see their account. You can change anyone’s, whenever you like.</div>
      )}
    </div>
    </>
  );
}

/** Someone to help, whenever you want one. */
function AccountJobs({ state }: { state: State }) {
  const { job } = state;
  const done = state.jobsDone.length;
  if (!job) {
    return (
      <div className="job">
        <p>
          <b>Practise on real requests.</b> Forgotten passwords, locked accounts, new starters and leavers. They never
          run out.
        </p>
        <button type="button" className="btn" onClick={() => update((draft) => nextJob(draft))}>
          {done ? "Next job" : "Give me a job"}
        </button>
      </div>
    );
  }
  if (job.finished) {
    return (
      <div className="job" role="status">
        <p>
          <b>{job.finished}</b> <span className="soft">{done === 1 ? "1 job done" : `${done} jobs done`}</span>
        </p>
        <button type="button" className="btn" onClick={() => update((draft) => nextJob(draft))}>
          Next job
        </button>
      </div>
    );
  }
  return (
    <div className="job">
      <div>
        <p className="soft small">
          {job.how}, {job.from}
        </p>
        <p>{job.words}</p>
        <ul>
          {jobTodo(state).map(({ text, done }) => (
            <li key={text} data-done={done}>
              {done && <span className="hidden-label">Done: </span>}
              {text}
            </li>
          ))}
        </ul>
      </div>
      {job.number && (
        <button type="button" className="btn quiet" onClick={() => update(turnAway)}>
          It isn’t them. Say no
        </button>
      )}
    </div>
  );
}

function Account({ state, id }: { state: State; id: string }) {
  const person = peopleIn(state)[id];
  const account = accountOf(state, id);
  const ticket = currentTicket(state);
  const progress = progressOf(state);
  const details = ticket?.accountDetails?.[id] ?? [];
  const has = (label: string) => details.some(([name]) => name.startsWith(label));
  const verified = progress?.flags.verified && id === ticket?.reporter;
  const groups = groupsOf(state, id);
  const access = ticket?.groupAccess;
  const missing = access?.fact && access.person === id && !groups.includes(access.group);

  return (
    <div className="pad">
      <h2>{person.name}</h2>
      <p className="soft">
        {person.job}, {person.department}
      </p>
      <dl className="facts">
        <Detail label="User logon name">{person.service ? person.name : `${loginName(person)}@acmeco.example`}</Detail>
        {(!has("Account") || account.disabled) && (
          <Detail label="Account">
            {account.disabled ? "Disabled" : account.locked ? "Locked, too many wrong passwords" : "On, not locked"}
          </Detail>
        )}
        {details.map(([label, value, fact]) => (
          <Detail key={label} label={label}>
            {live(value, progress)} <PinButton state={state} fact={fact} />
          </Detail>
        ))}
        <Detail label="Password">
          {account.reset ? "Temporary. Must be changed at next sign-in" : person.password}{" "}
          {person.service && state.role === "sam" && <PinButton state={state} fact="rotated" />}
        </Detail>
        {!person.service && (
          <>
            <Detail label="Staff number">
              {!person.staffNumber
                ? "Not given yet"
                : verified
                  ? `${person.staffNumber}, checked`
                  : "Hidden. Use the identity check"}
            </Detail>
            {person.manager && !has("Manager") && <Detail label="Manager">{person.manager}</Detail>}
            {!has("Two") && <Detail label="Two-step sign-in (MFA)">On</Detail>}
          </>
        )}
      </dl>

      {!person.service && <IdentityCheck state={state} id={id} />}
      {ticket?.recovery?.person === id && <RecoveryEmail state={state} id={id} />}
      <Actions state={state} actions={ticket?.accountActions?.[id]} />
      {/* When the ticket has its own buttons for someone, those are the ones to use. */}
      {!person.service && !ticket?.accountActions?.[id] && <AccountTasks state={state} id={id} />}

      <h3>Member of</h3>
      <p className="soft">What this account can open. Press one to see it.</p>
      <ul className="groups">
        {groups.map((name) => (
          <li key={name}>
            {GROUPS[name] ? (
              <button type="button" className="link" onClick={() => update((draft) => void (draft.group = name))}>
                {name}
              </button>
            ) : (
              name
            )}
            {GROUPS[name] && !person.service && (
              <button
                type="button"
                className="link soft"
                aria-label={`Remove from ${name}`}
                onClick={() => update((draft) => removeFromGroup(draft, id, name))}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {missing && (
        <p className="observation">
          {access.group} isn’t in this list. <PinButton state={state} fact={access.fact} />
        </p>
      )}
      {!person.service && <AddToGroup state={state} id={id} />}
    </div>
  );
}

/** What Active Directory lets you do to any account. Whether you should is up to you. */
function AccountTasks({ state, id }: { state: State; id: string }) {
  const account = accountOf(state, id);
  const change = (job: Parameters<typeof changeAccount>[2]) => () => update((draft) => changeAccount(draft, id, job));
  return (
    <div className="actions">
      <button type="button" className="btn quiet" onClick={change("unlock")}>
        Unlock account
      </button>
      <button type="button" className="btn quiet" onClick={change("reset")}>
        Reset password
      </button>
      <button type="button" className="btn quiet" onClick={change(account.disabled ? "enable" : "disable")}>
        {account.disabled ? "Enable account" : "Disable account"}
      </button>
      {state.created[id] && (
        <button type="button" className="btn quiet" onClick={() => update((draft) => deleteUser(draft, id))}>
          Delete
        </button>
      )}
    </div>
  );
}

function NewUser({ state, onDone }: { state: State; onDone: () => void }) {
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [login, setLogin] = useState<string | null>(null);
  const suggested = [first, last]
    .map((part) => part.trim().toLowerCase().replace(/\s+/g, "-"))
    .filter(Boolean)
    .join(".");
  const departments = [...new Set(Object.values(peopleIn(state)).map((person) => person.department))].sort();
  return (
    <form
      className="pad new-account"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const made = update((draft) =>
          createUser(draft, {
            first,
            last,
            login: login ?? suggested,
            department: String(data.get("department")),
            mustChange: data.has("must-change"),
          }),
        );
        if (made) onDone();
      }}
    >
      <h2>New user</h2>
      <p className="soft">Use the spelling you were given. It becomes their sign-in name and email address.</p>
      <div className="two-fields">
        <div>
          <label htmlFor="first-name">First name</label>
          <input id="first-name" type="text" autoComplete="off" value={first} onChange={(e) => setFirst(e.target.value)} />
        </div>
        <div>
          <label htmlFor="last-name">Last name</label>
          <input id="last-name" type="text" autoComplete="off" value={last} onChange={(e) => setLast(e.target.value)} />
        </div>
      </div>
      <label htmlFor="logon-name">User logon name</label>
      <div className="logon">
        <input
          id="logon-name"
          type="text"
          autoComplete="off"
          autoCapitalize="off"
          value={login ?? suggested}
          onChange={(event) => setLogin(event.target.value)}
        />
        <span>@acmeco.example</span>
      </div>
      <label htmlFor="department">
        Department <small>Active Directory keeps each one in its own folder, called an organisational unit</small>
      </label>
      <select id="department" name="department">
        {departments.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      <p className="soft temp">A temporary password is made for you.</p>
      <label className="tick">
        <input type="checkbox" name="must-change" defaultChecked />
        <span>User must change password at next sign-in</span>
      </label>
      <div className="bar">
        <button className="btn">Create</button>
        <button type="button" className="btn quiet" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function IdentityCheck({ state, id }: { state: State; id: string }) {
  const [typed, setTyped] = useState("");
  const result = state.identityResult?.person === id ? state.identityResult.text : "";
  return (
    <form
      className="inline-form"
      onSubmit={(event) => {
        event.preventDefault();
        update((draft) => {
          draft.notice = null;
          checkIdentity(draft, id, typed);
        });
      }}
    >
      <label htmlFor="identity">Identity check</label>
      <div>
        <input
          id="identity"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Staff number they gave you"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <button className="btn quiet">Check</button>
      </div>
      <p role="status">{result}</p>
    </form>
  );
}

function RecoveryEmail({ state, id }: { state: State; id: string }) {
  const recovery = currentTicket(state)!.recovery!;
  const corrected = progressOf(state)?.flags.mail;
  const [typed, setTyped] = useState(corrected ? recovery.correct : (personById(id).email ?? ""));
  return (
    <form
      className="inline-form"
      onSubmit={(event) => {
        event.preventDefault();
        update((draft) => saveRecoveryEmail(draft, id, typed));
      }}
    >
      <label htmlFor="recovery">
        Recovery email <small>Where password reset links are sent</small>
      </label>
      <div>
        <input
          id="recovery"
          type="text"
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <button className="btn quiet">Save</button>
      </div>
      {!corrected && <PinButton state={state} fact={recovery.fact} />}
    </form>
  );
}

function AddToGroup({ state, id }: { state: State; id: string }) {
  const options = groupNames.filter((name) => !isInGroup(state, id, name));
  return (
    <details className="more">
      <summary>Add to a group</summary>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          const group = String(new FormData(event.currentTarget).get("group"));
          update((draft) => addToGroup(draft, id, group));
        }}
      >
        <label htmlFor="add-group" className="hidden-label">
          Group
        </label>
        <div>
          <select id="add-group" name="group">
            {options.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <button className="btn quiet">Add</button>
        </div>
      </form>
    </details>
  );
}

function GroupPage({ state, name }: { state: State; name: string }) {
  const group = GROUPS[name];
  const people = peopleIn(state);
  const members = Object.keys(people).filter((id) => isInGroup(state, id, name));
  return (
    <div className="pad">
      <button type="button" className="link" onClick={() => update((draft) => void (draft.group = null))}>
        Back to people
      </button>
      <h2>{name}</h2>
      <p>{group.description}.</p>
      <dl className="facts">
        <Detail label="Owner, who approves access">{personById(group.owner).name}</Detail>
        <Detail label="Members you know">{members.map((id) => people[id].name).join(", ") || "Nobody here"}</Detail>
      </dl>
      {group.recentChange && (
        <>
          <h3>Recent changes</h3>
          <p className="observation">
            <Explain>{`${group.recentChange}.`}</Explain>
            <PinButton state={state} fact={group.fact} />
          </p>
        </>
      )}
    </div>
  );
}
