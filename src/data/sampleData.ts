import type { BriefDocumentSection, BriefRecord } from '@/types/brief';

export const EXAMPLE_CLIENT_REQUEST = `Hi team,

We need a modern, simple website for our local physiotherapy clinic (Northside Physio) before our second branch opens. Most patients will visit on their phones to learn about our treatments, meet our therapists, and book an initial consultation online.

We definitely need a Home page, Services page, Team page, and a Contact / Booking page. We already have our clinic logo and brand colours, though we might need help sharpening the page copy.

Please make it look clean, trustworthy, and user-friendly — something we can launch ASAP. Let us know what you need from our side to kick off.`;

export const SAMPLE_BRIEFS: BriefRecord[] = [
  {
    id: 'sample-northside-physio',
    title: 'Northside Physio — Clinic Website Redesign',
    clientLabel: 'Sample client · Healthcare',
    updatedAt: 'Sample · 2 hours ago',
    readinessStatus: 'needs_clarification',
    confirmedCount: 3,
    unclearCount: 4,
    missingCount: 3,
    isSampleData: true,
    originalRequest: EXAMPLE_CLIENT_REQUEST,
    vagueTerms: ['modern', 'simple', 'clean', 'trustworthy', 'user-friendly', 'ASAP'],
    requirements: [
      {
        id: 'req-1',
        description: 'Build four core pages: Home, Services, Team, and Contact / Booking.',
        classification: 'confirmed',
        sourceQuote: 'We definitely need a Home page, Services page, Team page, and a Contact / Booking page.',
        reason: 'Pages are explicitly enumerated in the client request.',
        category: 'deliverable',
        proofStatus: 'verified',
      },
      {
        id: 'req-2',
        description: 'Design for mobile-first usage so patients can browse and book on phones.',
        classification: 'confirmed',
        sourceQuote: 'Most patients will visit on their phones to learn about our treatments, meet our therapists, and book an initial consultation online.',
        reason: 'Target device context and core patient tasks are stated directly.',
        category: 'objective',
        proofStatus: 'verified',
      },
      {
        id: 'req-3',
        description: 'Client supplies the existing clinic logo and brand colours.',
        classification: 'confirmed',
        sourceQuote: 'We already have our clinic logo and brand colours',
        reason: 'Explicitly confirms which brand assets the client already owns.',
        category: 'responsibility',
        proofStatus: 'verified',
      },
      {
        id: 'req-4',
        description: 'Online consultation booking flow needs tool and calendar integration details.',
        classification: 'unclear',
        sourceQuote: 'book an initial consultation online.',
        reason: 'Does not specify whether to embed an existing booking system (e.g. Cliniko, Calendly) or build a form.',
        category: 'feature',
        proofStatus: 'verified',
      },
      {
        id: 'req-5',
        description: 'Website visual direction described using subjective adjectives.',
        classification: 'unclear',
        sourceQuote: 'Please make it look clean, trustworthy, and user-friendly',
        reason: 'Subjective style terms need concrete visual references before design begins.',
        category: 'design',
        proofStatus: 'verified',
      },
      {
        id: 'req-6',
        description: 'Copywriting ownership is undecided.',
        classification: 'unclear',
        sourceQuote: 'though we might need help sharpening the page copy.',
        reason: 'Unsure whether the client provides final copy or requests copywriting as an add-on deliverable.',
        category: 'content',
        proofStatus: 'verified',
      },
      {
        id: 'req-7',
        description: 'Launch target has no calendar date.',
        classification: 'unclear',
        sourceQuote: 'something we can launch ASAP.',
        reason: '"ASAP" and "before our second branch opens" do not establish a fixed launch deadline.',
        category: 'timeline',
        proofStatus: 'verified',
      },
      {
        id: 'req-8',
        description: 'Budget range or commercial constraint is not mentioned.',
        classification: 'missing',
        sourceQuote: null,
        reason: 'No budget, fixed fee expectation, or billing cap appears anywhere in the request.',
        category: 'budget',
        proofStatus: 'not_applicable',
      },
      {
        id: 'req-9',
        description: 'Hosting, domain ownership, and post-launch maintenance are unspecified.',
        classification: 'missing',
        sourceQuote: null,
        reason: 'No party is assigned to domain setup, hosting costs, or ongoing updates.',
        category: 'responsibility',
        proofStatus: 'not_applicable',
      },
      {
        id: 'req-10',
        description: 'Acceptance criteria and sign-off definition are not stated.',
        classification: 'missing',
        sourceQuote: null,
        reason: 'No criteria define when the site is considered complete and ready to launch.',
        category: 'completion_criteria',
        proofStatus: 'not_applicable',
      },
    ],
    checklist: [
      {
        id: 'project_objective',
        label: 'Project objective',
        coverage: 'covered',
        summary: 'Support second branch opening by letting patients learn about treatments and book consultations.',
      },
      {
        id: 'target_users',
        label: 'Target users',
        coverage: 'covered',
        summary: 'Prospective and returning patients, primarily browsing on mobile devices.',
      },
      {
        id: 'pages_screens',
        label: 'Pages/screens',
        coverage: 'covered',
        summary: 'Home, Services, Team, and Contact / Booking pages explicitly listed.',
      },
      {
        id: 'features',
        label: 'Features',
        coverage: 'partial',
        summary: 'Online booking is requested, but integration platform vs. request form is unclear.',
      },
      {
        id: 'content',
        label: 'Content',
        coverage: 'partial',
        summary: 'Logo and colours exist; final page copy, therapist bios, and photos need confirmation.',
      },
      {
        id: 'design_expectations',
        label: 'Design expectations',
        coverage: 'partial',
        summary: 'Described as "modern", "clean", "trustworthy", and "user-friendly" without references.',
      },
      {
        id: 'deadline',
        label: 'Deadline',
        coverage: 'partial',
        summary: 'Stated as "ASAP" and tied to the second branch opening with no calendar date.',
      },
      {
        id: 'budget',
        label: 'Budget',
        coverage: 'missing',
        summary: 'Not mentioned in the original request.',
      },
      {
        id: 'responsibilities',
        label: 'Responsibilities',
        coverage: 'partial',
        summary: 'Client brings logo/colours; hosting, domain, analytics, and copy sign-off are unassigned.',
      },
      {
        id: 'definition_of_done',
        label: 'Definition of done',
        coverage: 'missing',
        summary: 'No launch acceptance checklist or sign-off criteria defined.',
      },
    ],
    clarificationQuestions: [
      {
        id: 'q-1',
        priority: 1,
        question: 'When is the second branch opening, and what is your firm target launch date?',
        whyItMatters: 'Replaces "ASAP" with a realistic schedule, milestone plan, and review buffer.',
        relatedCategory: 'timeline',
      },
      {
        id: 'q-2',
        priority: 2,
        question: 'Do you already use a booking platform to embed, or should the site send booking requests via a contact form?',
        whyItMatters: 'Changes technical complexity, third-party dependencies, and development scope.',
        relatedCategory: 'feature',
      },
      {
        id: 'q-3',
        priority: 3,
        question: 'What budget range have you allocated for design, development, and optional copywriting?',
        whyItMatters: 'Ensures the proposed scope matches commercial expectations before drafting a quote.',
        relatedCategory: 'budget',
      },
      {
        id: 'q-4',
        priority: 4,
        question: 'Will you supply final page copy, therapist bios, and photography, or should editing/copywriting be included?',
        whyItMatters: 'Missing content is the most common cause of website launch delays.',
        relatedCategory: 'content',
      },
      {
        id: 'q-5',
        priority: 5,
        question: 'Which checklist items must pass for you to consider the site ready to launch and sign off?',
        whyItMatters: 'Establishes a shared definition of done (e.g. mobile booking tested, SSL active, redirects verified).',
        relatedCategory: 'completion_criteria',
      },
    ],
    document: {
      title: 'Northside Physio — Clinic Website Redesign',
      objective:
        'Build a mobile-first website for Northside Physio ahead of its second branch opening so patients can explore treatments, meet therapists, and request or book an initial consultation online.',
      confirmedScope: [
        'Mobile-first responsive layout optimised for patients browsing on phones.',
        'Four core pages: Home, Services, Team, and Contact / Booking.',
        'Integration of existing clinic logo and brand colours supplied by the client.',
      ],
      deliverables: [
        'Responsive Home, Services, Team, and Contact / Booking pages.',
        'Online consultation booking flow — implementation method to be confirmed.',
        'Page copy polishing — ownership to be confirmed.',
      ],
      constraints: [
        'Must reflect existing clinic brand colours and logo.',
        'Target launch prior to the second branch opening — exact date to be confirmed.',
        'Budget range and hosting constraints — to be confirmed.',
      ],
      responsibilities: [
        'Client: Provide clinic logo and brand colour guidelines.',
        'Client / Team: Final page copy, therapist bios, and photography — to be confirmed.',
        'Client / Team: Domain access, hosting account, and ongoing maintenance — to be confirmed.',
      ],
      timeline: 'To be confirmed — request states "ASAP" prior to the second branch opening.',
      definitionOfDone:
        'To be confirmed — acceptance criteria, testing checklist, and launch sign-off owner have not yet been agreed.',
      unresolvedDecisions: [
        'Exact calendar launch date and second branch opening milestone.',
        'Booking workflow: embedded third-party platform vs. custom enquiry form.',
        'Approved project budget range and change-request terms.',
        'Final ownership of page copywriting and clinic photography.',
        'Concrete visual reference sites replacing subjective descriptors ("modern", "clean", "trustworthy").',
        'Domain, hosting, and post-launch maintenance responsibilities.',
        'Formal definition of done and launch approval criteria.',
      ],
    },
  },
  {
    id: 'sample-harbor-logistics',
    title: 'Harbor Freight — Client Shipment Portal MVP',
    clientLabel: 'Sample client · Logistics',
    updatedAt: 'Sample · Yesterday',
    readinessStatus: 'ready',
    confirmedCount: 8,
    unclearCount: 1,
    missingCount: 0,
    isSampleData: true,
    originalRequest:
      'Sample brief preview: Client requested a shipment status dashboard with CSV import, customer login, invoice PDF links, and delivery alert emails for Q2 launch.',
    vagueTerms: ['straightforward'],
    requirements: [
      {
        id: 'hl-1',
        description: 'Deliver shipment status dashboard with search and carrier filter.',
        classification: 'confirmed',
        sourceQuote: 'shipment status dashboard with CSV import, customer login, invoice PDF links, and delivery alert emails',
        reason: 'Core feature list is stated explicitly in the sample summary.',
        category: 'feature',
        proofStatus: 'verified',
      },
      {
        id: 'hl-2',
        description: 'Target launch window set for Q2.',
        classification: 'unclear',
        sourceQuote: 'for Q2 launch.',
        reason: 'Calendar milestone is broad; exact go-live week should be locked prior to sprint 1.',
        category: 'timeline',
        proofStatus: 'verified',
      },
    ],
    checklist: [
      { id: 'project_objective', label: 'Project objective', coverage: 'covered', summary: 'Reduce inbound shipment status emails with self-service tracking.' },
      { id: 'target_users', label: 'Target users', coverage: 'covered', summary: 'B2B freight customers and internal dispatch coordinators.' },
      { id: 'pages_screens', label: 'Pages/screens', coverage: 'covered', summary: 'Login, Shipments List, Shipment Detail, Invoices.' },
      { id: 'features', label: 'Features', coverage: 'covered', summary: 'CSV import, filtering, PDF invoice links, email alerts.' },
      { id: 'content', label: 'Content', coverage: 'covered', summary: 'Sample CSV schema and email copy approved.' },
      { id: 'design_expectations', label: 'Design expectations', coverage: 'covered', summary: 'Reuse existing internal UI kit.' },
      { id: 'deadline', label: 'Deadline', coverage: 'partial', summary: 'Q2 target agreed; exact date pending sprint plan.' },
      { id: 'budget', label: 'Budget', coverage: 'covered', summary: 'Fixed-scope MVP cap documented in SOW.' },
      { id: 'responsibilities', label: 'Responsibilities', coverage: 'covered', summary: 'Client owns staging CSV data; team owns frontend & email templates.' },
      { id: 'definition_of_done', label: 'Definition of done', coverage: 'covered', summary: 'UAT sign-off with 50 real shipment records.' },
    ],
    clarificationQuestions: [
      {
        id: 'hl-q1',
        priority: 1,
        question: 'Which specific week in Q2 is the hard go-live date for the shipment portal?',
        whyItMatters: 'Locks QA and data migration checkpoints.',
        relatedCategory: 'timeline',
      },
    ],
    document: {
      title: 'Harbor Freight — Client Shipment Portal MVP',
      objective:
        'Provide a self-service shipment tracking portal to reduce manual status inquiries and centralise invoice downloads for B2B clients.',
      confirmedScope: [
        'Customer-facing shipment status dashboard with CSV import.',
        'Invoice PDF links tied to completed shipments.',
        'Automated delivery status alert emails.',
      ],
      deliverables: [
        'Responsive web portal MVP aligned to existing internal UI kit.',
        'CSV ingestion workflow with validation summary.',
        'Email alert templates for dispatched and delivered statuses.',
      ],
      constraints: ['Target launch window: Q2 (exact week to be confirmed).'],
      responsibilities: [
        'Client: Provide verified sample CSV datasets and UAT sign-off.',
        'Team: Implement portal UI, CSV import flow, and alert templates.',
      ],
      timeline: 'Q2 launch window — exact cutover date to be confirmed.',
      definitionOfDone: 'Successful UAT pass using 50 anonymised shipment records.',
      unresolvedDecisions: ['Exact Q2 calendar week for production cutover.'],
    },
  },
  {
    id: 'sample-roast-co',
    title: 'Roast & Co. — Wholesale Ordering Page',
    clientLabel: 'Sample client · E-commerce',
    updatedAt: 'Sample · 3 days ago',
    readinessStatus: 'draft',
    confirmedCount: 2,
    unclearCount: 2,
    missingCount: 4,
    isSampleData: true,
    originalRequest:
      'Sample brief preview: Looking for a quick wholesale ordering page so cafes can reorder coffee beans easily without calling us every Monday.',
    vagueTerms: ['quick', 'easily'],
    requirements: [
      {
        id: 'rc-1',
        description: 'Allow cafe partners to submit repeat coffee bean orders online.',
        classification: 'confirmed',
        sourceQuote: 'so cafes can reorder coffee beans easily without calling us every Monday.',
        reason: 'Clear business workflow goal directly quoted from the request.',
        category: 'objective',
        proofStatus: 'verified',
      },
      {
        id: 'rc-2',
        description: 'Delivery speed implied without a timeline.',
        classification: 'unclear',
        sourceQuote: 'Looking for a quick wholesale ordering page',
        reason: '"Quick" could refer to build turnaround or page usability.',
        category: 'timeline',
        proofStatus: 'verified',
      },
    ],
    checklist: [
      { id: 'project_objective', label: 'Project objective', coverage: 'covered', summary: 'Replace phone-based weekly wholesale coffee reorders.' },
      { id: 'target_users', label: 'Target users', coverage: 'covered', summary: 'Partner cafe managers placing recurring orders.' },
      { id: 'pages_screens', label: 'Pages/screens', coverage: 'missing', summary: 'Number of screens/catalog views not defined.' },
      { id: 'features', label: 'Features', coverage: 'partial', summary: 'Reordering mentioned; invoice vs. card checkout unclear.' },
      { id: 'content', label: 'Content', coverage: 'missing', summary: 'SKU catalogue, pricing tiers, and bag sizes missing.' },
      { id: 'design_expectations', label: 'Design expectations', coverage: 'missing', summary: 'No brand assets or layout references shared.' },
      { id: 'deadline', label: 'Deadline', coverage: 'missing', summary: 'No target launch date provided.' },
      { id: 'budget', label: 'Budget', coverage: 'missing', summary: 'Not mentioned.' },
      { id: 'responsibilities', label: 'Responsibilities', coverage: 'missing', summary: 'Unassigned.' },
      { id: 'definition_of_done', label: 'Definition of done', coverage: 'missing', summary: 'No acceptance criteria provided.' },
    ],
    clarificationQuestions: [
      {
        id: 'rc-q1',
        priority: 1,
        question: 'Should cafes pay at checkout, or simply submit orders for monthly invoicing?',
        whyItMatters: 'Determines whether payment integration is needed or excluded.',
        relatedCategory: 'feature',
      },
      {
        id: 'rc-q2',
        priority: 2,
        question: 'How many coffee SKUs and wholesale pricing tiers need to be supported at launch?',
        whyItMatters: 'Scopes data setup and catalogue UI complexity.',
        relatedCategory: 'content',
      },
    ],
    document: {
      title: 'Roast & Co. — Wholesale Ordering Page',
      objective:
        'Enable partner cafes to place repeat wholesale coffee bean orders online instead of calling every Monday.',
      confirmedScope: ['Online repeat ordering flow for existing wholesale cafe partners.'],
      deliverables: ['Wholesale ordering page — exact screens and features to be confirmed.'],
      constraints: ['To be confirmed.'],
      responsibilities: ['To be confirmed.'],
      timeline: 'To be confirmed.',
      definitionOfDone: 'To be confirmed.',
      unresolvedDecisions: [
        'Order submission model (invoice-based request vs. online payment).',
        'Number of SKUs, roast options, and tiered pricing rules.',
        'Target launch date and project budget.',
        'Brand assets and completion sign-off criteria.',
      ],
    },
  },
];

export function formatBriefAsPlainText(doc: BriefDocumentSection, isSample: boolean): string {
  const lines: string[] = [];

  if (isSample) {
    lines.push('[SAMPLE PREVIEW — Phase 2 UI Demonstration Only, Not AI-Generated]');
    lines.push('');
  }

  lines.push(`# ${doc.title}`);
  lines.push('');
  lines.push('## Objective');
  lines.push(doc.objective);
  lines.push('');

  lines.push('## Confirmed Scope');
  doc.confirmedScope.forEach((item) => lines.push(`- ${item}`));
  lines.push('');

  lines.push('## Deliverables');
  doc.deliverables.forEach((item) => lines.push(`- ${item}`));
  lines.push('');

  lines.push('## Constraints');
  doc.constraints.forEach((item) => lines.push(`- ${item}`));
  lines.push('');

  lines.push('## Responsibilities');
  doc.responsibilities.forEach((item) => lines.push(`- ${item}`));
  lines.push('');

  lines.push('## Timeline');
  lines.push(doc.timeline);
  lines.push('');

  lines.push('## Definition of Done');
  lines.push(doc.definitionOfDone);
  lines.push('');

  lines.push('## Unresolved Decisions');
  doc.unresolvedDecisions.forEach((item) => lines.push(`- [ ] ${item}`));

  return lines.join('\n');
}
