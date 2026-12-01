import React from "react";

const paths = {
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></>,
  cube: <><path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z"/><path d="m3 7 9 5 9-5m-9 5v10"/></>,
  bars: <><path d="M4 20h17M6 16v-5m6 5V4m6 12V8"/></>,
  trophy: <><path d="M8 3h8v5a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 5 4m7-6h4v2a4 4 0 0 1-5 4m-3 2v4m-5 4h10l-1-3H8l-1 3Z"/></>,
  game: <><path d="M7.8 6h8.4c2.5 0 3.7 1.7 4.3 4.2l1.1 5c.6 3.1-2.1 4.9-4.2 2.9l-2.1-2.2H8.7l-2.1 2.2c-2.1 2-4.8.2-4.2-2.9l1.1-5C4.1 7.7 5.3 6 7.8 6Z"/><path d="M7 9v4m-2-2h4m6 0h.1m2-2h.1"/></>,
  reset: <><path d="M3 10a9 9 0 1 1 2 8m-2-13v5h5"/></>,
  pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/></>,
  screen: <><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  chevron: <path d="m7 10 5 5 5-5"/>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 10.5v5m0-8v.2"/></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5ZM3.5 12l8.5 4.6 8.5-4.6m-17 4 8.5 4.6 8.5-4.6"/></>,
};

export function Symbol({name,size=18}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export function Select({label,value,onChange,options,icon}) {
  return <label className="xc-select">{icon && <Symbol name={icon} size={16}/>}
    <select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{options.map(([id,text])=><option key={id} value={id}>{text}</option>)}</select>
    <span className="xc-select-chevron"><Symbol name="chevron" size={14}/></span>
  </label>;
}
