# Robots.txt Analysis — Teciem Careers

Sursa: https://teciem.wd107.myworkdayjobs.com/robots.txt

## Reguli relevante

```
Sitemap: https://teciem.wd107.myworkdayjobs.com/Teciem/siteMap.xml

User-agent: *
Allow: /Teciem/
Disallow: /refreshFacet/
```

## Interpretare

| Cale | Accesibil pentru `job_seeker_ro_spider`? | Ce conține |
|---|---|---|
| `/Teciem/` | ✅ Da | Site-ul oficial de cariere |
| `/wday/cxs/teciem/Teciem/jobs` | ✅ Da | Lista de joburi (JSON) |
| `/wday/cxs/teciem/Teciem/job/...` | ✅ Da | Detaliile unui job (JSON) |
| `/refreshFacet/` | ❌ Nu | Endpoint intern, nefolosit de scraper |

`User-agent: *` are `Allow: /Teciem/`, iar scraperul folosește doar căile din această zonă. Nu este nevoie de un User-Agent special.

`job_seeker_ro_spider` se identifică prin User-Agent și folosește un delay de 200–250 ms între cereri.

**Concluzie**: Risc minim — căile folosite sunt permise explicit.
