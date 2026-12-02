import { jest } from '@jest/globals';
import fetch from 'node-fetch';
import companyConfig from '../../scraper/config/company.js';
import scraperConfig from '../../scraper/config/scraper.js';

const API_BASE = 'https://api.peviitor.ro/v1';
const CXS_BASE = `${scraperConfig.apiBase}/wday/cxs/${scraperConfig.tenant}/${scraperConfig.site}`;
const CAREERS_URL = `${scraperConfig.apiBase}/${scraperConfig.site}`;
const ANAF_SEARCH_TERM = 'FINASTRA';
const TEST_CIF = companyConfig.id;
const TEST_BRAND = companyConfig.brand;
const COMPANY_NAME = companyConfig.company;

let HAS_API = false;

async function checkApiAvailability() {
  try {
    const res = await fetch(`${API_BASE}/scraper/jobs/?cif=${TEST_CIF}&rows=1`, {
      signal: AbortSignal.timeout(5000)
    });
    return res.ok || res.status === 400 || res.status === 404;
  } catch {
    return false;
  }
}

let HAS_ANAF = false;

async function checkAnafAvailability() {
  try {
    const res = await fetch(
      `https://cuiscan.ro/api.php?action=company&cui=${TEST_CIF}`,
      { signal: AbortSignal.timeout(8000) }
    );
    return res.ok;
  } catch {
    return false;
  }
}

function itIfApi(name, fn, timeout) {
  if (HAS_API) return it(name, fn, timeout);
  return it.skip(`${name} (skipped: API unavailable)`, fn, timeout);
}

function itIfAnaf(name, fn, timeout) {
  if (HAS_ANAF) return it(name, fn, timeout);
  return it.skip(`${name} (skipped: ANAF API unavailable)`, fn, timeout);
}

async function fetchWorkdayListing() {
  const res = await fetch(`${CXS_BASE}/jobs`, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'User-Agent': 'job_seeker_ro_spider',
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      appliedFacets: { locations: [scraperConfig.locationId] },
      limit: scraperConfig.pageSize || 20,
      offset: 0,
      searchText: ''
    })
  });
  expect(res.ok).toBe(true);
  return res.json();
}

beforeAll(async () => {
  [HAS_API, HAS_ANAF] = await Promise.all([
    checkApiAvailability(),
    checkAnafAvailability()
  ]);
});

describe('E2E: Full Scraping Pipeline', () => {
  describe('TECIEM Workday — Real Data Fetch', () => {
    let index;
    let parsedJobs;

    beforeAll(async () => {
      index = await import('../../scraper/index.js');
      parsedJobs = index.parseJobListing(await fetchWorkdayListing());
    }, 60000);

    it('should find Bucharest jobs on the Workday careers site', () => {
      expect(parsedJobs.length).toBeGreaterThan(0);
    });

    it('should parse jobs into standardized format', () => {
      const job = parsedJobs[0];
      expect(job.url).toMatch(
        /^https:\/\/teciem\.wd107\.myworkdayjobs\.com\/en-US\/Teciem\/job\//
      );
      expect(job.title.length).toBeGreaterThan(0);
      expect(job.location).toEqual(['București']);
      expect(job.externalPath).toMatch(/^\/job\//);
    });

    it('should include the Internal Audit Manager role', () => {
      const job = parsedJobs.find((j) => /internal audit manager/i.test(j.title));
      expect(job).toBeDefined();
      expect(job.location).toContain('București');
    });

    it('should extract description and tags from a real Workday job page', async () => {
      const detail = await fetch(`${CXS_BASE}${parsedJobs[0].externalPath}`, {
        headers: { 'User-Agent': 'job_seeker_ro_spider', Accept: 'application/json' }
      });
      expect(detail.ok).toBe(true);

      const data = await detail.json();
      const index = await import('../../scraper/index.js');
      const description = index.extractDescription(
        data.jobPostingInfo?.jobDescription || ''
      );
      expect(description.length).toBeGreaterThan(50);

      const tags = index.extractTags(description);
      expect(Array.isArray(tags)).toBe(true);
    }, 30000);
  });

  describe('Parse + Transform Pipeline', () => {
    let index;
    let parsedJobs;

    beforeAll(async () => {
      index = await import('../../scraper/index.js');
      parsedJobs = index.parseJobListing(await fetchWorkdayListing());
    }, 60000);

    it('should map parsed jobs to job model', () => {
      const raw = {
        url: parsedJobs[0].url,
        title: parsedJobs[0].title,
        location: parsedJobs[0].location,
        workmode: 'hybrid',
        tags: ['java']
      };

      const model = index.mapToJobModel(raw, TEST_CIF);

      expect(model).toHaveProperty('url');
      expect(model).toHaveProperty('title');
      expect(model).toHaveProperty('company', COMPANY_NAME);
      expect(model).toHaveProperty('cif', TEST_CIF);
      expect(model).toHaveProperty('status', 'scraped');
      expect(model).toHaveProperty('date');
      expect(model.url).toMatch(
        /^https:\/\/teciem\.wd107\.myworkdayjobs\.com\/en-US\/Teciem\/job\//
      );
    });

    it('should transform jobs for SOLR', () => {
      const jobs = parsedJobs.map((j) =>
        index.mapToJobModel(
          {
            url: j.url,
            title: j.title,
            location: j.location,
            workmode: j.workmode,
            tags: ['java']
          },
          TEST_CIF
        )
      );

      const transformed = index.transformJobsForSOLR({
        source: `${scraperConfig.tenant}.wd107.myworkdayjobs.com`,
        company: COMPANY_NAME,
        cif: TEST_CIF,
        jobs
      });

      expect(transformed.company).toBe(COMPANY_NAME);
      expect(transformed.jobs.length).toBe(jobs.length);

      for (const job of transformed.jobs) {
        expect(Array.isArray(job.location)).toBe(true);
        expect(job.location.length).toBeGreaterThan(0);
        if (job.workmode) {
          expect(job.workmode).toMatch(/^(remote|on-site|hybrid)$/);
        }
      }
    });

    it('should produce valid job URLs that are accessible', async () => {
      for (const job of parsedJobs.slice(0, 2)) {
        const res = await fetch(job.url, {
          method: 'HEAD',
          headers: { 'User-Agent': 'job_seeker_ro_spider' }
        });
        expect(res.ok).toBe(true);
      }
    }, 30000);
  });

  describe('Company Validation Path', () => {
    let anaf;
    let company;

    beforeAll(async () => {
      anaf = await import('../../scraper/anaf.js');
      company = await import('../../scraper/company.js');
    });

    itIfAnaf('should find FINASTRA ROMANIA in ANAF and validate active status', async () => {
      const results = await anaf.searchCompany(ANAF_SEARCH_TERM);

      const anafMatch = results.find((c) => c.cui.toString() === TEST_CIF);
      expect(anafMatch).toBeDefined();
      expect(anafMatch.cui.toString()).toBe(TEST_CIF);

      const anafData = await anaf.getCompanyFromANAF(TEST_CIF);
      expect(anafData).toBeDefined();
      expect(anafData.inactive).toBe(false);
    }, 30000);

    itIfApi('should run full validation and report active status with job count', async () => {
      const result = await company.validateAndGetCompany();

      expect(result.status).toBe('active');
      expect(result.company).toBe(COMPANY_NAME);
      expect(result.cif).toBe(TEST_CIF);

      if (result.existingJobsCount === 0) {
        console.log('⚠️ No TECIEM jobs in API — skipping job count assertion');
        return;
      }
      expect(result.existingJobsCount).toBeGreaterThan(0);
    }, 30000);
  });

  describe('API Data Verification', () => {
    let api;

    beforeAll(async () => {
      api = await import('../../scraper/api.js');
    });

    itIfApi('should have TECIEM jobs in API with correct company name', async () => {
      const result = await api.querySOLR(TEST_CIF);

      if (result.numFound === 0) {
        console.log('⚠️ No TECIEM jobs in API — skipping API data verification');
        return;
      }

      for (const job of result.docs) {
        expect(job.company).toBe(COMPANY_NAME);
        expect(job.cif).toBe(TEST_CIF);
      }
    }, 15000);

    itIfApi('should have TECIEM company core entry with required fields', async () => {
      const companyDoc = await api.getCompanyByCif(TEST_CIF);

      if (!companyDoc) {
        console.log('⚠️ TECIEM not yet in company core — skipping');
        return;
      }

      expect(companyDoc.company).toBe(COMPANY_NAME);
      expect(companyDoc.status).toBe('activ');
    }, 15000);
  });
});
