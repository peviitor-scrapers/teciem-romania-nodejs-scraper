# job_seeker_ro_spider

**job_seeker_ro_spider** — scraper pentru job-urile TECIEM din România, publicate de FINASTRA ROMANIA S.R.L.

Extrage anunțurile din site-ul oficial de cariere [TECIEM Careers](https://teciem.wd107.myworkdayjobs.com/Teciem) prin API-ul Workday CXS și le publică în [peviitor.ro](https://peviitor.ro) prin API-ul Peviitor.

> **🌱 Derived scraper.** Acest repo a fost derivat din [EPAM template](https://github.com/sebiboga/epam-systems-international-srl-nodejs-scraper). Identitatea companiei trăiește în `scraper/config/company.json`.

## Identificare

Toate request-urile HTTP folosesc User-Agent-ul:

```
job_seeker_ro_spider
```

## Ce face

1. **Validează compania** — interoghează API-ul public ANAF ([demoanaf.ro](https://demoanaf.ro), cu fallback pe [cuiscan.ro](https://cuiscan.ro)) după CIF-ul 19208747 (FINASTRA ROMANIA S.R.L.) și verifică:
   - Denumirea oficială: FINASTRA ROMANIA S.R.L.
   - Status: activ/inactiv/radiat
   - Adresa completă din registrul comerțului
2. **Cross-validează cu Peviitor** — verifică existența companiei în API-ul Peviitor
3. **Scrape-uiește job-urile** — interoghează API-ul Workday CXS cu facet-ul de locație București, apoi extrage detaliile fiecărui job pentru workmode și tag-uri tehnice
4. **Transformă datele** — normalizează locațiile (doar orașe românești), tag-urile (lowercase), workmode-ul (remote/on-site/hybrid)
5. **Stochează în Peviitor** — upsert prin API-ul Peviitor (job-uri și date companie)
6. **Generează jobs.md** — fișier markdown cu informații companie + toate job-urile curente

## API-uri folosite

| API | URL | Autentificare |
|---|---|---|
| Teciem careers page | `https://teciem.wd107.myworkdayjobs.com/Teciem` | Public (HTML) |
| Teciem Workday CXS (listă) | `https://teciem.wd107.myworkdayjobs.com/wday/cxs/teciem/Teciem/jobs` | Public (JSON, POST) |
| Teciem Workday CXS (detaliu) | `https://teciem.wd107.myworkdayjobs.com/wday/cxs/teciem/Teciem/job/<location>/<slug>` | Public (JSON) |
| ANAF (demoanaf) | `https://demoanaf.ro/api/...` | Public |
| ANAF fallback (CUIScan) | `https://cuiscan.ro/api.php?action=company&cui=CIF` | Public |
| Peviitor | `https://api.peviitor.ro/v1/` | Public |

## Robots.txt

Teciem [robots.txt](https://teciem.wd107.myworkdayjobs.com/robots.txt) permite explicit accesul la `/Teciem/` pentru `User-agent: *` și blochează doar `/refreshFacet/`. Scraperul folosește User-Agent-ul `job_seeker_ro_spider` și citește doar lista și paginile de job.

Scraper-ul folosește rate limiting (200–250 ms între cereri) și un singur User-Agent identificabil.

Pentru analiza completă, vezi [ai/ROBOTS.md](../ai/ROBOTS.md).
