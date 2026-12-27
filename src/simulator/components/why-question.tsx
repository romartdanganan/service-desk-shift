"use client";

import { useState } from "react";
import { Explain } from "./explain";

/** It works. Now, do you know why? Asked at the end of every bit of practice. */
export function WhyQuestion({
  person,
  thanks,
  question,
  options,
  right,
  because,
  notes = [],
  children,
}: {
  person: string;
  thanks: string;
  question: string;
  options: string[];
  right: number;
  because: string;
  /** Anything else worth saying about how it went. */
  notes?: string[];
  children: React.ReactNode;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <section className="why box" aria-live="polite">
      <p>
        <b>{person}</b> {thanks}
      </p>
      <h2>{question}</h2>
      {chosen === null ? (
        <div className="why-options">
          {options.map((option, index) => (
            <button key={option} type="button" className="btn quiet" onClick={() => setChosen(index)}>
              {option}
            </button>
          ))}
        </div>
      ) : (
        <>
          <p>
            <b>{chosen === right ? "Yes." : "Not quite."}</b> {chosen !== right && `${options[right]}. `}
            <Explain>{because}</Explain>
          </p>
          {notes.length > 0 && (
            <ul className="bullets">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
          <div className="bar">{children}</div>
        </>
      )}
    </section>
  );
}
