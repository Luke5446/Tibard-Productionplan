# Fabric usage by works order

**Status: built and live.** The export produces the exact workbook the
five-minute Sage routine already reads.

## What Luke asked for

> Track the fabric usage by the works order and special makes works orders.
> At the moment we manually add the meterage in the cutting room, I then copy
> and paste this to a write-off Excel sheet and add to a shared folder, this
> runs a routine every 5 mins and pushes the write-off to Sage. I would like it
> that the cutting room no longer have to write this data down manually and
> it's pulled from the works order when the works order is completed.

## How it works

1. **Standard usage is on file for 8,152 product codes.** It comes from the
   All Costings sheet exactly as the costing app carries it — `COSTDATA`, index
   4 the fabric, index 5 the usage, always metres — embedded in the app as
   `FABRIC_USAGE` (code → `[Sage fabric code, metres per garment]`). A brand-new
   special make gets its figure from the costing-app import instead, so it is
   covered before it ever reaches the sheet.

2. **At completion the app records what was consumed** on every completed line:
   fabric code and name, metres per garment, **standard** (usage × quantity) and
   **actual** if the cutting room typed one. A code with no usage records `null`
   — visible, never a silent zero.

3. **The cutting room's number is optional.** The works order panel has a
   *Metres cut* column, pre-filled with the standard. Leave it and the standard
   is written off; type over it and that is the actual, and the variance shows
   on the KPI tab.

4. **The write-off is a button.** *Fabric write-off (CSV)* beside the
   history export produces a CSV in the routine's own layout, confirmed
   against a row from the live sheet:

   | StockCode | Location | Bin | Qty | Reference1 | Reference2 | ActivityDate | WriteOffCat |
   |---|---|---|---|---|---|---|---|
   | fabric Sage code | `HOME` | blank | metres | `Cutting` | works order ref | dd/mm/yyyy | `Manual Reduction` |

   One line per works order per fabric — a two-SKU order on the same cloth is
   one write-off. Only completed lines not yet exported, marked when the file
   is produced, so twice a day never writes the same fabric off twice. The PM
   saves it to the shared folder as today. Location, Reference1 and the
   category are constants at the top of `exportFabricWriteOff` if they ever
   change.

   **Each export is its own file**, `Fabric_WriteOff_<date>_<hhmm>.csv`. The
   routine takes any name (proven), so a dated, timed name means two exports
   in a day cannot collide, a file still waiting in the folder cannot be
   overwritten, and every Sage movement can be paired with the exact file
   that caused it.

   **A forward-dated line is discarded silently.** Two test files dated
   08/09/2026 on 07/09/2026 were swept from the folder without posting and
   without a rejection email; the same row dated the actual day posted at
   once. The app writes the completion date - the day the works order was
   completed - so it cannot produce a forward date. If a workstation's clock
   is ever wrong, this is the symptom to recognise: file taken, nothing
   posted, no email.

   Decimals in Qty are accepted (the last hand-typed file carried a `27.6`).
   Dates are `dd/mm/yyyy` text, line endings are Windows `\r\n`, and a value
   containing a comma or quote is quoted the way Excel would. Verified byte
   for byte against a file the routine accepted: no BOM, same header, same
   endings, trailing newline.

5. **KPI tab:** *Fabric m* per month (standard, with a count of lines that had
   no usage) and *Cut vs std* where actuals were typed. ±5% or more is flagged.

## Coverage, measured against what the factory actually completes

| | Codes | Units |
|---|---|---|
| Completed Jun–Sep 2026 | 354 | 19,262 |
| …with a usage figure | 340 | 18,534 — **96%** |
| Live works orders now | 67 | 2,075 |
| …with a usage figure | 61 | 1,967 — **95%** |

The largest gaps are `TI00x109` / `BANDANA109` (118 units each) and a handful
of OH aprons and specials. Adding a code to All Costings, or importing it from
the costing app, closes each one.

## Per-size markers, from the cutting room's lay plans

All Costings holds one usage per code and gives most sizes of a style the same
figure. For the jackets that is wrong by size: on a 64" Stratford the flat
figure is 1.15 m against a marker of 1.66 m. So the app carries the cutting
room's own lay plans, read from the two Google Sheets they keep:

- *OH Jackets - Lay Plan - Varients* (tabs Products and Special Products)
- *OH Aprons - Lay Plan - Varients* (one tab per apron pattern)

`tools/build-lay-plan.py` reads the two workbooks saved under `layplan/` and
writes two tables into `index.html`:

- **`LAY_PLAN`** — per product code (aprons per pattern, `OHAPP0534__`, one
  plan covering every colour): the Lectra variant, every main-cloth marker
  with its length, garments per lay and metres per garment (length ÷ lay),
  which of them the sheet marks *default*, the mesh inserts markers, collar
  interlining, contrast-cloth markers and the blockout-fronts markers.
  448 codes and patterns as of 25 Sep 2026.
- **`FABRIC_MARKERS`** — `code -> [metres per garment, mesh per garment, marker]`
  taken from the default main marker (best usage first where the sheet marks
  two) and the default mesh marker; where an M-coded jacket has no mesh row
  of its own the family's usual mesh figure is used. The mesh figure is
  rounded **up** to the 0.01 m to include wastage (Luke, 25 Sep 2026): the
  Hampshire's 0.0273 writes off as 0.03, the Cheshire's 0.1018 as 0.11. The
  lay plan itself keeps the exact figure, and the print shows that one.
  431 codes. Entries that were in the old hand-kept table and are not on the
  sheets are kept.

`layplan/lay-plan.json` is the same data as a file, for reading and diffing.
`layplan/extras.json` adds what the sheets do not carry yet — the navy
short-sleeve Oxford sizes, on the white size's markers until the cutting room
lists their own.

Precedence in `fabricUsageFor`: a per-code marker from the sheets, then a
marker on the works order data itself (marker number, length and lay set in
the costing app or here - the only way a variant the sheet lists without a
product code, like the 0597FM apron, is known), then a lay plan matched by
pattern, then All Costings, then the style's fabric rating. The marker
says how much; the fabric itself still comes from All Costings or the style's
first fabric, the mesh's Sage code is whichever of the style's fabrics is a
mesh, and a contrast marker's cloth is the style's second non-mesh fabric.
Mesh and contrast go on the write-off as their own lines, standard only; the
cutting room's actual is for the main cloth.

A marker on the works order data outranks the style's fabric rating, so a
costing-app placeholder (1 m, as on the MTC coats in sizes 100, 116 and 132
imported on 7 Oct 2026) reaches the cutting room as 1 m a garment. The
editor's own copy is the truth and the published `data.json` is only a copy
of it, so a figure corrected in `data.json` by hand carries `markerSetAt`
(the day of the correction): the editor takes the published marker number
and length over its own unless its record was imported or edited after
that day, saves, and the waiting cut log lines follow.

Rules applied when the sheets are read (all in the generator's docstring):
the Notes column labels the mesh block on the same row, so a note starting
MESH is not a note on the main marker; a marker is the mesh one when its
notes say MESH and it lays ten or more or its length is in centimetres;
interlining is anything saying INTERLIN or COLLAR, or under a metre wide, or
with an `x` in its lay; a Special Products marker is only the default when
Products has none and it is not for damaged cloth; the first of two columns
with the same heading wins on the apron tabs.

### On the printed works order

The LECTRA PATTERN band prints the variant, then every marker as the same
four rows (Luke, 21 Oct 2026): **Main marker** (with the sheet's width and
note), **Main marker length**, **Lay qty** and the **Lay plan** for the
quantity. The length printed is the marker plus the 3 cm the cutting room
lays for wastage, with the marker's own length and the metres per garment
in the bracket: "2.39 m (2.36 m marker + 3 cm wastage · 1.195 m per
garment)" (Luke, 22 Oct 2026). The lay plan is plies of that length, the
two-up marker plus a single for the remainder where the sheet lists one:
"5 plies of 2.39 m (OH7006) — total 11.95 m to cut (3 cm wastage per ply
included)". The 3 cm is the GT's, 14 Oct 2026; the standard metres costed
and written off already carry it. A mesh marker repeats the four rows as
**Mesh marker / Mesh marker length / Mesh lay qty / Mesh lay plan**, and a
contrast fabric as **Contrast marker** (with its Sage fabric code) **/
Contrast marker length / Contrast lay qty / Contrast lay plan**, each lay
plan a straight plies × length. Then come an
alternative default marker where the sheet marks one, interlining with the
sheet's own lay wording, any other markers with their notes (NARROW
MARKERS, damaged cloth), and the blockout fronts. For the Stratford the
blockout line carries the cutting room's wording, **Blocks - Face Up, left
block is bigger than the right**. A works order whose own data carries a
marker (set in the costing app or the works order editor) keeps it, with
its own mesh and contrast markers, lengths and lays; where the data has
only a mesh or contrast marker's number and the sheet lists that same
marker, the length and lay are filled from the sheet. A row whose figure is
not known is left out rather than printed blank.

The FABRIC table's **Per unit** is the same usage the cutting log works
from (`fabricUsageFor`: the per-size marker table, then the works order
data's own marker over its lay, then the lay plan, then All Costings and
the costing rating), with the costing rating in grey beside it where it
differs, and **Total (qty N)** is the standard metres for the works order,
3 cm per ply included - the figure the cutting log asks for. A fabric the
usage does not know (a leather hide with no rating) prints its rating as
before. A footnote names the source and the lay (Luke, 22 Oct 2026).

### Refreshing after the sheets change

Save each sheet as `.xlsx` into `layplan/` under its own name, then:

```
python3 tools/build-lay-plan.py          # rewrites index.html and layplan/lay-plan.json
python3 tools/build-lay-plan.py --check  # reports without writing
```

and run the tests. The generator says how many entries were added, changed
and kept.

## Changing the cloth on a works order

The usage table names the cloth, but a customer can ask for another colour
and the table can be wrong. On the works order panel *✎ fabric* under the
Metres cut figure puts a live line on a different Sage stock code; the
metres per garment stay, the code, name and price change, and the record
carries the change into the ledger with a pencil mark. On the Fabric tab
*edit fabric* on an open ledger line does the same to a booked-in line; an
exported line cannot be changed. The fabric is chosen from a picker over
the Sage fabric list - the pasted stock sheet, with the usage table's codes
until one is pasted - searchable by code, name or supplier, and nothing off
that list can be chosen. *Back to the usage table* puts the line back on
the table's fabric.

## Corrections to All Costings

The usage table is All Costings' fabric column, and it has some products on
the wrong colour of the same cloth. Spotted on 21 Sep 2026 when WO-1030 for
OHAPP078606 (burgundy) showed khaki; found by checking every product's
colour against its fabric's colour within the same family. Corrected in the
app's table, and to be corrected in All Costings itself so the next rebuild
does not bring them back:

| Product | All Costings said | Corrected to |
|---|---|---|
| OHAPP078606 | PC2X133153 khaki | PC2X13306 burgundy |
| OHAPP0786153 | PC2X13306 burgundy | PC2X133153 khaki |
| OHAPP078682 | PC2083ECO olive | PC2082ECO brown |
| OHAPP078615 | PC2082ECO brown | PC2015ECO navy |
| OHAPP078683 | PC2064ECO storm grey | PC2083ECO olive |
| OHAPP0786248 | PC2015ECO navy | PC2064ECO storm grey |
| OHRSAPP060107 | CO5222ECO cocoa | CO5007 red |
| OHRSAPP0601222 | CO5007 red | CO5222ECO cocoa |
| OHSTRAP222NECK | CO5007 red | CO5222ECO cocoa |
| HTM0152SS55 | PC2064ECO storm grey | PC2055 royal blue |
| HTM0152SS248 | PC2055 royal blue | PC2064ECO storm grey |
| CJM01936001 | PC2003ECO black | PC2001ECO white |
| OHAP060501 | PC6001 white poly cotton | CO5001ECO white organic cotton (the works order, JW 10/9/25; 15 Oct 2026) |
| OHAPP059703/DEN, OHAPP059668/03 (contrast strap and ties), OHSTRAP-- / OHSTRAP--SHT / OHSTRAP--WAIST black colourway | CO5003 black 3110 cotton (P and R) | CO5003ECO black sustainable cotton (Tiajo X149 - AM8), at A4 and the ECO price; the usage table already had the straps on it (23 Nov 2026) |
| Every other product on a cloth with an ECO twin (Luke, 23 Nov 2026): the OHSTRAP colourways navy/khaki/cocoa/slate/putty/olive, the contrast ties on OHAPP059703/153DEN, OHAPP0597F03/153DEN, OHAP300531/222CTDR and /222CTLC, BEAP300601, OHHT015201, OHLCJSYORK--03, BAG00401, LD90231007S/LD90231407S | CO5015, CO5153, CO5222, CO5241, CO5364, CO5083, CO5001, PC2001, PC2003, PC2007 | the `…ECO` twin, at its Sage location and price; same in the costing app's All Costings and the WOP Editor snapshot |

Not changed, worth a look: OHAPP0630478HP1 is on CO5368 amber, and
TB0201SS51 / the KIDSBIB 07 codes are on PC2X13307, whose colour could not
be matched from the code alone.

## Sources

- All Costings via the costing app repo, `COSTDATA` (source file marked
  updated 19/09/24 — so anything costed since is only in the costing app's
  specials, which the import route covers).
- Markers and variants: *OH Jackets - Lay Plan - Varients* (Google Sheet, both tabs), linked 7 Sep 2026. The aprons sheet holds lay quantities but no marker lengths, so it is not used.

## The Fabric tab

Everything to do with the write-off lives on its own tab, next to KPIs.

**The ledger.** Every completed line that carries fabric is listed on the day
it was completed, grouped by month and then by day, collapsed. A line has one
of three states, kept on the completed record itself so they publish with the
history and a viewer sees the same ledger:

| State | Meaning | Fields |
|---|---|---|
| Open | waiting to be written off | — |
| Exported | went into a CSV for the Sage routine | `fabricExportedAt`, `fabricExportFile` |
| Dismissed | the PM decided it is not written off from here | `fabricDismissedAt` |

Exported and Dismissed are both *complete*: neither can be ticked again, so a
line cannot go into a second file by accident. Dismiss has an Undo. Undoing an
export is behind a warning, for the one case where the file never reached the
shared folder. A line put back with Undo on the completed history and
completed again keeps its state.

**Export.** Tick the lines (per line, per day, per month, or *Tick all
open*), press *Export ticked (CSV)*. Only ticked lines go in the file; each is
marked with the date and the file name as the file is produced. A line with
no usage on file cannot be ticked — it shows in red until the code is added to
All Costings, or dismissed.

**Cut m.** The cutting room's actual can be typed on the works order panel
before completion or in the tab afterwards, until the line is exported. The
*Var* column and the *Cut vs standard* tile show how far the standard is from
what was cut — this is the comparison to watch before trusting the standards.

**Usage.** Tiles for today, this week (Monday start) and this month; metres
per day for the last 30 days; by-week and by-month tables. Usage counts open
and exported lines; dismissed metres sit in their own column. Cost is metres
times `FABRIC_PRICES` — the Sage fabric price list as held in the costing app
(727 fabrics), All Costings' own figure where Sage has none — frozen onto each
line the day it completes, so a later price change does not re-cost history.
Rebuild the table from the costing app when either source changes.

**Later.** Trims would be a second kind of line in the same ledger with the
same three states. An automatic poster on a site server would read the open
lines, post them, and stamp them exported; neither the tab nor the CSV layout
would change.

## The cutting room's figure

The cutting room's record is the **cutting log** (see the README): printing a
works order puts its fabric lines there, the cutting room marks each one cut
and, when the roll gave more or less than the standard, adjusts the metres
with a comment. That adjusted figure is the cutting room's word on the cloth
and reaches the ledger on its own:

- On the works order panel the line shows *cut <date>*, and where the
  cutting room adjusted it, their metres and comment. The metres box is
  pre-filled with their figure; typing a figure there still wins.
- On completion, when nothing was typed on the panel, the record takes the
  cutting room's adjusted metres as the **actual** (source *cut log*) and
  keeps the comment; a mesh line adjusted on the log is taken the same way.
  A line marked cut at the standard changes nothing: the standard follows the
  PM's quantity, which is the right figure when an extra garment was cut and
  the metres were not revisited.
- The ledger shows the comment under the cut figure, and the usual check on
  figures far from the standard still applies.

The PM owns the garments (the quantity booked in), the cutting room the
cloth. The cutting sheet import this replaced (October 2026) is gone with the
Google sheet it read.

## The 3 cm per ply

The cutting room lays every marker 3 cm longer than its length, for wastage
(the GT, 14 Oct 2026): a 1.6 m marker for 2 aprons is 1.63 m of cloth, two
plies of it 3.26 m. From 14 Oct 2026 that allowance is inside the **standard
metres** everywhere the app uses them, so the cloth written off and the WIP
value are what the cutting room took off the roll (Luke, 14 Oct 2026):

- The standard for a works order line is the usage per garment times the
  quantity, **plus 3 cm for every ply laid**. The plies are the quantity over
  the garments per lay of the default marker, with the lay plan's single
  marker taking the remainder where the sheet lists one, the same arithmetic
  as the lay plan line on the printed works order. A code with no lay plan
  and no marker on its works order data is taken at one garment per ply, as
  the cutting time is, so its allowance is 3 cm a garment.
- The main cloth always gets the allowance. An extra (mesh inserts, a
  contrast) gets it only where its own marker's lay is known from the lay
  plan or the works order data; a second cloth rated on the record alone (a
  hat's mesh crown at 0.04 m) does not.
- That figure is what is pushed to the cutting log, pre-filled as *Metres
  cut* on the works order panel (*std 7.04 m (incl. wastage)*, with the ply
  count in the hover), frozen on the completed record (with the ply count,
  `plies`), written off to Sage and valued in WIP. The usage **per garment**
  on the record, the ledger and the Fabric tab is unchanged: the allowance is
  per ply, not per garment.
- Lines completed, cut at standard, or written off before 14 Oct 2026 keep
  the figure they had. A line still waiting on the cutting log is brought to
  the new standard by the next sync, as any change to a waiting line is.
- Where the cutting room has no lay plan for a code and its works order
  data carries no marker, the PM can **set the lay** (garments per ply): the
  *✎ lay* link beside the standard on the works order panel, or *set lay* on
  the Cutting tab's "no lay plan" tag. Every works order of the product takes
  it from then on, for the plies behind the wastage and for the cutting time;
  the printed works order shows it as *Lay (set in the planner)*. One entry
  covers every size the works order record carries (it is kept against the
  record's code). The lays set are listed on the Fabric tab with a remove link, and go
  out with publish like the corrected fabrics. A lay plan the cutting room
  adds later wins over it.
- The OH detachable tabs (OHTAB codes) are cut by hand with scissors, so
  they have no lay, no plies and no allowance; their cutting time is 35
  seconds a tab (`CUT_HAND_SECS`), and the print says so.
- The allowance is one constant, `CUT_WASTAGE_M` (0.03 m).

## Cut figures that do not look right

A row on the cutting sheet is sometimes the whole **lay** — the length the
cutting room put down that day, covering several works orders — rather than
the metres for the one job. Read as that job's own figure it writes off far
too much: 40 m against a single jacket, 23 m against six. So a cut figure is
held back when it is **half again as much as the standard, or half as much,
AND at least 5 m adrift**. Both tests must be met, so a mesh insert whose
0.51 m standard was written as 1 m on the sheet is 96% out and is ignored.
A figure of exactly nil is the cutting room's own "cut from waste" and is
left alone.

A figure like that on a line puts it in the **Cut figures to check** panel at
the top of the Fabric tab, with its own tile. Until each one is settled the line is not
ticked and cannot go into a write-off file. Two buttons per line:

- **Standard** drops the cutting room's figure and writes off the standard.
- **Accept** says the cutting room really did cut that much (`fabric.varOK`).

**A slipped decimal point (22 Dec 2026).** S-TIB877144-Pt2 was logged as
"14.49 used" but the figure reached the planner as 1449, was accepted with
the rest of the review list and took 1,434 m off PC2003ECO in Sage. So a
figure **five times the standard and 50 m over** (`fabVarWild`) is treated as
a slip, not a lay: **Accept all** leaves it out and names it, **Accept** on
the line asks with both numbers, and the write-off export asks once more
before the file is made. The log figure a record took at completion is kept
as `fabric.logMetres`; while the line is still open, a correction the cutting
room makes on the log later replaces an untouched actual and clears the
acceptance (`fabRefreshFromLog`, on each Fabric tab render). A figure the PM
typed is never overwritten.

The panel covers lines that are still open — those have not gone to Sage, so
the figure can still be put right. A line exported in one of our own files is left out on
purpose: that figure **is** what Sage was told, and changing it here would
hide the error rather than fix it. Those are corrected in Sage by hand.

## Which garments have mesh

Luke's rule, 22 Sep 2026: **an OH chef jacket carries mesh only when its code
has the M** — `OHCJM` for the long sleeve, `OHCJSM` for the short sleeve. The
M stands for mesh. Everything else in the `OHCJ` and `OHLCJ` ranges has none,
the whole ladies range (`OHLCJ`, `OHLCJS`) included.

The M sits in the variant position, straight after the `CJ` or `CJS`, so
`OHCJSUFFOLK` and `OHCJSSUFFOLK` are the Suffolk style and carry no mesh.
`ohHasMesh(code)` is the test. It only ever takes mesh **away** from a jacket,
never adds it, and it looks at chef-jacket codes alone: hats (`OHHTM...`,
`WAGHTM...`), aprons and straps keep whatever second cloth they carry.

It is enforced everywhere a second cloth can attach. `fabricUsageFor` is the
main gate, so no new works order picks up mesh it should not have.
The import matches a row to a line by style, or by it being the only line on
the works order, so without the second half a mesh row overwrote the garment's
cloth figure with the mesh metres and sent that to Sage in its place — on a
completed line and on a live one alike, and in the already-written-off mode it
marked that cloth off on the strength of a mesh row. An audit of every route
found this after the first guard went in, because that one sat inside the
branch that adds a *further* cloth and so never ran when the mesh row was the
first to claim the line. `ohMeshConflicts()` warns on the
console if the marker table ever carries mesh for a jacket whose code has no M,
so a disagreement between the data and the rule is said out loud rather than
quietly suppressed.

### The mesh that is missing

The rule cuts the other way too. Before the lay plans were read, of the 489
mesh-coded jacket sizes the app could see only 84 carried a mesh figure. The
generator now fills a mesh-coded jacket that has no mesh row of its own from
its family's usual figure (Cheshire 0.1018, Dorset and Oxford about 0.033,
Stratford about 0.083), so the gaps are largely closed; a family with no mesh
row anywhere on the sheet still writes off none, and that is for the cutting
room to add to the sheet rather than for the app to guess.

`fabFixMesh()` amends what is already on file. It runs on every load and when a
dismissed line is put back to open, strips a
wrong mesh extra from any **completed line still waiting to be written off**,
and leaves a written-off line exactly as it is — that figure is what Sage was
told, and rewriting it here would hide the difference rather than settle it.
It is idempotent, so it also catches work completed in another browser.

### The Hampshire corrections

Errors found from the routing cards and then from the rule:

- The eight long-sleeve marker keys were spelled `OHLCHAMPSHIRE` with no **J**.
  The real code is `OHLCJHAMPSHIRE`, so they never matched: the long sleeve
  fell back to All Costings at a flat 1.15 m for every size. Renamed, so it now
  uses its per-size markers, 1.22 m to 1.40 m.
- The whole family carried **2.5 m of mesh per garment**. Six jackets asked for
  15 m of `MESH2290901`.
- The mesh was removed outright for a day, on the reading that `OHLCJ` is the
  ladies range and carries no M. Luke corrected that: the Hampshire does have
  mesh. It is a named exception, and its figure now comes from the lay plan's
  mesh marker OH8100A: 0.45 m over 16.5 garments, 0.0273 m each, written off
  as 0.03 m after rounding up for wastage.

## Correcting the cloth for a product

The picker that changes the cloth on a works order line (live or booked in)
carries a box, ticked by default: **use this cloth for this product on every
works order from now on**. Ticked, the choice is kept in `fabricOverrides`,
keyed by product code, saved with the rest of the state and published with it.
`fabricUsageFor` applies it, so the live demand, the stock view and every new
works order of that product see it at once; only the cloth changes, the metres
per garment stay as the usage table has them. A line's own hand-set cloth still
wins for that one line. Untick the box and only that line changes. The stock
view lists every correction (**Corrected fabrics**, with what it replaced) and
each can be removed there.

### Finding the works order that is on the wrong cloth

On the stock view the supplier is a drop-down, All suppliers by default, next
to a search box for one fabric. The **Live WO** figure drills down: click the
works order count and the lines behind it open under the fabric — works order,
product, quantity, metres, due date, where the figure came from — with the
works order openable and, for the editor, the cloth changeable right there.
That is where a fabric that "has live works orders it should not have" gets
sorted out: open the count, find the product that should not be on that cloth,
change it, and with the box ticked the product is corrected for good.



Fabric leaves the shelf at cutting but leaves Sage at completion, so Sage
overstates what can still be cut from, and a shortage only showed once the
goods were booked in. The Fabric tab now sets the Sage stock sheet against
what the app already knows:

| Column | Source |
|---|---|
| In Stock | `sage/60-fabric-stock.sql`, pasted (columns A to N) — confirmed stock at HOME, on PO, minimum and reorder levels, preferred supplier and lead time, last price |
| Live WO | the metres on every live works order not yet completed — actual where typed, standard otherwise, mesh at standard |
| Not written off | the ledger's open lines, by fabric code — completed, still in Sage |
| Free Stock | in stock less live WO less not written off: what could still be cut today |
| On PO | Sage's on-order figure; not stock, but the suggested order allows for it |

**Short** is Free Stock below nil, **below min** is Free Stock under the
minimum level, **not on sheet** is a fabric the works orders want that the
Sage sheet did not return; "on PO covers it" is added when the PO would put
it right. The order suggestion brings the fabric back to its minimum once
the PO lands, rounded up to 10 m, never below Sage's usual order quantity. Fabrics that are fine are hidden
until *Show fabrics that are fine too* is ticked. Live lines with no usage on
file are counted and shown, not silently left out of the demand.

**Lead time** is Sage's item figure where set. It is 0 on every Tiajo item
and the supplier account has no lead-time field, so the app holds a lead
time per supplier in working days (Tiajo 10 to start), editable on the tab
via *edit* under the supplier name, kept across pastes. **Minimum levels**
are 0 on every fabric in Sage today, so *below min* cannot fire until they
are set there; *short* does not depend on them.

**Monitored fabrics.** The office's supplier sheets (Cloth - Tiajo, P&R
etc.) gave 33 minimum levels across Tiajo, P&R, Utexbel, Carrington,
Clockwork and Leather Hides; they are built in as `FAB_MIN_LEVELS`. Sage's
own minimum wins where set, and *edit* under a Min figure overrides either.
Only fabrics with a minimum are shown unless *Include fabrics with no
minimum level* is ticked; the supplier chips filter to one supplier.

**The supplier order.** Choosing a supplier chip opens the order for that
supplier: every monitored fabric with a suggested quantity - enough to be
back at the minimum after the live works orders, rounded up to 10 m, never
below Sage's usual order quantity - and a box to change it. Tiajo ship free
from 4,000 m (`FAB_SUPPLIER_MIN`); *Top up* spreads the metres still needed
across the lines in proportion to annual call-off (`FAB_CALL_OFF`, from the
Tiajo tab) in 50 m steps. Typed quantities are kept in `fabStock.po` and
published, and are what the purchase order file will be built from.

**The purchase order file.** *Purchase order file (CSV)* on the supplier's
order panel writes the order as the file the Sage routine imports from the
**B2B_PO_TIB** folder (proven on 29 Sep 2026: a one-line Tiajo file dropped
in the test company's POPOrderImport raised the purchase order as expected): one row per fabric with metres typed or suggested
(nil lines left out), named `B2B_PO_TIB_<account>_<date>_<time>.csv`. The
layout is the routine's own, taken row for row from the Clockwork container
127 import of 15 Sep 2026 (39 columns, `PO_COLS`): OrderType 1, the
supplier account, order date and requested date as dd/mm/yyyy, the
reference typed when the file is made as the supplier document number on
every line, line type 1, the product code (also as StockItem), the
warehouse, quantity and unit price, the three analysis code names the
routine expects with *B2B Export Status* N/A, OrderOriginator *Import*, and
every other column blank. The requested date is **two weeks on the
Friday**: the Friday of the week the order is made plus fourteen days, so an
order on Tuesday 29 Sep or Friday 2 Oct is wanted on Friday 16 Oct (the
first live test left it to Sage, which put 8 Dec on a 29 Sep order; the date
now goes on the order and on every line). The supplier's lead time in
working days stays what the stock view uses for days of cover. The unit price is Sage's cost per metre off the
stock sheet; fabric goes to the Home warehouse. A garment supplier listed
in `PO_BULK_ACCOUNTS` (Clockwork, CLO003) would have its codes prefixed
BULK and go to the Bulk warehouse, which is what the Excel step did by hand
on the container files. An order under the free-shipping minimum asks
first. **Currency:** Tiajo buy in euros, and the routine takes the unit
price in the supplier's currency. `sage/63-supplier-prices.sql` (29 Sep
2026) settled where Sage keeps it: the item-supplier record's last buying
price is in the supplier's currency (its base-currency twin is held at 0,
and the year's order value over quantity matches it), TIA001EU's account is
on the Euro currency, and the list price sits beside it in the same
currency. So column M was the euro figure all along; 60-fabric-stock.sql
now says so with columns O (currency), P (the same last buying price) and
Q (the supplier's list price), all read by the app - paste A to Q. The
file carries the last buying price; the order panel shows it per metre with
the list price beside it where the two differ. A paste of A to N still
works, and the file then asks once before taking column M.
The panel and the file history show the value in the supplier's
currency either way. Every file made is kept with its rows (`fabStock.poFiles`,
published), listed under the panel with its reference and *download again*;
the typed metres stay as they are, and the metres show On PO after the
import and the next stock paste.

The sheet is pasted, so it is as current as the last paste; a direct link is
the same query run by the site server and nothing on the tab changes. The
`60-fabric-stock.sql` header explains the first run: step 0 lists the stock
tables' columns and the product groups holding the known fabric codes, so
`fabric_groups` can be filled and any column name that differs on this Sage
version corrected.

**Sorting, Free + PO, needs ordering.** Both tables sort on a click of a
heading: high to low first, low to high on the second click, back to the
natural order (short, then below min, by live demand) on the third; the
choice is one person's, kept with the view settings. **Free + PO** sits
between Free Stock and Min in both tables: Free Stock plus what is on PO,
the figure the suggestion works from, in red when it is under the minimum.
A fabric **needs ordering** when Free + PO is under its minimum (or below
nil) — the suggested order is exactly what closes that gap. The *Needs
ordering* tile counts them with the metres suggested, and a click on the
tile or the red *Needs ordering* chip lists only those fabrics.

## First run

Complete a works order on this version, tick it on the Fabric tab, press
*Export ticked (CSV)*, and save the file to the shared folder. The routine takes it within five minutes; the movement shows in Sage's stock item history with Reference1
`Cutting` and the works order number as the second reference.

## Leather hides (10 Dec 2026)

Leather is not cloth. Sage holds `LEATHERHIDE` (full leather hide, mahogany,
£222.75) by the **hide**: the unit says Metre, but 1 = one hide, and a style's
rating is the fraction of a hide one garment takes. The cutting room cuts a hide
down into straps and whatever is over stays in cutting, not in Sage, until the
next order, so a hide is used up the moment it is cut into (Luke, 10 Dec 2026:
an order for 30 straps at 40 a hide still takes the hide, or the half).

The cutting room's count (scan `fabric-writeoff/Leather_straps_costings_cutting_room_2026-12-10.pdf`
in the project files):

| Piece | Cut | Per hide | Rating | Styles |
|---|---|---|---|---|
| Variant 0610 leather trim (long neck strap + 3 short pieces) | 90 cm × 3.2 cm | 40 garments | 0.025 | OHAPP061203DEN, OHAPP0612GD, OHAPP061268, OHAPP0610241 |
| Short neck ties | 70 cm × 3.2 cm | 60 | 0.033 per pair (2 straps) | OHSTRAP222/LT |
| NKSTP62 lobster clasp strap | 62 cm × 2.5 cm | 80 | 0.0125 | OHAP3005241/222CTLC, OHAP300531/222CTLC, OHSTRAPNECKADJL/LC |
| AP0630 leather loop | 14 cm × 2.5 cm | 400 | 0.0025 | OHAPP063015HP1S, 0630682KP, 0630681KP, 0630242KP, 063068HP2, 063014HP2, OHTAB222/LT |

The KPLN aprons buy the strap in, and the Knoops apron's loop is cocoa cloth:
no hide.

- `HIDE_CODES` names the codes stocked by the hide; `isHideCode`, `hideStd`.
- The **standard** for a hide line is the **fraction of a hide** its garments
  take (rating × quantity, 4 dp), with no 3 cm per ply and no plies
  (`fabricStdFor`). 50 clasp straps at 0.0125 = 0.625.
- Whatever decided the main cloth (a marker, a lay plan, All Costings), a hide
  on the works order data is a line of its own (`fabricUsageBase` adds it),
  so the Pilot Light apron's leather loop reaches the cutting log although the
  marker AP0630100 decides the navy. A hide is never taken as the contrast.
- The **cutting log** pre-fills the fraction and labels the box "hide(s)"; the
  cutter leaves it unless a whole hide was cut up.
- The **write-off file carries a running total** (Luke, 23 Dec 2026). From 10
  to 18 Dec every order with leather wrote off at least half a hide, however
  few straps it took: six orders took 3 hides off Sage while the shelf stayed
  at 3. Now `hideFileRows` adds up the leather the exported lines took and
  puts another half hide (`HIDE_STEP`) in the file only once the halves
  already written off are used up: `hidePool` = used (the `hideUsed` mark
  stamped on each record as its file is made) vs wrote (the `hideFile` mark on
  the record whose file carried the half). An order the halves in hand still
  cover puts no leather row in the file. The marks travel with the line
  through Undo and a second completion (like the export marks) and go when an
  export is undone, so nothing counts twice. The total starts from the count
  of 23 Dec 2026 (`HIDE_POOL_SINCE`: 3 on the shelf, Sage put back to 3 by
  Fabric_AddStock_StockTake_LEATHERHIDE_2026-12-23.csv); lines exported
  before it carry no marks. WO-2521's rejected 14:56 file is settled by the
  count (tools/fabric-reconcile-settled.json). The Fabric tab has a Leather
  tile: used, written off, in hand.
- The **monthly reconcile** (tools/build-fabric-reconcile.py) expects a
  leather row only where a record carries `hideFile` (the old half-a-hide
  figure for files before the count).
- The **printed works order** shows "0.0125 of a hide (80 a hide)" and
  "0.625 of a hide (Sage is written off in half hides as the running total
  fills)".
- `fabFixHides` runs on every load: a completed line not yet written off is
  re-rated to the fraction, and given the hide line where the record was
  frozen before the style carried one. A line already written off is left as
  Sage was told; the difference is settled by a count of the hides on the
  shelf, which rounds DOWN to the half (3.2 on the shelf is 3). Catch-up 10 Dec
  2026: Sage 3.85, counted 3.2 → 3, written off 0.85 ref "Leather catch-up".
