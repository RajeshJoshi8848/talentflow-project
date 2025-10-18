
import { createServer, Response } from 'miragejs';
import { db } from '../db.js';
import { v4 as uuid } from 'uuid';

const randomDelay = () => new Promise(res => setTimeout(res, 200 + Math.random()*1000));
const failSometimes = (rate=0.08) => Math.random() < rate;

const STAGES = ['applied','screen','tech','offer','hired','rejected'];

async function seedDexie() {
  // Seed 25 jobs
  const jobs = Array.from({length:25}).map((_,i)=>{
    const id = uuid();
    const title = `Job ${i+1} – ${['Frontend','Backend','Fullstack','Data','DevOps'][i%5]} Engineer`;
    return {
      id,
      title,
      slug: `job-${i+1}`,
      status: i % 5 === 0 ? 'archived' : 'active',
      tags: [ ['remote','hybrid','onsite'][i%3], ['junior','mid','senior'][i%3] ],
      order: i
    };
  });
  await db.jobs.bulkPut(jobs);

  // Seed 1000 candidates randomly across jobs and stages
  const jobIds = jobs.map(j => j.id);
  const candidates = Array.from({length:1000}).map((_,i)=>{
    const id = uuid();
    const jobId = jobIds[Math.floor(Math.random()*jobIds.length)];
    const stage = STAGES[Math.floor(Math.random()*STAGES.length)];
    return {
      id, jobId, stage,
      name: `Candidate ${i+1}`,
      email: `c${i+1}@example.com`
    };
  });
  await db.candidates.bulkPut(candidates);

  // Timelines
  const timelines = candidates.flatMap(c => {
    const events = [
      { status: 'applied', note: 'Application submitted'},
      { status: 'screen', note: 'Phone screen'},
      { status: 'tech', note: 'Tech interview'},
      { status: 'offer', note: 'Offer extended'},
      { status: 'hired', note: 'Hired'}
    ];
    const STAGES_ORDER = ['applied','screen','tech','offer','hired','rejected'];
    const upto = STAGES_ORDER.indexOf(c.stage);
    const sliced = events.slice(0, Math.max(1, upto+1));
    return sliced.map((e,idx)=> ({
      id: uuid(),
      candidateId: c.id,
      ts: Date.now() - (sliced.length-idx)*86400000,
      ...e
    }));
  });
  await db.timelines.bulkPut(timelines);

  // Seed 3 assessments with 10 questions each
  const assessments = (await db.jobs.limit(3).toArray()).map((j,xi)=> ({
    jobId: j.id,
    schema: {
      title: `${j.title} – Assessment`,
      sections: [
        {
          id: uuid(),
          title: 'Basics',
          questions: Array.from({length:5}).map((_,i)=> ({
            id: uuid(), type: ['short','long','single','multi','number'][i%5],
            label: `Q${i+1} for ${j.slug}`,
            required: i%2===0,
            options: i%5===2? ['A','B','C'] : (i%5===3? ['X','Y','Z'] : undefined),
            min: i%5===4? 0 : undefined, max: i%5===4? 10 : undefined,
            showIf: i===3? { questionIndex:0, eq:'Yes' } : undefined
          }))
        },
        {
          id: uuid(),
          title: 'Advanced',
          questions: Array.from({length:5}).map((_,i)=> ({
            id: uuid(), type: ['short','long','single','multi','number'][i%5],
            label: `Adv Q${i+1} for ${j.slug}`,
            required: i%2===1,
            options: i%5===2? ['True','False'] : (i%5===3? ['Alpha','Beta'] : undefined),
            min: i%5===4? 0 : undefined, max: i%5===4? 100 : undefined
          }))
        }
      ]
    }
  }));
  await db.assessments.bulkPut(assessments);
}

export async function makeServer() {
  // Ensure Dexie has seed
  const count = await db.jobs.count();
  if (count === 0) {
    await seedDexie();
  }

  return createServer({
    routes() {
      this.namespace = '';

      // JOBS
      this.get('/jobs', async (schema, request) => {
        await randomDelay();
        const url = new URL(request.url, window.location.origin);
        const search = url.searchParams.get('search')?.toLowerCase() || '';
        const status = url.searchParams.get('status') || '';
        const page = Number(url.searchParams.get('page') || 1);
        const pageSize = Number(url.searchParams.get('pageSize') || 10);
        const sort = url.searchParams.get('sort') || 'order';

        let all = await db.jobs.toArray();
        if (search) {
          all = all.filter(j => j.title.toLowerCase().includes(search) || j.slug.includes(search));
        }
        if (status) {
          all = all.filter(j => j.status === status);
        }
        all.sort((a,b)=> (a[sort] ?? 0) - (b[sort] ?? 0));
        const total = all.length;
        const start = (page-1)*pageSize;
        const paged = all.slice(start, start+pageSize);
        return { data: paged, total, page, pageSize };
      });

      this.post('/jobs', async (_, request) => {
        await randomDelay();
        if (failSometimes(0.1)) return new Response(500, {}, { error: 'Random failure creating job' });
        const body = JSON.parse(request.requestBody);
        const all = await db.jobs.toArray();
        if (all.find(j => j.slug === body.slug)) {
          return new Response(400, {}, { error: 'Slug must be unique' });
        }
        const maxOrder = all.reduce((m,j)=> Math.max(m, j.order ?? 0), 0);
        const job = { id: uuid(), status: 'active', tags: [], order: maxOrder+1, ...body };
        await db.jobs.put(job);
        return { data: job };
      });

      this.patch('/jobs/:id', async (_, request) => {
        await randomDelay();
        if (failSometimes(0.08)) return new Response(500, {}, { error: 'Random failure updating job' });
        const id = request.params.id;
        const body = JSON.parse(request.requestBody);
        const job = await db.jobs.get(id);
        if (!job) return new Response(404, {}, { error: 'Not found' });
        const updated = { ...job, ...body };
        await db.jobs.put(updated);
        return { data: updated };
      });

      this.patch('/jobs/:id/reorder', async (_, request) => {
        await randomDelay();
        const id = request.params.id;
        const { fromOrder, toOrder } = JSON.parse(request.requestBody);
        const list = await db.jobs.orderBy('order').toArray();

        // optimistic reorder: adjust others
        const moving = list.find(j=> j.id===id);
        if (!moving) return new Response(404, {}, { error: 'Not found' });

        const min = Math.min(fromOrder, toOrder);
        const max = Math.max(fromOrder, toOrder);
        for (const j of list) {
          if (j.id === id) continue;
          if (j.order >= min && j.order <= max) {
            if (toOrder < fromOrder) j.order += 1; else j.order -= 1;
            await db.jobs.put(j);
          }
        }
        moving.order = toOrder;
        await db.jobs.put(moving);

        if (failSometimes(0.15)) {
          // simulate server failure to force rollback on client
          return new Response(500, {}, { error: 'Reorder failed (simulated)' });
        }
        return { ok: true };
      });

      // CANDIDATES
      this.get('/candidates', async (_, request) => {
        await randomDelay();
        const url = new URL(request.url, window.location.origin);
        const search = url.searchParams.get('search')?.toLowerCase() || '';
        const stage = url.searchParams.get('stage') || '';
        const page = Number(url.searchParams.get('page') || 1);
        const pageSize = Number(url.searchParams.get('pageSize') || 50);

        let all = await db.candidates.toArray();
        if (search) {
          all = all.filter(c => c.name.toLowerCase().includes(search) || c.email.toLowerCase().includes(search));
        }
        if (stage) {
          all = all.filter(c => c.stage === stage);
        }
        const total = all.length;
        const start = (page-1)*pageSize;
        const paged = all.slice(start, start+pageSize);
        return { data: paged, total, page, pageSize };
      });

      this.post('/candidates', async (_, request) => {
        await randomDelay();
        if (failSometimes(0.08)) return new Response(500, {}, { error: 'Random failure creating candidate' });
        const body = JSON.parse(request.requestBody);
        const cand = { id: uuid(), ...body };
        await db.candidates.put(cand);
        await db.timelines.put({ id: uuid(), candidateId: cand.id, ts: Date.now(), status: cand.stage, note: 'Created' });
        return { data: cand };
      });

      this.patch('/candidates/:id', async (_, request) => {
        await randomDelay();
        if (failSometimes(0.08)) return new Response(500, {}, { error: 'Random failure updating candidate' });
        const id = request.params.id;
        const body = JSON.parse(request.requestBody);
        const cand = await db.candidates.get(id);
        if (!cand) return new Response(404, {}, { error: 'Not found' });
        const updated = { ...cand, ...body };
        await db.candidates.put(updated);
        if (body.stage && body.stage !== cand.stage) {
          await db.timelines.put({ id: uuid(), candidateId: id, ts: Date.now(), status: body.stage, note: 'Stage changed' });
        }
        return { data: updated };
      });

      this.get('/candidates/:id/timeline', async (_, request) => {
        await randomDelay();
        const id = request.params.id;
        const events = await db.timelines.where('candidateId').equals(id).toArray();
        events.sort((a,b)=> a.ts - b.ts);
        return { data: events };
      });

      // ASSESSMENTS
      this.get('/assessments/:jobId', async (_, request) => {
        await randomDelay();
        const jobId = request.params.jobId;
        const asmt = await db.assessments.get({ jobId });
        if (!asmt) return { data: { jobId, schema: { title: 'New Assessment', sections: [] } } };
        return { data: asmt };
      });

      this.put('/assessments/:jobId', async (_, request) => {
        await randomDelay();
        if (failSometimes(0.08)) return new Response(500, {}, { error: 'Random failure saving assessment' });
        const jobId = request.params.jobId;
        const body = JSON.parse(request.requestBody);
        await db.assessments.put({ jobId, schema: body.schema });
        return { ok: true };
      });

      this.post('/assessments/:jobId/submit', async (_, request) => {
        await randomDelay();
        if (failSometimes(0.05)) return new Response(500, {}, { error: 'Random failure submitting' });
        const body = JSON.parse(request.requestBody);
        const id = uuid();
        await db.responses.put({ id, ...body });
        return { ok: true, id };
      });
    }
  });
}
