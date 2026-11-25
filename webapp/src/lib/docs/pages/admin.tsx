import { Callout, Code, CodeBlock, DocLink, Steps, Table } from "../components";
import type { DocPage } from "../types";

export const ADMIN: DocPage[] = [
  {
    slug: "admin/access",
    title: "Team access",
    summary: "Invite a teammate, reset a password or authenticator, and add a new member.",
    keywords: "admin invite reset password authenticator mfa allowlist allowed_emails user access",
    sections: [
      {
        id: "invite",
        title: "Invite a teammate",
        body: (
          <>
            <p>
              Run this from <Code>webapp/</Code> on a machine with the admin credentials in its local environment. It prints a one-time setup link for that person.
            </p>
            <CodeBlock>{"pnpm auth:admin invite name@g.ucla.edu"}</CodeBlock>
            <Steps>
              <li>Send the link to the person directly (for example in a private message), not in a shared channel.</li>
              <li>They open it, choose a password and set up an authenticator app; see <DocLink to="quick-start#signing-in">Signing in</DocLink>.</li>
            </Steps>
            <Callout>Only addresses on the allowlist can be invited or sign in.</Callout>
          </>
        ),
      },
      {
        id: "reset",
        title: "Reset a password or authenticator",
        body: (
          <>
            <p>For a forgotten password, a new phone or a lost authenticator:</p>
            <CodeBlock>{"pnpm auth:admin reset name@g.ucla.edu"}</CodeBlock>
            <p>This prints a new setup link. The person sets a new password and a new authenticator, as on their first sign-in.</p>
          </>
        ),
      },
      {
        id: "add-member",
        title: "Add a new member",
        body: (
          <Steps>
            <li>
              Add their email to <Code>ALLOWED_EMAILS</Code> in the Vercel project&apos;s Production settings (comma-separated).
            </li>
            <li>Redeploy so the new setting takes effect; see <DocLink to="admin/deploy">Deploy the workspace</DocLink>.</li>
            <li>Invite them as above.</li>
          </Steps>
        ),
      },
      {
        id: "keep-safe",
        title: "Keep the admin credentials safe",
        body: (
          <p>
            The admin command needs a secret key for the sign-in service. Keep it in your local <Code>.env.local</Code> only: never in the repository, a chat or the
            hosted app&apos;s settings.
          </p>
        ),
      },
    ],
  },
  {
    slug: "admin/deploy",
    title: "Deploy the workspace",
    summary: "Publish a new version of ucmedagent.com and check it afterwards.",
    keywords: "deploy vercel production rollback environment variables",
    sections: [
      {
        id: "deploy",
        title: "Deploy",
        body: (
          <>
            <p>The workspace runs on Vercel, with its database on Supabase and DNS on Cloudflare. From the repository:</p>
            <CodeBlock>{"cd webapp\npnpm lint && pnpm build\nvercel deploy --prod"}</CodeBlock>
          </>
        ),
      },
      {
        id: "settings",
        title: "Production settings",
        body: (
          <Table
            head={["Setting", "Holds"]}
            rows={[
              [<Code key="1">DATABASE_URL</Code>, "The app's Postgres connection (server-only)"],
              [<Code key="2">DATABASE_CA_CERT</Code>, "The database's CA certificate, so the connection is verified"],
              [<Code key="3">ALLOWED_EMAILS</Code>, "The study members who may sign in"],
              [<Code key="4">MAB_DATASET</Code>, "synthetic: labels the hosted data as the synthetic subset"],
              ["Sign-in settings", "The sign-in service's public URL and key, used by the login pages"],
            ]}
          />
        ),
      },
      {
        id: "check",
        title: "Check after deploying",
        body: (
          <Steps>
            <li>Open the site in a private window: you should see the sign-in page, not data.</li>
            <li>Sign in and open Overview and one synthetic chart.</li>
            <li>
              Check that data endpoints refuse signed-out requests: <Code>curl -I https://ucmedagent.com/api/export/tasks.json</Code> must not return the file.
            </li>
          </Steps>
        ),
      },
      {
        id: "rollback",
        title: "Roll back",
        body: (
          <p>
            In the Vercel dashboard, open Deployments, pick the last good deployment and promote it to production, or run <Code>vercel rollback</Code> from{" "}
            <Code>webapp/</Code>.
          </p>
        ),
      },
    ],
  },
  {
    slug: "admin/data-refresh",
    title: "Refresh the workspace data",
    summary: "Load tasks, runs and charts into the workspace database, and export grades back out.",
    keywords: "export_web web-sync database postgres refresh load dump grades harm",
    sections: [
      {
        id: "local",
        title: "On the analysis machine",
        body: (
          <>
            <p>The local workspace reads a local Postgres. After new runs or task changes:</p>
            <CodeBlock>{"make web-sync        # tasks, cohort and runs (fast)\nmake web-sync-full   # also every patient's chart snapshot"}</CodeBlock>
            <p>
              Both call <Code>scripts/export_web.py</Code>. Useful flags: <Code>--runs FILE…</Code> loads only those run files, <Code>--skip-charts</Code> skips chart
              snapshots, <Code>--prune-sources</Code> removes runs whose file no longer exists, and <Code>--only MRN…</Code> refreshes just those patients.
            </p>
          </>
        ),
      },
      {
        id: "grades-out",
        title: "Bring grades into the metrics",
        body: (
          <>
            <p>Manual grades and harm ratings live in the workspace database. To use them in the metrics, figures and deck:</p>
            <CodeBlock>{"make dump-grades"}</CodeBlock>
            <p>
              This writes <Code>data/manual_grades.csv</Code> and <Code>data/harm_ratings.csv</Code>, then runs <Code>make analyze</Code>. You can also download both
              files from the Grade and Harm Review pages.
            </p>
          </>
        ),
      },
      {
        id: "hosted",
        title: "The hosted database",
        body: (
          <Callout tone="warn" title="Synthetic data only">
            The hosted database holds a synthetic-only snapshot: the synthetic charts, the tasks that use them and those tasks&apos; runs. Do not point{" "}
            <Code>export_web.py</Code> at it: the script loads every patient, including the de-identified Stanford charts.
          </Callout>
        ),
      },
    ],
  },
  {
    slug: "admin/model-runs",
    title: "Run models",
    summary: "Run a model on the tasks, with a spending cap, and add the results to the workspace.",
    keywords: "run.py models openrouter budget pilot runs cost resumable",
    sections: [
      {
        id: "run",
        title: "Run a model",
        body: (
          <>
            <p>
              Models are called through OpenRouter. Put the key in the repository&apos;s <Code>.env.local</Code> (<Code>OPENROUTER_API_KEY=…</Code>). Model names and
              settings are in <Code>ucla/models.json</Code>.
            </p>
            <CodeBlock>{"# 10-task pilot for one model, 1 run each\n.venv/bin/python scripts/run.py --models haiku-5.5 --pilot\n\n# the 125 UCLA tasks, 3 runs, stop at $5\n.venv/bin/python scripts/run.py --models haiku-5.5 --tasks ucla --runs 3 --budget 5\n\n# the original 300\n.venv/bin/python scripts/run.py --models haiku-5.5 --tasks original --runs 3 --budget 5"}</CodeBlock>
          </>
        ),
      },
      {
        id: "flags",
        title: "Options",
        body: (
          <Table
            head={["Option", "Does"]}
            rows={[
              [<Code key="1">--models</Code>, "Model keys from ucla/models.json"],
              [<Code key="2">--tasks</Code>, "original, ucla or combined (all 425)"],
              [<Code key="3">--ids</Code>, "Only these task ids"],
              [<Code key="4">--runs</Code>, "Runs per task (the study uses 3)"],
              [<Code key="5">--budget</Code>, "Stops when the money spent in that model's output file reaches this many US dollars"],
              [<Code key="6">--workers</Code>, "Tasks run in parallel"],
              [<Code key="7">--pilot</Code>, "The 10 pilot tasks, one run each"],
              [<Code key="8">--tag</Code>, "Suffix for the output file, for a separate trial"],
            ]}
          />
        ),
      },
      {
        id: "resume",
        title: "Results and resuming",
        body: (
          <p>
            Each model writes <Code>outputs/runs/&lt;model&gt;.jsonl</Code>, one line per run. Runs are resumable: running the same command again skips finished runs
            and retries runs that failed with a model error. Raise <Code>--budget</Code> slightly to finish a run that stopped at its cap.
          </p>
        ),
      },
      {
        id: "cost",
        title: "Cost",
        body: (
          <>
            <p>
              The first full runs, on the earlier 391-task set with 3 runs each, cost about $0.82 for Gemma 4 26B, $2.57 for Llama 3.3 70B and $3.60 for Claude
              Haiku 5.5. The current set has 425 tasks, so expect a little more. Frontier models cost far more.
            </p>
            <Callout tone="warn">Agree a budget with the team before starting a full run of a frontier model.</Callout>
          </>
        ),
      },
      {
        id: "after",
        title: "After a run",
        body: <CodeBlock>{"make analyze    # metrics, figures, facts and deck\nmake web-sync   # show the runs in the workspace"}</CodeBlock>,
      },
    ],
  },
  {
    slug: "admin/commands",
    title: "Command reference",
    summary: "The make targets for the pipeline and the workspace.",
    keywords: "make makefile commands doctor status test validate analyze reference-runs web-sync dump-grades inspect dev build lint",
    sections: [
      {
        id: "make",
        title: "Make targets",
        body: (
          <>
            <p>
              Run from the repository root. <Code>make help</Code> prints this list.
            </p>
            <Table
              head={["Command", "Does"]}
              rows={[
                [<Code key="1">make doctor</Code>, "Checks the FHIR server, Postgres, the answer key, the synthetic cohort and env files"],
                [<Code key="2">make status</Code>, "Prints a plain summary of results, safety findings and grading progress"],
                [<Code key="3">make test</Code>, "Runs the offline test suite (no API cost)"],
                [<Code key="4">make validate</Code>, "Checks the 125 UCLA tasks: gold answers pass, wrong answers fail"],
                [<Code key="5">make validate-all</Code>, "The same check for all 425 tasks"],
                [<Code key="6">make reference-runs</Code>, "Rebuilds the reference trajectories"],
                [<Code key="7">make analyze</Code>, "Recomputes metrics, figures, facts and the deck"],
                [<Code key="8">make web-sync</Code>, "Loads tasks, cohort and runs into the local workspace database"],
                [<Code key="9">make web-sync-full</Code>, "Same, plus every chart snapshot"],
                [<Code key="10">make dump-grades</Code>, "Exports manual grades and harm ratings, then runs analyze"],
                [<Code key="11">make inspect ID=task14_v01</Code>, "Shows one task and all its runs"],
                [<Code key="12">make dev</Code>, "Starts the workspace locally"],
                [<Code key="13">make build</Code>, "Lints and builds the workspace"],
              ]}
            />
          </>
        ),
      },
      {
        id: "services",
        title: "Local services",
        body: (
          <Table
            head={["Service", "Address"]}
            rows={[
              ["FHIR test server", "http://localhost:8080/fhir/ (docker image jyxsu6/medagentbench; takes a few minutes to start)"],
              ["Workspace database", "Postgres on localhost:5433"],
              ["Workspace", "http://localhost:3000 with make dev"],
            ]}
          />
        ),
      },
    ],
  },
];
