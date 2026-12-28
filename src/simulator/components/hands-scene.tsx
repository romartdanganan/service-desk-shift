"use client";

import { useEffect, useRef, useState } from "react";
import {
  PLUG_NAMES,
  fits,
  isOnline,
  lookOf,
  portLit,
  type Device,
  type End,
  type Look,
  type Thing,
  type View,
  type World,
} from "../hands";
import type { Do } from "../hands-guide";

/** What you've picked: one end of a cable, or a device to look at. */
export type Picked = { thing: string; end: number } | { device: string } | null;

type Props = {
  world: World;
  view: View;
  picked: Picked;
  /** What the guide wants you to do next, so the picture can point at it. */
  next: Do | null;
  onPick: (picked: Picked) => void;
  onConnect: (thing: string, end: number, socket: string) => void;
  onDrop: (thing: string, end: number, x: number, y: number) => void;
};

const GREEN = "#35c46a";
const OFF = "#5b6068";

/** Drag a plug to a socket, or tap one and then the other. The Enter key works like a tap. */
export function Scene({ world, view, picked, next, onPick, onConnect, onDrop }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ thing: string; end: number; x: number; y: number; moved: boolean } | null>(null);
  const held = drag?.moved ? drag : picked && "thing" in picked ? picked : null;
  const sockets = Object.entries(world.sockets).filter(([, socket]) => socket.view === view);
  // Anything lying loose goes on top, so you can always pick it up.
  const isLoose = ({ ends }: Thing) => Number(ends.every(({ at }) => !at));
  const things = Object.entries(world.things)
    .filter(([, thing]) => thing.where === view)
    .sort(([, a], [, b]) => isLoose(a) - isLoose(b));
  const devices = Object.entries(world.devices).filter(([, device]) => device.view === view);

  const pointer = drag?.moved ? null : pointAt(world, view, next);
  // Once you've picked the plug, its socket is what you need to see.
  const holding = next !== null && "plug" in next && picked !== null && "thing" in picked && picked.thing === next.plug && picked.end === next.end;
  const target = pointer && (holding ? pointer : (pointer.from ?? pointer));
  const [targetX, targetY] = [target?.x ?? null, target?.y ?? null];
  // On a phone only part of the picture shows, so bring the right part over.
  useEffect(() => {
    const box = svg.current?.parentElement;
    if (!box || targetX === null || targetY === null || box.scrollWidth <= box.clientWidth) return;
    box.scrollTo({ left: (targetX / 1000) * box.scrollWidth - box.clientWidth / 2, behavior: "smooth" });
    // The guide stays at the top of the screen, so keep clear of that too.
    const y = box.getBoundingClientRect().top + (targetY / 600) * box.scrollHeight;
    if (y < 280 || y > window.innerHeight - 60) window.scrollBy({ top: y - Math.max(320, window.innerHeight * 0.55), behavior: "smooth" });
  }, [targetX, targetY]);

  const point = (event: React.PointerEvent) => {
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: Math.max(20, Math.min(980, at.x)), y: Math.max(20, Math.min(585, at.y)) };
  };

  function move(event: React.PointerEvent) {
    if (!drag) return;
    const { x, y } = point(event);
    const end = world.things[drag.thing].ends[drag.end];
    setDrag({ ...drag, x, y, moved: drag.moved || Math.hypot(x - end.x, y - end.y) > 24 });
  }

  function drop() {
    if (!drag) return;
    setDrag(null);
    if (!drag.moved) return;
    onPick({ thing: drag.thing, end: drag.end });
    const near = sockets
      .filter(([id]) => fits(world, drag.thing, drag.end, id))
      .map(([id, { x, y }]) => ({ id, away: Math.hypot(x - drag.x, y - drag.y) }))
      .sort((a, b) => a.away - b.away)[0];
    if (near && near.away < 46) onConnect(drag.thing, drag.end, near.id);
    else onDrop(drag.thing, drag.end, drag.x, drag.y);
  }

  const place = (thing: string, end: number): End => {
    const real = world.things[thing].ends[end];
    return drag?.moved && drag.thing === thing && drag.end === end ? { ...real, at: null, x: drag.x, y: drag.y } : real;
  };
  const isUp = ({ at }: End) => at === null || Boolean(world.sockets[at].up);
  const chosen = (thing: string) => picked !== null && "thing" in picked && picked.thing === thing;

  const where = ({ at, half }: End) => (at ? `in ${world.sockets[at].label}${half ? ", but not all the way" : ""}` : "not plugged in");

  return (
    <div className="scene">
      <svg
        ref={svg}
        viewBox="0 0 1000 600"
        role="group"
        aria-label="The place you’re working in. Pick a plug, then a socket."
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={() => setDrag(null)}
      >
        <Background view={view} />
        {devices.map(([id, device]) => (
          <g
            key={id}
            role="button"
            tabIndex={0}
            aria-label={`Look at ${device.name.replace(/^The/, "the")}`}
            className="device"
            data-picked={picked !== null && "device" in picked && picked.device === id}
            onClick={() => onPick({ device: id })}
            onKeyDown={pressed(() => onPick({ device: id }))}
          >
            <Drawing device={device} look={lookOf(world, id)} world={world} id={id} />
          </g>
        ))}
        {sockets.map(([id, { type, x, y, up, label }]) => {
          const target = held !== null && fits(world, held.thing, held.end, id);
          const tall = type === "memory";
          const use = () => held && target && onConnect(held.thing, held.end, id);
          return (
            <g
              key={id}
              transform={`translate(${x} ${y})`}
              className="socket"
              data-target={target}
              data-dark={world.devices[world.sockets[id].on].kind.match(/wall|laptop/) ? true : undefined}
              {...(target
                ? { role: "button", tabIndex: 0, "aria-label": `Plug it into ${label}`, onClick: use, onKeyDown: pressed(use) }
                : {})}
            >
              {target && <rect x="-24" y={tall ? -116 : -24} width="48" height={tall ? 232 : 48} fill="transparent" />}
              <rect x={tall ? -9 : -15} y={tall ? -108 : -8} width={tall ? 18 : 30} height={tall ? 216 : 16} rx="3" className="hole" />
              <text y={tall ? 128 : up ? 25 : -14} textAnchor="middle">
                {shortLabel(world, id)}
              </text>
              {world.devices[world.sockets[id].on].kind === "switch" && (
                <circle cx="0" cy="38" r="6" fill={portLit(world, id) ? GREEN : OFF} />
              )}
            </g>
          );
        })}
        {things.map(([id, thing]) => (
          <Cable key={id} id={id} thing={thing} ends={thing.ends.map((_, end) => place(id, end))} isUp={isUp} chosen={chosen(id)} />
        ))}
        {things.map(([id, thing]) =>
          thing.ends.map((_, end) => {
            const at = place(id, end);
            const pick = () => onPick({ thing: id, end });
            return (
              <g
                key={`${id}${end}`}
                role="button"
                tabIndex={0}
                aria-label={`${thing.name}${thing.ends.length > 1 ? `, ${PLUG_NAMES[at.type]} end` : ""}, ${where(at)}`}
                aria-pressed={picked !== null && "thing" in picked && picked.thing === id && picked.end === end}
                className="plug"
                transform={`translate(${at.x} ${at.y})`}
                style={{ pointerEvents: drag?.moved ? "none" : undefined }}
                onKeyDown={pressed(pick)}
                onPointerDown={(event) => {
                  event.preventDefault();
                  svg.current!.setPointerCapture(event.pointerId);
                  pick();
                  setDrag({ thing: id, end, ...point(event), moved: false });
                }}
              >
                <PlugShape end={at} up={isUp(at)} thing={thing} />
              </g>
            );
          }),
        )}
        {pointer && <Pointer {...pointer} />}
      </svg>
    </div>
  );
}

type Spot = { x: number; y: number; w: number; h: number };

/** The part of the picture the next step is about. */
function pointAt(world: World, view: View, next: Do | null): (Spot & { from?: Spot }) | null {
  if (!next) return null;
  const deviceId = "look" in next ? next.look : "press" in next ? next.press : "touch" in next ? next.touch : "swap" in next ? next.swap : null;
  if (deviceId) {
    const { x, y, w, h, view: at, kind } = world.devices[deviceId];
    // The power strip is covered in plugs, so point at its switch.
    if (kind === "strip") return at === view ? { x: x + w - 31, y: y + 22, w: 48, h: 42 } : null;
    return at === view ? { x: x + w / 2, y: y + h / 2 + (kind === "screen" ? 7 : 0), w: w + 24, h: h + (kind === "screen" ? 66 : 24) } : null;
  }
  const plugSpot = (thing: string, end: number): Spot => {
    const { type, at, x, y } = world.things[thing].ends[end];
    if (type === "memory") return at ? { x, y, w: 56, h: 244 } : { x, y, w: 244, h: 56 };
    return { x, y: y + (at === null || world.sockets[at].up ? -14 : 14), w: 52, h: 70 };
  };
  const thing = "plug" in next ? next.plug : "unplug" in next ? next.unplug : "push" in next ? next.push : "test" in next ? next.test : "faulty" in next ? next.faulty : null;
  if (!thing || world.things[thing].where !== view) return null;
  const from = plugSpot(thing, "end" in next ? next.end : 0);
  if (!("into" in next)) return from;
  const { x, y, type } = world.sockets[next.into];
  return { x, y, w: 50, h: type === "memory" ? 236 : 40, from };
}

function Pointer({ x, y, w, h, from }: Spot & { from?: Spot }) {
  const ring = (spot: Spot) => <rect x={spot.x - spot.w / 2} y={spot.y - spot.h / 2} width={spot.w} height={spot.h} rx="12" />;
  if (!from) return <g className="pointer">{ring({ x, y, w, h })}</g>;
  // An arrow from the plug to its socket, bowed so it doesn't hide the cable.
  const away = Math.hypot(x - from.x, y - from.y) || 1;
  const bend = Math.min(60, away * 0.25);
  const middle = { x: (x + from.x) / 2 + ((y - from.y) / away) * bend, y: (y + from.y) / 2 - ((x - from.x) / away) * bend };
  const angle = (Math.atan2(y - middle.y, x - middle.x) * 180) / Math.PI;
  return (
    <g className="pointer">
      {ring(from)}
      {ring({ x, y, w, h })}
      <path d={`M${from.x} ${from.y}Q${middle.x} ${middle.y} ${x} ${y}`} className="way" />
      <path d="M-24-11L0 0l-24 11z" className="tip" transform={`translate(${x} ${y}) rotate(${angle})`} />
    </g>
  );
}

const pressed = (action: () => void) => (event: React.KeyboardEvent) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  action();
};

/** What's printed beside a socket. */
function shortLabel(world: World, id: string) {
  const { type, label, on } = world.sockets[id];
  const { kind } = world.devices[on];
  if (kind === "wall" || kind === "panel") return label;
  if (kind === "switch") return label.replace("port ", "");
  if (type === "mains") return "";
  if (type === "memory") return label.replace("slot ", "");
  const count = label.match(/ (\d) socket$/)?.[1];
  const name = type === "displayport" ? "DP" : PLUG_NAMES[type];
  return count ? `${name} ${count}` : name;
}

function PlugShape({ end, up, thing }: { end: End; up: boolean; thing: Thing }) {
  if (end.type === "memory") {
    return (
      <g transform={end.at ? (end.half ? "translate(9 -6) rotate(2.5)" : "") : "rotate(90)"}>
        <rect x="-22" y="-116" width="44" height="232" fill="transparent" />
        <rect x="-10" y="-106" width="20" height="212" rx="2" fill={thing.colour} className="body" />
        {[-88, -50, -12, 26, 64].map((y) => (
          <rect key={y} x="-6" y={y} width="12" height="26" rx="1" fill="#14181d" />
        ))}
        <circle r="10" cy="-106" fill="#fff" stroke="#14181d" />
        <text y="-101" textAnchor="middle" transform={end.at ? undefined : "rotate(-90 0 -106)"}>
          {thing.mark}
        </text>
      </g>
    );
  }
  const gap = end.half ? 13 : 0;
  return (
    <g transform={`scale(1 ${up ? -1 : 1}) translate(0 ${gap})`}>
      <rect x="-24" y="-14" width="48" height="58" fill="transparent" />
      <rect x="-9" y="-6" width="18" height="14" rx="1.5" fill="#c6cad0" stroke="#7b8088" />
      <rect x="-13" y="6" width="26" height="30" rx="6" fill={thing.colour} className="body" />
      {thing.mark && (
        <text y={up ? -16 : 26} textAnchor="middle" transform={up ? "scale(1 -1)" : undefined} className="mark">
          {thing.mark}
        </text>
      )}
    </g>
  );
}

function Cable({ id, thing, ends, isUp, chosen }: { id: string; thing: Thing; ends: End[]; isUp: (end: End) => boolean; chosen: boolean }) {
  if (ends[0].type === "memory") return null;
  const start = (end: End) => ({ x: end.x, y: end.y + (isUp(end) ? -34 : 34), dir: isUp(end) ? -1 : 1 });
  const a = start(ends[0]);
  // A keyboard or mouse has its other end on the desk.
  const b = ends[1] ? start(ends[1]) : { x: id === "mouse" ? 322 : 190, y: 412, dir: -1 };
  const slack = 34 + Math.hypot(a.x - b.x, a.y - b.y) * 0.22;
  const path = `M${a.x} ${a.y}C${a.x} ${a.y + a.dir * slack} ${b.x} ${b.y + b.dir * slack} ${b.x} ${b.y}`;
  return (
    <g className="cable" data-chosen={chosen}>
      <path d={path} className="casing" />
      <path d={path} stroke={thing.colour} />
      {id === "keyboard" && (
        <g className="solid">
          <path d="M92 412h196l10 26H78z" fill="#2c2f34" />
          <path d="M100 419h180M96 425h190M92 431h198" stroke="#8b9099" strokeWidth="2.5" strokeDasharray="9 3" />
        </g>
      )}
      {id === "mouse" && <ellipse cx="322" cy="425" rx="14" ry="11" fill="#2c2f34" />}
    </g>
  );
}

function Background({ view }: { view: View }) {
  if (view === "cupboard") {
    return (
      <>
        <rect width="1000" height="600" fill="#d9dbe0" />
        <path d="M60 20h880v560H60z" fill="#3a3e45" />
        <path d="M90 30h820v540H90z" fill="#23262b" />
        {[50, 105, 160, 385, 440, 520, 550].map((y) => (
          <g key={y} fill="#6a6f78">
            <circle cx="75" cy={y} r="4" />
            <circle cx="925" cy={y} r="4" />
          </g>
        ))}
      </>
    );
  }
  if (view === "inside") {
    return (
      <>
        <rect width="1000" height="600" fill="#e8e4db" />
        <rect y="478" width="1000" height="122" fill="#b98d5e" />
        <rect y="478" width="1000" height="5" fill="#d1a677" />
      </>
    );
  }
  return (
    <>
      <rect width="1000" height="600" fill="#e8e4db" />
      <rect y="560" width="1000" height="40" fill="#a9a398" />
      <rect y="548" width="1000" height="12" fill="#f7f5f0" />
      <path d="M50 455h26v110H50zM924 455h26v110h-26z" fill="#8a6540" />
      <path d="M44 392h912l24 52H20z" fill="#c99c6b" />
      <rect x="20" y="444" width="960" height="14" fill="#a87c4e" />
    </>
  );
}

function Drawing({ device, look, world, id }: { device: Device; look: Look; world: World; id: string }) {
  const { x, y, w, h, kind } = device;
  switch (kind) {
    case "screen":
      return (
        <>
          <path d={`M${x + w / 2 - 14} ${y + h}h28v196h-28z`} fill="#5b6068" />
          <ellipse cx={x + w / 2} cy={y + h + 198} rx="62" ry="9" fill="#474b52" />
          <rect x={x} y={y - 14} width={w} height={h + 42} rx="8" fill="#26292e" className="frame" />
          <Glass x={x + 9} y={y - 5} w={w - 18} h={h - 18} look={look} />
          <circle cx={x + w - 14} cy={y + h + 16} r="4.5" fill={look === "off" ? OFF : look === "picture" ? GREEN : "#f0a63a"} />
        </>
      );
    case "laptop":
      return (
        <>
          <rect x={x} y={y} width={w} height={h - 30} rx="8" fill="#6d727b" className="frame" />
          <Glass x={x + 9} y={y + 9} w={w - 18} h={h - 48} look="picture" />
          <path d={`M${x - 14} ${y + h - 30}h${w + 40}v24q0 6-6 6H${x - 8}q-6 0-6-6z`} fill="#8b9099" />
        </>
      );
    case "dock":
      return (
        <>
          <rect x={x} y={y} width={w} height={h} rx="9" fill="#3a3e45" className="frame" />
          <circle cx={x + 14} cy={y + 14} r="4.5" fill={look === "off" ? OFF : GREEN} />
          {world.sockets[`${id}-network`] && (
            <circle cx={world.sockets[`${id}-network`].x + 24} cy={y + 38} r="4.5" fill={isOnline(world, id) ? GREEN : OFF} />
          )}
        </>
      );
    case "strip":
      return (
        <>
          <path d={`M${x + w} ${y + 22}h40v-50`} fill="none" stroke="#d3d6da" strokeWidth="7" />
          <rect x={x} y={y} width={w} height={h} rx="8" fill="#f7f7f5" stroke="#b9bcc1" className="frame" />
          <rect x={x + w - 46} y={y + 10} width="30" height="24" rx="4" fill={device.on ? "#d5152e" : "#7c1220"} />
          <text x={x + w - 31} y={y + 27} textAnchor="middle" className="mark">
            {device.on ? "I" : "O"}
          </text>
        </>
      );
    case "wall":
      return <rect x={x} y={y} width={w} height={h} rx="6" fill="#fbfbfa" stroke="#b9bcc1" className="frame" />;
    case "panel":
      return <rect x={x} y={y} width={w} height={h} rx="4" fill="#50555e" className="frame" />;
    case "switch":
      return (
        <>
          <rect x={x} y={y} width={w} height={h} rx="4" fill="#2f5a74" className="frame" />
          <circle cx={x + 18} cy={y + 22} r="5" fill={GREEN} />
        </>
      );
    case "tower":
      return (
        <>
          <path d="M450 330h28v62h-28z" fill="#5b6068" />
          <ellipse cx="464" cy="393" rx="62" ry="9" fill="#474b52" />
          <rect x="350" y="175" width="230" height="160" rx="8" fill="#26292e" />
          <Glass x={359} y={184} w={212} h={142} look={look === "ready" ? "picture" : look} />
          <rect x={x} y={y} width={w} height={h} rx="6" fill="#474b52" className="frame" />
          <path d={`M${x + 16} ${y + 22}h98M${x + 16} ${y + 34}h98M${x + 16} ${y + 46}h98`} stroke="#6d727b" strokeWidth="4" />
          <circle cx={x + 90} cy={y + 125} r="5" fill={look === "ready" ? GREEN : OFF} />
        </>
      );
    case "case":
      return (
        <>
          <rect x={x} y={y} width={w} height={h} rx="8" fill="#9aa0a8" className="frame" />
          <rect x={x + 14} y={y + 14} width={w - 28} height={h - 28} rx="4" fill="#33373d" />
          <rect x="190" y="70" width="400" height="290" rx="3" fill="#1d5b43" />
          <path d="M210 250h150M210 270h110M230 290v50M260 290v50M400 320h170" stroke="#38806a" strokeWidth="3" fill="none" />
          <circle cx="285" cy="160" r="58" fill="#24272c" stroke="#7b8088" strokeWidth="4" />
          <g className={look === "off" ? undefined : "fan"} style={{ transformOrigin: "285px 160px" }}>
            <path d="M285 160q-14-30 0-50 16 18 0 50zM285 160q30-14 50 0-18 16-50 0zM285 160q14 30 0 50-16-18 0-50zM285 160q-30 14-50 0 18-16 50 0z" fill="#9aa0a8" />
          </g>
          <rect x="84" y="376" width="230" height="74" rx="4" fill="#5b6068" />
          <text x="222" y="418" textAnchor="middle" fill="#fff">
            Power supply
          </text>
          <rect x="430" y="385" width="150" height="54" rx="4" fill="#5b6068" />
          <text x="505" y="418" textAnchor="middle" fill="#fff">
            Disk
          </text>
          <path d="M770 330h28v148h-28z" fill="#5b6068" />
          <rect x="660" y="170" width="250" height="170" rx="8" fill="#26292e" />
          <Glass x={669} y={179} w={232} h={152} look={look} />
          {look === "beeping" && (
            <g className="beeps" fill="none" stroke="#d5152e" strokeWidth="5" strokeLinecap="round">
              <path d="M600 60q14 14 0 30M616 48q26 27 0 54M632 36q38 39 0 78" />
            </g>
          )}
        </>
      );
  }
}

function Glass({ x, y, w, h, look }: { x: number; y: number; w: number; h: number; look: Look }) {
  const message = { "no signal": "No signal", "no network": "No network", half: "Memory: 8 GB of 16", ready: "Memory: 16 GB" }[look as "half"];
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="3" fill={look === "picture" ? "#2f6f9f" : message ? "#14304a" : "#0d0f12"} />
      {look === "picture" && (
        <>
          <path d={`M${x} ${y + h}v-${h * 0.3}q${w * 0.3}-${h * 0.4} ${w * 0.55} 0t${w * 0.45}-10v${h * 0.3 + 10}z`} fill="#7fb7a2" />
          <circle cx={x + w * 0.76} cy={y + h * 0.3} r={h * 0.12} fill="#f6d889" />
        </>
      )}
      {message && (
        <text x={x + w / 2} y={y + h / 2 + 6} textAnchor="middle" fill="#fff" className="glass">
          {message}
        </text>
      )}
    </>
  );
}

