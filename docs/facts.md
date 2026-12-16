# Facts and sources

Every line of player-facing product text lives in `src/content/content.ts`. Nothing below has been checked against docs.redhat.com in a real browser yet, so **every entry is TODO-VERIFY**. When an entry is checked, add the source URL and the date here, and drop its `verify: 'TODO-VERIFY'` tag in `content.ts`.

The game makes no claims about product capabilities, versions or statistics. Each floor only *nods* to a product area, by name, on the intro card and on the end screen.

## TODO-VERIFY entries

| Key (`content.ts`) | Text shown in the game | What to check | Source (to fill in) |
| --- | --- | --- | --- |
| `FLOORS` floor 1 `product` | Source control | Generic term; no product named. | – |
| `FLOORS` floor 1 `takeaway` | Every change starts as a commit you can trace. | General source-control statement. | |
| `FLOORS` floor 2 `product` | Red Hat OpenShift Pipelines | Exact product name and capitalization. | |
| `FLOORS` floor 2 `takeaway` | Pipelines turn commits into builds, step by step. | That this is a fair one-line summary of what OpenShift Pipelines does (Tekton-based CI/CD). | |
| `FLOORS` floor 3 `product` | Red Hat Trusted Artifact Signer | Exact product name. | |
| `FLOORS` floor 3 `takeaway` | Signing shows who built a release and that it was not changed. | That signing with Trusted Artifact Signer is described as provenance and integrity in the docs. | |
| `FLOORS` floor 4 `product` | Red Hat Quay | Exact product name. | |
| `FLOORS` floor 4 `takeaway` | A registry stores the images you deploy; keep them trusted. | General registry statement; check the wording doesn't imply a specific Quay feature. | |
| `FLOORS` floor 5 `product` | Red Hat Advanced Cluster Security for Kubernetes | Exact product name (short form "Red Hat Advanced Cluster Security" also appears in the design notes). | |
| `FLOORS` floor 5 `takeaway` | Admission checks decide what is allowed to run. | That admission control / deploy-time policy enforcement is a documented ACS capability. | |
| `FLOORS` floor 6 `product` | Software supply chain security | Generic term. | – |
| `FLOORS` floor 6 `takeaway` | A release must be re-signed whenever the build changes. | General signing statement. | |
| `TIPS.hint` | Red Hat Lightspeed hint: here is a next move that still wins. | Exact product name "Red Hat Lightspeed" and whether naming it for an in-game hint is acceptable. The hint itself comes from the game's own solver, not from any Red Hat service. | |
| `UI.hint` | Lightspeed hint | Same as above. | |
| `UI.boothCta` | Want the real thing? Ask us for a demo at the booth. [placeholder: booth call to action] | Placeholder: final text from the event team. | |

## Concept tips (no product named)

The other `TIPS` entries describe general computing ideas (commits, zombie processes, zero-days, cron jobs, containers, data streams, latency, network segmentation, legacy code, one-way routes). They name no product and make no product claims. They are listed here so a reviewer can check the tone:

`commit`, `vault`, `gate`, `block`, `zombie`, `eye`, `daemon`, `cron`, `monolith`, `runaway`, `rootkit`, `bomb`, `capsule`, `stream`, `mud`, `fence`, `hot`, `oneway`, `legacy`, `ray`, `bridge`, `hammer`, `rewrite`.

`bridge` names "Service Mesh Bridge". It is a game power, not a claim about Red Hat OpenShift Service Mesh. Check that the name won't be read as a product claim.

## Rules

The game's rules are its own puzzle mechanics (see `docs/rules.md`). They are a metaphor and are not presented as how any product works.
