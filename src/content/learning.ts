// What the game teaches: the rule on each floor, the floor cards, the "what the real tool does" cards,
// the check questions, the why lines for every mistake, and the admission policy of floor 5.
// Every technical line here is listed, with its source, in docs/facts.md. The general edition names
// the open source projects instead of Red Hat products (no Red Hat marks outside the Red Hat edition).
import { OPEN_EDITION } from '../brand';
import type { Refusal } from '../game/types';

export * from './digests.ts';
export * from './policy.ts';
import { IMAGE_TAG, releaseDigest, alteredDigest } from './digests.ts';

// ---------------------------------------------------------------- floors
export interface Question { id: string; q: string; right: string; wrong: [string, string]; why: string }
export interface Product { name: string; line: string; docs: string[] }
export interface FloorLesson {
  floor: number;
  /** The real rule this floor's puzzles enforce. */
  rule: string;
  /** Floor card: two or three plain objectives. */
  objectives: string[];
  /** End screen: "You can now …". */
  youCan: string;
  /** HUD objective while the room is in play. */
  objective: string;
  product: Product;
  questions: Question[];
}

const RH = !OPEN_EDITION;
const DOCS = {
  oci: 'github.com/opencontainers/image-spec/blob/main/descriptor.md',
  git: 'git-scm.com/book/en/v2/Git-Internals-Git-Objects',
  slsa: 'slsa.dev/spec/v1.2/build-provenance',
  chainsRH: 'docs.redhat.com/en/documentation/red_hat_openshift_pipelines/1.24 (Tekton Chains)',
  chains: 'tekton.dev/docs/chains/',
  cosign: 'docs.sigstore.dev/cosign/signing/signing_with_containers/',
  verify: 'docs.sigstore.dev/cosign/verifying/verify/',
  rhtas: 'docs.redhat.com/en/documentation/red_hat_trusted_artifact_signer/1.5',
  quayRH: 'docs.redhat.com/en/documentation/red_hat_quay/5.0 (image tags)',
  quay: 'docs.projectquay.io',
  dist: 'github.com/opencontainers/distribution-spec/blob/main/spec.md',
  tags: 'developers.redhat.com/articles/2025/01/28/how-name-version-and-reference-container-images',
  acs: 'docs.redhat.com/en/documentation/red_hat_advanced_cluster_security_for_kubernetes/5.0 (Verify image signatures)',
  policyController: 'docs.sigstore.dev/policy-controller/overview/',
  admission: 'kubernetes.io/docs/reference/access-authn-authz/admission-controllers/',
};

export const LESSONS: FloorLesson[] = [
  {
    floor: 1,
    rule: 'A digest is a hash of the content: change the content and the digest changes.',
    objectives: [
      'Every commit shows its digest, a fingerprint computed from its content.',
      'A tampered commit has a different digest. Take only the digests on the reviewed list.',
    ],
    youCan: 'check a commit or an image by its digest: change the content and the digest changes.',
    objective: 'Take only reviewed commits (match the digests), take the signed release, exit by the gate.',
    product: {
      name: 'Git and container digests',
      line: 'Git names every commit by a hash of its contents, and a container image is named by the sha256 digest of its content, so any change gives a new name.',
      docs: [DOCS.git, DOCS.oci],
    },
    questions: [
      { id: 'q1a', q: 'One line in a reviewed commit is changed. What happens to its digest?', right: 'It changes completely', wrong: ['Only its last digits change', 'Nothing: the commit message is the same'], why: 'A digest is a hash of every byte of the content. Change any of it and you get a different digest, so a list of reviewed digests catches it.' },
      { id: 'q1b', q: 'How can you tell a commit is the one that was reviewed?', right: 'Its digest matches the reviewed digest', wrong: ['Its message and author match', 'It is the newest commit on the branch'], why: 'Anyone can copy a message or an author name. The digest is computed from the content itself.' },
    ],
  },
  {
    floor: 2,
    rule: 'Provenance records how a build was made: which builder, which inputs (with digests), which parameters.',
    objectives: [
      'The pipeline records provenance as it builds: the builder, the source digests and the build settings.',
      'A laptop build may work, but nothing records how it was made. The gate refuses it.',
    ],
    youCan: 'say what build provenance records, and why a laptop build has none.',
    objective: 'Collect every commit, take the pipeline build (not the laptop build), exit by the gate.',
    product: RH ? {
      name: 'Red Hat OpenShift Pipelines with Tekton Chains',
      line: 'Tekton Chains watches pipeline runs, records provenance for what they built, and signs it.',
      docs: [DOCS.chainsRH, DOCS.slsa],
    } : {
      name: 'Tekton Chains',
      line: 'Tekton Chains watches pipeline runs, records provenance for what they built, and signs it.',
      docs: [DOCS.chains, DOCS.slsa],
    },
    questions: [
      { id: 'q2a', q: 'What does build provenance record?', right: 'Which builder and source made the artifact, and how', wrong: ['Who approved the release', 'Which vulnerabilities the image has'], why: 'Provenance is the build record: the builder, the inputs it used (with digests) and the build settings. Approvals and vulnerability scans are other records.' },
      { id: 'q2b', q: 'A build made on a developer laptop runs fine. Why does the gate refuse it?', right: 'No trusted record says which source and steps made it', wrong: ['Laptop builds cannot be signed', 'Its tag does not follow the naming rule'], why: 'Anyone can sign a laptop build with their own key. What it lacks is provenance from the trusted pipeline, so nobody can trace what went into it.' },
    ],
  },
  {
    floor: 3,
    rule: 'A signature binds a key to one digest: change the release after signing and it no longer verifies.',
    objectives: [
      'The vault signs the release: it binds the signing key to the release digest.',
      'Tamper relays change whatever passes through. Carry the signed release across one and its signature breaks.',
    ],
    youCan: 'explain what a signature proves: this key signed this exact digest.',
    objective: 'Collect every commit, take the signed release, then keep it off tamper relays on the way to the gate.',
    product: RH ? {
      name: 'Red Hat Trusted Artifact Signer',
      line: 'A production-ready Sigstore deployment: sign and verify container images and other artifacts with cosign; signatures are recorded in the Rekor transparency log.',
      docs: [DOCS.rhtas, DOCS.cosign],
    } : {
      name: 'Sigstore cosign',
      line: 'cosign signs a container image by its digest; cosign verify checks it against the signer’s key or identity.',
      docs: [DOCS.cosign, DOCS.verify],
    },
    questions: [
      { id: 'q3a', q: 'What does a valid signature prove?', right: 'The key holder signed exactly this digest, and it has not changed since', wrong: ['The code has no vulnerabilities', 'The pipeline built it'], why: 'A signature proves who signed and that the content is unchanged. It says nothing about bugs, and how it was built is provenance, a separate record.' },
      { id: 'q3b', q: 'An image is changed after it was signed. What happens when it is verified?', right: 'It fails: its digest no longer matches the signed one', wrong: ['It passes: the key is still trusted', 'It passes if the tag is unchanged'], why: 'The signature covers one digest. A changed image has a new digest, so the old signature does not match it.' },
    ],
  },
  {
    floor: 4,
    rule: 'A tag is a movable name; a digest names exactly one image. Verify by digest.',
    objectives: [
      'Two images can carry the same tag. Only the digest says which one was signed.',
      'Pull the image whose digest matches the signed digest. The gate checks the digest, not the tag.',
    ],
    youCan: 'pull and verify an image by digest, because a tag can be moved.',
    objective: `Collect every commit, pull the ${IMAGE_TAG} image whose digest was signed, exit by the gate.`,
    product: RH ? {
      name: 'Red Hat Quay',
      line: 'A registry stores images by digest. A tag only points at an image, and it can be moved to another one.',
      docs: [DOCS.quayRH, DOCS.tags],
    } : {
      name: 'Project Quay and OCI registries',
      line: 'A registry stores images by digest. A tag only points at an image, and it can be moved to another one.',
      docs: [DOCS.quay, DOCS.tags],
    },
    questions: [
      { id: 'q4a', q: `Two images are both tagged ${IMAGE_TAG}. How do you pick the signed one?`, right: 'Compare each digest with the signed digest', wrong: ['Take the newer one', 'Take the one whose tag was pushed last'], why: 'Tags can point anywhere, and newer is not safer. The signature is for one digest; match it.' },
      { id: 'q4b', q: 'Why deploy and verify by digest instead of by tag?', right: 'A tag can be moved to another image; a digest cannot', wrong: ['Digests are shorter to type', 'Tags expire after a day'], why: 'Anyone who can push can point a tag at different content. A digest is computed from the content, so it always means the same image.' },
    ],
  },
  {
    floor: 5,
    rule: 'An admission check runs your policy on every workload before it starts.',
    objectives: [
      'You write the admission policy; the gate applies it to every image that arrives.',
      'Trust only signatures from your own key, and block critical CVEs.',
    ],
    youCan: 'write an admission policy that trusts your own key and blocks critical CVEs.',
    objective: 'Collect every commit, take the signed release, exit by the gate. Your policy decides who else gets in.',
    product: RH ? {
      name: 'Red Hat Advanced Cluster Security for Kubernetes',
      line: 'Policies can require signatures verified with your keys and block serious vulnerabilities; the admission controller enforces them when a workload is created.',
      docs: [DOCS.acs, DOCS.admission],
    } : {
      name: 'Sigstore policy-controller',
      line: 'A Kubernetes admission controller that admits only images whose signatures match a policy naming the keys you trust.',
      docs: [DOCS.policyController, DOCS.admission],
    },
    questions: [
      { id: 'q5a', q: 'The policy says "require a signature". An attacker signs their image with their own key. What happens?', right: 'It is admitted: the policy must name the key to trust', wrong: ['It is blocked: an attacker’s signature is invalid', 'It is blocked because its tag is new'], why: 'The attacker’s signature is valid for their key. A signature only means something when you check it against a key you trust.' },
      { id: 'q5b', q: 'When does the admission check run?', right: 'When a workload is created, before it runs', wrong: ['Only when the image is pushed to the registry', 'Once a week, during a scan'], why: 'Admission control checks each request before the object is stored, so a refused workload never starts.' },
    ],
  },
  {
    floor: 6,
    rule: 'When the build changes, its digest changes: sign the new digest before the gate takes it.',
    objectives: [
      'A security fix lands after the first signing. The build changes, so its digest changes.',
      'The old signature is for the old digest. Take the fix, then sign again at the second vault.',
    ],
    youCan: 're-sign a build after it changes, because a signature covers only one digest.',
    objective: 'Sign the release, take the fix commit that appears, sign again, exit by the gate.',
    product: RH ? {
      name: 'Red Hat Trusted Artifact Signer',
      line: 'A rebuilt image has a new digest; sign that digest. The old signature stays with the old digest.',
      docs: [DOCS.rhtas, DOCS.cosign],
    } : {
      name: 'Sigstore cosign',
      line: 'A rebuilt image has a new digest; sign that digest. The old signature stays with the old digest.',
      docs: [DOCS.cosign, DOCS.verify],
    },
    questions: [
      { id: 'q6a', q: 'A security fix is added after the release was signed. What must happen before it deploys?', right: 'Sign the new build: the old signature is for the old digest', wrong: ['Nothing: the release was already signed', 'Retag it as latest'], why: 'The fix changed the content, so the digest changed. The old signature does not cover the new digest.' },
    ],
  },
];
export const lessonFor = (floor: number) => LESSONS.find((l) => l.floor === floor) ?? LESSONS[0];

// ---------------------------------------------------------------- why lines
export interface Why { title: string; what: string; answer: string; floor: number }

/** Supply-chain mistakes: what happened, the right move and why (2 lines, held until the player moves on). */
export function refusalWhy(by: Refusal, ctx: { roomId: string; reviewed: string[]; tampered?: string }): Why {
  switch (by) {
    case 'tampered-commit':
      return { floor: 1, title: 'Refused: tampered commit', what: `Commit ${ctx.tampered ?? '????'} is not on the reviewed list (${ctx.reviewed.join(', ')}). Its content was changed, so its digest changed.`, answer: 'Compare digests and take only reviewed commits. Changed content gives a different digest.' };
    case 'laptop-build':
      return { floor: 2, title: 'Refused: no provenance', what: 'That build was made on a laptop. No pipeline record says which source or steps produced it, so the gate cannot trust it, even if someone signed it.', answer: 'Take the release the pipeline built: it carries provenance.' };
    case 'tamper-relay':
      return { floor: 3, title: 'Refused: signature does not verify', what: `The release was signed for digest ${releaseDigest(ctx.roomId)}. The relay changed its bytes, so it is now ${alteredDigest(ctx.roomId)} and the signature no longer matches.`, answer: 'Once signed, keep the release unchanged on its way to the gate. Any change breaks the signature.' };
    case 'swapped-image':
      return { floor: 4, title: 'Refused: wrong digest', what: `Both images are tagged ${IMAGE_TAG}, but this one is ${alteredDigest(ctx.roomId)}, not the signed ${releaseDigest(ctx.roomId)}. A tag can be moved to any image.`, answer: 'Pull the image whose digest matches the signed digest.' };
  }
}

/** Puzzle mistakes (caught by a threat): what happened and how to avoid it. */
export const CAUGHT_WHY: Record<string, { title: string; what: string; answer: string }> = {
  'eye-gaze': { title: 'Seen by a Zero-Day Eye', what: 'You stepped into its line of sight.', answer: 'Push a config block or a capsule into its line first, or cross where it cannot see.' },
  'daemon-gaze': { title: 'Seen by a Patrol Daemon', what: 'It watches straight ahead, and you were in front of it.', answer: 'Cross behind it, while its back is turned.' },
  daemon: { title: 'Caught by a Patrol Daemon', what: 'You touched it. Patrol Daemons cannot be captured.', answer: 'Time your crossing to its rounds.' },
  runaway: { title: 'Hit by a Runaway Process', what: 'It charges anything in its row or column.', answer: 'Stay out of line with it, or capture it with a ray first.' },
  rootkit: { title: 'Caught by a Rootkit', what: 'It woke on your last commit and chased you.', answer: 'Make your last commit the one nearest the vault.' },
  packet: { title: 'Hit by a Logic Bomb packet', what: 'It fires along its lane once the vault opens.', answer: 'Block its lane before your last commit.' },
  'hot-path': { title: 'Shoved onto hot path', what: 'A charging monolith pushed you onto an overheated node.', answer: 'Never stand between a monolith and hot path.' },
  sink: { title: 'The raft sank', what: 'Rafts last 3 seconds before they sink.', answer: 'Hop off before it sinks.' },
};

// ---------------------------------------------------------------- title, end screen
export const LEARN_LINES = [
  'You’ll learn how software is signed and checked: digests, provenance, signatures, and what a deploy gate verifies.',
  'Each floor adds one real rule. Break it and the gate refuses you, and tells you why.',
];
export const NEXT_STEP = {
  game: 'Next in the arcade: Gatekeeper. Decide whether an image may run, and say why.',
  docs: RH ? [DOCS.rhtas, DOCS.cosign, DOCS.slsa] : [DOCS.cosign, DOCS.slsa, DOCS.policyController],
};
