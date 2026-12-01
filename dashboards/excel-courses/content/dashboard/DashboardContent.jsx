import React, { useMemo, useState } from "react";
import { DataComponent, DataTable, Dialog, SectionHeader, SortableItem, SortableRegion, Switch, useDataApp } from "../../data-app-public.jsx";
import { basisLabels, basisUnits, comparePeriods, dayName, eventName, may, monthName, monthSeries, number, plural, queryId, rangeLabel, rankEvents, rate, sum } from "./metrics.js";
import { Months } from "./Months.jsx";
import { Select, Symbol } from "./Symbol.jsx";
import "./dashboard.css";

const periodOptions = [["2026","2026"],["history","Full history"]];
const eventColumns = [
  {field:"course",label:"Course",renderCell:(value,row)=><span className="xc-event-name"><span className="xc-level-mark" data-level={row.level} aria-hidden="true">{Array.from({length:row.level},(_,i)=><i key={i}/>)}</span><b>{value}</b></span>},
  {field:"date",label:"Date",renderCell:value=>dayName(value)},
  {field:"location",label:"Delivery",renderCell:value=><span className="xc-location"><Symbol name={value==="Virtual"?"screen":"pin"} size={15}/>{value}</span>},
  {field:"registrations",label:"Registrations",renderCell:value=><strong className="xc-table-number">{number(value)}</strong>},
];

function Comparison({rows,months,includeMay,setIncludeMay,basis,setBasis,actions}) {
  const {before,after,ratio}=comparePeriods(months,includeMay,basis);
  const boundary=months.find(month=>month.id===may);
  const unit=basisUnits[basis];
  const display=n=>n==null?"N/A":basis==="total"?number(n):rate(n);
  const major=Math.max(before.value||0,after.value||0,1);
  const periodRows=[before,after];
  return <DataComponent {...actions} className="xc-surface xc-comparison" variant="plain" id="excel-comparison" queryId={queryId} kind="metric" title="The May comparison"
    sourceRows={rows.filter(row=>includeMay||!row.date.startsWith(may))} displayRows={periodRows.map(row=>({...row,basis:unit,afterToBeforeRatio:ratio}))}
    description="The ratio divides the later period by the earlier period on the selected basis." hideDescriptionTooltip>
    <div className="xc-ratio-top"><span className="xc-caption">After / before</span><Select label="Comparison basis" value={basis} onChange={setBasis} options={Object.entries(basisLabels)}/></div>
    <div className="xc-ratio" data-reviewed-rows data-testid="ratio">{ratio==null?"N/A":ratio.toFixed(2)}{ratio!=null&&<span>×</span>}</div>
    <p className="xc-ratio-sentence">{ratio==null?"Insufficient data for a comparison.":Math.abs(ratio-1)<.000001?"The two periods had the same "+unit+".":Math.round(Math.abs(1-ratio)*100)+"% "+(ratio<1?"fewer ":"more ")+unit+" "+(includeMay?"from May onward.":"after May.")}</p>
    <div className="xc-compare-periods" data-reviewed-rows>{periodRows.map((row,index)=><div className="xc-period" key={row.label} data-phase={index?"after":"before"}>
      <div className="xc-period-head"><strong>{row.label}</strong><b>{display(row.value)}</b></div>
      <div className="xc-period-range">{rangeLabel(row.first,row.last)}</div>
      <div className="xc-track" aria-hidden="true"><i style={{width:(row.value||0)/major*100+"%"}}/></div>
      <div className="xc-period-support">{plural(row.registrations,"registration")} · {plural(row.events,"event")}</div>
    </div>)}</div>
    <div className="xc-may-control"><Switch size="compact" label="Include May in the later period" checked={includeMay} onChange={setIncludeMay}/>
      {boundary&&<span>May 2026 · {plural(boundary.registrations,"registration")} · {plural(boundary.events,"event")}</span>}
    </div>
  </DataComponent>;
}

function EventWinner({ranked,open,actions}) {
  const winners=ranked.filter(row=>row.rank===1);
  const [index,setIndex]=useState(0);
  const winner=winners[index%Math.max(1,winners.length)];
  return <DataComponent {...actions} variant="plain" className="xc-surface xc-winner" id="excel-top-event" queryId={queryId} kind="metric" title="Top event"
    sourceRows={ranked} displayRows={winners} description="Highest registration count in the selected events. Equal totals share first place." hideDescriptionTooltip>
    {winner?<div className="xc-winner-body" data-reviewed-rows>
      <div className="xc-award" aria-hidden="true"><span className="xc-medal-ribbon"/><span className="xc-medal"><Symbol name="trophy" size={29}/></span></div>
      <div className="xc-winner-main"><div className="xc-winner-count"><b>{number(winner.registrations)}</b><span>registrations</span></div>
        <h3>{eventName(winner)}</h3>
        <p><Symbol name="calendar" size={16}/>{dayName(winner.date)}</p><p><Symbol name={winner.location==="Virtual"?"screen":"pin"} size={16}/>{winner.location}</p>
      </div>
      <div className="xc-winner-foot"><button type="button" className="xc-detail-button" onClick={()=>open(winner)}>Event details</button>
        {winners.length>1&&<button type="button" className="xc-tie" onClick={()=>setIndex(i=>(i+1)%winners.length)}>Tied {index%winners.length+1}/{winners.length} · Next</button>}
      </div>
    </div>:<p>No events in this selection.</p>}
  </DataComponent>;
}

function EventDialog({row,close}) {
  if(!row) return null;
  return <Dialog title={row.course} onClose={close} className="xc-detail-dialog">
    <div className="xc-dialog-content"><div className="xc-dialog-total"><b>{number(row.registrations)}</b><span>{row.registrations===1?"registration":"registrations"}</span></div>
      <dl>{[["Event date",dayName(row.date)],["Delivery",row.location],["Registration rank","#"+row.rank+" in this selection"],["Source",row.source]].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
    </div>
  </Dialog>;
}

export function DashboardContent() {
  const shell=useDataApp();
  const all=shell.queries[queryId]?.rows||[];
  const [year,setYear]=useState("2026");
  const [selectedMonth,setSelectedMonth]=useState(null);
  const [level,setLevel]=useState("all");
  const [basis,setBasis]=useState("event");
  const [includeMay,setIncludeMay]=useState(false);
  const [detail,setDetail]=useState(null);
  const rows=useMemo(()=>all.filter(row=>year==="history"||row.date.startsWith("2026-")),[all,year]);
  const months=useMemo(()=>monthSeries(rows),[rows]);
  const filtered=useMemo(()=>rows.filter(row=>(!selectedMonth||row.date.startsWith(selectedMonth))&&(level==="all"||String(row.level)===level)),[rows,selectedMonth,level]);
  const ranked=useMemo(()=>rankEvents(filtered),[filtered]);
  const levels=useMemo(()=>[...new Set(rows.map(row=>row.level))].sort((a,b)=>a-b),[rows]);
  const modern=all.filter(row=>row.source==="Event Intelligence");
  const modernStart=modern.map(row=>row.date).sort()[0];
  const asOf=shell.queries[queryId]?.source?.freshness;
  const actions=shell.componentActions;
  function changeYear(next){setYear(next);setSelectedMonth(null);setLevel("all");setDetail(null);}
  function pickMonth(id){setSelectedMonth(id);setLevel("all");setDetail(null);}
  const range=months.length?rangeLabel(months[0].id,months[months.length-1].id):"No events";
  return <article className="xc-page">
    <div className="xc-context">
      <div className="xc-brand"><span className="xc-brand-icon" aria-hidden="true"><i/><i/><i/><i/></span><b>Morris Interactive</b><span className="xc-brand-separator"/><span>Learning Services</span></div>
      <div className="xc-window"><span>{range}</span><Select label="Reporting window" value={year} onChange={changeYear} icon="calendar" options={periodOptions}/></div>
    </div>
    {months.length>0&&<SortableRegion id="excel:overview" variant="freeform" className="xc-overview" label="Registration overview">
      <SortableItem id="excel-months" label="Monthly registrations" kind="chart"><Months key={year} {...{months,rows,year,actions}} selected={selectedMonth} onSelect={pickMonth}/></SortableItem>
      <SortableItem id="excel-comparison" label="The May comparison" kind="metric"><Comparison {...{rows,months,includeMay,setIncludeMay,basis,setBasis,actions}}/></SortableItem>
    </SortableRegion>}
    <section className="xc-event-section" aria-label="Excel events">
      <SectionHeader id="excel-event-heading" title="Event results" filters={<div className="xc-event-controls">{selectedMonth&&<button className="xc-filter-chip" type="button" aria-label={"Clear "+monthName(selectedMonth)+" filter"} onClick={()=>pickMonth(null)}>{monthName(selectedMonth)}<Symbol name="close" size={14}/></button>}
        <Select label="Filter events by Excel level" value={level} onChange={setLevel} icon="layers" options={[["all","All levels"],...levels.map(n=>[String(n),"Level "+n])]}/></div>}/>
      <SortableRegion id="excel:events" variant="freeform" className="xc-event-grid" label="Event results">
        <SortableItem id="excel-top-event" label="Top event" kind="metric"><EventWinner key={year+"|"+level+"|"+selectedMonth} ranked={ranked} open={setDetail} actions={actions}/></SortableItem>
        <SortableItem id="excel-directory" label="Event rankings" kind="table"><DataComponent {...actions} variant="plain" className="xc-surface xc-directory"
          title="Event rankings" id="excel-directory" queryId={queryId} kind="table" sourceRows={filtered} displayRows={ranked} description="Initially ranked by registrations. Select a column heading to change the order." hideDescriptionTooltip
          headerControls={<span className="xc-event-count">{plural(ranked.length,"event")}</span>}>
          {ranked.length?<DataTable key={year+"|"+level+"|"+selectedMonth} label="Excel events ranked by registrations" rows={ranked} searchable={false} columns={eventColumns} rowKey="id" selectedRowKey={detail?.id} onRowSelect={setDetail} rowActionLabel={r=>"Open "+r.course+", "+dayName(r.date)}/>:<div className="xc-empty">No Level {level} events in this selection.</div>}
        </DataComponent></SortableItem>
      </SortableRegion>
    </section>
    <details className="xc-method"><summary><Symbol name="info" size={16}/>How registrations are counted</summary>
      <p>Each seat counts once per listed Excel session. The historical Eventbrite count includes paid and complimentary tickets. From {dayName(modernStart)}, Event Intelligence supplies the final event dates, delivery formats and registration totals, including migrated tickets. Its {number(sum(modern))} seats reconcile with the active roster by course level and delivery.</p>
      <p>Months use event dates. Zero-registration listings count toward the per-event average. May 2026 starts as a separate transition month.</p>
    </details>
    <div className="xc-foot"><span>Eventbrite · Event Intelligence</span><span>Data snapshot · {dayName(asOf)}</span></div>
    <EventDialog row={detail} close={()=>setDetail(null)}/>
  </article>;
}
