# Excel course performance

[Public dashboard](https://devopriya-tirtho.github.io/morris-client-intelligence/excel-courses/)

The dashboard compares registrations across the May 2026 transition and ranks individual Excel sessions. The opening view covers January through November 2026. Full history begins in August 2025. The reporting date is December 1, 2026.

## Open and publish

Run the repository's usual npm development server and open `/excel-courses/`. The existing Pages workflow publishes the compiled files in `public/excel-courses/` when changes land on main.

## Update the figures

Prepare the aggregate snapshot locally using the original workbooks and Python with openpyxl. Supply paths to the three private files. The script emits one record per event with its date, level, delivery, registration count and source.

```sh
python prepare_events.py --eventbrite /path/to/sales.xlsx --performance /path/to/performance.xlsx --roster /path/to/roster.xlsx --as-of 2026-12-01 --output /tmp/excel-reviewed.json
node build.mjs /path/to/data-analytics/output_formats/html/scripts /tmp/excel-reviewed.json
```

The published HTML runs directly on GitHub Pages. Rebuilding uses the Data app compiler (version 1.2.2 for this release). The original chart, components, styles and pinned local Three.js r160 and DM Sans assets are in this directory.

## Measurement

The default ratio divides registrations per listed event after May by registrations per listed event before May. The control also supports total registrations and registrations per calendar month. May can join the later period. Events with zero registrations count in the event denominator. Rankings use registrations including complimentary seats. Ties share a rank.

The Eventbrite series subtotal rows and repeated empty occurrences are excluded. From August 18, 2026, the Workshop Performance Report supplies event dates, delivery formats and seats, including migrated tickets. Active participant totals reconcile by Excel level and delivery. The participant export has no session date. The repository contains event aggregates and the aggregation code.
