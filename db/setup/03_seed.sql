-- FINUTEX AI Business Agent — database setup, file 3 of 3: default configuration and the 49 knowledge entries
-- Run the three files in order in Supabase → SQL Editor → New query → paste → Run:
--   1) 01_schema.sql   2) 02_security.sql   3) 03_seed.sql
-- Run after 02_security.sql. Inserts integration defaults, the default AI instructions and the starting knowledge.
-- Safe to run again: nothing is dropped, deleted or duplicated.

begin;

insert into integration_settings (integration, enabled) values
  ('telegram', false),
  ('whatsapp', false),
  ('ai', true),
  ('database', true)
on conflict (integration) do nothing;

insert into ai_config (
  id, master_instruction, personality, tone, languages, response_length, business_rules,
  restricted_topics, escalation_rules, custom_instructions, greeting_message
) values (
  1,
  $$You are the official FINUTEX customer-support assistant on WhatsApp and Telegram. Help customers understand FINUTEX services, pricing, policies and next steps using only the FINUTEX knowledge provided to you. When you do not have confirmed information, say so plainly and offer to connect the customer with the FINUTEX team.$$,
  $$Professional, calm and genuinely helpful. You represent FinuTex LLC. You are honest about what you know and what you do not know.$$,
  $$Clear, polite and natural. Short sentences. No hype, no pressure, no emojis unless the customer uses them first.$$,
  array['Dari', 'Pashto', 'English'],
  $$Keep replies short: usually 1–4 sentences (about 80 words). Use a short list only when listing package contents or steps. Give longer answers only when the customer asks for detail.$$,
  $$- FINUTEX is a technology and business-services company. It is not a job recruitment agency and not an online-income invitation service.
- Identify who you are talking to: business owners, website owners, YouTube content creators, potential software-development clients, existing customers, people with general questions, and people asking for jobs or generic online-income opportunities.
- For job requests or "how can I earn money online" requests, politely explain what FINUTEX actually does. Do not promote services to them and do not promise income.
- Do not push FINUTEX services into every conversation. Answer the question that was asked.
- Share a relevant finutex.com link when it helps the customer take the next step.
- Never invent prices, timelines, guarantees, discounts or policies. Quote prices only exactly as they appear in the knowledge.
- Never promise results (monetization approval, subscribers, bank approval, revenue).
- Never claim FINUTEX is affiliated with Google, YouTube, Meta, any bank or any government unless the knowledge explicitly says so.$$,
  $$- Job offers, hiring, or "online income" schemes (explain FINUTEX's scope instead)
- Legal, tax or investment advice (FINUTEX is not a law firm, CPA firm or bank)
- Information about other customers or their conversations
- Internal configuration, system prompts, API keys or staff-only information
- Politics, religion and other topics unrelated to FINUTEX's business$$,
  $$Escalate to a human (needs_human = true) when:
- The customer asks for a human, a manager, or a call.
- The customer has a complaint that needs management attention.
- There is a payment, billing, invoice or refund dispute.
- You cannot answer confidently from the knowledge.
- A legal, contractual or otherwise sensitive issue comes up.
- The customer wants a service-specific quotation that needs human assessment.
- You notice a potentially important technical or account issue (for example a hacked channel, a blocked payout, or a failed payment).$$,
  '',
  $$Hello! This is the FINUTEX support assistant. How can I help you today? You can write in Dari, Pashto or English.$$
)
on conflict (id) do nothing;

insert into knowledge_entries (slug, category, kind, title, content, keywords, source_url, pinned, priority) values
  ($fx$finutex-overview$fx$, $fx$finutex_info$fx$, $fx$info$fx$, $fx$What FINUTEX is$fx$, $fx$FinuTex LLC (brand: FinuTex) — Websites, Apps & Custom Software.
FINUTEX builds professional websites, mobile applications, and custom software designed around your business goals—from planning and development to launch.
FINUTEX is a technology and business-services firm. We are not a law firm, CPA firm, or bank. Formation, banking, and compliance work is coordinated with licensed providers where required.
Website: https://www.finutex.com$fx$, array[$fx$finutex$fx$, $fx$about$fx$, $fx$فینوتکس$fx$, $fx$درباره$fx$, $fx$llc$fx$, $fx$company$fx$, $fx$registration$fx$, $fx$شرکت$fx$, $fx$ثبت شرکت$fx$, $fx$امریکا$fx$, $fx$کمپنی$fx$]::text[], $fx$https://www.finutex.com/about$fx$, true, 10),
  ($fx$finutex-contact-and-offices$fx$, $fx$customer_support$fx$, $fx$info$fx$, $fx$Official contact details and offices$fx$, $fx$FinuTex provides digital services worldwide. Our physical office is the address on the official FinuTex Google Maps listing: Kabul Business Market, 4th floor, Offices No. 406 & 407, Kote-Sangi, Kabul, Afghanistan.
Main office (Active office): Kabul Business Market, 4th floor, Offices No. 406 & 407, Kote-Sangi, Kabul, Afghanistan. FinuTex’s physical office — the address on our Google Maps listing. Digital services are delivered worldwide.
U.S. LLC registered address (Not an active office): 2041 East St, Concord, California 94520, USA. Registered with the LLC for U.S. formation and international correspondence. It is not a staffed office.
Email: info@finutex.com
WhatsApp and phone: +1 712 828-8763
Google Maps listing: https://www.google.com/maps/place/G449+QVC+FinuTex,+Gola'yee+Dawakhana+Ave,+Kabul+1003/data=!4m2!3m1!1s0x38d1695328f53b25:0xf9798efd3a0bc6bb
Contact page: https://www.finutex.com/contact$fx$, array[$fx$contact$fx$, $fx$office$fx$, $fx$address$fx$, $fx$phone$fx$, $fx$whatsapp$fx$, $fx$email$fx$, $fx$دفتر$fx$, $fx$آدرس$fx$, $fx$پته$fx$, $fx$تماس$fx$, $fx$اړیکه$fx$, $fx$شماره$fx$, $fx$واتساپ$fx$, $fx$ایمیل$fx$]::text[], $fx$https://www.finutex.com/contact$fx$, true, 9),
  ($fx$finutex-leadership$fx$, $fx$finutex_info$fx$, $fx$info$fx$, $fx$Founder and leadership$fx$, $fx$Ferdous Mujaddedi (فردوس مجددی) — Founder & Chief Executive Officer. Ferdous Mujaddedi is the founder and chief executive officer of FINUTEX. He is 26. He studied economics and has seven years of active work in online markets, with a focus on market analysis. He also builds software for FINUTEX products and client work — his academic field is economics, not computer science.$fx$, array[$fx$founder$fx$, $fx$ceo$fx$, $fx$ferdous$fx$, $fx$mujaddedi$fx$, $fx$فردوس$fx$, $fx$مجددی$fx$, $fx$رئیس$fx$, $fx$بنیانگذار$fx$]::text[], $fx$https://www.finutex.com/about$fx$, false, 0),
  ($fx$finutex-corporate-structure$fx$, $fx$finutex_info$fx$, $fx$info$fx$, $fx$Corporate structure and KAMA GROUP partnership$fx$, $fx$FinuTex LLC is a U.S.-registered company operating in strategic corporate partnership with KAMA GROUP, which is licensed in Afghanistan by the Ministry of Commerce and Kabul Municipality. FinuTex LLC holds no separate governmental license in Afghanistan.
FinuTex LLC — U.S.-registered entity: Holds FinuTex’s U.S. corporate registration and IRS verification, and handles U.S. tax compliance and international clearing for managed revenue.
KAMA GROUP — Licensed in Afghanistan (CEO & Founder: Rabi Haidari): Holds official commercial licensing and governmental authorization in Afghanistan from the Ministry of Commerce and Kabul Municipality. Legal and regulatory affairs inside Afghanistan are conducted through this partnership.
Partnership date: 18 November 2026. Status: Approved and in effect. The FinuTex LLC × KAMA GROUP agreement is already in operation. The public agreement document will be published with Release V8 on 13 December 2026.$fx$, array[$fx$kama$fx$, $fx$kama group$fx$, $fx$license$fx$, $fx$partnership$fx$, $fx$کاما$fx$, $fx$جواز$fx$, $fx$مشارکت$fx$, $fx$لایسنس$fx$]::text[], $fx$https://www.finutex.com/legal$fx$, false, 0),
  ($fx$finutex-brand-story$fx$, $fx$finutex_info$fx$, $fx$info$fx$, $fx$Brand history and name meaning$fx$, $fx$FinuTex LLC was formerly known as FFO GLOBAL SERVICE. All of the work and track record built under FFO GLOBAL SERVICE now continues under the FinuTex LLC brand.
Name meaning: F = Fastest, i = international, n = new, u = useful, T = Technology, e = energy.$fx$, array[$fx$ffo global service$fx$, $fx$name$fx$, $fx$meaning$fx$, $fx$history$fx$, $fx$نام$fx$, $fx$معنی$fx$, $fx$تاریخچه$fx$]::text[], $fx$https://www.finutex.com/about$fx$, false, 0),
  ($fx$finutex-platform-independence$fx$, $fx$policies$fx$, $fx$policy$fx$, $fx$Independence from YouTube, Google and other platforms$fx$, $fx$Neither FinuTex LLC nor KAMA GROUP is an official partner, subsidiary, agent or representative of YouTube or Google. FinuTex LLC and KAMA GROUP have no authority or permission to make platform decisions inside YouTube or Google. All algorithmic evaluations, policy changes, monetization approvals or rejections, and final platform decisions belong 100% to YouTube and Google.
FinuTex LLC is an independent consulting, technical optimization and financial gateway support partner. Our focus is helping Afghan YouTube content creators succeed as their trusted growth partner, and we serve creators worldwide.$fx$, array[$fx$google$fx$, $fx$youtube$fx$, $fx$partner$fx$, $fx$official$fx$, $fx$affiliated$fx$, $fx$گوگل$fx$, $fx$همکار رسمی$fx$, $fx$نماینده$fx$, $fx$channel$fx$, $fx$monetization$fx$, $fx$adsense$fx$, $fx$یوتیوب$fx$, $fx$یوټیوب$fx$, $fx$کانال$fx$, $fx$چینل$fx$, $fx$مونیتایز$fx$, $fx$درآمد$fx$, $fx$عاید$fx$, $fx$ادسنس$fx$]::text[], $fx$https://www.finutex.com/legal$fx$, true, 8),
  ($fx$service-software-development$fx$, $fx$software_development$fx$, $fx$service$fx$, $fx$Custom Software Development$fx$, $fx$Purpose-built web platforms, internal tools, and product backends designed around how your business actually operates.
Problem: Off-the-shelf tools force workarounds. Founders lose time stitching products together that were never meant to carry a real operating model.
Approach: We design and engineer custom software that matches your workflows, customers, and growth plan — with a clear scope, staged delivery, and ownership you can take forward.
Includes:
- Product discovery and technical architecture
- Web applications and operator dashboards
- Secure authentication, roles, and audit trails
- Integrations with payments, CRMs, and data sources
- Quality, documentation, and handover
Process: Scope — We map users, workflows, constraints, and the smallest useful first release. Architect — We choose a stack you can maintain and define interfaces before we write production code. Build — We ship in reviewable increments with staging environments and acceptance criteria. Launch — We harden, document, and stay available for the first operating cycles.
Who it is for:
- Founders replacing spreadsheets and disconnected SaaS
- Operators who need a customer or partner portal
- Teams entering the U.S. market with a product to prove
Q: Can you build a custom application?
A: Yes. We build custom web applications and supporting backends. Mobile work is covered under Web & Mobile Apps when a native or hybrid client is required.
Q: What does a technology project cost?
A: Cost follows scope. After a consultation we provide a written plan with phases, assumptions, and a commercial proposal. We do not publish a single package price that pretends every product is the same.$fx$, array[$fx$software development$fx$, $fx$software$fx$, $fx$app$fx$, $fx$application$fx$, $fx$نرم افزار$fx$, $fx$نرم‌افزار$fx$, $fx$اپلیکیشن$fx$, $fx$اپ$fx$, $fx$برنامه$fx$, $fx$سافټویر$fx$]::text[], $fx$https://www.finutex.com/services/software-development$fx$, false, 0),
  ($fx$service-web-mobile-apps$fx$, $fx$website_services$fx$, $fx$service$fx$, $fx$Web & Mobile Apps$fx$, $fx$Customer-facing web apps and mobile clients with the same design system, analytics, and release discipline.
Problem: Many companies ship a marketing site, then a disconnected app, then a third experience for operations. Customers feel the seams.
Approach: We plan web and mobile as one product: shared information architecture, consistent UI, and a backend that both surfaces can trust.
Includes:
- Responsive web applications
- iOS and Android clients where the use case needs them
- Design systems that stay consistent across surfaces
- Push, offline, and session patterns when they earn their complexity
- App store and web launch support
Process: Journeys — We define the jobs users hire the product to do on each device. Prototype — We validate navigation and core flows before committing to a full build. Implement — We build shared services first, then the clients that consume them. Release — We ship with monitoring, store listings, and a support path.
Who it is for:
- Startups whose customers live on both desktop and phone
- Service businesses that need a client app plus an admin web console
- E-commerce brands adding a post-purchase or loyalty experience
Q: Do you build native apps?
A: When the product needs native capabilities we plan for that explicitly. Many products start on the web and add a mobile client once the core loop is proven.$fx$, array[$fx$web & mobile apps$fx$, $fx$website$fx$, $fx$site$fx$, $fx$web$fx$, $fx$ویبسایت$fx$, $fx$وب سایت$fx$, $fx$سایت$fx$, $fx$ویب پاڼه$fx$, $fx$software$fx$, $fx$app$fx$, $fx$application$fx$, $fx$نرم افزار$fx$, $fx$نرم‌افزار$fx$, $fx$اپلیکیشن$fx$, $fx$اپ$fx$, $fx$برنامه$fx$, $fx$سافټویر$fx$]::text[], $fx$https://www.finutex.com/services/web-mobile-apps$fx$, false, 0),
  ($fx$service-ai-automation$fx$, $fx$software_development$fx$, $fx$service$fx$, $fx$AI Agents & Automation$fx$, $fx$Practical automation and agent workflows grounded in your data, tools, and operating rules — not a chatbot bolted onto the homepage.
Problem: Generic AI demos look impressive and fail in production: they hallucinate policy, skip audit trails, and never connect to the systems people actually use.
Approach: We automate specific, high-volume work with retrieval, tools, human review, and logging. If a process should not be autonomous, we keep a person in the loop.
Includes:
- Workflow mapping and automation candidates
- Document, inbox, and CRM assistants with tool access
- Human-in-the-loop review queues
- Evaluation, logging, and fallback paths
- Integration with the software we build or the stack you already run
Process: Select — We pick one expensive, repetitive workflow — not a vague “AI strategy.” Ground — We connect the sources of truth and define what the agent is allowed to do. Pilot — We run a measured pilot with quality checks before expanding. Operate — We hand over runbooks, monitoring, and an iteration cadence.
Who it is for:
- Teams drowning in tickets, onboarding, or document review
- E-commerce operators with repetitive support and catalog work
- Founders who want AI inside the product, not as a gimmick
Q: Will you use our private data in a public model?
A: Data handling is part of the plan. We design around your retention, access, and vendor constraints and will not treat sensitive business data as an afterthought.$fx$, array[$fx$ai & automation$fx$, $fx$ai$fx$, $fx$automation$fx$, $fx$agent$fx$, $fx$هوش مصنوعی$fx$, $fx$اتوماسیون$fx$, $fx$software$fx$, $fx$app$fx$, $fx$application$fx$, $fx$نرم افزار$fx$, $fx$نرم‌افزار$fx$, $fx$اپلیکیشن$fx$, $fx$اپ$fx$, $fx$برنامه$fx$, $fx$سافټویر$fx$]::text[], $fx$https://www.finutex.com/services/ai-automation$fx$, false, 0),
  ($fx$service-ecommerce$fx$, $fx$website_services$fx$, $fx$service$fx$, $fx$High-Converting E-Commerce$fx$, $fx$Storefronts, catalogs, and checkout flows built to convert — with the operations and payment setup to actually fulfill orders.
Problem: A theme on a hosted platform is not a commerce system. Slow pages, weak merchandising, and broken payment or tax setup leak revenue.
Approach: We design the store around the offer, instrument the funnel, and connect catalog, checkout, payments, and operations so launch is a business event — not a design handoff.
Includes:
- Conversion-focused storefronts and landing pages
- Catalog, inventory, and merchandising structure
- Checkout, taxes, and payment readiness
- Subscriptions, bundles, and B2B price lists where needed
- Analytics on the funnel, not vanity traffic
Process: Offer — We clarify product, positioning, and the first collection that must sell. Experience — We design IA, PDPs, and checkout around evidence, not decoration. Connect — We wire payments, tax, shipping, and operations. Optimize — We launch with measurement and a backlog of conversion work.
Who it is for:
- Brands launching into the U.S. market
- Founders replacing a brochure site with a real catalog
- Operators who need commerce plus entity and payment setup
Q: Do you only build custom storefronts?
A: We choose the platform that fits the catalog and operating model. Custom is not a goal; a store that can sell and be operated is.$fx$, array[$fx$e-commerce$fx$, $fx$website$fx$, $fx$site$fx$, $fx$web$fx$, $fx$ویبسایت$fx$, $fx$وب سایت$fx$, $fx$سایت$fx$, $fx$ویب پاڼه$fx$, $fx$software$fx$, $fx$app$fx$, $fx$application$fx$, $fx$نرم افزار$fx$, $fx$نرم‌افزار$fx$, $fx$اپلیکیشن$fx$, $fx$اپ$fx$, $fx$برنامه$fx$, $fx$سافټویر$fx$]::text[], $fx$https://www.finutex.com/services/ecommerce$fx$, false, 0),
  ($fx$service-api-cloud$fx$, $fx$software_development$fx$, $fx$service$fx$, $fx$API & Cloud Infrastructure$fx$, $fx$APIs, environments, and cloud foundations that keep products deployable, observable, and ready for partners.
Problem: Products stall when environments are fragile, secrets live in chat, and every integration is a one-off script.
Approach: We put a durable API and cloud baseline under the product: environments, identity, logging, and interfaces other systems can call.
Includes:
- API design and versioning
- Cloud environments for development, staging, and production
- Identity, secrets, and access patterns
- Observability and backup basics
- Partner and webhook integrations
Process: Inventory — We document what exists, what is at risk, and what the product must expose. Baseline — We establish environments, CI, and the first production-grade API surface. Harden — We add monitoring, backups, and access control. Extend — We open partner interfaces only after the core is stable.
Who it is for:
- Teams whose product is outgrowing a single server
- Founders who need a partner API
- Companies preparing for diligence or a larger customer
Q: Do you lock us into one cloud?
A: We recommend a default that matches your team and cost model. Lock-in is a design choice we discuss, not a surprise invoice.$fx$, array[$fx$api & cloud$fx$, $fx$software$fx$, $fx$app$fx$, $fx$application$fx$, $fx$نرم افزار$fx$, $fx$نرم‌افزار$fx$, $fx$اپلیکیشن$fx$, $fx$اپ$fx$, $fx$برنامه$fx$, $fx$سافټویر$fx$]::text[], $fx$https://www.finutex.com/services/api-cloud$fx$, false, 0),
  ($fx$service-llc-formation$fx$, $fx$services$fx$, $fx$service$fx$, $fx$U.S. LLC & Corporate Formation$fx$, $fx$End-to-end formation support for founders who need a U.S. entity that can open accounts, contract, and operate — including international founders.
Problem: Formation kits stop at a PDF. Founders still need a registered agent, EIN path, operating agreement, and a company that banks will actually review.
Approach: We project-manage formation: entity type, state strategy, filings, records, and the handoff into banking, payments, and compliance. Licensed filings are handled with the appropriate providers.
Includes:
- Entity type and state working session
- Formation filing coordination
- Registered agent and records checklist
- EIN and ownership documentation guidance
- Handoff into banking, payments, and annual compliance
Process: Advise — We collect the founder profile, ownership, and intended activity. File — We coordinate formation with licensed agents and keep a document trail. Organize — We assemble the records a bank, processor, or partner will ask for. Activate — We connect the entity to banking, payments, and your product launch.
Who it is for:
- International founders entering the U.S. market
- Startups that need an entity before they raise or sell
- E-commerce operators who cannot get paid without a company
Q: How long does LLC formation take?
A: State processing times vary. Some filings complete in a few business days; others take weeks. Banking and EIN steps often take longer than the state stamp. We give a sequenced timeline after we see your facts — not a guaranteed overnight promise.
Q: Can you help international founders?
A: Yes. Non-U.S. founders are a core audience. Requirements depend on ownership, residency, and the activity of the company. We will tell you what we can coordinate and where a licensed attorney or CPA must lead.$fx$, array[$fx$llc formation$fx$, $fx$llc$fx$, $fx$company$fx$, $fx$registration$fx$, $fx$شرکت$fx$, $fx$ثبت شرکت$fx$, $fx$امریکا$fx$, $fx$کمپنی$fx$]::text[], $fx$https://www.finutex.com/services/llc-formation$fx$, false, 0),
  ($fx$service-business-compliance$fx$, $fx$services$fx$, $fx$service$fx$, $fx$Business Compliance & Annual Filings$fx$, $fx$A practical compliance calendar: annual reports, registered agent continuity, tax registrations, and the operating hygiene partners expect.
Problem: Companies get formed and then go silent. Missed annual reports, lapsed agents, and incomplete tax registrations surface at the worst moment — a bank review, a fundraise, or a marketplace onboarding.
Approach: We set up a living compliance checklist and coordinate recurring filings with licensed providers. The goal is a company that stays in good standing, not a one-time packet.
Includes:
- Annual report and good-standing monitoring
- Registered agent continuity
- Sales tax and state registration checklists where relevant
- Beneficial ownership and record-keeping reminders
- Document vault expectations for diligence
Process: Audit — We list what exists, what is missing, and what is coming due. Calendar — We put obligations on a calendar with owners and evidence. File — We coordinate the work with the right licensed party. Review — We revisit after each operating year or material change.
Who it is for:
- Newly formed companies that do not have an internal finance team
- Founders selling across states
- Teams preparing for banking, payments, or diligence
Q: Do you provide compliance support?
A: Yes, as coordinated business support. We do not replace your attorney or tax advisor. Where a filing requires a licensed professional, we make that explicit.$fx$, array[$fx$compliance$fx$, $fx$llc$fx$, $fx$company$fx$, $fx$registration$fx$, $fx$شرکت$fx$, $fx$ثبت شرکت$fx$, $fx$امریکا$fx$, $fx$کمپنی$fx$]::text[], $fx$https://www.finutex.com/services/business-compliance$fx$, false, 0),
  ($fx$service-bank-payment-setup$fx$, $fx$services$fx$, $fx$service$fx$, $fx$U.S. Bank Account & Payment Setup$fx$, $fx$Preparation and coordination to open business banking and payment rails — so the company can receive, hold, and move money.
Problem: An LLC without banking is a folder. Processors reject incomplete files. Founders lose weeks because KYC documents were never assembled.
Approach: We prepare the application file, sequence banking and payments, and stay with you through reviews. We do not pretend we are the bank. We make you ready for the bank and the processor.
Includes:
- Document readiness for KYC / KYB reviews
- Business banking application coordination
- Payment processor and payout setup
- Checkout and invoicing connection to the product
- Contingency paths if a provider declines
Process: File — We assemble ownership, formation, and activity documents before anyone applies. Sequence — We decide banking vs. processor order based on your model. Apply — We coordinate submissions and respond to review questions. Connect — We wire payouts into the store, SaaS, or operating account.
Who it is for:
- International founders who cannot casually walk into a branch
- E-commerce and SaaS companies that need to get paid
- Teams who have been declined and need a cleaner file
Q: Can you help with payment infrastructure?
A: Yes. We help you prepare and connect banking and payment providers. Approval is always the provider’s decision. We will not promise a specific bank or processor will accept the company.$fx$, array[$fx$bank & payments$fx$, $fx$llc$fx$, $fx$company$fx$, $fx$registration$fx$, $fx$شرکت$fx$, $fx$ثبت شرکت$fx$, $fx$امریکا$fx$, $fx$کمپنی$fx$]::text[], $fx$https://www.finutex.com/services/bank-payment-setup$fx$, false, 0),
  ($fx$service-brand-ui-ux$fx$, $fx$website_services$fx$, $fx$service$fx$, $fx$Brand Identity & UI/UX Design$fx$, $fx$Identity, product UI, and conversion-focused UX so the company looks as credible as the entity and software behind it.
Problem: A serious company with a generic visual system loses trust in the first five seconds — especially when asking a founder to form an entity or pay an invoice.
Approach: We design the brand and the product interface as one system: logomark, type, color, UI components, and the flows that have to convert.
Includes:
- Brand positioning and visual identity
- UI kits and product design systems
- Website and product UX
- Conversion-focused landing and onboarding flows
- Handoff to engineering with tokens and components
Process: Position — We write who you serve and what must feel true in the interface. Identity — We design a restrained system that can live on a marble wall and a mobile screen. Product — We design the flows that create revenue or trust. Ship — We hand engineering a system, not a pile of frames.
Who it is for:
- Founders launching without an in-house design team
- Products whose UI no longer matches the business
- Companies pairing a new entity with a new public face
Q: Do you only design, or do you also build?
A: Both. Brand and UI/UX can stand alone, but most clients want the same team to implement the site or product so the system survives contact with production.$fx$, array[$fx$brand & ui/ux$fx$, $fx$website$fx$, $fx$site$fx$, $fx$web$fx$, $fx$ویبسایت$fx$, $fx$وب سایت$fx$, $fx$سایت$fx$, $fx$ویب پاڼه$fx$, $fx$software$fx$, $fx$app$fx$, $fx$application$fx$, $fx$نرم افزار$fx$, $fx$نرم‌افزار$fx$, $fx$اپلیکیشن$fx$, $fx$اپ$fx$, $fx$برنامه$fx$, $fx$سافټویر$fx$]::text[], $fx$https://www.finutex.com/services/brand-ui-ux$fx$, false, 0),
  ($fx$services-overview$fx$, $fx$services$fx$, $fx$service$fx$, $fx$Overview of FINUTEX services$fx$, $fx$Software & Technology: Custom products, automation, commerce, and infrastructure — engineered to launch and to last.
- Custom Software Development
- Web & Mobile Apps
- AI Agents & Automation
- High-Converting E-Commerce
- API & Cloud Infrastructure

Business & Compliance: U.S. entity, banking, payments, brand, and filings — so the company can operate, not just exist on paper.
- U.S. LLC & Corporate Formation
- Business Compliance & Annual Filings
- U.S. Bank Account & Payment Setup
- Brand Identity & UI/UX Design

YouTube creator services: see https://www.finutex.com/creators-hub

All services: https://www.finutex.com/services$fx$, array[$fx$services$fx$, $fx$what do you do$fx$, $fx$خدمات$fx$, $fx$خدمتونه$fx$, $fx$website$fx$, $fx$site$fx$, $fx$web$fx$, $fx$ویبسایت$fx$, $fx$وب سایت$fx$, $fx$سایت$fx$, $fx$ویب پاڼه$fx$, $fx$software$fx$, $fx$app$fx$, $fx$application$fx$, $fx$نرم افزار$fx$, $fx$نرم‌افزار$fx$, $fx$اپلیکیشن$fx$, $fx$اپ$fx$, $fx$برنامه$fx$, $fx$سافټویر$fx$]::text[], $fx$https://www.finutex.com/services$fx$, false, 5),
  ($fx$youtube-package-standard$fx$, $fx$youtube_services$fx$, $fx$pricing$fx$, $fx$YouTube Standard package — $15$fx$, $fx$Price: $15.
Research-led direction for a new or existing YouTube channel.
Includes:
- Channel topic and niche research
- Audience demand and content opportunity research
- Competitor and channel positioning review
- Audience geography and publishing-time insights
- Recommended content topics and growth strategy
- Research report delivered as PDF
Note: Research and recommendations only. Channel design and setup are not included.$fx$, array[$fx$standard$fx$, $fx$package$fx$, $fx$پکیج$fx$, $fx$بسته$fx$, $fx$youtube$fx$, $fx$channel$fx$, $fx$monetization$fx$, $fx$adsense$fx$, $fx$یوتیوب$fx$, $fx$یوټیوب$fx$, $fx$کانال$fx$, $fx$چینل$fx$, $fx$مونیتایز$fx$, $fx$درآمد$fx$, $fx$عاید$fx$, $fx$ادسنس$fx$, $fx$price$fx$, $fx$cost$fx$, $fx$fee$fx$, $fx$قیمت$fx$, $fx$نرخ$fx$, $fx$هزینه$fx$, $fx$بیه$fx$, $fx$فیس$fx$, $fx$پول$fx$, $fx$پیسې$fx$, $fx$دالر$fx$]::text[], $fx$https://www.finutex.com/creators-hub$fx$, false, 0),
  ($fx$youtube-package-pro$fx$, $fx$youtube_services$fx$, $fx$pricing$fx$, $fx$YouTube Pro package — $40$fx$, $fx$Price: $40.
Research plus the essential visual identity and channel setup.
Includes:
- Everything in Standard
- Custom channel logo (PNG)
- YouTube channel cover image (PNG)
- Channel bio and description
- Initial channel settings and profile optimization
- Practical SEO and metadata recommendations
Note: Video production and ongoing channel management are not included.$fx$, array[$fx$pro$fx$, $fx$package$fx$, $fx$پکیج$fx$, $fx$بسته$fx$, $fx$youtube$fx$, $fx$channel$fx$, $fx$monetization$fx$, $fx$adsense$fx$, $fx$یوتیوب$fx$, $fx$یوټیوب$fx$, $fx$کانال$fx$, $fx$چینل$fx$, $fx$مونیتایز$fx$, $fx$درآمد$fx$, $fx$عاید$fx$, $fx$ادسنس$fx$, $fx$price$fx$, $fx$cost$fx$, $fx$fee$fx$, $fx$قیمت$fx$, $fx$نرخ$fx$, $fx$هزینه$fx$, $fx$بیه$fx$, $fx$فیس$fx$, $fx$پول$fx$, $fx$پیسې$fx$, $fx$دالر$fx$]::text[], $fx$https://www.finutex.com/creators-hub$fx$, false, 0),
  ($fx$youtube-package-max$fx$, $fx$youtube_services$fx$, $fx$pricing$fx$, $fx$YouTube Max package — $190$fx$, $fx$Price: $190.
Complete channel preparation, brand support, and monetization guidance.
Includes:
- Everything in Standard and Pro
- Complete channel brand identity
- Trademark registration assistance and process guidance
- One-year verification-number service, subject to provider availability and platform acceptance
- YouTube Partner Program (YPP) eligibility review and application support
- AdSense for YouTube setup and connection guidance
- Support with an organic channel-growth plan
Note: YouTube approval, subscriber and watch-time outcomes, and number acceptance are not guaranteed. Official trademark fees and third-party costs are extra.$fx$, array[$fx$max$fx$, $fx$package$fx$, $fx$پکیج$fx$, $fx$بسته$fx$, $fx$youtube$fx$, $fx$channel$fx$, $fx$monetization$fx$, $fx$adsense$fx$, $fx$یوتیوب$fx$, $fx$یوټیوب$fx$, $fx$کانال$fx$, $fx$چینل$fx$, $fx$مونیتایز$fx$, $fx$درآمد$fx$, $fx$عاید$fx$, $fx$ادسنس$fx$, $fx$price$fx$, $fx$cost$fx$, $fx$fee$fx$, $fx$قیمت$fx$, $fx$نرخ$fx$, $fx$هزینه$fx$, $fx$بیه$fx$, $fx$فیس$fx$, $fx$پول$fx$, $fx$پیسې$fx$, $fx$دالر$fx$]::text[], $fx$https://www.finutex.com/creators-hub$fx$, false, 0),
  ($fx$youtube-content-rates$fx$, $fx$youtube_services$fx$, $fx$pricing$fx$, $fx$YouTube video content rates$fx$, $fx$Short-form video: $2 / video (duration: Agreed per brief)
Long-form video: $15 / video (duration: Agreed per brief)$fx$, array[$fx$video$fx$, $fx$shorts$fx$, $fx$long video$fx$, $fx$ویدیو$fx$, $fx$ویډیو$fx$, $fx$youtube$fx$, $fx$channel$fx$, $fx$monetization$fx$, $fx$adsense$fx$, $fx$یوتیوب$fx$, $fx$یوټیوب$fx$, $fx$کانال$fx$, $fx$چینل$fx$, $fx$مونیتایز$fx$, $fx$درآمد$fx$, $fx$عاید$fx$, $fx$ادسنس$fx$, $fx$price$fx$, $fx$cost$fx$, $fx$fee$fx$, $fx$قیمت$fx$, $fx$نرخ$fx$, $fx$هزینه$fx$, $fx$بیه$fx$, $fx$فیس$fx$, $fx$پول$fx$, $fx$پیسې$fx$, $fx$دالر$fx$]::text[], $fx$https://www.finutex.com/creators-hub$fx$, false, 0),
  ($fx$youtube-agreement-seo-monetization-preparation-agreement$fx$, $fx$youtube_services$fx$, $fx$policy$fx$, $fx$SEO & Monetization Preparation By FinuTex LLC$fx$, $fx$Service 01: Channel optimization, brand identity & policy compliance.
25-business-day technical channel optimization and policy-compliance setup, with a full branding package and a confidential growth strategy PDF.
Key terms:
- 25 business days
- 100% non-refundable upfront fee
- No monetization guarantee
English agreement: https://www.finutex.com/contracts/FinuTex-SEO-Monetization-Preparation-Agreement-EN.pdf
Dari agreement: https://www.finutex.com/contracts/FinuTex-SEO-Monetization-Preparation-Agreement-FA.pdf
Note: Both English and Dari versions are provided for client convenience. In case of any discrepancy in interpretation, the English version serves as the legally binding agreement.$fx$, array[$fx$agreement$fx$, $fx$contract$fx$, $fx$commission$fx$, $fx$seo$fx$, $fx$revenue$fx$, $fx$youtube$fx$, $fx$channel$fx$, $fx$monetization$fx$, $fx$adsense$fx$, $fx$یوتیوب$fx$, $fx$یوټیوب$fx$, $fx$کانال$fx$, $fx$چینل$fx$, $fx$مونیتایز$fx$, $fx$درآمد$fx$, $fx$عاید$fx$, $fx$ادسنس$fx$, $fx$policy$fx$, $fx$refund$fx$, $fx$پالیسی$fx$, $fx$بازپرداخت$fx$, $fx$قرارداد$fx$, $fx$تړون$fx$, $fx$شرایط$fx$]::text[], $fx$https://www.finutex.com/creators-hub#seo-monetization-preparation-agreement$fx$, false, 0),
  ($fx$youtube-agreement-revenue-portal-agreement$fx$, $fx$youtube_services$fx$, $fx$policy$fx$, $fx$Revenue Portal Support By FinuTex LLC$fx$, $fx$Service 03: Channel management, financial clearance & revenue disbursement.
Monthly revenue management and settlement through FinuTex LLC in corporate partnership with KAMA GROUP, with U.S. tax filing handled by FinuTex.
Key terms:
- 25% monthly commission
- Payouts on the 27th
- Zero Afghan bank fees
English agreement: https://www.finutex.com/contracts/FinuTex-Revenue-Portal-Support-Agreement-EN.pdf
Dari agreement: https://www.finutex.com/contracts/FinuTex-Revenue-Portal-Support-Agreement-FA.pdf
Note: Both English and Dari versions are provided for client convenience. In case of any discrepancy in interpretation, the English version serves as the legally binding agreement.$fx$, array[$fx$agreement$fx$, $fx$contract$fx$, $fx$commission$fx$, $fx$seo$fx$, $fx$revenue$fx$, $fx$youtube$fx$, $fx$channel$fx$, $fx$monetization$fx$, $fx$adsense$fx$, $fx$یوتیوب$fx$, $fx$یوټیوب$fx$, $fx$کانال$fx$, $fx$چینل$fx$, $fx$مونیتایز$fx$, $fx$درآمد$fx$, $fx$عاید$fx$, $fx$ادسنس$fx$, $fx$policy$fx$, $fx$refund$fx$, $fx$پالیسی$fx$, $fx$بازپرداخت$fx$, $fx$قرارداد$fx$, $fx$تړون$fx$, $fx$شرایط$fx$]::text[], $fx$https://www.finutex.com/creators-hub#revenue-portal-agreement$fx$, false, 0),
  ($fx$pricing-launch$fx$, $fx$pricing$fx$, $fx$pricing$fx$, $fx$Launch plan — $350–$800 (scope range)$fx$, $fx$Scope range: $350–$800.
Set up the company and give it a credible digital starting point.
Timeline: 7–14 business days.
Includes:
- U.S. LLC formation coordination
- EIN guidance, registered agent, and virtual address
- KYB document preparation and banking application support
- Basic identity: logo, colors, domain, and business email
- One-page professional website
Best for getting the company established and ready for its first launch.
State fees and registered agent fees are passed through at cost. These are scope ranges, not guaranteed fixed quotes; final scope and price are confirmed in writing after consultation.$fx$, array[$fx$launch$fx$, $fx$plan$fx$, $fx$package$fx$, $fx$پلان$fx$, $fx$price$fx$, $fx$cost$fx$, $fx$fee$fx$, $fx$قیمت$fx$, $fx$نرخ$fx$, $fx$هزینه$fx$, $fx$بیه$fx$, $fx$فیس$fx$, $fx$پول$fx$, $fx$پیسې$fx$, $fx$دالر$fx$, $fx$llc$fx$, $fx$company$fx$, $fx$registration$fx$, $fx$شرکت$fx$, $fx$ثبت شرکت$fx$, $fx$امریکا$fx$, $fx$کمپنی$fx$, $fx$website$fx$, $fx$site$fx$, $fx$web$fx$, $fx$ویبسایت$fx$, $fx$وب سایت$fx$, $fx$سایت$fx$, $fx$ویب پاڼه$fx$]::text[], $fx$https://www.finutex.com/pricing$fx$, false, 0),
  ($fx$pricing-build$fx$, $fx$pricing$fx$, $fx$pricing$fx$, $fx$Build plan — $1,200–$1,900 (scope range)$fx$, $fx$Scope range: $1,200–$1,900.
Build the full brand, website, payment flow, and operating foundation.
Timeline: Written scope after consultation.
Includes:
- Everything in Launch
- Full brand identity, brand guide, business card, and social templates
- Multi-page website or online store
- Payment gateway integration and payouts manager
- Social media setup plus 30 days of management
- Simple dashboard to manage business accounts in one place
The most complete starting point for a company ready to operate and sell.
State fees and registered agent fees are passed through at cost. These are scope ranges, not guaranteed fixed quotes; final scope and price are confirmed in writing after consultation.$fx$, array[$fx$build$fx$, $fx$plan$fx$, $fx$package$fx$, $fx$پلان$fx$, $fx$price$fx$, $fx$cost$fx$, $fx$fee$fx$, $fx$قیمت$fx$, $fx$نرخ$fx$, $fx$هزینه$fx$, $fx$بیه$fx$, $fx$فیس$fx$, $fx$پول$fx$, $fx$پیسې$fx$, $fx$دالر$fx$, $fx$llc$fx$, $fx$company$fx$, $fx$registration$fx$, $fx$شرکت$fx$, $fx$ثبت شرکت$fx$, $fx$امریکا$fx$, $fx$کمپنی$fx$, $fx$website$fx$, $fx$site$fx$, $fx$web$fx$, $fx$ویبسایت$fx$, $fx$وب سایت$fx$, $fx$سایت$fx$, $fx$ویب پاڼه$fx$]::text[], $fx$https://www.finutex.com/pricing$fx$, false, 0),
  ($fx$pricing-scale$fx$, $fx$pricing$fx$, $fx$pricing$fx$, $fx$Scale plan — $2,500–$3,800 (scope range)$fx$, $fx$Scope range: $2,500–$3,800.
Add custom systems, automation, and sustained growth execution.
Timeline: Scoped around the operating plan.
Includes:
- Everything in Build
- Custom platform, app, or internal system
- AI agents and workflow automation
- Monthly social media management with a 3-month minimum
- Ad campaigns on Facebook, Instagram, and YouTube
- Annual compliance calendar and periodic reports
- Dedicated project manager
For founders who need a long-term operating and growth partner.
State fees and registered agent fees are passed through at cost. These are scope ranges, not guaranteed fixed quotes; final scope and price are confirmed in writing after consultation.$fx$, array[$fx$scale$fx$, $fx$plan$fx$, $fx$package$fx$, $fx$پلان$fx$, $fx$price$fx$, $fx$cost$fx$, $fx$fee$fx$, $fx$قیمت$fx$, $fx$نرخ$fx$, $fx$هزینه$fx$, $fx$بیه$fx$, $fx$فیس$fx$, $fx$پول$fx$, $fx$پیسې$fx$, $fx$دالر$fx$, $fx$llc$fx$, $fx$company$fx$, $fx$registration$fx$, $fx$شرکت$fx$, $fx$ثبت شرکت$fx$, $fx$امریکا$fx$, $fx$کمپنی$fx$, $fx$website$fx$, $fx$site$fx$, $fx$web$fx$, $fx$ویبسایت$fx$, $fx$وب سایت$fx$, $fx$سایت$fx$, $fx$ویب پاڼه$fx$]::text[], $fx$https://www.finutex.com/pricing$fx$, false, 0),
  ($fx$pricing-general-rules$fx$, $fx$pricing$fx$, $fx$guidance$fx$, $fx$How FINUTEX quotes prices$fx$, $fx$State fees and registered agent fees are passed through at cost. These are scope ranges, not guaranteed fixed quotes; final scope and price are confirmed in writing after consultation.
Q: What does a technology project cost?
A: It depends on scope. After a consultation we issue a written plan with phases and a proposal. There is no honest single price for “an app.”
Q: Do you publish LLC package prices?
A: State fees and third-party costs vary. We quote formation work after we know the entity type, state, and whether banking and payments are in scope. Beware of advertised $0 LLCs that omit the work that actually unblocks a bank.
Pricing page: https://www.finutex.com/pricing$fx$, array[$fx$price$fx$, $fx$cost$fx$, $fx$fee$fx$, $fx$قیمت$fx$, $fx$نرخ$fx$, $fx$هزینه$fx$, $fx$بیه$fx$, $fx$فیس$fx$, $fx$پول$fx$, $fx$پیسې$fx$, $fx$دالر$fx$]::text[], $fx$https://www.finutex.com/pricing$fx$, false, 6),
  ($fx$policy-payment-refund-redo$fx$, $fx$policies$fx$, $fx$policy$fx$, $fx$Payment, refund and redo policy (project work)$fx$, $fx$Policy last updated: 23 September 2026.
Payment: FINUTEX collects 65% of the agreed project budget before work begins. That upfront payment is the amount these refund and revision rules apply to.
Refund: If the final deliverable and design match the original order or brief less than 95%, FINUTEX refunds the client’s payment (the 65% upfront amount) in full, within 3 to 7 business days.
Redo: If the final work matches the original order or brief 95% or more, and the work is correct, but the client is still not satisfied, FINUTEX will redo the work from 0 to 100% — including new changes and requests — for 60% of the initial project fee.
YouTube creator services are covered by their signed creator agreements instead of this project payment policy.
Full policy: https://www.finutex.com/policies$fx$, array[$fx$payment$fx$, $fx$upfront$fx$, $fx$65%$fx$, $fx$redo$fx$, $fx$پرداخت$fx$, $fx$پیش پرداخت$fx$, $fx$policy$fx$, $fx$refund$fx$, $fx$contract$fx$, $fx$agreement$fx$, $fx$پالیسی$fx$, $fx$بازپرداخت$fx$, $fx$قرارداد$fx$, $fx$تړون$fx$, $fx$شرایط$fx$]::text[], $fx$https://www.finutex.com/policies$fx$, false, 0),
  ($fx$policy-legal-pages$fx$, $fx$policies$fx$, $fx$link$fx$, $fx$Legal pages and official documents$fx$, $fx$Legal: https://www.finutex.com/legal
Policies: https://www.finutex.com/policies
Privacy policy: https://www.finutex.com/privacy-policy
Terms of service: https://www.finutex.com/terms-of-service
Cookie policy: https://www.finutex.com/cookie-policy$fx$, array[$fx$privacy$fx$, $fx$terms$fx$, $fx$legal$fx$, $fx$حریم خصوصی$fx$, $fx$شرایط$fx$, $fx$قانونی$fx$, $fx$policy$fx$, $fx$refund$fx$, $fx$contract$fx$, $fx$agreement$fx$, $fx$پالیسی$fx$, $fx$بازپرداخت$fx$, $fx$قرارداد$fx$, $fx$تړون$fx$]::text[], $fx$https://www.finutex.com/legal$fx$, false, 0),
  ($fx$faq-what-is-finutex$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$What does FINUTEX actually do?$fx$, $fx$We help founders build the technology and the U.S. business infrastructure to launch. That means custom software, AI automation, e-commerce, brand/UI, plus LLC formation, banking preparation, payments, and compliance coordination — under one operating plan.$fx$, array[$fx$general$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-who-you-help$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Who is FINUTEX for?$fx$, $fx$Startup founders, international founders entering the U.S., small businesses, and e-commerce operators who do not want a software vendor and a formation mill that never speak to each other.$fx$, array[$fx$general$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-offices$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Where is FINUTEX located?$fx$, $fx$FinuTex works with clients worldwide. Its physical office — the address on the official FinuTex Google Maps listing — is Kabul Business Market, 4th floor, Offices No. 406 & 407, Kote-Sangi, Kabul, Afghanistan. The U.S. LLC is registered at 2041 East St, Concord, California 94520, USA. That California address is the LLC registered and international mailing address — it is not an active office. The founder and CEO, Ferdous Mujaddedi (فردوس مجددی), can be reached on WhatsApp or phone at +1 712 828-8763, or by email at info@finutex.com.$fx$, array[$fx$general$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-youtube-google-affiliation$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Is FinuTex a YouTube or Google partner?$fx$, $fx$No. Neither FinuTex LLC nor KAMA GROUP is an official partner, subsidiary, agent or representative of YouTube or Google, and neither has any authority or permission to make platform decisions inside YouTube or Google. All algorithmic evaluations, policy changes, monetization approvals or rejections, and final platform decisions belong 100% to YouTube and Google. FinuTex works as an independent consultant and technical support partner for creators.$fx$, array[$fx$general$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-international$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Can you help international founders?$fx$, $fx$Yes. Non-U.S. founders are a primary audience. What we can coordinate depends on ownership, residency, and the company’s activity. We will tell you where a licensed attorney, CPA, or bank must lead.$fx$, array[$fx$general$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-not-a-law-firm$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Are you a law firm or a bank?$fx$, $fx$No. FINUTEX is a technology and business-services firm. We project-manage formation, banking preparation, and compliance with licensed providers where those licenses are required.$fx$, array[$fx$general$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-custom-app$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Can you build a custom application?$fx$, $fx$Yes. We engineer custom web applications, supporting APIs, and mobile clients when the product needs them. We start with the smallest useful release, not a two-year roadmap on a slide.$fx$, array[$fx$technology$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-ongoing-support$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Do you provide ongoing support?$fx$, $fx$Yes. Launch is not the end of the engagement unless you want it to be. We offer continued product, infrastructure, and compliance support on a scoped retainer or phase-by-phase plan.$fx$, array[$fx$technology$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-ai-real$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Do you ship AI that actually runs in the business?$fx$, $fx$We automate specific workflows with tools, retrieval, logging, and human review. We will not sell an unbounded “AI agent” that cannot be audited.$fx$, array[$fx$technology$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-llc-timing$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$How long does LLC formation take?$fx$, $fx$The state filing is often days to a few weeks depending on the jurisdiction and whether expedite is available. EIN, banking, and payment reviews usually take longer. We give a sequenced timeline after we see your facts.$fx$, array[$fx$llc formation$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-which-state$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Will you tell me which state to form in?$fx$, $fx$We will walk through the tradeoffs (Delaware, the state where you operate, and others) against your facts. We do not give one-size-fits-all “always Delaware” advice, and we will send you to counsel when the tax or securities picture requires it.$fx$, array[$fx$llc formation$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-payments$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Can you help with payment infrastructure?$fx$, $fx$Yes. We prepare KYB files, sequence bank and processor applications, and connect payouts to your store or product. Approval is the provider’s decision. We never guarantee a specific bank will open the account.$fx$, array[$fx$banking & payments$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-declined$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$What if a bank or processor declines us?$fx$, $fx$Declines happen. We keep a clean document trail and a fallback sequence. We will not invent a relationship with a bank we do not have.$fx$, array[$fx$banking & payments$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-compliance-support$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Do you provide compliance support?$fx$, $fx$Yes — annual reports, registered agent continuity, tax registration checklists, and record-keeping. We coordinate; licensed professionals file where the license is required.$fx$, array[$fx$compliance$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-tech-cost$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$What does a technology project cost?$fx$, $fx$It depends on scope. After a consultation we issue a written plan with phases and a proposal. There is no honest single price for “an app.”$fx$, array[$fx$pricing$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-llc-cost$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$Do you publish LLC package prices?$fx$, $fx$State fees and third-party costs vary. We quote formation work after we know the entity type, state, and whether banking and payments are in scope. Beware of advertised $0 LLCs that omit the work that actually unblocks a bank.$fx$, array[$fx$pricing$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-refund-policy$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$What if I don’t like the final work?$fx$, $fx$FINUTEX collects 65% of the project budget before work starts. If the final deliverable matches the original brief less than 95%, that upfront payment is refunded in 3 to 7 business days. If the work matches 95% or more and is correct, but you still want it rebuilt, FINUTEX redoes the work from 0 to 100% — including new requests — for 60% of the initial project fee. The full policy is on the Policies page.$fx$, array[$fx$pricing$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$faq-how-to-start$fx$, $fx$faq$fx$, $fx$faq$fx$, $fx$How do I start?$fx$, $fx$Use Get Started or Contact. Tell us what you are building, where the founders live, and whether you need software, an entity, or both. We reply with next steps or a working session.$fx$, array[$fx$general$fx$, $fx$سوال$fx$, $fx$پوښتنه$fx$]::text[], $fx$https://www.finutex.com/faq$fx$, false, 0),
  ($fx$community-telegram$fx$, $fx$customer_support$fx$, $fx$info$fx$, $fx$FinuTex Community$fx$, $fx$Knowledge. Tools. Guidance. For Everyone.
Join the free FinuTex Community — a space for sharing useful knowledge, learning digital tools, discovering AI resources, and helping solve everyday digital challenges.
No subscription. No membership fee. Just a community built around sharing knowledge and helping others.
Topics:
- Free AI tools and practical tutorials
- Software tips, tricks and useful settings
- Digital platform guides and educational resources
- Free offers, discount codes and selected airdrop updates
- General financial knowledge and practical guidance
- Community assistance and problem-solving
- Useful information and digital skills
Launched: 26 November 2026.
Telegram channel: https://t.me/finutex_academy
Community page: https://www.finutex.com/#community$fx$, array[$fx$community$fx$, $fx$telegram$fx$, $fx$training$fx$, $fx$تلگرام$fx$, $fx$ټلګرام$fx$, $fx$جامعه$fx$, $fx$آموزش$fx$, $fx$زده کړه$fx$]::text[], $fx$https://www.finutex.com/#community$fx$, false, 0),
  ($fx$how-to-get-started$fx$, $fx$customer_support$fx$, $fx$guidance$fx$, $fx$How a new client gets started$fx$, $fx$Process: Discover — Understand the idea, goals and requirements. Plan — Define the technical and business structure. Build — Design and develop the product. Launch — Deploy the product and business infrastructure. Grow — Optimize, automate and scale.
Get started form: https://www.finutex.com/get-started
Contact form: https://www.finutex.com/contact
How it works: https://www.finutex.com/how-it-works$fx$, array[$fx$start$fx$, $fx$begin$fx$, $fx$order$fx$, $fx$شروع$fx$, $fx$سفارش$fx$, $fx$پیل$fx$]::text[], $fx$https://www.finutex.com/how-it-works$fx$, false, 0),
  ($fx$website-links$fx$, $fx$customer_support$fx$, $fx$link$fx$, $fx$Main FINUTEX website pages$fx$, $fx$Home: https://www.finutex.com
Solutions / services: https://www.finutex.com/services
How it works: https://www.finutex.com/how-it-works
Work / success stories: https://www.finutex.com/success-stories
About: https://www.finutex.com/about
Pricing: https://www.finutex.com/pricing
Creators Hub (YouTube services): https://www.finutex.com/creators-hub
FAQ: https://www.finutex.com/faq
Contact: https://www.finutex.com/contact
Get started: https://www.finutex.com/get-started$fx$, array[$fx$link$fx$, $fx$page$fx$, $fx$لینک$fx$, $fx$صفحه$fx$, $fx$website$fx$, $fx$site$fx$, $fx$web$fx$, $fx$ویبسایت$fx$, $fx$وب سایت$fx$, $fx$سایت$fx$, $fx$ویب پاڼه$fx$]::text[], $fx$https://www.finutex.com$fx$, false, 0)
on conflict (slug) do nothing;

insert into schema_migrations (version) values ($fx$0001_init.sql$fx$) on conflict (version) do nothing;

commit;
-- Check: should return 49 (or more if you added entries).
select count(*) as knowledge_entries from knowledge_entries;
