# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-02

### Added
- Initial release in the `peviitor-scrapers` organization — derived from the [EPAM template](https://github.com/sebiboga/epam-systems-international-srl-nodejs-scraper) (v1.5.2)
- Job discovery for TECIEM / FINASTRA ROMANIA S.R.L. (CIF 19208747) via the official Workday tenant `https://teciem.wd107.myworkdayjobs.com/Teciem` (47 Bucharest roles at release)
- Workday CXS JSON parsing with full pagination and per-job detail fetch for description-derived workmode (hybrid / remote / on-site) and technology tags
- Bucharest location facet so multi-location postings open in Bucharest are included
- Default location `București` (Teciem Romania HQ)
- All template features inherited: `scraper/config/company.json` single source of truth, 7-day ANAF cache, `docs/jobs.md` generation, 4-layer test suite, daily scheduled scraping, GitHub Pages dashboard

## License

Copyright (c) 2026 BOGA SEBASTIAN-NICOLAE
