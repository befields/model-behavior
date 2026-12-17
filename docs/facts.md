# Facts and sources

Every technical line the player reads is in `src/content/learning.ts` (floor rules, floor cards, "What the real tool does" cards, check questions, why cards, end screen) and `src/content/content.ts` (tips and floor names). Each claim below was checked on 2026-12-16 against the official documentation linked next to it. docs.redhat.com pages were opened and read in a browser (they refuse scripted fetches). If a line changes, check it again and update its source and date here. There are no TODO-VERIFY lines left.

The Red Hat edition names Red Hat products; the general edition (`OPEN_EDITION`) names the upstream open source projects instead and shows no Red Hat product name in any learning card.

## The rules the puzzles enforce

| # | Claim in the game | Where | Source (checked 2026-12-16) | Supporting line |
| --- | --- | --- | --- | --- |
| 1 | A digest is a hash of the content: change the content and the digest changes. | Floor 1 rule, card, q1a, q1b, tampered-commit why | OCI image spec, descriptor: https://github.com/opencontainers/image-spec/blob/main/descriptor.md | A digest "uniquely identifies content by taking a collision-resistant hash of the bytes". |
| 2 | Git names every commit by a hash of its contents. | Floor 1 product card | Pro Git, Git Objects: https://git-scm.com/book/en/v2/Git-Internals-Git-Objects | Objects are "named with the SHA-1 checksum of the content and its header". |
| 3 | Provenance records the builder, the inputs (with digests) and the build parameters. | Floor 2 rule, card, q2a | SLSA v1.2 build provenance: https://slsa.dev/spec/v1.2/build-provenance | The predicate records the builder id, the external parameters and the resolved dependencies (each with a digest). v1.2 is current; v1.1 is retired. |
| 4 | Tekton Chains watches pipeline runs, records provenance for what they built, and signs it. | Floor 2 product card | Red Hat edition: OpenShift Pipelines 1.24, "Configure Tekton Chains for supply chain security": https://docs.redhat.com/en/documentation/red_hat_openshift_pipelines/1.24/secure-con_configure_tekton_chains_for_supply_chain_security. General edition: https://tekton.dev/docs/chains/ | Chains "observes all task run executions", generates provenance and signs it. |
| 5 | A signature binds a key to one digest; a changed image no longer verifies. | Floor 3 rule, q3a, q3b, tamper-relay why | Sigstore cosign, signing containers: https://docs.sigstore.dev/cosign/signing/signing_with_containers/ | The signature payload cosign creates includes the image digest; verification checks it against the image. |
| 6 | Red Hat Trusted Artifact Signer is a production-ready Sigstore deployment; sign and verify with cosign; signatures go to the Rekor transparency log. | Floor 3 and 6 product card (Red Hat edition) | RHTAS 1.5, "What is Red Hat Trusted Artifact Signer": https://docs.redhat.com/en/documentation/red_hat_trusted_artifact_signer/1.5/discover-what_is_red_hat_trusted_artifact_signer | Described as a "production-ready Sigstore deployment". |
| 7 | cosign signs an image by its digest; cosign verify checks it against a key or identity. | Floor 3 and 6 product card (general edition) | https://docs.sigstore.dev/cosign/signing/signing_with_containers/ and https://docs.sigstore.dev/cosign/verifying/verify/ | – |
| 8 | A tag is a movable name; a digest names exactly one image. Verify by digest. | Floor 4 rule, card, q4a, q4b, swapped-image why | Red Hat Developer, "How to name, version, and reference container images" (2025-01-28): https://developers.redhat.com/articles/2025/01/28/how-name-version-and-reference-container-images | "An important attribute of tags is that they are mutable." |
| 9 | A registry stores images by digest; a tag only points at an image. | Floor 4 product card | Red Hat edition: Quay 5.0, "View and manage image tag information": https://docs.redhat.com/en/documentation/red_hat_quay/5.0/administer-view_and_manage_image_tag_information. General edition: https://github.com/opencontainers/distribution-spec/blob/main/spec.md | "Digests provide an immutable reference" to an image. |
| 10 | Admission control checks each request before the object is stored, so a refused workload never starts. | Floor 5 rule, q5b | Kubernetes, admission controllers: https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/ | An admission controller "intercepts requests to the Kubernetes API server prior to persistence of the resource". |
| 11 | ACS policies can require signatures verified with your keys and block serious vulnerabilities; the admission controller enforces them when a workload is created. | Floor 5 product card (Red Hat edition) | ACS 5.0, "Verify image signatures": https://docs.redhat.com/en/documentation/red_hat_advanced_cluster_security_for_kubernetes/5.0/administer-verify_image_signatures_overview; policy criteria ("Image Signature Verified By", severity): https://docs.redhat.com/en/documentation/red_hat_advanced_cluster_security_for_kubernetes/5.0/reference-policy_criteria; admission enforcement: https://docs.redhat.com/en/documentation/red_hat_advanced_cluster_security_for_kubernetes/5.0/administer-understand_admission_controller_enforcement | "RHACS supports Cosign signature verification"; you can "create policies to block unsigned images"; on a violation "the API server rejects the request". ACS severities are Low, Moderate, Important, Critical. |
| 12 | policy-controller admits only images whose signatures match a policy naming the keys you trust. | Floor 5 product card (general edition) | https://docs.sigstore.dev/policy-controller/overview/ | Namespaces opt in; a `ClusterImagePolicy` names the trusted keys or identities. |
| 13 | A signature from an untrusted key is valid for that key; it means nothing unless you check it against a key you trust. | q5a, policy why lines | Same as 7 and 12 (verification is always against a given key or identity). | – |
| 14 | When the build changes, its digest changes, so it must be signed again. | Floor 6 rule, card, q6a | Inference from 1 and 5: a new build is new content, so a new digest, and a signature covers one digest. | – |

## Tips that state a fact

| Key (`content.ts`) | Line | Source (checked 2026-12-16) |
| --- | --- | --- |
| `TIPS.zombie` | A zombie process has exited, but its parent hasn't collected it yet. | wait(2) man page: https://man7.org/linux/man-pages/man2/wait.2.html ("A child that terminates, but has not been waited for becomes a "zombie".") |
| `TIPS.fence` | Glass fences stop movement, not sight. | Game rule only, no real-world claim. Replaces the old "segmentation" wording, which read like a claim about network segmentation. Room takeaways for floor 3 room 5 and floor 4 room 3 were reworded the same way. |

The other tips (`block`, `eye`, `daemon`, `cron`, `monolith`, `runaway`, `rootkit`, `bomb`, `capsule`, `stream`, `mud`, `hot`, `oneway`, `legacy`, `ray`, `bridge`, `hammer`, `rewrite`, `relay`) explain game mechanics and make no product claims. `bridge` names "Service Mesh Bridge", a game power, not a claim about any service mesh product.

## Product names

Exact names and capitalisation, checked 2026-12-16 on the docs pages above: Red Hat OpenShift Pipelines, Tekton Chains, Red Hat Trusted Artifact Signer, Sigstore cosign, Red Hat Quay, Project Quay, Red Hat Advanced Cluster Security for Kubernetes, Sigstore policy-controller. `FLOORS` in `content.ts` holds only the floor names; the product cards come from `learning.ts`, so the general edition's file contains no Red Hat product name.

## Simplifications (on purpose)

- **"Fingerprint" for digest.** The game says "fingerprint" in plain text and names the real term (digest, provenance, tag, admission policy) once on each floor card.
- **Digests are 4 hex digits.** Real digests are sha256 (64 hex digits). Short ones are readable on a phone; the rule (changed content gives a new digest) is the same. The reviewed digests in a room each start with a different digit so the list is easy to scan; a tampered digest shares its first two digits with one of them, so the player has to read the whole digest.
- **Tamper relays** stand for anything that changes an artifact after signing (a rebuild, a modified layer). Real files do not change by moving; the relay is a metaphor for "changed after signing".
- **The laptop build** is refused for having no provenance. A real gate refuses it only if a policy requires provenance from a trusted builder; the game always does.
- **Floor 5 policy:** "block critical CVEs" is the recommended setting. "Block every CVE" would also refuse your own release (it has two low-severity findings), and the game calls that too strict. That is the game's judgment, not a rule from any product. ACS names its levels Low, Moderate, Important and Critical; the game uses only "critical".
- **"Build settings":** the floor 2 card says "build settings"; SLSA calls them external parameters.
- **The admission gate** in the game checks images as they arrive; real admission control checks workload requests (Pods, Deployments) and the images they name.

## Rules

The puzzle mechanics (see `docs/rules.md`) are the game's own. The supply-chain rules above are the real rules each floor enforces: the tampered commit, the laptop build, the tamper relay, the swapped image and the policy screen each refuse a player who ignores the rule.
