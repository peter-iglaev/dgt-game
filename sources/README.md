# Legal sources (plain text)

Spanish legislation is not subject to copyright (Ley de Propiedad Intelectual, art. 13).
These are `pdftotext -layout` copies of the official BOE PDFs, downloaded 2026-12-11.
Use them to verify every question (`grep -n "Artículo 48\." sources/RGC-*.txt`).

| File | Law | Consolidated up to |
|---|---|---|
| `RGC-BOE-A-2003-23514.txt` | Reglamento General de Circulación (RD 1428/2003) | 26 Jun 2026 |
| `LSV-BOE-A-2015-11722.txt` | Ley sobre Tráfico… y Seguridad Vial (RDL 6/2015) | 26 Jun 2026 |
| `RGCond-BOE-A-2009-9481.txt` | Reglamento General de Conductores (RD 818/2009) | 6 Dec 2023 |
| `RGV-BOE-A-1999-1826.txt` | Reglamento General de Vehículos (RD 2822/1998) | 26 Jun 2026 |
| `RD-2025-signs-BOE-A-2025-12199.txt` | RD amending RGC Title IV + new Annex I (sign catalogue), in force 1 Jul 2025 | — |
| `sign-catalogue-2025.tsv` | Code + official Spanish name of every sign in the 2025 catalogue | — |

Source URLs:
- https://www.boe.es/buscar/pdf/2003/BOE-A-2003-23514-consolidado.pdf
- https://www.boe.es/buscar/pdf/2015/BOE-A-2015-11722-consolidado.pdf
- https://www.boe.es/buscar/pdf/2009/BOE-A-2009-9481-consolidado.pdf
- https://www.boe.es/buscar/pdf/1999/BOE-A-1999-1826-consolidado.pdf
- https://boe.es/boe/dias/2025/06/17/pdfs/BOE-A-2025-12199.pdf

Re-download and diff these before trusting them after a long gap: rules change
(e.g. the V-16 beacon became mandatory on 1 Jan 2026).
