/* =========================================================================
   fabric_writeoff_reconcile_@@DATE@@.sql  -  DID EVERY WRITE-OFF FILE POST?
   -------------------------------------------------------------------------
   Server TIB-SQL-002, database S200_LIVE. Read-only. ONE result set, so it
   drops straight into SQL 1.xlsx (Power Query reads only the first set).

   Generated @@DATE@@ by tools/build-fabric-reconcile.py from data.json.
   Monthly fabric check (Luke, 22 Dec 2026): the Data Exchange routine can
   take a file and post nothing, or post one twice, so once a month set
   EVERY fabric write-off line the Production Plan app has exported since
   the first file (21 Sep 2026) against what Sage holds in
   TransactionHistory.

   #app = the app's own export ledger (completedWOs.fabricExportedAt /
   fabricExportFile in data.json, rebuilt exactly as fabricWriteOffRows()
   wrote each file: one line per WO per fabric, metres = actual else std,
   2 dp, LEATHERHIDE rounded up to 0.5). 'Sage - cutting sheet' records
   (written off by hand against the cutting sheet before the files began)
   are NOT in it.
   Sage rows = TransactionHistory with Reference 'Cutting' (the routine
   writes Reference1 'Cutting', Reference2 = WO number). Match on
   StockCode + WO. Type 5 quantities are stored unsigned.

   Change @code to look at another fabric in sections 1-2; sections 3-5
   always cover every fabric.

   Sections (column Section)
     0 APP TOTALS     - per fabric: metres the app says it exported (AppQty),
                        metres Sage has written off with ref Cutting (SageQty),
                        Sage HOME free stock now (RunBal column), metres still
                        missing from Sage, and whether a catch-up of the
                        missing metres would post (SHORT = Sage holds less
                        than the missing metres: shelf count needed). Also
                        metres cut on the cutting log but WO not completed yet
                        (not written off yet - CORRECT) and completed lines
                        still waiting to be exported.
     1 STOCK NOW      - @code: Sage confirmed / allocated / free per warehouse
                        (every fabric's HOME free stock is already in Section 0).
     2 MOVEMENTS      - @code: every movement since @from, newest first,
                        running balance (RunBal). Verdict says whether the
                        movement matches an app export line.
     3 MISSING        - every app export line (all fabrics) with NO Sage
                        'Cutting' row for that WO + code = file taken, nothing
                        posted. Grouped by file in the ExportFile column, so
                        the failing period shows at once. These need posting -
                        EXCEPT the rows marked ABSORBED BY STOCK TAKE: the
                        planner's stock take on that fabric came AFTER the
                        line was exported, so it took the line as already in
                        Sage and set Sage to the shelf without it. The count
                        has it; posting it again doubles it (CO5003DEN, 23 Dec
                        2026). Those rows are left out of the MISSING totals in
                        Sections 0 and 7. A line exported AFTER the count still
                        has to post (the count left it in Sage on purpose).
                        Same-day cases are flagged to check by hand.
     4 QTY DIFFERENT  - Sage has the WO + code but a different quantity.
     5 DOUBLE         - WO + code written off more than once in Sage. Verdict
                        says REVERSED when an add-stock with a 'Cut rev' /
                        'CutWO-' / 'CutRev' reference for that WO exists, so
                        only the rows still needing an add-stock say so.
     6 SAGE ONLY      - 'Cutting' rows in Sage with no app export line
                        (hand-keyed, or from the cutting-sheet period).
     7 FILE SUMMARY   - per export file: lines in file, lines found in Sage,
                        lines missing, metres missing. Files with Missing > 0
                        are the ones the routine dropped.
     8 STOCK TAKES    - every stock-take movement in Sage since @from, all
                        fabrics (add-stock or write-off with a 'Stock Take' /
                        'ST ...' reference), so the counts that reset a
                        fabric are on the sheet next to the lines they absorb.

   How to fix: Section 3 rows for a file that never posted -> re-save that
   file (or a fresh CSV of those rows: StockCode, HOME, '', Qty, Cutting,
   WO, dd/mm/yyyy, Manual Reduction) to the shared folder. Check Section 5
   first so nothing is posted twice.
   ========================================================================= */
SET NOCOUNT ON;

DECLARE @code nvarchar(60) = 'PC14001';
DECLARE @from date         = '2026-06-01';

IF OBJECT_ID('tempdb..#app')  IS NOT NULL DROP TABLE #app;
IF OBJECT_ID('tempdb..#pend') IS NOT NULL DROP TABLE #pend;
CREATE TABLE #app (StockCode nvarchar(60) COLLATE DATABASE_DEFAULT, WO nvarchar(60) COLLATE DATABASE_DEFAULT,
                   ActDate date, Qty decimal(18,2), ExportFile nvarchar(80) COLLATE DATABASE_DEFAULT, ExportedAt date);
CREATE TABLE #pend (StockCode nvarchar(60) COLLATE DATABASE_DEFAULT, CutNotCompleted decimal(18,2), CompletedNotExported decimal(18,2));

--@@APP@@

--@@PEND@@

;WITH sage AS (
  SELECT si.Code COLLATE DATABASE_DEFAULT                        AS StockCode,
         LTRIM(RTRIM(h.SecondReference)) COLLATE DATABASE_DEFAULT AS WO,
         CAST(h.TransactionDate AS date) AS TranDate,
         h.Quantity AS Qty, h.TransactionTypeID AS TypeID, h.WarehouseName, h.UserName,
         h.TransactionHistoryID AS TranID,
         CASE WHEN LTRIM(RTRIM(h.SecondReference)) LIKE 'WO-%' OR LTRIM(RTRIM(h.SecondReference)) LIKE 'S-%'
                OR LTRIM(RTRIM(h.SecondReference)) LIKE 'E-%'  OR LTRIM(RTRIM(h.SecondReference)) LIKE 'A-%'
              THEN COUNT(*) OVER (PARTITION BY si.Code, LTRIM(RTRIM(h.SecondReference))) ELSE 1 END AS Times
  FROM dbo.TransactionHistory h
  JOIN dbo.StockItem si ON si.ItemID = h.ItemID
  WHERE h.TransactionDate >= '2026-06-01'
    AND LTRIM(RTRIM(h.Reference)) = 'Cutting'
),
rev AS (
  -- add-stocks that put a double back: refs 'CutWO-1593', 'Cut rev WO-1789',
  -- 'CutRev S-TIB877144P2', 'Cut rev S-OH117474P2' (Pt collapsed to P: 20-char limit)
  SELECT si.Code COLLATE DATABASE_DEFAULT AS StockCode,
         LTRIM(RTRIM(h.Reference)) COLLATE DATABASE_DEFAULT AS Ref, CAST(h.TransactionDate AS date) AS RevDate, h.Quantity AS RevQty
  FROM dbo.TransactionHistory h
  JOIN dbo.StockItem si ON si.ItemID = h.ItemID
  WHERE h.TransactionDate >= '2026-06-01'
    AND (h.Reference LIKE 'Cut rev%' OR h.Reference LIKE 'CutRev%' OR h.Reference LIKE 'CutWO-%' OR h.Reference LIKE 'Cutting reversal%')
),
stake AS (
  -- stock takes: the planner's StockTake_AddStock / StockTake_WriteOff files
  -- ('Stock Take', 'Stock Take <note>', 'ST <note>') and hand corrections
  -- keyed with the same words. A count sets Sage to the shelf, so cloth cut
  -- before it is already taken off by the count.
  SELECT si.Code COLLATE DATABASE_DEFAULT AS StockCode,
         CAST(h.TransactionDate AS date) AS TakeDate, h.Quantity AS TakeQty, h.TransactionTypeID AS TakeType,
         LTRIM(RTRIM(h.Reference)) COLLATE DATABASE_DEFAULT AS TakeRef, h.UserName AS TakeUser, h.TransactionHistoryID AS TakeID
  FROM dbo.TransactionHistory h
  JOIN dbo.StockItem si ON si.ItemID = h.ItemID
  WHERE h.TransactionDate >= '2026-06-01'
    AND h.TransactionTypeID IN (0,3,5,10)
    AND (h.Reference LIKE 'Stock Take%' OR h.Reference LIKE 'Stock take%' OR h.Reference LIKE 'Stocktake%' OR h.Reference LIKE 'ST %' OR h.Reference LIKE '%stock take%')
),
matched AS (
  SELECT a.*, s.TranDate, s.Qty AS SageQty, s.Times, s.TranID,
         t.TakeDate, t.TakeRef, t.TakeQty, t.TakeType
  FROM #app a
  LEFT JOIN sage s ON s.StockCode = a.StockCode AND s.WO = a.WO
  OUTER APPLY (SELECT TOP 1 x.TakeDate, x.TakeRef, x.TakeQty, x.TakeType
               FROM stake x WHERE x.StockCode = a.StockCode AND x.TakeDate >= a.ExportedAt
               ORDER BY x.TakeDate DESC, x.TakeID DESC) t
),
item AS (
  SELECT si.ItemID, si.Code, si.Name, si.StandardCost
  FROM dbo.StockItem si
  WHERE si.Code COLLATE DATABASE_DEFAULT = @code COLLATE DATABASE_DEFAULT
),
run AS (
  SELECT h.TransactionHistoryID,
         SUM(CASE WHEN h.TransactionTypeID = 5 THEN -h.Quantity
                  WHEN h.TransactionTypeID IN (21,22) THEN 0
                  ELSE h.Quantity END)
             OVER (ORDER BY h.TransactionDate, h.TransactionHistoryID ROWS UNBOUNDED PRECEDING) AS RunBal
  FROM dbo.TransactionHistory h
  JOIN item i ON i.ItemID = h.ItemID
),
apptot AS (
  SELECT StockCode, SUM(Qty) AS AppMetres, COUNT(*) AS AppLines, MIN(ActDate) AS FirstDate, MAX(ActDate) AS LastDate
  FROM #app GROUP BY StockCode
),
sagetot AS (
  SELECT StockCode, SUM(Qty) AS SageMetres FROM sage GROUP BY StockCode
),
stk AS (
  SELECT si.Code COLLATE DATABASE_DEFAULT AS StockCode,
         SUM(w.ConfirmedQtyInStock - (w.QuantityAllocatedSOP + w.QuantityAllocatedStock + w.QuantityAllocatedBOM)) AS FreeQty
  FROM dbo.WarehouseItem w
  JOIN dbo.StockItem si ON si.ItemID = w.ItemID
  WHERE w.WarehouseID IN (SELECT WarehouseID FROM dbo.Warehouse WHERE Name = 'Home')
  GROUP BY si.Code
),
miss AS (
  SELECT StockCode, SUM(Qty) AS MissingQty, COUNT(*) AS MissingLines FROM matched WHERE TranID IS NULL AND (TakeDate IS NULL OR TakeDate <= ExportedAt) GROUP BY StockCode
)
SELECT * FROM (
  /* 0 - app totals per fabric */
  SELECT 0 AS Section, 'APP TOTALS' AS What,
         t.StockCode, CAST(NULL AS nvarchar(60)) AS WO, CAST(NULL AS date) AS TranDate,
         t.AppMetres AS AppQty, st.SageMetres AS SageQty, k.FreeQty AS RunBal,
         CAST(NULL AS int) AS TypeID,
         CASE WHEN ISNULL(mi.MissingQty,0) = 0 THEN 'OK - nothing missing'
              WHEN mi.MissingQty > ISNULL(k.FreeQty,0) THEN 'SHORT - missing ' + CAST(mi.MissingQty AS nvarchar(20)) + ' m but Sage HOME free is ' + CAST(ISNULL(k.FreeQty,0) AS nvarchar(20)) + ' m: shelf count needed'
              ELSE 'MISSING ' + CAST(mi.MissingQty AS nvarchar(20)) + ' m in ' + CAST(mi.MissingLines AS nvarchar(10)) + ' lines (Section 3) - catch-up will post' END
           + ' | Sage HOME free: ' + CAST(ISNULL(k.FreeQty,0) AS nvarchar(20)) + ' m'
           + ' | exported ' + CAST(t.AppLines AS nvarchar(10)) + ' lines ' + CONVERT(nvarchar(10), t.FirstDate, 103) + ' - ' + CONVERT(nvarchar(10), t.LastDate, 103)
           + ' | cut, WO not completed yet: ' + CAST(ISNULL(p.CutNotCompleted,0) AS nvarchar(20)) + ' m'
           + ' | completed, not exported: ' + CAST(ISNULL(p.CompletedNotExported,0) AS nvarchar(20)) + ' m' AS Verdict,
         CAST(NULL AS nvarchar(80)) AS ExportFile, CAST(NULL AS date) AS ExportedAt,
         CAST(NULL AS nvarchar(60)) AS Warehouse, CAST(NULL AS nvarchar(60)) AS SageUser, CAST(NULL AS bigint) AS TranID,
         CAST(0 AS bigint) AS SortKey
  FROM apptot t
  LEFT JOIN sagetot st ON st.StockCode = t.StockCode
  LEFT JOIN stk     k  ON k.StockCode  = t.StockCode
  LEFT JOIN miss    mi ON mi.StockCode = t.StockCode
  LEFT JOIN #pend  p  ON p.StockCode  = t.StockCode
  UNION ALL
  /* 1 - stock now for @code */
  SELECT 1, 'STOCK NOW', i.Code, NULL, NULL,
         NULL, w.ConfirmedQtyInStock - (w.QuantityAllocatedSOP + w.QuantityAllocatedStock + w.QuantityAllocatedBOM),
         w.ConfirmedQtyInStock, NULL,
         'Free (SageQty) / Confirmed (RunBal) | ' + i.Name + ' | std cost ' + CAST(i.StandardCost AS nvarchar(30)),
         NULL, NULL, wh.Name, NULL, NULL, 0
  FROM item i
  JOIN dbo.WarehouseItem w ON w.ItemID = i.ItemID
  JOIN dbo.Warehouse wh    ON wh.WarehouseID = w.WarehouseID
  UNION ALL
  /* 2 - movements for @code, newest first */
  SELECT 2, 'MOVEMENT', i.Code, LTRIM(RTRIM(h.SecondReference)), CAST(h.TransactionDate AS date),
         a.Qty, h.Quantity, r.RunBal, h.TransactionTypeID,
         CASE WHEN LTRIM(RTRIM(h.Reference)) <> 'Cutting' THEN h.Reference
              WHEN a.WO IS NULL THEN 'Cutting - no app export line (hand-keyed / cutting sheet?)'
              WHEN ABS(a.Qty - h.Quantity) > 0.011 THEN 'Cutting - qty differs from app file'
              ELSE 'Cutting - matches app file' END,
         a.ExportFile, a.ExportedAt, h.WarehouseName, h.UserName, h.TransactionHistoryID,
         -h.TransactionHistoryID
  FROM dbo.TransactionHistory h
  JOIN item i ON i.ItemID = h.ItemID
  JOIN run  r ON r.TransactionHistoryID = h.TransactionHistoryID
  LEFT JOIN #app a ON a.StockCode = i.Code COLLATE DATABASE_DEFAULT
                  AND a.WO = LTRIM(RTRIM(h.SecondReference)) COLLATE DATABASE_DEFAULT
                  AND LTRIM(RTRIM(h.Reference)) = 'Cutting'
  WHERE h.TransactionDate >= @from
  UNION ALL
  /* 3 - app export lines with no Sage row at all */
  SELECT 3, CASE WHEN m.TakeDate IS NULL THEN 'MISSING IN SAGE - post it'
                 WHEN m.TakeDate > m.ExportedAt THEN 'ABSORBED BY STOCK TAKE - do not post'
                 ELSE 'STOCK TAKE SAME DAY - check which came first' END, m.StockCode, m.WO, m.ActDate,
         m.Qty, NULL, NULL, NULL,
         CASE WHEN m.TakeDate IS NULL THEN 'file taken, nothing posted'
              WHEN m.TakeDate > m.ExportedAt THEN 'file taken, nothing posted, but the stock take of ' + CONVERT(nvarchar(10), m.TakeDate, 103) + ' (' + m.TakeRef + ', ' + CAST(m.TakeQty AS nvarchar(20)) + ' m ' + CASE WHEN m.TakeType = 5 THEN 'off' ELSE 'on' END + ') came after this export and took the line as already in Sage - the count has it, posting it again doubles it'
              ELSE 'file taken, nothing posted; a stock take (' + m.TakeRef + ', ' + CAST(m.TakeQty AS nvarchar(20)) + ' m) posted the same day as the export. Counted AFTER the export = absorbed, do not post; counted BEFORE = post it' END,
         m.ExportFile, m.ExportedAt, NULL, NULL, NULL,
         CASE WHEN m.TakeDate IS NULL THEN 0 WHEN m.TakeDate > m.ExportedAt THEN 2000000 ELSE 1000000 END + ROW_NUMBER() OVER (ORDER BY m.ExportedAt, m.ExportFile, m.StockCode, m.WO)
  FROM matched m WHERE m.TranID IS NULL
  UNION ALL
  /* 4 - in Sage but a different quantity */
  SELECT 4, 'QTY DIFFERENT', m.StockCode, m.WO, m.TranDate,
         m.Qty, m.SageQty, NULL, NULL,
         'app ' + CAST(m.Qty AS nvarchar(20)) + ' vs Sage ' + CAST(m.SageQty AS nvarchar(20)),
         m.ExportFile, m.ExportedAt, NULL, NULL, m.TranID,
         ROW_NUMBER() OVER (ORDER BY m.ExportedAt, m.StockCode, m.WO)
  FROM matched m WHERE m.TranID IS NOT NULL AND m.Times = 1 AND ABS(m.Qty - m.SageQty) > 0.011
  UNION ALL
  /* 5 - written off more than once */
  SELECT 5, 'DOUBLE IN SAGE - ' + CAST(s.Times AS nvarchar(5)) + ' times', s.StockCode, s.WO, s.TranDate,
         a.Qty, s.Qty, NULL, s.TypeID,
         CASE WHEN rv.RevDate IS NOT NULL THEN 'REVERSED ' + CONVERT(nvarchar(10), rv.RevDate, 103) + ' (' + rv.Ref + ', ' + CAST(rv.RevQty AS nvarchar(20)) + ' m back) - nothing to do'
              ELSE 'needs an add-stock to put the extra back' END,
         a.ExportFile, a.ExportedAt, s.WarehouseName, s.UserName, s.TranID,
         ROW_NUMBER() OVER (ORDER BY CASE WHEN rv.RevDate IS NULL THEN 0 ELSE 1 END, s.StockCode, s.WO, s.TranDate)
  FROM sage s LEFT JOIN #app a ON a.StockCode = s.StockCode AND a.WO = s.WO
  OUTER APPLY (SELECT TOP 1 r.Ref, r.RevDate, r.RevQty FROM rev r
               WHERE r.StockCode = s.StockCode
                 AND (r.Ref LIKE '%' + s.WO OR r.Ref LIKE '%' + REPLACE(s.WO, '-Pt', 'P') OR REPLACE(r.Ref, 'CutWO-', 'WO-') = s.WO)
               ORDER BY r.RevDate DESC) rv
  WHERE s.Times > 1
  UNION ALL
  /* 6 - Sage 'Cutting' rows with no app line */
  SELECT 6, 'SAGE ONLY', s.StockCode, s.WO, s.TranDate,
         NULL, s.Qty, NULL, s.TypeID,
         'no app export line - hand-keyed or cutting-sheet period', NULL, NULL, s.WarehouseName, s.UserName, s.TranID,
         ROW_NUMBER() OVER (ORDER BY s.TranDate, s.StockCode)
  FROM sage s WHERE NOT EXISTS (SELECT 1 FROM #app a WHERE a.StockCode = s.StockCode AND a.WO = s.WO)
  UNION ALL
  /* 7 - per file */
  SELECT 7, 'FILE SUMMARY', NULL, NULL, MAX(m.ActDate),
         SUM(m.Qty), SUM(CASE WHEN m.TranID IS NOT NULL THEN m.Qty END), NULL, NULL,
         CAST(COUNT(*) AS nvarchar(10)) + ' lines | ' + CAST(SUM(CASE WHEN m.TranID IS NOT NULL THEN 1 ELSE 0 END) AS nvarchar(10)) + ' in Sage | '
           + CAST(SUM(CASE WHEN m.TranID IS NULL AND (m.TakeDate IS NULL OR m.TakeDate <= m.ExportedAt) THEN 1 ELSE 0 END) AS nvarchar(10)) + ' MISSING = '
           + CAST(SUM(CASE WHEN m.TranID IS NULL AND (m.TakeDate IS NULL OR m.TakeDate <= m.ExportedAt) THEN m.Qty ELSE 0 END) AS nvarchar(20)) + ' m'
           + CASE WHEN SUM(CASE WHEN m.TranID IS NULL AND m.TakeDate > m.ExportedAt THEN 1 ELSE 0 END) > 0
                  THEN ' | ' + CAST(SUM(CASE WHEN m.TranID IS NULL AND m.TakeDate > m.ExportedAt THEN 1 ELSE 0 END) AS nvarchar(10)) + ' absorbed by a stock take (do not post)' ELSE '' END,
         m.ExportFile, m.ExportedAt, NULL, NULL, NULL,
         ROW_NUMBER() OVER (ORDER BY m.ExportedAt, m.ExportFile)
  FROM (SELECT StockCode, WO, ActDate, Qty, ExportFile, ExportedAt, MAX(TranID) AS TranID, MAX(TakeDate) AS TakeDate
        FROM matched GROUP BY StockCode, WO, ActDate, Qty, ExportFile, ExportedAt) m
  GROUP BY m.ExportFile, m.ExportedAt
  UNION ALL
  /* 8 - every stock take since @from, all fabrics */
  SELECT 8, 'STOCK TAKE', x.StockCode, NULL, x.TakeDate,
         NULL, x.TakeQty, NULL, x.TakeType,
         x.TakeRef + ' - ' + CASE WHEN x.TakeType = 5 THEN 'written off' ELSE 'added' END + ' | app lines exported before it are already counted',
         NULL, NULL, NULL, x.TakeUser, x.TakeID,
         ROW_NUMBER() OVER (ORDER BY x.TakeDate DESC, x.StockCode)
  FROM stake x WHERE x.TakeDate >= @from
) u
ORDER BY u.Section, u.SortKey, u.StockCode, u.WO;
