export interface SectionBlueprint {
  sectionId: string;
  title: string;
  order: number;
  expectedHeight: number;
  requiredTestIds: string[];
  designSpec: string;
  verifySpec: {
    name: string;
    action: "click" | "type" | "assert";
    selector: string;
    inputValue?: string;
    assertSelector?: string;
    expectChange?: boolean;
    expectContains?: string;
  }[];
}

export const CORE_BLUEPRINTS: SectionBlueprint[] = [
  {
    sectionId: "nav",
    title: "Navigation Header",
    order: 0,
    expectedHeight: 74,
    requiredTestIds: ["nav-brand", "nav-search", "nav-cta", "nav-status"],
    designSpec: `Build a crisp light-mode top navigation bar (height ~74px, white #FFFFFF background, hairline bottom border #E2E6EC, padding 0 40px, flexbox space-between).
Include:
- Brand mark + name inside [data-testid="nav-brand"] using Space Grotesk bold
- 4 clean navigation links (#hero, #metrics, #playground, #pricing, #faq)
- A compact live search input [data-testid="nav-search"] (placeholder "Jump to section...") that filters/shows matching section text inside [data-testid="nav-status"] when typed into
- A high-contrast dark charcoal CTA button (#111318 bg, #FFFFFF text) [data-testid="nav-cta"] that updates [data-testid="nav-status"] text to "Workspace ready" when clicked.`,
    verifySpec: [
      {
        name: "Brand header rendered",
        action: "assert",
        selector: '[data-testid="nav-brand"]'
      },
      {
        name: "Type into nav quick-filter",
        action: "type",
        selector: '[data-testid="nav-search"]',
        inputValue: "pricing",
        assertSelector: '[data-testid="nav-status"]',
        expectChange: true
      },
      {
        name: "Click nav primary CTA",
        action: "click",
        selector: '[data-testid="nav-cta"]',
        assertSelector: '[data-testid="nav-status"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "hero",
    title: "Hero & Live Throughput Estimator",
    order: 1,
    expectedHeight: 450,
    requiredTestIds: [
      "hero-headline",
      "hero-agents-slider",
      "hero-throughput",
      "hero-primary-cta",
      "hero-cta-feedback"
    ],
    designSpec: `Build a high-impact editorial light-mode Hero section (padding 64px 40px, 2-column CSS grid: 1.15fr 0.85fr, gap 48px, subtle architectural dot grid on #F8F9FA).
Left column:
- Monospace eyebrow tag (no emoji, no purple)
- Bold Space Grotesk H1 [data-testid="hero-headline"] (48-56px, line-height 1.06, #111318)
- Concise 2-line editorial lead paragraph (#525B68)
- Primary CTA button [data-testid="hero-primary-cta"] (#0D99FF blue or #111318 ink) and secondary link
- Live status readout line [data-testid="hero-cta-feedback"] initially showing "Ready to deploy" which changes to "Swarm launch initialized" on click.
Right column:
- Crisp white architectural card (#FFFFFF, 1px solid #E2E6EC, 12px radius, padding 28px) with an interactive concurrency estimator:
  - Range slider <input type="range" min="5" max="50" value="12" data-testid="hero-agents-slider">
  - Live numeric throughput readout [data-testid="hero-throughput"] showing e.g. "12 agents / 144 ops/min" that updates immediately on input/change events of the slider.`,
    verifySpec: [
      {
        name: "Hero headline visible",
        action: "assert",
        selector: '[data-testid="hero-headline"]'
      },
      {
        name: "Click primary hero CTA",
        action: "click",
        selector: '[data-testid="hero-primary-cta"]',
        assertSelector: '[data-testid="hero-cta-feedback"]',
        expectChange: true
      },
      {
        name: "Adjust concurrency slider",
        action: "type",
        selector: '[data-testid="hero-agents-slider"]',
        inputValue: "32",
        assertSelector: '[data-testid="hero-throughput"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "metrics",
    title: "Live Telemetry & Capabilities Grid",
    order: 2,
    expectedHeight: 340,
    requiredTestIds: [
      "metric-mode-live",
      "metric-mode-peak",
      "metric-value-0",
      "metric-value-1",
      "metric-value-2",
      "metric-value-3"
    ],
    designSpec: `Build a crisp architectural 4-column benchmark and capabilities section (padding 56px 40px, #FFFFFF background).
Header row with section H2 on left and a segmented 2-button toggle on right:
- [data-testid="metric-mode-live"] ("Steady Load")
- [data-testid="metric-mode-peak"] ("Peak Burst")
Below, a 4-column CSS grid of bordered architectural stat cards (#F8F9FA surface, 1px solid #E2E6EC, 10px radius, padding 24px) with big Space Grotesk numbers in [data-testid="metric-value-0"], [data-testid="metric-value-1"], [data-testid="metric-value-2"], [data-testid="metric-value-3"] plus clear labels.
Clicking [data-testid="metric-mode-peak"] MUST dynamically update the text inside [data-testid="metric-value-0"] through [data-testid="metric-value-3"] to peak burst values, and clicking [data-testid="metric-mode-live"] switches them back.`,
    verifySpec: [
      {
        name: "Metrics cards rendered",
        action: "assert",
        selector: '[data-testid="metric-value-0"]'
      },
      {
        name: "Switch to Peak Burst metrics",
        action: "click",
        selector: '[data-testid="metric-mode-peak"]',
        assertSelector: '[data-testid="metric-value-0"]',
        expectChange: true
      },
      {
        name: "Switch back to Steady Load",
        action: "click",
        selector: '[data-testid="metric-mode-live"]',
        assertSelector: '[data-testid="metric-value-0"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "playground",
    title: "Interactive Swarm Spec Playground",
    order: 3,
    expectedHeight: 440,
    requiredTestIds: [
      "preset-starter",
      "preset-scale",
      "config-editor",
      "validate-config-btn",
      "config-status"
    ],
    designSpec: `Build a 2-column Interactive Specification section (padding 64px 40px, #F8F9FA background, 0.9fr 1.1fr grid, gap 40px).
Left column:
- H2 headline + short explanation of declarative swarm routing, locks, and deterministic checks.
- Two preset buttons: [data-testid="preset-starter"] ("6-Agent Starter") and [data-testid="preset-scale"] ("20-Agent Fleet") that populate the textarea with different realistic YAML specs.
Right column:
- Crisp light architectural code panel (#FFFFFF surface, 1px solid #D0D7DE, 12px radius, light header bar with filename "swarm.yaml" — NO dark mode).
- Editable <textarea data-testid="config-editor"> (JetBrains Mono, 13px, min-height 210px, light #F6F8FA fill, #111318 text) prefilled with valid YAML.
- Footer bar with button [data-testid="validate-config-btn"] ("Validate Spec") and live output badge [data-testid="config-status"] that parses agent count / checks for "agents:" and prints e.g. "Valid spec: 20 workers configured" or error text on click.`,
    verifySpec: [
      {
        name: "Load 20-Agent Fleet preset",
        action: "click",
        selector: '[data-testid="preset-scale"]',
        assertSelector: '[data-testid="config-editor"]',
        expectChange: true
      },
      {
        name: "Validate swarm YAML spec",
        action: "click",
        selector: '[data-testid="validate-config-btn"]',
        assertSelector: '[data-testid="config-status"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "pricing",
    title: "Pricing & Billing Switcher",
    order: 4,
    expectedHeight: 500,
    requiredTestIds: [
      "billing-toggle",
      "price-team",
      "select-plan-team",
      "selected-plan-note"
    ],
    designSpec: `Build a clean 3-column Pricing section (padding 64px 40px, #FFFFFF background).
Top bar: H2 headline on left, interactive billing toggle button [data-testid="billing-toggle"] ("Switch to Annual (Save 20%)") on right.
3 equal cards in a CSS grid (gap 24px): Starter ($0), Team (price inside [data-testid="price-team"], default "$49/mo"), Enterprise ("Custom").
Clicking [data-testid="billing-toggle"] MUST toggle [data-testid="price-team"] between "$49/mo" and "$39/mo" (and update toggle label).
Team card has button [data-testid="select-plan-team"] ("Select Team") which updates [data-testid="selected-plan-note"] below the grid to confirm the chosen tier and billing cycle.`,
    verifySpec: [
      {
        name: "Toggle Annual billing pricing",
        action: "click",
        selector: '[data-testid="billing-toggle"]',
        assertSelector: '[data-testid="price-team"]',
        expectChange: true
      },
      {
        name: "Select Team plan",
        action: "click",
        selector: '[data-testid="select-plan-team"]',
        assertSelector: '[data-testid="selected-plan-note"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "faq",
    title: "FAQ Accordion & Footer",
    order: 5,
    expectedHeight: 460,
    requiredTestIds: [
      "faq-trigger-0",
      "faq-panel-0",
      "faq-trigger-1",
      "faq-panel-1",
      "footer-email",
      "footer-submit",
      "footer-feedback"
    ],
    designSpec: `Build an interactive FAQ Accordion + clean architectural Footer (padding 64px 40px 48px, #F8F9FA background).
Top area: 3 crisp accordion items with clickable buttons [data-testid="faq-trigger-0"], [data-testid="faq-trigger-1"], [data-testid="faq-trigger-2"] and corresponding collapsible answer panels [data-testid="faq-panel-0"], [data-testid="faq-panel-1"], [data-testid="faq-panel-2"]. Initially panel 0 is closed (display:none or hidden) and clicking trigger toggles its visibility and aria-expanded attribute!
Bottom area (separated by 1px solid #E2E6EC border-top, margin-top 48px, padding-top 32px):
- Brand + copyright on left
- Compact email signup form on right with <input type="email" data-testid="footer-email" placeholder="you@company.com">, submit button [data-testid="footer-submit"] ("Subscribe"), and feedback text [data-testid="footer-feedback"] that confirms subscription with the entered email on submit/click (preventDefault so page does not reload!).`,
    verifySpec: [
      {
        name: "Expand FAQ item 1",
        action: "click",
        selector: '[data-testid="faq-trigger-0"]',
        assertSelector: '[data-testid="faq-panel-0"]',
        expectChange: true
      },
      {
        name: "Enter newsletter email",
        action: "type",
        selector: '[data-testid="footer-email"]',
        inputValue: "ops@swarm.dev"
      },
      {
        name: "Submit footer form",
        action: "click",
        selector: '[data-testid="footer-submit"]',
        assertSelector: '[data-testid="footer-feedback"]',
        expectChange: true
      }
    ]
  }
];

export const EXTRA_SCALE_BLUEPRINTS: SectionBlueprint[] = [
  {
    sectionId: "architecture",
    title: "Execution Architecture Diagram",
    order: 3.5,
    expectedHeight: 360,
    requiredTestIds: ["arch-tab-locks", "arch-tab-cdp", "arch-detail"],
    designSpec: `Build a clean interactive Architecture Breakdown section (padding 56px 40px, #FFFFFF background).
Include 3 clickable layer tabs including [data-testid="arch-tab-locks"] ("Lock & DAG Coordinator") and [data-testid="arch-tab-cdp"] ("Isolated BrowserContexts") that dynamically update the technical specification panel [data-testid="arch-detail"].`,
    verifySpec: [
      {
        name: "Inspect Isolated BrowserContexts tab",
        action: "click",
        selector: '[data-testid="arch-tab-cdp"]',
        assertSelector: '[data-testid="arch-detail"]',
        expectChange: true
      }
    ]
  },
  {
    sectionId: "testimonials",
    title: "Engineering Case Studies",
    order: 4.5,
    expectedHeight: 320,
    requiredTestIds: ["case-filter-all", "case-filter-qa", "case-count"],
    designSpec: `Build an editorial Engineering Case Studies strip (padding 56px 40px, #F8F9FA background).
Include filter buttons [data-testid="case-filter-all"] ("All Teams") and [data-testid="case-filter-qa"] ("QA Fleets") that filter 3 case study cards and update the counter text in [data-testid="case-count"].`,
    verifySpec: [
      {
        name: "Filter case studies by QA Fleets",
        action: "click",
        selector: '[data-testid="case-filter-qa"]',
        assertSelector: '[data-testid="case-count"]',
        expectChange: true
      }
    ]
  }
];

export function selectBlueprintsForSwarmSize(agentCount: number): SectionBlueprint[] {
  if (agentCount >= 12) {
    return [...CORE_BLUEPRINTS, ...EXTRA_SCALE_BLUEPRINTS].sort(
      (a, b) => a.order - b.order
    );
  }
  return [...CORE_BLUEPRINTS];
}
