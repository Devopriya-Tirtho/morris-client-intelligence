import React, { useEffect, useRef, useState } from "react";
import { DataComponent } from "../../data-app-public.jsx";
import { monthShort, number, plural, queryId, sum } from "./metrics.js";
import { createMonthlyScene } from "./scene.js";
import { Symbol } from "./Symbol.jsx";

function monthTick(id, years) {
  return years ? monthShort(id) + " ’" + id.slice(2,4) : monthShort(id);
}

function Stage({ months, selected, hovered, setHovered, choose, challenge, years }) {
  const host = useRef(null);
  const engine = useRef(null);
  const monthLabels = useRef([]);
  const valueLabels = useRef([]);
  const current = useRef({ choose, setHovered });
  current.current = { choose, setHovered };
  useEffect(()=>{
    const scene = createMonthlyScene(host.current, months,
      index=>current.current.choose(months[index].id),
      index=>current.current.setHovered(months[index]?.id ?? null),
      (index,type)=>(type==="month"?monthLabels:valueLabels).current[index]);
    engine.current=scene;
    return ()=>{engine.current=null;scene.destroy();};
  },[months]);
  useEffect(()=>{
    engine.current?.highlight(months.findIndex(m=>m.id===selected), months.findIndex(m=>m.id===hovered));
  },[selected, hovered, months]);
  return <div className="xc-stage-wrapper">
    <div className="xc-stage-scroll" tabIndex={years?0:undefined} aria-label={years?"3D monthly chart, scroll horizontally on small screens":undefined}>
      <div className="xc-stage" ref={host} data-long={years} role="group" aria-label="3D chart of monthly registrations"
        onKeyDown={e=>{if(e.altKey && (e.key==="ArrowLeft"||e.key==="ArrowRight")){e.preventDefault();engine.current?.turn(e.key==="ArrowLeft"?-.12:.12);}}}>
        {months.map((month,i)=><React.Fragment key={month.id}>
          <span aria-hidden="true" ref={el=>valueLabels.current[i]=el} className="xc-scene-value" hidden={challenge} data-on={month.id===selected||month.id===hovered}>{number(month.registrations)}</span>
          <button type="button" ref={el=>monthLabels.current[i]=el} className="xc-scene-month" data-active={month.id===selected} data-phase={month.period}
            aria-label={challenge?"Guess "+month.month:month.month+", "+plural(month.registrations,"registration")+", show events"}
            aria-pressed={month.id===selected} onClick={()=>choose(month.id)} onFocus={()=>setHovered(month.id)} onBlur={()=>setHovered(null)}
            onMouseEnter={()=>setHovered(month.id)} onMouseLeave={()=>setHovered(null)}>{monthTick(month.id,years)}</button>
        </React.Fragment>)}
      </div>
    </div>
    <div className="xc-angle"><span>Drag to rotate</span><button className="xc-reset" type="button" title="Reset 3D view" aria-label="Reset 3D view" onClick={()=>engine.current?.reset()}><Symbol name="reset" size={15}/></button></div>
  </div>;
}

function FlatChart({months, selected, choose, challenge, years, setHovered}) {
  const max=Math.max(1,...months.map(month=>month.registrations));
  return <div className="xc-flat-scroll"><div role="group" aria-label="2D chart of monthly registrations" className="xc-flat" data-long={years} style={{"--months":months.length}}>
    {months.map(month=><button key={month.id} type="button" data-phase={month.period} aria-pressed={month.id===selected}
      aria-label={challenge?"Guess "+month.month:month.month+", "+plural(month.registrations,"registration")+", show events"}
      onClick={()=>choose(month.id)} onMouseEnter={()=>setHovered(month.id)} onMouseLeave={()=>setHovered(null)} onFocus={()=>setHovered(month.id)} onBlur={()=>setHovered(null)}>
      <span className="xc-flat-track"><span className="xc-flat-column" style={{height:(month.registrations/max*84)+"%"}}>
        {!challenge&&<b>{number(month.registrations)}</b>}
      </span></span><span className="xc-flat-month">{monthTick(month.id,years)}</span>
    </button>)}
  </div></div>;
}

export function Months({months, rows, selected, onSelect, year, actions}) {
  const [mode,setMode]=useState("3D");
  const [hovered,setHovered]=useState(null);
  const [game,setGame]=useState(null);
  const [feedback,setFeedback]=useState("");
  const years=year==="history";
  const peak=Math.max(...months.map(m=>m.registrations));
  const peakMonth=months.find(m=>m.registrations===peak);
  const current=months.find(m=>m.id===(hovered||selected));
  const playing=game==="playing";
  function stop() {setGame(null);setFeedback("");}
  function choose(id) {
    const m=months.find(month=>month.id===id);
    if(!m) return;
    if(playing) {
      if(m.registrations===peak){setGame("won");setFeedback("Peak found! "+m.month+" had "+plural(peak,"registration")+".");onSelect(id);}
      else setFeedback(m.month+" had "+number(m.registrations)+". Try a taller column.");
    } else {stop();onSelect(id===selected?null:id);}
  }
  function toggleGame() {
    if(playing||game==="won") {stop();return;}
    setGame("playing");setHovered(null);onSelect(null);setFeedback("Which month had the most registrations?");
  }
  const chartProps={months,selected,hovered,setHovered,choose,challenge:playing,years};
  return <DataComponent {...actions} variant="plain" className="xc-surface xc-months" id="excel-months" queryId={queryId} kind="custom" title="Monthly registrations"
    sourceRows={rows} displayRows={months} description="Seats are grouped by the local event date. Select a month to see its events." hideDescriptionTooltip>
    <div className="xc-month-mast" data-reviewed-rows>
      <div className="xc-total"><strong>{number(sum(rows))}</strong><span>registrations<br/><small>across {plural(rows.length,"event")}</small></span></div>
      <div className="xc-month-options"><div className="xc-mode" aria-label="Chart view">{["3D","2D"].map(v=><button type="button" key={v} aria-pressed={v===mode} onClick={()=>setMode(v)}><Symbol name={v==="3D"?"cube":"bars"} size={14}/>{v}</button>)}</div>
      <div className="xc-legend" aria-label="Month colours"><span data-phase="before">Before May</span><span data-phase="may">May</span><span data-phase="after">After May</span></div></div>
    </div>
    <div onKeyDown={e=>{if(e.key==="Escape"&&game) stop();}} className="xc-plot-wrap">
      {mode==="3D"?<Stage {...chartProps}/>:<FlatChart {...chartProps}/>}
    </div>
    <div className="xc-gamebar">
      <div className="xc-chart-status" role="status" aria-live="polite">
        {game?<><Symbol name={game==="won"?"trophy":"game"} size={17}/>{feedback}</>:
          current?<><strong>{current.month}</strong><span>{plural(current.registrations,"registration")} · {plural(current.events,"event")}</span></>:
            <><Symbol name="trophy" size={16}/><span><strong>{peakMonth.month}</strong> led with {plural(peak,"registration")}.</span></>}
      </div>
      <button type="button" className="xc-game-button" onClick={toggleGame}><Symbol name={game?"close":"game"} size={16}/>{game?"End game":"Find the peak"}</button>
    </div>
  </DataComponent>;
}
