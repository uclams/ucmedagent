import Link from "next/link";
import Trajectory from "@/components/Trajectory";
import { PageTitle } from "@/components/ui";
import { q } from "@/lib/db";

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const [r] = await q<{ task_id: string }>(`SELECT task_id FROM runs WHERE id = $1`, [id]);
  const peers = r ? await q<{ id: string }>(`SELECT id FROM runs WHERE task_id = $1 AND id <> $2 ORDER BY source, run LIMIT 1`, [r.task_id, id]) : [];
  return (
    <div>
      <PageTitle title="Trajectory" sub="Each step: what the model wrote, the request it made to the EHR, what the EHR returned, and what was sent back.">
        <Link className="btn" href="/runs">All runs</Link>
        {peers[0] && <Link className="btn" href={`/compare?a=${encodeURIComponent(id)}&b=${encodeURIComponent(peers[0].id)}`}>Compare with another run</Link>}
      </PageTitle>
      <Trajectory runId={id} />
    </div>
  );
}
