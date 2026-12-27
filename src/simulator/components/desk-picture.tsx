import { FLOORS } from "../data/lights-on";
import { notes, type MyDesk } from "../desk";
import type { Scores } from "../store";
import { DESK_ITEMS } from "../data/desk-items";

// The drawing of your desk. It keeps its own colours in every theme, like
// a picture on a wall. The building outside is the one in Lights on, and
// its windows are the commands you've worked out.

const INK = "#1d2230";
const NOTE_COLOURS = ["#ffd772", "#ffffff", "#f7b5a8", "#bfe0d2"];

export function DeskPicture({ desk, scores }: { desk: MyDesk; scores: Scores }) {
  const has = (id: MyDesk["owned"][number]) => desk.owned.includes(id);
  const wall = notes(scores).slice(-15);
  const things = DESK_ITEMS.filter((item) => has(item.id)).map((item) => item.name.toLowerCase());
  const label =
    `Your desk, with a computer${things.length ? `, ${things.join(", ")}` : " and not much else"}. ` +
    `${wall.length || "No"} thank-you ${wall.length === 1 ? "note" : "notes"} on the wall.`;

  return (
    <svg viewBox="0 0 960 380" className="desk-picture" role="img" aria-label={label}>
      <rect width="960" height="380" fill="#c7d6d8" />
      <Window desk={desk} />

      {/* Pinboard */}
      <rect x="292" y="26" width="392" height="104" rx="4" fill="#b98a5b" />
      <rect x="299" y="33" width="378" height="90" rx="2" fill="#d6ab7c" />
      {wall.map((note, index) => {
        const x = 308 + (index % 8) * 46;
        const y = 39 + Math.floor(index / 8) * 42;
        return (
          <g key={note.id} transform={`rotate(${((index * 7) % 9) - 4} ${x + 18} ${y + 17})`}>
            <rect x={x} y={y} width="36" height="35" fill={NOTE_COLOURS[index % NOTE_COLOURS.length]} />
            <path d={`M${x + 6} ${y + 13}h24M${x + 6} ${y + 20}h19M${x + 6} ${y + 27}h22`} stroke={INK} opacity=".45" />
            <circle cx={x + 18} cy={y + 4} r="2.6" fill="#d5152e" />
          </g>
        );
      })}

      {/* Clock */}
      <circle cx="782" cy="78" r="36" fill="#fff" stroke={INK} strokeWidth="6" />
      <path d="M782 78V54M782 78l-17 8" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="782" cy="78" r="3.5" fill="#d5152e" />

      {has("lamp") && <polygon className="arrived" points="112,176 178,176 262,318 30,318" fill="#ffd772" opacity=".5" />}

      {/* Desk */}
      <rect y="318" width="960" height="62" fill="#8a5a37" />
      <rect y="306" width="960" height="16" fill="#b87b4b" />
      {has("tidy") ? (
        <path className="arrived" d="M470 322v36h330v22" fill="none" stroke={INK} strokeWidth="6" />
      ) : (
        <g fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round">
          <path d="M448 322c-40 60 90 60 40 22s60-26 92 14-60 30-20-10 110-10 90 34" />
          <path d="M500 322c60 20-90 54-20 46s140-60 170-26-90 40-40 8 80 0 130 30" stroke="#d5152e" />
          <path d="M478 322c20 70 160 20 200 20s-40 40 20 26 60-20 90 12" stroke="#f0e9da" />
        </g>
      )}

      {/* First screen */}
      <path d="M452 270h44l8 36h-60z" fill="#5b6374" />
      <rect x="364" y="142" width="220" height="134" rx="8" fill={INK} />
      <rect x="373" y="151" width="202" height="116" rx="2" fill="#f6f6f6" />
      <rect x="373" y="151" width="30" height="116" fill="#dfe2e6" />
      <path d="M380 164h16M380 178h16M380 192h16" stroke="#8b8e92" strokeWidth="4" />
      <path d="M416 168h92" stroke={INK} strokeWidth="6" />
      <path d="M416 188h138M416 204h124M416 220h132" stroke="#b5b9be" strokeWidth="4" />
      <rect x="416" y="238" width="52" height="16" rx="3" fill={INK} />

      {has("screen") && (
        <g className="arrived">
          <path d="M684 270h40l8 36h-56z" fill="#5b6374" />
          <rect x="604" y="150" width="200" height="126" rx="8" fill={INK} />
          <rect x="613" y="159" width="182" height="108" rx="2" fill="#26304a" />
          <rect x="626" y="172" width="104" height="22" rx="8" fill="#8fa3cf" />
          <rect x="676" y="202" width="106" height="22" rx="8" fill="#fff" />
          <rect x="626" y="232" width="82" height="22" rx="8" fill="#8fa3cf" />
        </g>
      )}

      {has("keyboard") ? (
        <g className="arrived">
          <path d="M376 292h196l10 18H366z" fill="#d5152e" />
          <path d="M385 297h178M380 303h188" stroke="#fff" strokeWidth="4" strokeDasharray="9 3" />
        </g>
      ) : (
        <path d="M392 298h164l8 10H384z" fill="#5b6374" />
      )}
      <ellipse cx="606" cy="304" rx="13" ry="6" fill="#5b6374" />

      {has("headset") && (
        <g className="arrived" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round">
          <path d="M302 292v-22a26 26 0 0 1 52 0v22" />
          <path d="M302 280v18M354 280v18" strokeWidth="15" />
          <path d="M302 300q4 8 20 6" strokeWidth="4" />
        </g>
      )}
      {has("lamp") && (
        <g className="arrived">
          <path d="M96 306h62" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <path d="M126 304 96 226l48-62" fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <path d="M122 154h46l18 26h-82z" fill="#d5152e" />
        </g>
      )}
      {has("mug") && (
        <g className="arrived">
          <path d="M260 280h12a8 8 0 0 1 0 18h-12" fill="none" stroke="#d5152e" strokeWidth="5" />
          <rect x="230" y="272" width="34" height="35" rx="4" fill="#d5152e" />
          <path className="steam" d="M240 264q-5-7 0-13t0-13M253 264q-5-7 0-13t0-13" fill="none" stroke="#fff" strokeWidth="3" />
        </g>
      )}
      {has("plant") && (
        <g className="arrived">
          <g fill="#2f7a55">
            <path d="M890 262c-40-10-58-44-52-76 32 8 54 40 52 76Z" />
            <path d="M890 262c-6-44 8-84 34-104 14 34 0 82-34 104Z" />
            <path d="M890 264c8-34 34-54 62-54 0 32-28 54-62 54Z" fill="#46976d" />
          </g>
          <path d="M862 260h56l-8 47h-40z" fill="#f0e9da" />
          <path d="M860 258h60v10h-60z" fill="#fff" />
        </g>
      )}
      {has("cat") && (
        <g className="arrived" fill="#e08a3c">
          <path d="M824 300q34 8 30-26" fill="none" stroke="#e08a3c" strokeWidth="9" strokeLinecap="round" />
          <path d="M758 307c-4-40 12-62 36-62s40 28 34 62z" />
          <path d="M744 210l12 10h20l12-10 4 26a24 22 0 0 1-52 0z" />
          <path d="M790 262h20M788 274h26" stroke="#b86722" strokeWidth="5" strokeLinecap="round" />
          <g className="blink" fill={INK}>
            <circle cx="757" cy="232" r="3" />
            <circle cx="775" cy="232" r="3" />
          </g>
          <path d="M763 240h6l-3 4z" fill="#fff" />
        </g>
      )}
    </svg>
  );
}

function Window({ desk }: { desk: MyDesk }) {
  return (
    <>
      <rect x="36" y="22" width="212" height="184" rx="4" fill="#fff" />
      <rect x="46" y="32" width="192" height="164" fill="#1b2440" />
      <circle cx="212" cy="56" r="11" fill="#f3efe2" />
      <path d="M46 196v-58h26v18h18v-40h22v80zM206 196v-72h32v72z" fill="#2b3657" />
      <rect x="98" y="84" width="116" height="112" fill="#3a4770" />
      {FLOORS.toReversed().map((floor, row) =>
        floor.lights.map((light, column) => (
          <rect
            key={light.id}
            x={106 + column * 17.5}
            y={94 + row * 31}
            width="12"
            height="19"
            fill={desk.lit[light.id] === "own" ? "#ffd772" : "#1f2949"}
          />
        )),
      )}
      <path d="M142 32v164" stroke="#fff" strokeWidth="6" />
    </>
  );
}
