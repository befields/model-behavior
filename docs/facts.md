# Facts and sources

Every line of player-facing product text lives in `src/content/content.ts`. Each entry below was checked on 2026-12-16 against Red Hat's public product pages and documentation (redhat.com, docs.redhat.com, developers.redhat.com): the exact product name and capitalisation, and that the one-line takeaway is a fair summary. Every docs.redhat.com source was opened and read in a browser on 2026-12-16, and links point at the current documentation. If a line changes, check it again and update its source and date here.

The game makes no claims about product capabilities, versions or statistics. In the game, the intro card shows each floor's name and the end screen shows the floor takeaways. The `product` names are kept in `content.ts` and shown in the README's floor table.

## Checked entries

| Key (`content.ts`) | Text | Verdict | Source (checked 2026-12-16) |
| --- | --- | --- | --- |
| `FLOORS` floor 1 `product` | Source control | Generic term; no product named. | – |
| `FLOORS` floor 1 `takeaway` | Every change starts as a commit you can trace. | General source-control statement; no product claim. | – |
| `FLOORS` floor 2 `product` | Red Hat OpenShift Pipelines | Exact name and capitalisation. | https://www.redhat.com/en/technologies/cloud-computing/openshift/pipelines |
| `FLOORS` floor 2 `takeaway` | Pipelines turn commits into builds, step by step. | Fair. OpenShift Pipelines is Tekton-based CI/CD; a pipeline is made of tasks, and each task runs a sequence of steps that do build work. | https://docs.redhat.com/en/documentation/red_hat_openshift_pipelines/1.22/html/about_openshift_pipelines/understanding-openshift-pipelines |
| `FLOORS` floor 3 `product` | Red Hat Trusted Artifact Signer | Exact name and capitalisation. | https://developers.redhat.com/products/trusted-artifact-signer |
| `FLOORS` floor 3 `takeaway` | Signing shows who signed a release and that it was not changed. | Reworded (was "who *built* a release"): a signature proves the signer's identity and integrity, not who ran the build; build provenance is separate metadata. Red Hat describes signing as providing "integrity, non-repudiation and authentication of artifacts". | https://developers.redhat.com/products/trusted-artifact-signer |
| `FLOORS` floor 4 `product` | Red Hat Quay | Exact name and capitalisation. | https://www.redhat.com/en/technologies/cloud-computing/quay |
| `FLOORS` floor 4 `takeaway` | A registry stores the images you deploy; keep them trusted. | Fair, general. Quay is described as a private container image registry with access control and vulnerability scanning; the line names no specific feature. | https://www.redhat.com/en/technologies/cloud-computing/quay |
| `FLOORS` floor 5 `product` | Red Hat Advanced Cluster Security for Kubernetes | Exact name and capitalisation (the short form is not used in game text). | https://www.redhat.com/en/technologies/cloud-computing/openshift/advanced-cluster-security-kubernetes |
| `FLOORS` floor 5 `takeaway` | Admission checks decide what is allowed to run. | Fair. Admission controller enforcement accepts or rejects workload requests based on the configured policies. | https://docs.redhat.com/en/documentation/red_hat_advanced_cluster_security_for_kubernetes/5.0/html/operating/using-policies-to-provide-security#use-admission-controller-enforcement |
| `FLOORS` floor 6 `product` | Software supply chain security | Generic term; no product named. | – |
| `FLOORS` floor 6 `takeaway` | A release must be re-signed whenever the build changes. | Fair, general. A signature is bound to an image digest; a changed image gets a new digest and must be signed again. | https://www.redhat.com/en/blog/signing-and-verifying-container-images |
| `TIPS.hint` | Hint: here is a next move that still wins. | No product named. The hint comes from the game's own solver, so it no longer carries a Red Hat product name. | – |
| `UI.hint` | Hint | Same as above. | – |
| `UI.boothCta` | Want the real thing? Ask us for a demo at the booth. | Shown on the end screen only when kiosk mode is on (an event booth); plain call to action, no product claim. | – |

## Concept tips (no product named)

The other `TIPS` entries describe general computing ideas (commits, zombie processes, zero-days, cron jobs, containers, data streams, latency, network segmentation, legacy code, one-way routes). They name no product and make no product claims. They are listed here so a reviewer can check the tone:

`commit`, `vault`, `gate`, `block`, `zombie`, `eye`, `daemon`, `cron`, `monolith`, `runaway`, `rootkit`, `bomb`, `capsule`, `stream`, `mud`, `fence`, `hot`, `oneway`, `legacy`, `ray`, `bridge`, `hammer`, `rewrite`.

`bridge` names "Service Mesh Bridge". It is a game power, not a claim about Red Hat OpenShift Service Mesh. Check that the name won't be read as a product claim.

## Rules

The game's rules are its own puzzle mechanics (see `docs/rules.md`). They are a metaphor and are not presented as how any product works.
