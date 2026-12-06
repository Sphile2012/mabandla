# Project Roadmap

Development roadmap for the AI Job Application Platform, organized by phases.

## Phase 1: MVP Foundation (Weeks 1-4)

**Goal:** Launch a working product that helps users upload CVs, find jobs, and track applications.

### Week 1: Authentication & Profile Setup
- [x] Project initialization and setup
- [ ] User registration with email verification
- [ ] Login and password reset
- [ ] Basic profile creation
- [ ] Job preference setup form
- [ ] Profile completion indicator

**Deliverable:** Users can create accounts and set preferences

### Week 2: Document Management & CV Parsing
- [ ] File upload UI and API
- [ ] Supabase storage integration
- [ ] CV parsing with OpenAI
- [ ] Extracted data review interface
- [ ] Work experience CRUD
- [ ] Education CRUD
- [ ] Skills management

**Deliverable:** Users can upload CVs and review extracted information

### Week 3: Job Discovery & Matching
- [ ] Job listings database seeding (manual)
- [ ] Job search and filters UI
- [ ] Job detail page
- [ ] AI matching algorithm
- [ ] Match explanation display
- [ ] Save/dismiss jobs functionality
- [ ] Job listing expiry checks

**Deliverable:** Users can search for jobs and see match scores

### Week 4: Application Flow & Tracking
- [ ] Application creation wizard
- [ ] Cover letter generation
- [ ] CV tailoring suggestions
- [ ] Application review page
- [ ] Approval mechanism
- [ ] Application status tracker
- [ ] Dashboard with stats

**Deliverable:** Users can prepare, review and track applications

## Phase 2: Enhancement & Polish (Weeks 5-6)

**Goal:** Improve UX, add notifications, and refine AI features.

### Week 5: Notifications & Reminders
- [ ] Notification system architecture
- [ ] In-app notifications
- [ ] Email notifications
- [ ] Closing date reminders
- [ ] Follow-up reminders
- [ ] Notification preferences
- [ ] Interview date tracking

**Deliverable:** Users receive timely notifications and reminders

### Week 6: AI Enhancement & Interview Prep
- [ ] Improve CV extraction accuracy
- [ ] Better match explanations
- [ ] Interview preparation module
- [ ] Practice questions generator
- [ ] Company research checklist
- [ ] Application answer assistant
- [ ] Tone selection for cover letters

**Deliverable:** Enhanced AI assistance throughout the journey

## Phase 3: Job Sources & Automation (Weeks 7-8)

**Goal:** Integrate real job sources and enable semi-automated applications.

### Week 7: Job Source Integration
- [ ] Job scraping architecture
- [ ] PNet integration/scraping
- [ ] Careers24 integration/scraping
- [ ] LinkedIn job scraping (if permitted)
- [ ] RSS feed support
- [ ] Duplicate detection
- [ ] Verification signals
- [ ] Fraud detection

**Deliverable:** Platform shows real South African jobs

### Week 8: Application Submission
- [ ] Application submission API
- [ ] Integration with job boards (where available)
- [ ] Manual hand-off flow
- [ ] Submission confirmation
- [ ] Application reference tracking
- [ ] Status update mechanism
- [ ] Batch application prevention

**Deliverable:** Users can submit applications through platform

## Phase 4: Mobile & Offline (Weeks 9-10)

**Goal:** Optimize for mobile and add offline capabilities.

### Week 9: Mobile Optimization
- [ ] Responsive design improvements
- [ ] Mobile-first UI components
- [ ] Touch-friendly interactions
- [ ] Mobile navigation
- [ ] File upload on mobile
- [ ] Mobile testing
- [ ] Performance optimization

**Deliverable:** Great mobile experience

### Week 10: PWA & Offline Support
- [ ] Service worker implementation
- [ ] Offline job browsing
- [ ] Offline application drafting
- [ ] IndexedDB sync
- [ ] Background sync
- [ ] Install prompts
- [ ] Offline indicator

**Deliverable:** App works offline as PWA

## Phase 5: Skills & Growth (Weeks 11-12)

**Goal:** Help users develop skills and understand the market.

### Week 11: Skills Development
- [ ] Skills gap analysis
- [ ] Learning resource suggestions
- [ ] Skill trending analysis
- [ ] Portfolio project ideas
- [ ] Certification recommendations
- [ ] Progress tracking
- [ ] Skills achievement badges

**Deliverable:** Users can identify and develop missing skills

### Week 12: Analytics & Insights
- [ ] Application success metrics
- [ ] Job market insights
- [ ] Salary benchmarking
- [ ] Industry trends
- [ ] Personal analytics dashboard
- [ ] Export reports
- [ ] Improvement suggestions

**Deliverable:** Users understand their job search performance

## Phase 6: Premium Features (Weeks 13-14)

**Goal:** Implement monetization and premium features.

### Week 13: Account Tiers
- [ ] Free tier limitations
- [ ] Premium tier features
- [x] PayFast R29/month checkout and 3-day trial (sandbox-configurable; live validation pending)
- [ ] Subscription management
- [ ] Billing portal
- [x] Gate application preparation and approval on an active trial/subscription

**Deliverable:** Monetization ready

### Week 14: Premium AI Features
- [ ] Advanced CV optimization
- [ ] Unlimited AI generations
- [ ] Priority matching
- [ ] Detailed analytics
- [ ] Priority support
- [ ] Resume builder
- [ ] Multiple CV versions

**Deliverable:** Compelling premium offering

## Phase 7: Employer Portal (Weeks 15-18)

**Goal:** Allow employers to post jobs and receive applications.

### Week 15-16: Employer Accounts
- [ ] Employer registration
- [ ] Company profile
- [ ] Job posting interface
- [ ] Applicant management
- [ ] Application review tools
- [ ] Candidate shortlisting
- [ ] Communication tools

**Deliverable:** Employers can post verified jobs

### Week 17-18: Matching & Recommendations
- [ ] Employer-side matching
- [ ] Candidate recommendations
- [ ] Active candidate search
- [ ] Saved candidates
- [ ] Job posting analytics
- [ ] Application tracking
- [ ] Interview scheduling

**Deliverable:** Two-sided marketplace operational

## Phase 8: Scale & Optimize (Weeks 19-20)

**Goal:** Prepare for growth and optimize performance.

### Week 19: Performance & Scale
- [ ] Database query optimization
- [ ] Caching layer (Redis)
- [ ] CDN setup
- [ ] Image optimization
- [ ] Lazy loading
- [ ] Code splitting
- [ ] Load testing
- [ ] Monitoring setup

**Deliverable:** Platform handles 10,000+ users

### Week 20: Security & Compliance
- [ ] Security audit
- [ ] POPIA compliance review
- [ ] Penetration testing
- [ ] Data encryption audit
- [ ] Privacy policy update
- [ ] Terms of service
- [ ] Cookie consent
- [ ] GDPR readiness (for expansion)

**Deliverable:** Production-ready security

## Future Enhancements (Post-MVP)

### Advanced Features
- AI resume builder from scratch
- Video interview practice
- Skill assessments
- Reference checking
- Background verification
- Salary negotiation coach
- Career path planning
- Networking features

### Integrations
- Google Calendar integration
- LinkedIn profile import
- GitHub portfolio integration
- Certifications verification (via providers)
- ATS compatibility checker
- WhatsApp notifications
- SMS alerts

### Market Expansion
- Expand to other African countries
- Multi-language support (Afrikaans, Zulu, Xhosa)
- Currency localization
- Region-specific job sources
- Local compliance (per country)

### AI Enhancements
- Video CV analysis
- Soft skills assessment
- Cultural fit prediction
- Interview performance analysis
- Salary prediction model
- Career trajectory forecasting
- Personalized job alerts (ML-based)

## Success Metrics by Phase

### Phase 1 (MVP)
- 100 beta users
- 50 CVs uploaded
- 200 job matches generated
- 50 applications tracked
- < 2s page load time

### Phase 2-3 (Enhancement)
- 500 active users
- 1,000 real job listings
- 500 applications submitted
- 70% match accuracy (user-rated)
- 50% week-over-week growth

### Phase 4-5 (Growth)
- 2,000 active users
- 80% mobile usage
- 5,000 job listings
- 2,000 applications/month
- 60% user retention

### Phase 6-7 (Monetization)
- 5,000 active users
- 500 premium subscribers (10% conversion)
- 50 employer accounts
- R50,000 monthly revenue
- Profitable unit economics

### Phase 8 (Scale)
- 10,000+ active users
- 100+ employer accounts
- 10,000+ job listings
- R150,000+ monthly revenue
- 75% user satisfaction
- < 1% error rate

## Risk Mitigation

### Technical Risks
- **OpenAI API costs:** Implement caching, use cheaper models for non-critical features
- **Supabase limits:** Monitor usage, plan for migration if needed
- **Job scraping legal issues:** Use only permitted sources, seek partnerships

### Business Risks
- **Low adoption:** Focus on user feedback, iterate quickly
- **Competition:** Differentiate with AI quality and user experience
- **Fraud:** Implement verification, reporting, and moderation

### Compliance Risks
- **POPIA violations:** Regular audits, legal review
- **Data breaches:** Security-first development, regular testing
- **Employment law:** Legal consultation for South African market

## Iteration Strategy

### Weekly Cycle
1. **Monday:** Sprint planning, prioritize features
2. **Tue-Thu:** Development and testing
3. **Friday:** Demo, deploy to staging, user testing
4. **Weekend:** Monitor, gather feedback

### Monthly Review
- Analyze user metrics
- Review revenue and costs
- Adjust roadmap priorities
- Plan next phase

### Quarterly Goals
- Major feature releases
- Performance improvements
- Market expansion planning
- Team growth

## Notes

- Roadmap is flexible based on user feedback
- Technical debt addressed in each phase
- Security and performance are continuous priorities
- User research informs all decisions
- MVP launch target: End of Phase 1 (Week 4)
- Revenue target: Phase 6 (Week 14)
- Scale target: Phase 8 (Week 20)

---

**Last Updated:** November 2026  
**Status:** Foundation phase complete, entering Week 1 development
