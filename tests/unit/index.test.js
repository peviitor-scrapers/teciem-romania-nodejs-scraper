import { jest } from '@jest/globals';

const COMPANY_NAME = 'FINASTRA ROMANIA S.R.L.';
const COMPANY_CIF = '19208747';
const JOB_URL =
  'https://teciem.wd107.myworkdayjobs.com/en-US/Teciem/job/TCMi---Bucharest/Internal-Audit-Manager_REQ1126_0037539-1';

const posting = ({
  title = 'Internal Audit Manager',
  path = '/job/TCMi---Bucharest/Internal-Audit-Manager_REQ1126_0037539-1',
  postedOn = 'Posted 6 Days Ago',
  requisition = 'REQ1126_0037539'
} = {}) => ({
  title,
  externalPath: path,
  locationsText: 'TCMi - Bucharest',
  postedOn,
  bulletFields: [requisition]
});

describe('index.js Component Tests', () => {
  let index;

  beforeAll(async () => {
    index = await import('../../scraper/index.js');
  });

  describe('buildPublicUrl / isValidJobUrl / canonicalUrl', () => {
    it('should build the canonical public Workday URL', () => {
      expect(index.buildPublicUrl(posting().externalPath)).toBe(JOB_URL);
    });

    it('should accept only Teciem Workday job URLs', () => {
      expect(index.isValidJobUrl(JOB_URL)).toBe(true);
      expect(index.isValidJobUrl('https://teciem.wd107.myworkdayjobs.com/en-US/Teciem')).toBe(false);
      expect(index.isValidJobUrl('https://example.com/en-US/Teciem/job/a/b')).toBe(false);
      expect(index.isValidJobUrl('')).toBe(false);
    });

    it('should strip query and hash from canonical URLs', () => {
      expect(index.canonicalUrl(`${JOB_URL}?utm_source=x#apply`)).toBe(JOB_URL);
    });
  });

  describe('parseJobListing (Workday CXS response)', () => {
    it('should parse postings returned by the Bucharest location facet', () => {
      const jobs = index.parseJobListing({ total: 1, jobPostings: [posting()] });

      expect(jobs).toHaveLength(1);
      expect(jobs[0].title).toBe('Internal Audit Manager');
      expect(jobs[0].url).toBe(JOB_URL);
      expect(jobs[0].location).toEqual(['București']);
      expect(jobs[0].id).toBe('REQ1126_0037539');
      expect(jobs[0].externalPath).toBe(
        '/job/TCMi---Bucharest/Internal-Audit-Manager_REQ1126_0037539-1'
      );
    });

    it('should skip postings without a valid externalPath', () => {
      expect(
        index.parseJobListing({
          jobPostings: [
            { title: 'No path' },
            { title: 'Bad path', externalPath: '/careers/1' }
          ]
        })
      ).toEqual([]);
    });

    it('should skip postings without a title', () => {
      expect(index.parseJobListing({ jobPostings: [posting({ title: '  ' })] })).toEqual([]);
    });

    it('should deduplicate by canonical URL', () => {
      expect(
        index.parseJobListing({ jobPostings: [posting(), posting()] })
      ).toHaveLength(1);
    });

    it('should tolerate null, empty and malformed payloads', () => {
      expect(index.parseJobListing(null)).toEqual([]);
      expect(index.parseJobListing('')).toEqual([]);
      expect(index.parseJobListing({})).toEqual([]);
      expect(index.parseJobListing({ jobPostings: null })).toEqual([]);
    });

    it('should decode HTML entities in titles', () => {
      const jobs = index.parseJobListing({
        jobPostings: [posting({ title: 'Business Analyst &amp; Risk' })]
      });

      expect(jobs[0].title).toBe('Business Analyst & Risk');
    });
  });

  describe('locationFromWorkday', () => {
    it('should normalize the Bucharest location label', () => {
      expect(index.locationFromWorkday('TCMi - Bucharest')).toBe('București');
      expect(index.locationFromWorkday('Bucharest, Romania')).toBe('București');
    });

    it('should return null for other cities', () => {
      expect(index.locationFromWorkday('TCMi - Lisbon')).toBeNull();
      expect(index.locationFromWorkday('')).toBeNull();
    });
  });

  describe('extractDescription', () => {
    it('should strip HTML tags and decode entities', () => {
      const html = '<p>The Work We Do</p><p>Teciem &amp; Kondor</p>&amp;#xa;<p>Bucharest</p>';
      const description = index.extractDescription(html);

      expect(description).toContain('The Work We Do');
      expect(description).toContain('Teciem & Kondor');
      expect(description).not.toContain('<p>');
      expect(description).not.toMatch(/&#?x?a;/i);
    });

    it('should return an empty string for missing descriptions', () => {
      expect(index.extractDescription('')).toBe('');
      expect(index.extractDescription(null)).toBe('');
    });
  });

  describe('detectWorkmode / extractTags', () => {
    it('should detect explicit work modes from the source text', () => {
      expect(index.detectWorkmode('This is a hybrid role')).toBe('hybrid');
      expect(index.detectWorkmode('Fully remote position')).toBe('remote');
      expect(index.detectWorkmode('Office based in Bucharest')).toBe('on-site');
      expect(index.detectWorkmode('Join our collaborative team')).toBeUndefined();
      expect(index.detectWorkmode('No work mode mentioned', true)).toBe('remote');
    });

    it('should extract known technology tags', () => {
      expect(index.extractTags('Experience with Java, Linux, Docker and JMeter')).toEqual([
        'java',
        'docker',
        'linux',
        'jmeter'
      ]);
      expect(index.extractTags('No relevant skills')).toEqual([]);
    });
  });

  describe('transformJobsForSOLR', () => {
    it('should keep Romanian locations and fall back to România', () => {
      const payload = {
        jobs: [
          { url: 'https://test.com/1', title: 'Job 1', location: ['România'] },
          { url: 'https://test.com/2', title: 'Job 2', location: ['Bucharest'] },
          { url: 'https://test.com/3', title: 'Job 3', location: ['Bulgaria'] },
          { url: 'https://test.com/4', title: 'Job 4', location: ['București'] },
          { url: 'https://test.com/5', title: 'Job 5', location: [] }
        ]
      };

      const result = index.transformJobsForSOLR(payload);

      expect(result.jobs[0].location).toEqual(['România']);
      expect(result.jobs[1].location).toEqual(['București']);
      expect(result.jobs[2].location).toEqual(['România']);
      expect(result.jobs[3].location).toEqual(['București']);
      expect(result.jobs[4].location).toEqual(['România']);
    });

    it('should keep company uppercase', () => {
      const payload = {
        source: 'teciem.wd107.myworkdayjobs.com',
        company: 'finastra romania s.r.l.',
        cif: COMPANY_CIF,
        jobs: [{ url: 'https://test.com/1', title: 'Job 1' }]
      };

      const result = index.transformJobsForSOLR(payload);

      expect(result.company).toBe('FINASTRA ROMANIA S.R.L.');
    });

    it('should normalize workmode values', () => {
      const payload = {
        jobs: [
          { url: 'https://test.com/1', title: 'Job 1', workmode: 'Remote' },
          { url: 'https://test.com/2', title: 'Job 2', workmode: 'ON-SITE' },
          { url: 'https://test.com/3', title: 'Job 3', workmode: 'Hybrid' },
          { url: 'https://test.com/4', title: 'Job 4', workmode: 'hybrid' }
        ]
      };

      const result = index.transformJobsForSOLR(payload);

      expect(result.jobs[0].workmode).toBe('remote');
      expect(result.jobs[1].workmode).toBe('on-site');
      expect(result.jobs[2].workmode).toBe('hybrid');
      expect(result.jobs[3].workmode).toBe('hybrid');
    });

    it('should normalize tags to lowercase and strip diacritics', () => {
      const payload = {
        jobs: [
          {
            url: 'https://test.com/1',
            title: 'Job 1',
            tags: ['Java', 'C++', 'Testare Automată', 'java']
          }
        ]
      };

      const result = index.transformJobsForSOLR(payload);

      expect(result.jobs[0].tags).toEqual(['java', 'c++', 'testare automata']);
    });

    it('should handle empty jobs array', () => {
      const result = index.transformJobsForSOLR({ jobs: [] });
      expect(result.jobs).toEqual([]);
    });
  });

  describe('mapToJobModel', () => {
    it('should map a raw job to the job model format', () => {
      const rawJob = {
        url: JOB_URL,
        title: 'Internal Audit Manager',
        location: ['București'],
        tags: ['audit', 'risk'],
        workmode: 'hybrid'
      };

      const result = index.mapToJobModel(rawJob, COMPANY_CIF, COMPANY_NAME);

      expect(result.url).toBe(rawJob.url);
      expect(result.title).toBe(rawJob.title);
      expect(result.company).toBe(COMPANY_NAME);
      expect(result.cif).toBe(COMPANY_CIF);
      expect(result.location).toEqual(rawJob.location);
      expect(result.tags).toEqual(rawJob.tags);
      expect(result.workmode).toBe(rawJob.workmode);
      expect(result.status).toBe('scraped');
      expect(result.date).toBeDefined();
    });

    it('should remove undefined fields', () => {
      const result = index.mapToJobModel({ url: JOB_URL, title: 'Job 1' }, COMPANY_CIF);

      expect(result.location).toBeUndefined();
      expect(result.tags).toBeUndefined();
      expect(result.workmode).toBeUndefined();
    });

    it('should handle a missing title', () => {
      const result = index.mapToJobModel({ url: JOB_URL }, COMPANY_CIF);

      expect(result.title).toBeUndefined();
      expect(result.url).toBe(JOB_URL);
    });
  });
});
