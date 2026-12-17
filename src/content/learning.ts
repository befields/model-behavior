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
/** A value checked against the list it must be on (shown on floor cards and why cards). */
export interface Compare { label: string; value: string; list: string[]; listLabel?: string; okText?: string; badText?: string }
export interface Question { id: string; q: string; right: string; wrong: [string, string]; why: string }
export interface Product { name: string; line: string; docs: string[] }
export interface FloorLesson {
  floor: number;
  /** The real rule this floor's puzzles enforce, in plain words. */
  rule: string;
  /** The idea behind it, with the real term named once. */
  term: string;
  /** Worked examples on the floor card. */
  examples?: Compare[];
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
    rule: 'Only take code your team reviewed.',
    term: 'Every commit has a fingerprint, a short code computed from its content (the real name is a digest). Change one line and the fingerprint changes.',
    examples: [
      { label: 'A commit', value: 'a3f9', list: ['a3f9', '7c20', 'e15b'] },
      { label: 'Another', value: 'a3c2', list: ['a3f9', '7c20', 'e15b'], badText: '✗ Starts like a3f9, but it is not on the list: it was changed. Leave it.' },
    ],
    objectives: [
      'Your team reviewed some commits. Their fingerprints are on the list at the top right.',
      'Someone slipped in a changed commit. It looks the same, but its fingerprint is not on the list. Leave it.',
    ],
    youCan: 'check that code is exactly what was reviewed, by comparing its fingerprint (digest).',
    objective: 'Take only commits whose fingerprint is on the reviewed list, then the release, then exit by the gate.',
    product: {
      name: 'Git and container digests',
      line: 'Git names every commit by a hash of its contents, and a container image is named by the sha256 digest of its content, so any change gives a new name.',
      docs: [DOCS.git, DOCS.oci],
    },
    questions: [
      { id: 'q1a', q: 'One line in a reviewed commit is changed. What happens to its fingerprint?', right: 'It changes completely', wrong: ['Only its last digits change', 'Nothing: the commit message is the same'], why: 'A fingerprint (digest) is a hash of every byte of the content. Change any of it and you get a different fingerprint, so a list of reviewed fingerprints catches it.' },
      { id: 'q1b', q: 'How can you tell a commit is the one that was reviewed?', right: 'Its fingerprint matches the reviewed fingerprint', wrong: ['Its message and author match', 'It is the newest commit on the branch'], why: 'Anyone can copy a message or an author name. The fingerprint is computed from the content itself.' },
    ],
  },
  {
    floor: 2,
    rule: 'Only ship what the pipeline built.',
    term: 'The pipeline writes down how it made each build: which builder, which source, which settings (the real name is provenance). A build made on a laptop has no such record.',
    objectives: [
      'Two builds sit in the room. Read the label over each: builder pipeline or builder laptop.',
      'The laptop build may be closer, but nothing records how it was made. The gate refuses it.',
    ],
    youCan: 'say why a build needs a record of how it was made (provenance), and why a laptop build has none.',
    objective: 'Collect every commit, take the build labelled builder: pipeline (not laptop), exit by the gate.',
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
      { id: 'q2a', q: 'What does build provenance record?', right: 'Which builder and source made the artifact, and how', wrong: ['Who approved the release', 'Which vulnerabilities the image has'], why: 'Provenance is the build record: the builder, the inputs it used (with fingerprints) and the build settings. Approvals and vulnerability scans are other records.' },
      { id: 'q2b', q: 'A build made on a developer laptop runs fine. Why does the gate refuse it?', right: 'No trusted record says which source and steps made it', wrong: ['Laptop builds cannot be signed', 'Its tag does not follow the naming rule'], why: 'Anyone can sign a laptop build with their own key. What it lacks is provenance from the trusted pipeline, so nobody can trace what went into it.' },
    ],
  },
  {
    floor: 3,
    rule: 'Once the release is signed, keep it unchanged.',
    term: 'A signature matches one exact fingerprint of the release. If anything changes the release after signing, the fingerprint changes and the signature no longer fits.',
    objectives: [
      'The vault signs the release with your key.',
      'Orange RELAY tiles change whatever crosses them. Walk around them once you carry the signed release.',
    ],
    youCan: 'explain what a signature proves: this key signed this exact fingerprint, and nothing changed since.',
    objective: 'Collect every commit, take the signed release, then avoid the orange RELAY tiles on the way to the gate.',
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
      { id: 'q3a', q: 'What does a valid signature prove?', right: 'The key holder signed exactly this fingerprint, and it has not changed since', wrong: ['The code has no vulnerabilities', 'The pipeline built it'], why: 'A signature proves who signed and that the content is unchanged. It says nothing about bugs, and how it was built is provenance, a separate record.' },
      { id: 'q3b', q: 'An image is changed after it was signed. What happens when it is verified?', right: 'It fails: its fingerprint no longer matches the signed one', wrong: ['It passes: the key is still trusted', 'It passes if the tag is unchanged'], why: 'The signature covers one fingerprint. A changed image has a new fingerprint, so the old signature does not match it.' },
    ],
  },
  {
    floor: 4,
    rule: 'Pick the image by its fingerprint, not its name.',
    term: 'Two images can carry the same name (a tag, like app:1.4), and a name can be moved to another image. Only the fingerprint (digest) says which image was signed.',
    objectives: [
      `Two vaults both hold ${IMAGE_TAG}. The HUD shows the fingerprint that was signed.`,
      'Take the one whose fingerprint matches. The gate checks the fingerprint, not the name.',
    ],
    youCan: 'pick an image by its fingerprint (digest), because its name (tag) can be moved.',
    objective: `Collect every commit, take the ${IMAGE_TAG} whose fingerprint matches the signed one, exit by the gate.`,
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
      { id: 'q4a', q: `Two images are both tagged ${IMAGE_TAG}. How do you pick the signed one?`, right: 'Compare each fingerprint with the signed fingerprint', wrong: ['Take the newer one', 'Take the one whose tag was pushed last'], why: 'Tags can point anywhere, and newer is not safer. The signature is for one fingerprint; match it.' },
      { id: 'q4b', q: 'Why deploy and verify by fingerprint instead of by tag?', right: 'A tag can be moved to another image; a fingerprint cannot', wrong: ['Fingerprints are shorter to type', 'Tags expire after a day'], why: 'Anyone who can push can point a tag at different content. A fingerprint is computed from the content, so it always means the same image.' },
    ],
  },
  {
    floor: 5,
    rule: 'You decide what is allowed to run.',
    term: 'Before anything starts, the gate checks it against your rules (an admission policy). Good rules: trust only your own signature, and block known critical security holes (critical CVEs).',
    objectives: [
      'Set the gate\u2019s rules, then watch it decide on four images that arrive.',
      'A wrong rule lets an attacker in, or keeps your own release out. You can change it and try again.',
    ],
    youCan: 'set gate rules (an admission policy) that trust only your own key and block critical security holes.',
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
    rule: 'The build changed, so sign it again.',
    term: 'A security fix changes the release, so its fingerprint changes. The old signature fits only the old fingerprint.',
    objectives: [
      'A fix commit appears after you take the first signed release.',
      'Take the fix, then sign again at the second vault before you leave.',
    ],
    youCan: 'sign a build again after it changes, because a signature fits only one fingerprint.',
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
      { id: 'q6a', q: 'A security fix is added after the release was signed. What must happen before it deploys?', right: 'Sign the new build: the old signature is for the old fingerprint', wrong: ['Nothing: the release was already signed', 'Retag it as latest'], why: 'The fix changed the content, so the fingerprint changed. The old signature does not cover the new fingerprint.' },
    ],
  },
];
export const lessonFor = (floor: number) => LESSONS.find((l) => l.floor === floor) ?? LESSONS[0];

// ---------------------------------------------------------------- why lines
export interface Why { title: string; what: string; answer: string; floor: number; compare?: Compare }

/** Supply-chain mistakes: what happened, the right move and why (2 lines, held until the player moves on). */
export function refusalWhy(by: Refusal, ctx: { roomId: string; reviewed: string[]; tampered?: string }): Why {
  switch (by) {
    case 'tampered-commit':
      return { floor: 1, title: 'Stopped: this commit was not reviewed', what: 'Someone changed this commit after the review, so its fingerprint changed. Code that was not reviewed must not ship.', answer: 'Before you take a commit, find its fingerprint on the reviewed list. No match, leave it.', compare: { label: 'This commit', value: ctx.tampered ?? '????', list: ctx.reviewed } };
    case 'laptop-build':
      return { floor: 2, title: 'Stopped: built on a laptop', what: 'Nothing records which source or settings made this build, so nobody can check it, even if it works. The pipeline keeps that record (provenance).', answer: 'Take the build labelled builder: pipeline.' };
    case 'tamper-relay':
      return { floor: 3, title: 'Stopped: the release changed after signing', what: 'The relay changed the release after you signed it, so its fingerprint changed and the signature no longer fits.', answer: 'Once you carry the signed release, walk around the orange RELAY tiles.', compare: { label: 'Now', value: alteredDigest(ctx.roomId), list: [releaseDigest(ctx.roomId)], listLabel: 'Signed', badText: '✗ Does not match the signature.' } };
    case 'swapped-image':
      return { floor: 4, title: 'Stopped: wrong image, same name', what: `Both images are called ${IMAGE_TAG}, and a name can be moved to any image. Only the fingerprint tells them apart.`, answer: 'Take the image whose fingerprint matches the signed one (shown in the HUD).', compare: { label: 'This image', value: alteredDigest(ctx.roomId), list: [releaseDigest(ctx.roomId)], listLabel: 'Signed', badText: '✗ Same name, different fingerprint: not the signed image.' } };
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
  'You’ll learn how teams make sure the software they ship is exactly what they reviewed, built and signed.',
  'Each floor adds one real rule. Break it and the gate stops you and shows why.',
];
export const NEXT_STEP = {
  game: 'Next in the arcade: Gatekeeper. Decide whether an image may run, and say why.',
  docs: RH ? [DOCS.rhtas, DOCS.cosign, DOCS.slsa] : [DOCS.cosign, DOCS.slsa, DOCS.policyController],
};
