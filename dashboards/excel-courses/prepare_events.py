"""Read three private exports and emit only reviewed, event-level Excel aggregates."""

import argparse
import json
import re
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
from pathlib import Path

from openpyxl import load_workbook


def records(path):
    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        values = iter(workbook.active.values)
        header = next(values)
        for row in values:
            yield dict(zip(header, row))
    finally:
        workbook.close()


def course(name):
    match = re.search(r"\bExcel\s+Level\s+(\d+)\b", str(name), re.IGNORECASE)
    if match:
        return int(match[1]), "Virtual" if "virtual" in name.lower() else "Saskatoon"


def calendar_date(value):
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    try:
        return date.fromisoformat(str(value)).isoformat()
    except ValueError:
        return None


def collect(eventbrite, performance, roster, as_of):
    modern = {}
    for row in records(performance):
        key = course(row.get("Event"))
        if not key:
            continue
        when = calendar_date(row["Event date"])
        if not when or when > as_of or row["Event status"] != "Active":
            continue
        identity = (when, *key)
        if identity in modern:
            raise ValueError(f"Repeated new-platform event requires review: {identity}")
        modern[identity] = int(row["Registrations / Seats"])
    cutover = min(key[0] for key in modern)
    expected = Counter()
    for (_, level, mode), seats in modern.items():
        expected[level, mode] += seats
    observed = Counter()
    for row in records(roster):
        key = course(row.get("Event"))
        if key and row["Event status"] == "Active" and row["Order status"] in ("completed", "processing", "on-hold"):
            observed[key] += 1
    if observed != expected:
        raise ValueError("The roster and performance report disagree by course level or delivery. Review before publishing.")

    legacy = defaultdict(list)
    superseded = []
    for row in records(eventbrite):
        key = course(row.get("Event name"))
        when = calendar_date(row["Event start date"])
        if not key or not when or when > as_of:
            continue
        seats = int(row["Tickets sold"])
        assert seats == int(row["Paid tickets sold"]) + int(row["Complimentary tickets sold"])
        identity = (when, *key)
        if when < cutover:
            legacy[identity].append(seats)
        else:
            superseded.append((identity, seats))
    # These zero-ticket legacy listings describe the November series on the old schedule.
    # Other unmatched post-cutover listings require deliberate review on future refreshes.
    retired_listings = {("2026-11-17", 1, "Saskatoon"), ("2026-11-18", 2, "Saskatoon"), ("2026-11-19", 3, "Saskatoon")}
    for identity, seats in superseded:
        if identity in modern:
            if seats > modern[identity]:
                raise ValueError(f"Legacy registrations exceed the selected source: {identity}")
        elif seats or identity not in retired_listings:
            raise ValueError(f"Unmatched legacy event in the new-platform window: {identity}")

    events = []
    def append(identity, seats, source):
        when, level, mode = identity
        events.append(dict(date=when, level=level, location=mode, registrations=seats, source=source))
    for identity, counts in legacy.items():
        positives = [count for count in counts if count]
        if len(positives) > 1:
            raise ValueError(f"Multiple nonzero Eventbrite entries for {identity}")
        append(identity, sum(counts), "Eventbrite")
    for identity, seats in modern.items():
        append(identity, seats, "Event Intelligence")
    return sorted(events, key=lambda row: (row["date"], row["level"], row["location"])), cutover


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for field in ["eventbrite", "performance", "roster", "output"]:
        parser.add_argument("--" + field, required=True, type=Path)
    parser.add_argument("--as-of", required=True, type=date.fromisoformat)
    options = parser.parse_args()
    as_of = options.as_of.isoformat()
    rows, cutover = collect(options.eventbrite, options.performance, options.roster, as_of)
    source = {
        "label": "Eventbrite and Event Intelligence workshop exports",
        "files": ["Eventbrite Cross-Event Sales, Sheet 1", "Workshop Performance Report", "Attendee Roster (aggregate reconciliation)"],
        "coverage": {"start": rows[0]["date"], "end": rows[-1]["date"]},
        "freshness": as_of,
        "filters": ["Microsoft Excel courses only. Calendar month uses the local event start date."],
        "metricDefinitions": [
            {"label":"Registrations","definition":"One seat for one listed session. Eventbrite tickets include paid and complimentary entries. The new platform uses Registrations / Seats for active events."},
            {"label":"Registrations per event","definition":"Total registrations divided by the number of listed sessions in the period. Zero-registration sessions count in the denominator."},
            {"label":"After / before ratio","definition":"Later-period value divided by earlier-period value on the selected basis. May is shown separately unless explicitly included."},
            {"label":"Top event","definition":"The session with the most registrations in the selected scope. Equal totals share a rank."}
        ],
        "evidenceFlow": [
            {"title":"Eventbrite","detail":"Select dated Excel Level 1–4 course occurrences. Use Tickets sold including complimentary tickets. Remove recurring-series subtotal rows and consolidate repeated empty listings for the same date, level and delivery."},
            {"title":"Event Intelligence","detail":f"From {cutover}, use the active Workshop Performance Report session as the source. Its seat count includes migrated tickets. The old November listings had zero tickets and the report supplies the final dates and format."},
            {"title":"Roster check","detail":"Compare active roster counts with new-platform registrations by Excel level and delivery format. The roster has no session dates, so it can only validate grouped totals."}
        ]
    }
    snapshot = {"surface":"dashboard", "title":"Excel course performance", "status":"reviewed",
                "generatedAt":datetime.now(timezone.utc).isoformat(timespec="seconds"), "buildStatus":"complete", "filters":[],
                "queries":{"excel-events":{"rows":rows,"source":source,"methods":[{"language":"Method","code":"One row per local event date, Excel level and delivery. Sum registrations for monthly totals. Normalize the May comparison by sessions or calendar months when selected. Rank sessions by registrations, retaining ties."}]}}}
    options.output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2)+"\n")


if __name__ == "__main__":
    main()
