"use client";

import { useState } from "react";
import { MAIL, type Mail } from "../../data/mail";
import { byEmail, emptyInbox, inbox, judge, openMail, openTool } from "../../engine";
import { update, useSimulator } from "../../store";
import type { State } from "../../types";
import { TICKETS, currentTicket, personById } from "../../world";
import { Explain } from "../explain";
import { SideList, type ToolProps } from "../parts";
import { Conversation } from "./phone";

const THANKS = "thanks:";
const TALK = "talk:";

/** The shared inbox: the open ticket if it came by email, everything else, and thank-yous. */
export function Inbox({ state }: ToolProps) {
  const { scores } = useSimulator();
  const ticket = currentTicket(state);
  const people = ticket && byEmail(ticket) ? [ticket.reporter, ...(ticket.contacts ?? [])] : [];
  const thanks = TICKETS.filter((item) => scores[item.id] === "clean").toReversed();
  const talking = people.length > 0 && !state.message;
  const mail = MAIL.find((item) => item.id === state.message);
  const thanked = thanks.find((item) => THANKS + item.id === state.message);
  const toDo = (id: string) => !/right|wrong/.test(state.mail[id] ?? "");
  const allDone = !MAIL.some(({ id }) => toDo(id));
  const waiting = inbox(state).filter(({ id }) => toDo(id)).length;

  return (
    <div className={talking ? "columns talk mail" : "columns mail"}>
      <SideList
        items={[
          ...people.map((id) => ({
            id: TALK + id,
            title: personById(id).name,
            detail: id === ticket!.reporter ? ticket!.title : personById(id).job,
            chosen: talking && id === (state.contact ?? ticket!.reporter),
            heading: "This ticket",
          })),
          ...inbox(state).map((item) => ({
            id: item.id,
            title: item.from,
            detail: item.subject,
            chosen: item.id === state.message,
            fresh: !state.mail[item.id],
            heading: waiting ? `Inbox, ${waiting} to deal with` : "Inbox",
          })),
          ...thanks.map((item) => ({
            id: THANKS + item.id,
            title: personById(item.reporter).name,
            detail: `Re: ${item.title}`,
            chosen: item.id === thanked?.id,
            heading: "Thank-yous",
          })),
        ]}
        onChoose={(id) =>
          update((draft) => {
            if (id.startsWith(TALK)) {
              draft.message = null;
              draft.contact = id.slice(TALK.length);
            } else if (id.startsWith(THANKS)) draft.message = id;
            else openMail(draft, id);
          })
        }
      />
      {talking ? (
        <Conversation state={state} />
      ) : mail ? (
        <Message key={mail.id} state={state} mail={mail} last={allDone} />
      ) : thanked ? (
        <div className="pad">
          <h2>Re: {thanked.title}</h2>
          <p className="soft">{personById(thanked.reporter).name}</p>
          <p className="mail-body">{thanked.closings.find((closing) => closing.best)!.reply}</p>
        </div>
      ) : (
        <div className="pad">
          {allDone ? (
            <InboxDone state={state} />
          ) : (
            <p className="soft">
              Choose an email. Some are genuine, some are scams, and nothing marks which is which.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function InboxDone({ state }: ToolProps) {
  const right = MAIL.filter(({ id }) => state.mail[id] === "right").length;
  return (
    <>
      <h2>Inbox done.</h2>
      <p>
        You judged {right} of {MAIL.length} correctly.{" "}
        {right < MAIL.length && "Open any of them again to see the signs."}
      </p>
      <div className="bar">
        <button type="button" className="btn quiet" onClick={() => update(emptyInbox)}>
          Start the inbox again
        </button>
      </div>
    </>
  );
}

function Message({ state, mail, last }: { state: State; mail: Mail; last: boolean }) {
  const result = state.mail[mail.id];
  const decided = result === "right" || result === "wrong";
  const [sender, setSender] = useState(false);
  const [target, setTarget] = useState(false);
  return (
    <article className="pad">
      <h2>{mail.subject}</h2>
      <p>
        <b>{mail.from}</b>{" "}
        {sender || decided ? (
          <span className="mail-address">&lt;{mail.address}&gt;</span>
        ) : (
          <button type="button" className="link small" onClick={() => setSender(true)}>
            Show the address
          </button>
        )}
      </p>
      <div className="mail-body">
        {mail.body.map((text) => (
          <p key={text}>
            <Explain>{text}</Explain>
          </p>
        ))}
        {mail.link && (
          <p>
            <span className="mail-link">{mail.link[0]}</span>{" "}
            {target || decided ? (
              <span className="mail-address">really goes to {mail.link[1]}</span>
            ) : (
              <button type="button" className="link small" onClick={() => setTarget(true)}>
                See where it goes, without opening it
              </button>
            )}
          </p>
        )}
        {mail.attachment && <p className="mail-file">{mail.attachment}</p>}
      </div>

      {!decided && result !== "doing" && (
        <div className="bar">
          <button type="button" className="btn quiet" onClick={() => update((draft) => judge(draft, mail.id, true))}>
            Report as a scam
          </button>
          <button type="button" className="btn quiet" onClick={() => update((draft) => judge(draft, mail.id, false))}>
            It’s genuine
          </button>
        </div>
      )}

      <div aria-live="polite">
        {(decided || result === "doing") && (
          <div className="box">
            <h3>
              {result === "wrong"
                ? mail.scam
                  ? "This was a scam."
                  : "This one was genuine."
                : mail.scam
                  ? "Yes, a scam. Reported."
                  : "Yes, it’s genuine."}
            </h3>
            <ul className="bullets">
              {mail.why.map((sign) => (
                <li key={sign}>{sign}</li>
              ))}
            </ul>
            {result === "doing" && (
              <>
                <h3 className="mail-todo">Now do what it asks</h3>
                <ol className="steps">
                  {mail.task!.todo.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <button type="button" className="btn" onClick={() => update((draft) => openTool(draft, "directory"))}>
                  Open Directory
                </button>
              </>
            )}
            {result === "right" && mail.task && !mail.scam && <p className="mail-todo">Done. {mail.task.thanks}</p>}
          </div>
        )}
      </div>
      {last && (
        <div className="mail-end">
          <InboxDone state={state} />
        </div>
      )}
    </article>
  );
}
