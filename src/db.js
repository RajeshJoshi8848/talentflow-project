
import Dexie from 'dexie';

export const db = new Dexie('talentflow');
db.version(1).stores({
  jobs: 'id, slug, status, order',
  candidates: 'id, jobId, stage, name, email',
  timelines: 'id, candidateId, ts',
  assessments: 'jobId',
  responses: 'id, jobId, candidateId'
});

export async function wipeIfEmpty(seedFn) {
  const count = await db.jobs.count();
  if (count === 0) {
    await seedFn();
  }
}
