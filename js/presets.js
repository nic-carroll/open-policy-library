/* Open Policy Library: Built in Institution Presets
   Includes K12 School District (Oakhaven County School District),
   Higher Education (Crestview State University), and Blank Starter. */

window.POLICY_PRESETS = (function () {
  function buildK12Preset() {
    var oakhavenSvg = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1B4D7E"/><stop offset="100%" stop-color="#0B2239"/></linearGradient></defs>' +
      '<path d="M32 4 L56 12 V31 C56 46 45 55 32 60 C19 55 8 46 8 31 V12 Z" fill="url(#g)" stroke="#E0A938" stroke-width="2.5"/>' +
      '<path d="M32 14 C36 20 42 22 42 28 C42 32 39 34 39 36 C42 38 41 44 35 44 L34 50 H30 L29 44 C23 44 22 38 25 36 C25 34 22 32 22 28 C22 22 28 20 32 14 Z" fill="#F2C14E"/>' +
      '<path d="M32 18 V44" stroke="#0B2239" stroke-width="1.8" stroke-linecap="round"/>' +
      '</svg>'
    );
    return {
      schemaVersion: 1,
      presetId: 'k12',
      institution: {
        name: 'Oakhaven County School District',
        shortName: 'OCSD',
        type: 'K12 School District',
        accentColor: '#1B4D7E',
        governingBody: 'Board of Education',
        authorityName: 'State Board of Education & DOE Rules',
        authorityShort: 'State DOE',
        defaultCycleMonths: 24,
        publicPortalUrl: 'https://policies.oakhaven.k12.example',
        branding: {
          logoUrl: oakhavenSvg,
          logoLinkUrl: 'https://policies.oakhaven.k12.example',
          headerStyle: 'banner',
          bannerCentered: false,
          mastBg: '#0B2239',
          brandAccent: '#E0A938',
          headerBg: '#0B2239',
          headerFg: '#FFFFFF',
          uiFont: 'Inter',
          docFont: 'Nunito Sans',
          footerText: 'Oakhaven County School District Board Policy Manual',
          accessibilityUrl: '',
          contactText: 'Questions regarding Oakhaven County School District policies may be directed to the Office of the Superintendent.'
        },
        areas: [
          'Governance',
          'Administration',
          'Finance',
          'Personnel',
          'Instruction',
          'Students',
          'Technology & Cybersecurity',
          'Facilities & Safety'
        ],
        signoffs: [
          { key: 'owner', label: 'Policy owner reviewed' },
          { key: 'legal', label: 'Board attorney reviewed' },
          { key: 'first_reading', label: 'Board First Reading completed' },
          { key: 'adopted', label: 'Board of Education adopted' }
        ],
        changeCategories: [
          'Dates and citations',
          'General language',
          'State DOE alignment',
          'Plain language and cleanup'
        ]
      },
      authorities: [
        {
          id: 'sboe-it-101',
          source: 'State DOE IT & Privacy Rule 160-4-8',
          code: 'SBOE-IT-101',
          title: 'Student Data Privacy and Cybersecurity',
          updated: '2026-07-01',
          url: 'https://doe.state.example/rules/160-4-8',
          sections: [
            {
              heading: '1. Annual Cybersecurity Awareness Training',
              text: 'Every local school district shall require all full time and part time employees with network access to complete cybersecurity awareness training at least once every 12 months. Training records must be retained for 3 years for state audit review.'
            },
            {
              heading: '2. Multi Factor Authentication',
              text: 'All district staff accounts accessing student information systems, financial systems, or email must use phishing resistant or app based multi factor authentication.'
            },
            {
              heading: '3. Data Breach Notification',
              text: 'Upon confirming unauthorized disclosure of student personally identifiable information, the Superintendent or designee shall notify the State Department of Education within 72 hours and affected families within 10 business days.'
            }
          ]
        },
        {
          id: 'sboe-fin-310',
          source: 'State Board Financial Management Manual',
          code: 'SBOE-FIN-310',
          title: 'District Procurement and Competitive Bidding',
          updated: '2026-01-15',
          url: 'https://doe.state.example/rules/fin-310',
          sections: [
            {
              heading: '1. Competitive Sealed Bids',
              text: 'Purchases of goods or services exceeding $50,000 in a single fiscal year must undergo a formal competitive sealed bid or request for proposals process approved by the Board of Education.'
            },
            {
              heading: '2. Segregation of Duties',
              text: 'At no time may the individual requesting a purchase also approve the final payment disbursement. All disbursements over $10,000 require dual electronic approval.'
            }
          ]
        },
        {
          id: 'sboe-hr-204',
          source: 'State Board Personnel Rule 160-5-1',
          code: 'SBOE-HR-204',
          title: 'Background Checks and Educator Ethics',
          updated: '2025-09-01',
          url: 'https://doe.state.example/rules/hr-204',
          sections: [
            {
              heading: '1. Fingerprint Background Checks',
              text: 'Every newly hired school district employee and regular unsupervised volunteer must complete a fingerprint based criminal background check prior to the first day of student contact and renew clearance every 5 years.'
            },
            {
              heading: '2. Code of Ethics Reporting',
              text: 'Superintendents shall report confirmed violations of the State Code of Ethics for Educators to the Professional Standards Commission within 15 business days.'
            }
          ]
        },
        {
          id: 'sboe-stu-405',
          source: 'State Student Records & FERPA Guidance',
          code: 'SBOE-STU-405',
          title: 'Student Education Records and Directory Information',
          updated: '2026-03-10',
          url: 'https://doe.state.example/rules/stu-405',
          sections: [
            {
              heading: '1. Annual FERPA Notice',
              text: 'Each school district must distribute an annual notification of parent and eligible student rights under FERPA within the first 30 calendar days of each school year.'
            },
            {
              heading: '2. Record Access Timeline',
              text: 'Schools shall fulfill a parent request to inspect and review education records within 45 calendar days of receiving the written request.'
            }
          ]
        }
      ],
      policies: [
        {
          id: 'pol-k12-ifbg',
          number: 'IFBG',
          title: 'Technology Acceptable Use and Cybersecurity',
          area: 'Technology & Cybersecurity',
          owner: 'Director of Technology',
          status: 'Published',
          stage: 'review',
          issued: '2019-08-12',
          revised: '2023-05-15',
          reviewed: '2024-02-10',
          cycleMonths: 24,
          authorityRefs: ['SBOE-IT-101'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Purpose',
              text: 'Oakhaven County School District provides network, device, and cloud services to support instruction across Oakhaven High, Cedar Fork Middle, and Willow Bend Elementary. This policy establishes security controls and responsible use expectations for staff and students.'
            },
            {
              id: 'p2',
              heading: 'Cybersecurity Training',
              text: 'Every local school district shall require all full time employees with network access to complete cybersecurity awareness training at least once every 24 months. Training records must be retained for 2 years for district review.'
            },
            {
              id: 'p3',
              heading: 'Access Control and Authentication',
              text: 'District staff accounts accessing student information systems or financial systems may use multi factor authentication when enabled by the Technology Department.'
            },
            {
              id: 'p4',
              heading: 'Incident and Breach Notification',
              text: 'Upon confirming unauthorized disclosure of student personally identifiable information, the Superintendent or designee shall notify the State Department of Education within 72 hours and affected families within 10 business days.'
            }
          ],
          versions: [
            { label: 'v2.0 (2023 Revision)', date: '2023-05-15', kind: 'Published', note: 'Added cloud storage and Chromebook guidelines.' },
            { label: 'v1.0 (Original)', date: '2019-08-12', kind: 'Published', note: 'Initial board adoption.' }
          ]
        },
        {
          id: 'pol-k12-djc',
          number: 'DJC',
          title: 'Purchasing and Competitive Bidding',
          area: 'Finance',
          owner: 'Chief Financial Officer',
          status: 'Published',
          stage: 'published',
          issued: '2018-06-01',
          revised: '2024-09-12',
          reviewed: '2025-04-01',
          cycleMonths: 24,
          authorityRefs: ['SBOE-FIN-310'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Competitive Thresholds',
              text: 'Purchases of goods or services exceeding $25,000 in a single fiscal year must undergo a formal competitive sealed bid or request for proposals process approved by the Board of Education.'
            },
            {
              id: 'p2',
              heading: 'Internal Controls',
              text: 'At no time may the individual requesting a purchase also approve the final payment disbursement. All disbursements over $10,000 require dual electronic approval.'
            },
            {
              id: 'p3',
              heading: 'Emergency Procurement',
              text: 'When an immediate safety or facility emergency prevents standard bidding, the Superintendent may authorize emergency expenditures up to $75,000 and report the transaction at the next Board meeting.'
            }
          ],
          versions: [
            { label: 'v3.0 (2024 Update)', date: '2024-09-12', kind: 'Published', note: 'Updated dual approval workflow for electronic AP.' }
          ]
        },
        {
          id: 'pol-k12-jr',
          number: 'JR',
          title: 'Student Education Records and FERPA',
          area: 'Students',
          owner: 'Director of Student Services',
          status: 'Published',
          stage: 'published',
          issued: '2020-07-20',
          revised: '2025-08-05',
          reviewed: '2026-01-18',
          cycleMonths: 24,
          authorityRefs: ['SBOE-STU-405'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Annual Notification',
              text: 'Each school district must distribute an annual notification of parent and eligible student rights under FERPA within the first 30 calendar days of each school year.'
            },
            {
              id: 'p2',
              heading: 'Inspection and Review',
              text: 'Schools shall fulfill a parent request to inspect and review education records within 45 calendar days of receiving the written request.'
            }
          ],
          versions: [
            { label: 'v2.1 (2025 Review)', date: '2025-08-05', kind: 'Published', note: 'Confirmed alignment with state FERPA guidance.' }
          ]
        },
        {
          id: 'pol-k12-gbu',
          number: 'GBU',
          title: 'Employee Background Checks and Professional Ethics',
          area: 'Personnel',
          owner: 'Director of Human Resources',
          status: 'Published',
          stage: 'final',
          issued: '2017-04-10',
          revised: '2022-11-08',
          reviewed: '2023-11-01',
          cycleMonths: 24,
          authorityRefs: ['SBOE-HR-204'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Pre Employment Clearance',
              text: 'Every newly hired school district employee and regular unsupervised volunteer must complete a fingerprint based criminal background check prior to the first day of student contact and renew clearance every 5 years.'
            },
            {
              id: 'p2',
              heading: 'Ethics Reporting',
              text: 'Superintendents shall report confirmed violations of the State Code of Ethics for Educators to the Professional Standards Commission within 30 business days.'
            }
          ],
          versions: [
            { label: 'v2.0 (2022 Revision)', date: '2022-11-08', kind: 'Published', note: 'Added volunteer clearance section.' }
          ]
        },
        {
          id: 'pol-k12-ifaa',
          number: 'IFAA',
          title: 'Instructional Materials Selection and Review',
          area: 'Instruction',
          owner: 'Chief Academic Officer',
          status: 'Published',
          stage: 'published',
          issued: '2021-03-14',
          revised: '2025-02-11',
          reviewed: '2025-02-11',
          cycleMonths: 24,
          authorityRefs: [],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Adoption Committee',
              text: 'Core instructional resources and digital platforms shall be evaluated by a committee of teachers, media specialists, instructional coaches, and parents prior to Board recommendation.'
            },
            {
              id: 'p2',
              heading: 'Public Review Window',
              text: 'Recommended textbooks and core digital curriculum must be made available for community inspection for at least 30 calendar days before formal Board vote.'
            }
          ],
          versions: [
            { label: 'v1.2 (2025 Update)', date: '2025-02-11', kind: 'Published', note: 'Added digital curriculum vetting rubric.' }
          ]
        },
        {
          id: 'pol-k12-ebba',
          number: 'EBBA',
          title: 'Campus Safety Drills and Emergency Operations',
          area: 'Facilities & Safety',
          owner: 'Director of School Safety',
          status: 'Published',
          stage: 'published',
          issued: '2020-01-14',
          revised: '2025-06-18',
          reviewed: '2026-06-10',
          cycleMonths: 12,
          authorityRefs: [],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Annual Plan Review',
              text: 'Each school principal at Oakhaven High, Cedar Fork Middle, and Willow Bend Elementary shall update the site Emergency Operations Plan annually in coordination with local law enforcement and emergency management.'
            },
            {
              id: 'p2',
              heading: 'Required Drills',
              text: 'Schools shall conduct monthly fire drills, two severe weather drills per year, and at least one intruder alert drill each semester, logging completion in the district safety portal.'
            }
          ],
          versions: [
            { label: 'v3.0 (2025 Annual)', date: '2025-06-18', kind: 'Published', note: 'Updated reunification site procedures.' }
          ]
        },
        {
          id: 'pol-k12-bbba',
          number: 'BBBA',
          title: 'Board Governance and Policy Adoption Process',
          area: 'Governance',
          owner: 'Superintendent',
          status: 'Published',
          stage: 'published',
          issued: '2016-09-01',
          revised: '2024-01-22',
          reviewed: '2025-01-20',
          cycleMonths: 24,
          authorityRefs: [],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Two Reading Requirement',
              text: 'Proposed new policies and substantive revisions require a First Reading at a regular public Board meeting followed by a minimum 14 day public comment window prior to Second Reading and adoption.'
            },
            {
              id: 'p2',
              heading: 'Routine Legal Updates',
              text: 'Technical updates required solely to reflect updated statutory citations or agency names may be placed on the consent agenda after Board attorney review.'
            }
          ],
          versions: [
            { label: 'v2.0 (2024)', date: '2024-01-22', kind: 'Published', note: 'Clarified consent agenda technical updates.' }
          ]
        },
        {
          id: 'pol-k12-jcd',
          number: 'JCD',
          title: 'Student Code of Conduct and Progressive Discipline',
          area: 'Students',
          owner: 'Director of Student Services',
          status: 'Published',
          stage: 'published',
          issued: '2019-05-10',
          revised: '2026-05-12',
          reviewed: '2026-05-12',
          cycleMonths: 12,
          authorityRefs: [],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Age Appropriate Interventions',
              text: 'Administrators shall apply progressive, age appropriate interventions and restorative practices prior to out of school suspension whenever student safety permits.'
            },
            {
              id: 'p2',
              heading: 'Annual Handbook Distribution',
              text: 'The Student Code of Conduct is reviewed annually each spring and distributed electronically and in print to all families prior to the first week of school.'
            }
          ],
          versions: [
            { label: 'v5.0 (2026-2027)', date: '2026-05-12', kind: 'Published', note: 'Added personal electronic device guidelines.' }
          ]
        },
        {
          id: 'pol-k12-ikb',
          number: 'IKB',
          title: 'Artificial Intelligence in Teaching and Learning',
          area: 'Technology & Cybersecurity',
          owner: 'Director of Technology',
          status: 'Published',
          stage: 'published',
          issued: '2025-08-19',
          revised: '2026-08-10',
          reviewed: '2026-08-10',
          cycleMonths: 12,
          authorityRefs: ['SBOE-IT-101'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Approved AI Tools',
              text: 'Staff and students may only use district vetted generative AI platforms that sign a Student Data Privacy Agreement prohibiting model training on student work or personally identifiable information.'
            },
            {
              id: 'p2',
              heading: 'Academic Transparency',
              text: 'Teachers shall clearly communicate when generative AI assistance is permitted for brainstorming, feedback, or drafting, and students must cite AI assistance according to classroom rubrics.'
            }
          ],
          versions: [
            { label: 'v1.1 (2026 Update)', date: '2026-08-10', kind: 'Published', note: 'Added K12 Gemini Workspace guidance.' }
          ]
        },
        {
          id: 'pol-k12-ega',
          number: 'EGA',
          title: 'Legacy Fax and Paper Transmittal Procedures',
          area: 'Administration',
          owner: 'Director of Operations',
          status: 'Withdrawn',
          stage: 'retired',
          issued: '2011-04-05',
          revised: '2015-03-01',
          reviewed: '2024-06-01',
          cycleMonths: 24,
          authorityRefs: [],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Withdrawn Notice',
              text: 'This policy was retired in 2024 and superseded by Policy IFBG Technology Acceptable Use and Cybersecurity and Policy JR Student Education Records.'
            }
          ],
          versions: [
            { label: 'v1.0 (Retired 2024)', date: '2024-06-01', kind: 'Retired', note: 'Consolidated into IFBG.' }
          ]
        }
      ],
      revisions: [
        {
          id: 'rev-k12-1',
          policyId: 'pol-k12-ifbg',
          title: '2026 Cybersecurity & MFA Alignment Update',
          status: 'In Review',
          requestedBy: 'Superintendent',
          due: '2027-01-15',
          updated: '2026-12-04T15:20:00Z',
          trackChanges: true,
          reviewers: ['Director of Technology', 'Board Attorney', 'Oakhaven High Principal'],
          signoffs: {
            owner: { by: 'Director of Technology', date: '2026-12-03', note: 'Drafted MFA and annual training alignment.' }
          },
          paragraphs: [
            {
              id: 'p1',
              heading: 'Purpose',
              baseText: 'Oakhaven County School District provides network, device, and cloud services to support instruction across Oakhaven High, Cedar Fork Middle, and Willow Bend Elementary. This policy establishes security controls and responsible use expectations for staff and students.',
              text: 'Oakhaven County School District provides network, device, and cloud services to support instruction across Oakhaven High, Cedar Fork Middle, and Willow Bend Elementary. This policy establishes security controls and responsible use expectations for staff and students.'
            },
            {
              id: 'p2',
              heading: 'Cybersecurity Training',
              baseText: 'Every local school district shall require all full time employees with network access to complete cybersecurity awareness training at least once every 24 months. Training records must be retained for 2 years for district review.',
              text: 'Oakhaven County School District shall require all full time and part time employees with network access to complete cybersecurity awareness training at least once every 12 months. Training records must be retained for 3 years for state audit review.'
            },
            {
              id: 'p3',
              heading: 'Access Control and Authentication',
              baseText: 'District staff accounts accessing student information systems or financial systems may use multi factor authentication when enabled by the Technology Department.',
              text: 'All district staff accounts accessing student information systems, financial systems, or email must use phishing resistant or app based multi factor authentication.'
            },
            {
              id: 'p4',
              heading: 'Incident and Breach Notification',
              baseText: 'Upon confirming unauthorized disclosure of student personally identifiable information, the Superintendent or designee shall notify the State Department of Education within 72 hours and affected families within 10 business days.',
              text: 'Upon confirming unauthorized disclosure of student personally identifiable information, the Superintendent or designee shall notify the State Department of Education within 72 hours and affected families within 10 business days.'
            }
          ],
          changes: [
            {
              id: 'chg-k12-1',
              paraId: 'p2',
              category: 'State DOE alignment',
              author: 'Director of Technology',
              at: '2026-12-03T14:00:00Z',
              oldText: 'Every local school district shall require all full time employees with network access to complete cybersecurity awareness training at least once every 24 months. Training records must be retained for 2 years for district review.',
              newText: 'Oakhaven County School District shall require all full time and part time employees with network access to complete cybersecurity awareness training at least once every 12 months. Training records must be retained for 3 years for state audit review.',
              rationale: 'Aligns training frequency (12 months) and retention (3 years) with SBOE-IT-101.',
              decision: 'pending',
              decidedBy: '',
              decidedAt: ''
            },
            {
              id: 'chg-k12-2',
              paraId: 'p3',
              category: 'State DOE alignment',
              author: 'Director of Technology',
              at: '2026-12-03T14:15:00Z',
              oldText: 'District staff accounts accessing student information systems or financial systems may use multi factor authentication when enabled by the Technology Department.',
              newText: 'All district staff accounts accessing student information systems, financial systems, or email must use phishing resistant or app based multi factor authentication.',
              rationale: 'Changes optional "may" to mandatory "must" to resolve SBOE-IT-101 conflict.',
              decision: 'pending',
              decidedBy: '',
              decidedAt: ''
            }
          ],
          comments: [
            {
              id: 'cmt-k12-1',
              paraId: 'p3',
              author: 'Oakhaven High Principal',
              at: '2026-12-04T10:15:00Z',
              text: 'Do substitute teachers with temporary email accounts also need MFA enrolled on day one?',
              status: 'open',
              reply: 'Yes, we will provide hardware security keys or authenticator setup during substitute onboarding.',
              replyBy: 'Director of Technology'
            }
          ]
        },
        {
          id: 'rev-k12-2',
          policyId: 'pol-k12-gbu',
          title: 'Ethics Reporting Timeline Alignment',
          status: 'Final Review',
          requestedBy: 'Director of Human Resources',
          due: '2026-12-20',
          updated: '2026-12-05T11:00:00Z',
          trackChanges: true,
          reviewers: ['Director of Human Resources', 'Board Attorney'],
          signoffs: {
            owner: { by: 'Director of Human Resources', date: '2026-12-02', note: 'Verified with HR cabinet.' },
            legal: { by: 'Board Attorney', date: '2026-12-05', note: 'Matches State Board Rule 160-5-1.' }
          },
          paragraphs: [
            {
              id: 'p1',
              heading: 'Pre Employment Clearance',
              baseText: 'Every newly hired school district employee and regular unsupervised volunteer must complete a fingerprint based criminal background check prior to the first day of student contact and renew clearance every 5 years.',
              text: 'Every newly hired school district employee and regular unsupervised volunteer must complete a fingerprint based criminal background check prior to the first day of student contact and renew clearance every 5 years.'
            },
            {
              id: 'p2',
              heading: 'Ethics Reporting',
              baseText: 'Superintendents shall report confirmed violations of the State Code of Ethics for Educators to the Professional Standards Commission within 30 business days.',
              text: 'Superintendents shall report confirmed violations of the State Code of Ethics for Educators to the Professional Standards Commission within 15 business days.'
            }
          ],
          changes: [
            {
              id: 'chg-k12-3',
              paraId: 'p2',
              category: 'State DOE alignment',
              author: 'Director of Human Resources',
              at: '2026-12-02T09:30:00Z',
              oldText: 'Superintendents shall report confirmed violations of the State Code of Ethics for Educators to the Professional Standards Commission within 30 business days.',
              newText: 'Superintendents shall report confirmed violations of the State Code of Ethics for Educators to the Professional Standards Commission within 15 business days.',
              rationale: 'Resolves conflict with SBOE-HR-204 (15 business days instead of 30).',
              decision: 'accepted',
              decidedBy: 'Board Attorney',
              decidedAt: '2026-12-05T11:00:00Z'
            }
          ],
          comments: []
        }
      ],
      reviews: [
        {
          id: 'rc-k12-2026',
          name: '2026 Annual Board Policy Compliance Review',
          type: 'Compliance Review',
          requestedBy: 'Superintendent',
          due: '2027-02-15',
          status: 'Active',
          items: [
            { policyId: 'pol-k12-ifbg', reviewer: 'Director of Technology', status: 'Changes Drafted', notes: 'Updating MFA and training cycle to match SBOE-IT-101.' },
            { policyId: 'pol-k12-gbu', reviewer: 'Director of Human Resources', status: 'Changes Drafted', notes: 'Ready for Board First Reading.' },
            { policyId: 'pol-k12-jr', reviewer: 'Director of Student Services', status: 'No Changes Needed', notes: 'Already aligned with State FERPA guidance.' },
            { policyId: 'pol-k12-djc', reviewer: 'Chief Financial Officer', status: 'In Review', notes: 'Checking whether district $25,000 threshold should stay stricter than state $50,000 limit.' }
          ]
        }
      ],
      topicMatrix: [
        {
          id: 'tm-k12-1',
          topic: 'Cybersecurity Training & MFA',
          authoritySummary: 'SBOE-IT-101: Annual training (12 months), 3 year logs, mandatory MFA for SIS/finance/email.',
          policyId: 'pol-k12-ifbg',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'Yes',
          assignedTo: 'Director of Technology',
          due: '2027-01-15',
          status: 'In Progress'
        },
        {
          id: 'tm-k12-2',
          topic: 'Student Data & FERPA',
          authoritySummary: 'SBOE-STU-405: 30 day annual notice and 45 day record inspection timeline.',
          policyId: 'pol-k12-jr',
          redundant: 'Candidate',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'No',
          assignedTo: 'Director of Student Services',
          due: '2027-03-01',
          status: 'Complete'
        },
        {
          id: 'tm-k12-3',
          topic: 'Procurement & Bidding Thresholds',
          authoritySummary: 'SBOE-FIN-310: Sealed bids above $50,000; dual approval above $10,000.',
          policyId: 'pol-k12-djc',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'Review',
          assignedTo: 'Chief Financial Officer',
          due: '2027-02-01',
          status: 'In Progress'
        },
        {
          id: 'tm-k12-4',
          topic: 'Background Checks & Ethics Reporting',
          authoritySummary: 'SBOE-HR-204: 5 year fingerprint renewal; 15 business day ethics reporting.',
          policyId: 'pol-k12-gbu',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'Yes',
          assignedTo: 'Director of Human Resources',
          due: '2026-12-20',
          status: 'Ready for Board'
        }
      ],
      changeLog: [
        {
          id: 'cl-k12-1',
          date: '2026-08-10',
          source: 'Oakhaven Policy Library',
          docId: 'pol-k12-ikb',
          title: 'IKB: Artificial Intelligence in Teaching and Learning',
          kind: 'Updated',
          oldText: 'Staff may evaluate generative AI tools after submitting a software request.',
          newText: 'Staff and students may only use district vetted generative AI platforms that sign a Student Data Privacy Agreement prohibiting model training on student work or personally identifiable information.'
        },
        {
          id: 'cl-k12-2',
          date: '2026-07-01',
          source: 'State DOE Rules',
          docId: 'sboe-it-101',
          title: 'SBOE-IT-101: Student Data Privacy and Cybersecurity',
          kind: 'Authority Changed',
          oldText: 'Every local school district shall require employees to complete cybersecurity awareness training every 24 months.',
          newText: 'Every local school district shall require all full time and part time employees with network access to complete cybersecurity awareness training at least once every 12 months.'
        }
      ],
      users: [
        { id: 'u-admin', name: 'Dr. Jordan Ellis', title: 'Superintendent', role: 'Super Administrator', canEdit: true, granted: '2026-01-05' },
        { id: 'u-tech', name: 'Morgan Brooks', title: 'Director of Technology', role: 'Policy Owner', canEdit: true, granted: '2026-01-05' },
        { id: 'u-legal', name: 'Taylor Grant', title: 'Board Attorney', role: 'Reviewer', canEdit: true, granted: '2026-01-12' },
        { id: 'u-viewer', name: 'Casey Nguyen', title: 'Media Specialist', role: 'Viewer', canEdit: false, granted: '2026-02-01' }
      ],
      activeUserId: 'u-admin',
      activity: [
        { id: 'act-1', at: '2026-12-05T11:00:00Z', by: 'Board Attorney', kind: 'Sign-off', text: 'Completed Legal Review sign-off on GBU Ethics Reporting Timeline Alignment.' },
        { id: 'act-2', at: '2026-12-04T10:15:00Z', by: 'Oakhaven High Principal', kind: 'Comment', text: 'Commented on IFBG paragraph 3 regarding substitute teacher MFA onboarding.' },
        { id: 'act-3', at: '2026-12-03T14:15:00Z', by: 'Director of Technology', kind: 'Revision', text: 'Proposed 2 State DOE alignment edits on IFBG Technology Acceptable Use and Cybersecurity.' }
      ]
    };
  }

  function buildHigherEdPreset() {
    return {
      schemaVersion: 1,
      presetId: 'higher_ed',
      institution: {
        name: 'Crestview State University',
        shortName: 'CSU',
        type: 'Higher Education Institution',
        accentColor: '#1B4F72',
        governingBody: "President's Cabinet",
        authorityName: 'State University System & Accreditation Manuals',
        authorityShort: 'System Office',
        defaultCycleMonths: 24,
        publicPortalUrl: 'https://policies.crestview.edu.example',
        areas: [
          'Academic Affairs',
          'Business & Finance',
          'Human Resources',
          'Information Technology',
          'Student Affairs',
          'Research & Compliance',
          'Legal & Governance'
        ],
        signoffs: [
          { key: 'owner', label: 'Policy owner approved' },
          { key: 'legal', label: 'Legal Affairs reviewed' },
          { key: 'cabinet', label: "President's Cabinet reviewed" },
          { key: 'president', label: 'President approved' }
        ],
        changeCategories: [
          'Dates and citations',
          'General language',
          'System alignment',
          'Plain language and cleanup'
        ]
      },
      authorities: [
        {
          id: 'sys-it-10',
          source: 'System IT Security Handbook',
          code: 'SYS-IT-10',
          title: 'Information Security Governance and Endpoint Controls',
          updated: '2026-06-15',
          url: 'https://system.edu.example/manuals/it-10',
          sections: [
            {
              heading: '1. Annual Security Awareness',
              text: 'All university faculty, staff, and student workers with access to institutional systems must complete information security awareness training annually within 12 months of their prior completion.'
            },
            {
              heading: '2. Critical Vulnerability Remediation',
              text: 'Critical security vulnerabilities on internet facing servers must be patched or mitigated within 14 calendar days of vendor patch release.'
            },
            {
              heading: '3. Privileged Account Review',
              text: 'Institutions shall review privileged administrative access accounts at least once every 90 days and revoke unused elevated privileges promptly.'
            }
          ]
        },
        {
          id: 'sys-fin-12',
          source: 'System Business Procedures Manual',
          code: 'SYS-FIN-12',
          title: 'Budget Manager Fiscal Authority and Delegation',
          updated: '2026-02-01',
          url: 'https://system.edu.example/manuals/fin-12',
          sections: [
            {
              heading: '1. Self Approval Prohibition',
              text: 'At no time may a requester approve payments or travel reimbursements payable to themselves. Such transactions must route to the next higher supervisory authority.'
            },
            {
              heading: '2. Annual Authority Verification',
              text: 'Financial Accounting shall provide Deans and Directors with an annual report to verify active budget manager delegations.'
            }
          ]
        },
        {
          id: 'sys-hr-08',
          source: 'System Human Resources Policy Manual',
          code: 'SYS-HR-08',
          title: 'Flexible Work Arrangements and Telework',
          updated: '2025-11-01',
          url: 'https://system.edu.example/manuals/hr-08',
          sections: [
            {
              heading: '1. Written Agreement Required',
              text: 'Regular telework arrangements must be documented in a written agreement approved by the supervisor and Vice President and reviewed annually.'
            },
            {
              heading: '2. Out of State Work',
              text: 'Working remotely from outside the state for more than 30 calendar days requires prior written approval from Human Resources and Legal Affairs.'
            }
          ]
        },
        {
          id: 'sys-aca-04',
          source: 'Accreditation & Academic Affairs Manual',
          code: 'SYS-ACA-04',
          title: 'Credit Hour Definition and Syllabus Standards',
          updated: '2026-04-01',
          url: 'https://system.edu.example/manuals/aca-04',
          sections: [
            {
              heading: '1. Syllabus Publication',
              text: 'Course syllabi containing learning outcomes, grading scales, and accessibility accommodations must be posted in the learning management system no later than the first day of classes.'
            }
          ]
        }
      ],
      policies: [
        {
          id: 'pol-he-it01',
          number: 'ITS-0104',
          title: 'Vulnerability Management and Patch Standards',
          area: 'Information Technology',
          owner: 'Chief Information Security Officer',
          status: 'Published',
          stage: 'review',
          issued: '2020-03-01',
          revised: '2023-08-15',
          reviewed: '2023-10-01',
          cycleMonths: 24,
          authorityRefs: ['SYS-IT-10'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Purpose',
              text: 'This policy establishes timely remediation timelines for vulnerabilities discovered across Crestview State University servers, endpoints, and cloud workloads.'
            },
            {
              id: 'p2',
              heading: 'Patching Timelines',
              text: 'Critical security vulnerabilities on internet facing servers must be patched or mitigated within 30 calendar days of vendor patch release.'
            },
            {
              id: 'p3',
              heading: 'Privileged Access Reviews',
              text: 'Information Technology Services shall review privileged administrative access accounts at least once every 180 days and revoke unused elevated privileges.'
            }
          ],
          versions: [
            { label: 'v2.0 (2023)', date: '2023-08-15', kind: 'Published', note: 'Added cloud workload coverage.' }
          ]
        },
        {
          id: 'pol-he-fin01',
          number: 'FS-GP-0001',
          title: 'Budget Manager Fiscal Authority',
          area: 'Business & Finance',
          owner: 'VP for Business & Finance',
          status: 'Published',
          stage: 'published',
          issued: '2018-10-01',
          revised: '2025-01-15',
          reviewed: '2025-09-01',
          cycleMonths: 24,
          authorityRefs: ['SYS-FIN-12'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Purpose',
              text: 'Provides guidance for Vice Presidents, Deans, Directors, and Department Chairs regarding fiscal responsibilities and internal controls.'
            },
            {
              id: 'p2',
              heading: 'Limitations',
              text: 'At no time may a requester approve payments or travel reimbursements payable to themselves. Such transactions must route to the next higher supervisory authority.'
            },
            {
              id: 'p3',
              heading: 'Annual Verification',
              text: 'Financial Accounting shall provide Deans and Directors with an annual report to verify active budget manager delegations.'
            }
          ],
          versions: [
            { label: 'v2.2 (2025)', date: '2025-01-15', kind: 'Published', note: 'Verified against System BPM.' }
          ]
        },
        {
          id: 'pol-he-hr02',
          number: 'HR-2240',
          title: 'Telework and Flexible Work Arrangements',
          area: 'Human Resources',
          owner: 'Associate VP of Human Resources',
          status: 'Published',
          stage: 'final',
          issued: '2021-07-01',
          revised: '2024-02-01',
          reviewed: '2024-02-01',
          cycleMonths: 24,
          authorityRefs: ['SYS-HR-08'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Eligibility and Agreements',
              text: 'Regular telework arrangements must be documented in a written agreement approved by the supervisor and Vice President and reviewed annually.'
            },
            {
              id: 'p2',
              heading: 'Out of State Remote Work',
              text: 'Working remotely from outside the state for more than 60 calendar days requires prior written approval from Human Resources and Legal Affairs.'
            }
          ],
          versions: [
            { label: 'v2.0 (2024)', date: '2024-02-01', kind: 'Published', note: 'Updated hybrid schedule templates.' }
          ]
        },
        {
          id: 'pol-he-aca01',
          number: 'AA-1102',
          title: 'Course Syllabus and Learning Outcomes Policy',
          area: 'Academic Affairs',
          owner: 'Provost',
          status: 'Published',
          stage: 'published',
          issued: '2019-08-01',
          revised: '2025-07-10',
          reviewed: '2026-01-15',
          cycleMonths: 24,
          authorityRefs: ['SYS-ACA-04'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Required Elements',
              text: 'Course syllabi containing learning outcomes, grading scales, and accessibility accommodations must be posted in the learning management system no later than the first day of classes.'
            },
            {
              id: 'p2',
              heading: 'Archival Retention',
              text: 'Academic departments shall archive official course syllabi for 5 academic years to support regional accreditation reviews.'
            }
          ],
          versions: [
            { label: 'v3.0 (2025)', date: '2025-07-10', kind: 'Published', note: 'Added AI statement guidance.' }
          ]
        },
        {
          id: 'pol-he-it02',
          number: 'ITS-0112',
          title: 'Information Security Awareness Training',
          area: 'Information Technology',
          owner: 'Chief Information Security Officer',
          status: 'Published',
          stage: 'published',
          issued: '2021-01-10',
          revised: '2025-09-01',
          reviewed: '2026-09-01',
          cycleMonths: 12,
          authorityRefs: ['SYS-IT-10'],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Annual Requirement',
              text: 'All university faculty, staff, and student workers with access to institutional systems must complete information security awareness training annually within 12 months of their prior completion.'
            }
          ],
          versions: [
            { label: 'v2.1 (2025)', date: '2025-09-01', kind: 'Published', note: 'Aligned with System IT Handbook.' }
          ]
        },
        {
          id: 'pol-he-res01',
          number: 'RC-4010',
          title: 'Institutional Review Board and Human Subjects Research',
          area: 'Research & Compliance',
          owner: 'VP for Research',
          status: 'Published',
          stage: 'published',
          issued: '2018-02-01',
          revised: '2024-11-15',
          reviewed: '2025-11-15',
          cycleMonths: 24,
          authorityRefs: [],
          paragraphs: [
            {
              id: 'p1',
              heading: 'IRB Approval',
              text: 'All research involving human subjects conducted by faculty, staff, or students must receive Institutional Review Board review and written approval prior to participant recruitment.'
            }
          ],
          versions: [
            { label: 'v2.0 (2024)', date: '2024-11-15', kind: 'Published', note: 'Updated federal Common Rule citations.' }
          ]
        },
        {
          id: 'pol-he-leg01',
          number: 'LG-0001',
          title: 'Formulation and Issuance of University Policies',
          area: 'Legal & Governance',
          owner: 'General Counsel',
          status: 'Published',
          stage: 'published',
          issued: '2017-01-01',
          revised: '2025-03-01',
          reviewed: '2026-03-01',
          cycleMonths: 24,
          authorityRefs: [],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Approval Authority',
              text: "The President's Cabinet reviews every substantive university policy proposal and the President grants final institutional approval prior to publication in the official Policy Library."
            }
          ],
          versions: [
            { label: 'v3.0 (2025)', date: '2025-03-01', kind: 'Published', note: 'Standardized 24 month review cycle.' }
          ]
        },
        {
          id: 'pol-he-stu01',
          number: 'SA-3050',
          title: 'Student Organization Event and Travel Safety',
          area: 'Student Affairs',
          owner: 'Dean of Students',
          status: 'Published',
          stage: 'published',
          issued: '2020-09-01',
          revised: '2023-09-01',
          reviewed: '2024-01-10',
          cycleMonths: 24,
          authorityRefs: [],
          paragraphs: [
            {
              id: 'p1',
              heading: 'Travel Registration',
              text: 'Registered student organizations traveling more than 50 miles from campus for university sponsored events must submit a roster and emergency contact plan at least 7 business days before departure.'
            }
          ],
          versions: [
            { label: 'v1.5 (2023)', date: '2023-09-01', kind: 'Published', note: 'Added international travel insurance requirement.' }
          ]
        }
      ],
      revisions: [
        {
          id: 'rev-he-1',
          policyId: 'pol-he-it01',
          title: '2026 System IT Handbook Alignment',
          status: 'In Review',
          requestedBy: 'Chief Information Security Officer',
          due: '2027-01-20',
          updated: '2026-12-06T16:10:00Z',
          trackChanges: true,
          reviewers: ['Chief Information Security Officer', 'Chief Information Officer', 'General Counsel'],
          signoffs: {
            owner: { by: 'Chief Information Security Officer', date: '2026-12-04', note: 'Aligned patching and 90 day privileged review cadence.' }
          },
          paragraphs: [
            {
              id: 'p1',
              heading: 'Purpose',
              baseText: 'This policy establishes timely remediation timelines for vulnerabilities discovered across Crestview State University servers, endpoints, and cloud workloads.',
              text: 'This policy establishes timely remediation timelines for vulnerabilities discovered across Crestview State University servers, endpoints, and cloud workloads.'
            },
            {
              id: 'p2',
              heading: 'Patching Timelines',
              baseText: 'Critical security vulnerabilities on internet facing servers must be patched or mitigated within 30 calendar days of vendor patch release.',
              text: 'Critical security vulnerabilities on internet facing servers must be patched or mitigated within 14 calendar days of vendor patch release.'
            },
            {
              id: 'p3',
              heading: 'Privileged Access Reviews',
              baseText: 'Information Technology Services shall review privileged administrative access accounts at least once every 180 days and revoke unused elevated privileges.',
              text: 'Information Technology Services shall review privileged administrative access accounts at least once every 90 days and revoke unused elevated privileges promptly.'
            }
          ],
          changes: [
            {
              id: 'chg-he-1',
              paraId: 'p2',
              category: 'System alignment',
              author: 'Chief Information Security Officer',
              at: '2026-12-04T13:00:00Z',
              oldText: 'Critical security vulnerabilities on internet facing servers must be patched or mitigated within 30 calendar days of vendor patch release.',
              newText: 'Critical security vulnerabilities on internet facing servers must be patched or mitigated within 14 calendar days of vendor patch release.',
              rationale: 'Resolves conflict with SYS-IT-10 (14 calendar days for critical internet facing patches).',
              decision: 'pending',
              decidedBy: '',
              decidedAt: ''
            },
            {
              id: 'chg-he-2',
              paraId: 'p3',
              category: 'System alignment',
              author: 'Chief Information Security Officer',
              at: '2026-12-04T13:10:00Z',
              oldText: 'Information Technology Services shall review privileged administrative access accounts at least once every 180 days and revoke unused elevated privileges.',
              newText: 'Information Technology Services shall review privileged administrative access accounts at least once every 90 days and revoke unused elevated privileges promptly.',
              rationale: 'Shortens privileged access audit cycle from 180 days to 90 days per SYS-IT-10.',
              decision: 'pending',
              decidedBy: '',
              decidedAt: ''
            }
          ],
          comments: [
            {
              id: 'cmt-he-1',
              paraId: 'p2',
              author: 'Chief Information Officer',
              at: '2026-12-06T09:00:00Z',
              text: 'Confirmed with Infrastructure Operations that our automated patch ring already meets the 14 day window.',
              status: 'open',
              reply: '',
              replyBy: ''
            }
          ]
        }
      ],
      reviews: [
        {
          id: 'rc-he-it2026',
          name: '2026 Information Technology Policy Review',
          type: 'System Alignment Review',
          requestedBy: 'Chief Information Officer',
          due: '2027-02-28',
          status: 'Active',
          items: [
            { policyId: 'pol-he-it01', reviewer: 'Chief Information Security Officer', status: 'Changes Drafted', notes: 'Aligned patch and privileged review windows with SYS-IT-10.' },
            { policyId: 'pol-he-it02', reviewer: 'Chief Information Security Officer', status: 'Retire Proposed', notes: 'Restates SYS-IT-10 verbatim; candidate to retire and link directly to System Handbook.' }
          ]
        }
      ],
      topicMatrix: [
        {
          id: 'tm-he-1',
          topic: 'Vulnerability & Privileged Access',
          authoritySummary: 'SYS-IT-10: 14 day critical patch SLA; 90 day privileged access review.',
          policyId: 'pol-he-it01',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'Yes',
          assignedTo: 'Chief Information Security Officer',
          due: '2027-01-20',
          status: 'In Progress'
        },
        {
          id: 'tm-he-2',
          topic: 'Security Awareness Training',
          authoritySummary: 'SYS-IT-10: Annual 12 month training for faculty, staff, and student workers.',
          policyId: 'pol-he-it02',
          redundant: 'Yes (Retire Candidate)',
          authorityRequiresLocal: 'No',
          needsUpdate: 'Retire',
          assignedTo: 'Chief Information Security Officer',
          due: '2027-02-28',
          status: 'In Review'
        },
        {
          id: 'tm-he-3',
          topic: 'Out of State Telework',
          authoritySummary: 'SYS-HR-08: HR and Legal approval required above 30 calendar days.',
          policyId: 'pol-he-hr02',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'Yes',
          assignedTo: 'Associate VP of Human Resources',
          due: '2027-01-10',
          status: 'Final Review'
        }
      ],
      changeLog: [
        {
          id: 'cl-he-1',
          date: '2026-06-15',
          source: 'System IT Security Handbook',
          docId: 'sys-it-10',
          title: 'SYS-IT-10: Information Security Governance',
          kind: 'Authority Changed',
          oldText: 'Critical security vulnerabilities on internet facing servers must be patched within 30 calendar days.',
          newText: 'Critical security vulnerabilities on internet facing servers must be patched or mitigated within 14 calendar days of vendor patch release.'
        }
      ],
      users: [
        { id: 'u-ciso', name: 'Alex Mercer', title: 'Chief Information Security Officer', role: 'Super Administrator', canEdit: true, granted: '2026-01-10' },
        { id: 'u-cio', name: 'Samira Patel', title: 'Chief Information Officer', role: 'Policy Administrator', canEdit: true, granted: '2026-01-10' },
        { id: 'u-gc', name: 'Devon Vance', title: 'General Counsel', role: 'Reviewer', canEdit: true, granted: '2026-01-15' },
        { id: 'u-fac', name: 'Dr. Robin Chen', title: 'Faculty Senate Chair', role: 'Viewer', canEdit: false, granted: '2026-02-01' }
      ],
      activeUserId: 'u-ciso',
      activity: [
        { id: 'act-he-1', at: '2026-12-06T09:00:00Z', by: 'Chief Information Officer', kind: 'Comment', text: 'Confirmed infrastructure patch ring meets 14 day SLA on ITS-0104.' },
        { id: 'act-he-2', at: '2026-12-04T13:10:00Z', by: 'Chief Information Security Officer', kind: 'Revision', text: 'Drafted 2 System IT Handbook alignment edits on ITS-0104.' }
      ]
    };
  }

  function buildBlankPreset() {
    return {
      schemaVersion: 1,
      presetId: 'blank',
      institution: {
        name: 'My Institution Policy Library',
        shortName: 'MPL',
        type: 'K12 School District',
        accentColor: '#0B57D0',
        governingBody: 'Governing Board',
        authorityName: 'State / System Governing Manuals',
        authorityShort: 'Governing Authority',
        defaultCycleMonths: 24,
        publicPortalUrl: '',
        areas: ['Governance', 'Administration', 'Finance', 'Personnel', 'Information Technology', 'Students & Academic'],
        signoffs: [
          { key: 'owner', label: 'Policy owner approved' },
          { key: 'legal', label: 'Legal counsel reviewed' },
          { key: 'leadership', label: 'Executive leadership reviewed' },
          { key: 'board', label: 'Final governing approval' }
        ],
        changeCategories: [
          'Dates and citations',
          'General language',
          'Authority alignment',
          'Plain language and cleanup'
        ]
      },
      authorities: [],
      policies: [],
      revisions: [],
      reviews: [],
      topicMatrix: [],
      changeLog: [],
      users: [
        { id: 'u-owner', name: 'Policy Administrator', title: 'Administrator', role: 'Super Administrator', canEdit: true, granted: new Date().toISOString().slice(0, 10) }
      ],
      activeUserId: 'u-owner',
      activity: [
        { id: 'act-blank-1', at: new Date().toISOString(), by: 'System', kind: 'Setup', text: 'Initialized blank policy library workspace. Use Institution Setup to import policies.' }
      ]
    };
  }

  function buildAikenPreset() {
    var aikenCrest = "data:image/png;base64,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";
    var aikenWordmark = "data:image/png;base64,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";

    return {
      schemaVersion: 1,
      presetId: "aiken",
      institution: {
        name: "Aiken County Public Schools",
        shortName: "ACPS",
        type: "K12 School District",
        accentColor: "#00883E",
        governingBody: "Aiken County Board of Education",
        authorityName: "South Carolina State Board of Education & SCDOE Rules",
        authorityShort: "SC State Board",
        defaultCycleMonths: 24,
        publicPortalUrl: "https://www.acpsd.net/",
        branding: {
          logoUrl: aikenCrest,
          bannerLogoUrl: aikenWordmark,
          logoLinkUrl: "https://www.acpsd.net/",
          headerStyle: "banner",
          bannerCentered: false,
          mastBg: "#00632D",
          brandAccent: "#F5C400",
          headerBg: "#00883E",
          headerFg: "#FFFFFF",
          uiFont: "Assistant",
          docFont: "Arial",
          footerText: "Aiken County Public Schools Board Policy Manual",
          accessibilityUrl: "https://www.acpsd.net/",
          contactText: "Questions or comments regarding board policies may be directed to the Office of the Superintendent."
        },
        areas: [
          'A: Foundations and Basic Commitments',
          'B: School Board Governance and Operations',
          'C: General School Administration',
          'D: Fiscal Management',
          'E: Support Services',
          'F: Facilities Planning and Development',
          'G: Personnel',
          'I: Instruction',
          'J: Students',
          'K: School Community Home Relations',
          'L: Education Agency Relations'
        ],
        signoffs: [
          { key: 'owner', label: 'Policy owner reviewed' },
          { key: 'legal', label: 'District legal counsel reviewed' },
          { key: 'first_reading', label: 'Board First Reading approved' },
          { key: 'second_reading', label: 'Board Second Reading adopted' }
        ],
        changeCategories: [
          'Dates and citations',
          'General language',
          'SC State Board alignment',
          'Plain language and cleanup'
        ]
      },
      authorities: [
        {
          id: 'sc-sboe-med',
          source: 'SC Code Section 59-63-80 & SCDOE Health Services',
          code: 'SC-59-63-80',
          title: 'Individual Healthcare Plans and Student Medications',
          updated: '2026-07-01',
          url: 'https://ed.sc.gov/',
          sections: [
            {
              heading: '1. Written Parent and Prescriber Authorization',
              text: 'School personnel shall administer prescription medication to a student only upon receipt of written authorization from both the parent or legal guardian and a licensed healthcare practitioner.'
            },
            {
              heading: '2. Self Monitoring and Self Administration',
              text: 'Districts must permit students with an approved Individual Healthcare Plan to carry and self administer prescribed rescue medications such as asthma inhalers and epinephrine auto injectors.'
            }
          ]
        },
        {
          id: 'sc-sboe-hr',
          source: 'SC Code Section 59-19-117 & SBOE R.43-58',
          code: 'SC-59-19-117',
          title: 'Criminal Record Checks for School Personnel',
          updated: '2026-01-15',
          url: 'https://ed.sc.gov/',
          sections: [
            {
              heading: '1. State and Federal Background Checks',
              text: 'Every school district shall obtain a state and federal fingerprint criminal record check prior to employing any teacher, administrator, or support staff member.'
            }
          ]
        },
        {
          id: 'sc-sboe-ferpa',
          source: 'SC State Board Regulation 43-231 & FERPA',
          code: 'SC-R43-231',
          title: 'Student Education Records and Confidentiality',
          updated: '2026-03-01',
          url: 'https://ed.sc.gov/',
          sections: [
            {
              heading: '1. Inspection Timeline',
              text: 'Schools shall honor a parent or eligible student written request to inspect education records within 45 calendar days of receipt.'
            }
          ]
        }
      ],
      policies: [
        {
          id: 'pol-acps-aa',
          number: 'AA',
          docType: 'Policy',
          title: 'School District Legal Status',
          area: 'A: Foundations and Basic Commitments',
          owner: 'Superintendent',
          status: 'Published',
          stage: 'published',
          issued: '2016-05-10',
          revised: '2024-06-11',
          reviewed: '2025-06-10',
          cycleMonths: 24,
          legalRefs: ['S.C. Code 1976, Section 59-17-10', 'S.C. Constitution, Article XI'],
          authorityRefs: [],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'To establish the legal status and corporate authority of the Consolidated School District of Aiken County under South Carolina law.' },
            { id: 'p2', heading: 'Legal Authority', text: 'Aiken County Public Schools operates as a body politic and corporate governed by an elected Board of Education with authority to adopt policies, manage district property, and oversee public education across the county.' }
          ],
          versions: [{ label: 'Adopted 2024', date: '2024-06-11', kind: 'Published', note: 'Confirmed statutory citations.' }]
        },
        {
          id: 'pol-acps-bgc',
          number: 'BGC/BGD',
          docType: 'Policy',
          title: 'Policy Revision and Review / Board Review of Administrative Rules',
          area: 'B: School Board Governance and Operations',
          owner: 'Board of Education',
          status: 'Published',
          stage: 'published',
          issued: '2018-08-14',
          revised: '2025-02-11',
          reviewed: '2026-02-10',
          cycleMonths: 24,
          legalRefs: ['S.C. Code 1976, Section 59-19-90'],
          authorityRefs: [],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'To establish a clear process for adopting, amending, and reviewing board policies and accompanying administrative rules.' },
            { id: 'p2', heading: 'Two Reading Process', text: 'Substantive policy proposals require First Reading and Second Reading at two separate public meetings of the Aiken County Board of Education prior to final adoption.' }
          ],
          versions: [{ label: 'Revised Feb 2025', date: '2025-02-11', kind: 'Published', note: 'Clarified administrative rule notification.' }]
        },
        {
          id: 'pol-acps-db',
          number: 'DB',
          docType: 'Policy',
          title: 'Annual Budget',
          area: 'D: Fiscal Management',
          owner: 'Chief Financial Officer',
          status: 'Published',
          stage: 'published',
          issued: '2017-04-11',
          revised: '2025-05-13',
          reviewed: '2026-05-01',
          cycleMonths: 12,
          legalRefs: ['S.C. Code 1976, Section 59-20-10 et seq.'],
          authorityRefs: [],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'To establish the fiscal planning calendar and public hearing requirements for the district annual operating budget.' },
            { id: 'p2', heading: 'Public Hearing and Adoption', text: 'The Superintendent shall present a balanced draft operating budget to the Board each spring, followed by a publicized community hearing prior to final adoption before June 30.' }
          ],
          versions: [{ label: 'Revised May 2025', date: '2025-05-13', kind: 'Published', note: 'Aligned with state budget timeline.' }]
        },
        {
          id: 'pol-acps-ecaf',
          number: 'ECAF',
          docType: 'Policy',
          title: 'Video Monitoring',
          area: 'E: Support Services',
          owner: 'Executive Director of Technology',
          status: 'Published',
          stage: 'published',
          issued: '2020-09-08',
          revised: '2024-04-09',
          reviewed: '2024-04-09',
          cycleMonths: 24,
          legalRefs: ['FERPA, 20 U.S.C. Section 1232g'],
          authorityRefs: [],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'To govern the placement, retention, and authorized access to video security recordings on school campuses and district transportation.' },
            { id: 'p2', heading: 'Access and Retention', text: 'Video recordings are maintained for campus safety and reviewed only by authorized administrators or law enforcement in accordance with FERPA privacy protections.' }
          ],
          versions: [{ label: 'Revised Apr 2024', date: '2024-04-09', kind: 'Published', note: 'Updated bus camera retention window.' }]
        },
        {
          id: 'pol-acps-gbebda',
          number: 'GBEBDA*',
          docType: 'Policy',
          title: 'Criminal Record Checks',
          area: 'G: Personnel',
          owner: 'Chief Human Resources Officer',
          status: 'Published',
          stage: 'review',
          issued: '2018-03-13',
          revised: '2023-08-08',
          reviewed: '2023-08-08',
          cycleMonths: 24,
          legalRefs: ['S.C. Code 1976, Section 59-19-117', 'SBOE R.43-58'],
          authorityRefs: ['SC-59-19-117'],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'To establish district specific criminal background screening requirements for all employees, contractors, and unsupervised volunteers.' },
            { id: 'p2', heading: 'Screening Standard', text: 'The school district may obtain a state criminal record check within 30 days after employing a new teacher, administrator, or support staff member.' }
          ],
          versions: [{ label: 'Revised Aug 2023', date: '2023-08-08', kind: 'Published', note: 'Added contractor screening provision.' }]
        },
        {
          id: 'pol-acps-jlcd',
          number: 'JLCD',
          docType: 'Policy',
          title: 'Assisting Students with Medicines',
          area: 'J: Students',
          owner: 'Director of Student Services',
          status: 'Published',
          stage: 'published',
          issued: '2019-10-08',
          revised: '2026-10-30',
          reviewed: '2026-10-30',
          cycleMonths: 24,
          legalRefs: ['S.C. Code 1976, Section 59-63-80', 'SCDOE Medication Guidelines'],
          authorityRefs: ['SC-59-63-80'],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'To establish safe procedures for assisting students who require medication during the school day or school sponsored activities.' },
            { id: 'p2', heading: 'Authorization Required', text: 'School personnel shall administer prescription medication to a student only upon receipt of written authorization from both the parent or legal guardian and a licensed healthcare practitioner.' },
            { id: 'p3', heading: 'Self Administration', text: 'Districts must permit students with an approved Individual Healthcare Plan to carry and self administer prescribed rescue medications such as asthma inhalers and epinephrine auto injectors.' }
          ],
          versions: [{ label: 'October 2026 Update', date: '2026-10-30', kind: 'Published', note: 'Updated emergency medication self carry rules.' }]
        },
        {
          id: 'pol-acps-jlcd-r',
          number: 'JLCD-R',
          docType: 'AR',
          parentCode: 'JLCD',
          title: 'Assisting Students with Medicines (Administrative Rule)',
          area: 'J: Students',
          owner: 'Director of Student Services',
          status: 'Published',
          stage: 'published',
          issued: '2019-10-08',
          revised: '2026-10-30',
          reviewed: '2026-10-30',
          cycleMonths: 24,
          legalRefs: ['Policy JLCD', 'S.C. Code 1976, Section 59-63-80'],
          authorityRefs: ['SC-59-63-80'],
          paragraphs: [
            { id: 'p1', heading: 'Storage and Logging', text: 'All medications stored at school must be kept in a locked health room cabinet in original pharmacy labeled containers and logged in the student health system upon each administration.' }
          ],
          versions: [{ label: 'October 2026 Update', date: '2026-10-30', kind: 'Published', note: 'Companion administrative rule for Policy JLCD.' }]
        },
        {
          id: 'pol-acps-jra',
          number: 'JRA',
          docType: 'Policy',
          title: 'Student Records',
          area: 'J: Students',
          owner: 'Director of Student Services',
          status: 'Published',
          stage: 'published',
          issued: '2018-05-08',
          revised: '2025-07-15',
          reviewed: '2026-01-20',
          cycleMonths: 24,
          legalRefs: ['FERPA, 20 U.S.C. Section 1232g', 'SBOE Regulation 43-231'],
          authorityRefs: ['SC-R43-231'],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'To protect the confidentiality of student education records and ensure parent and eligible student access rights.' },
            { id: 'p2', heading: 'Record Inspection', text: 'Schools shall honor a parent or eligible student written request to inspect education records within 45 calendar days of receipt.' }
          ],
          versions: [{ label: 'Revised Jul 2025', date: '2025-07-15', kind: 'Published', note: 'Confirmed FERPA directory opt out language.' }]
        },
        {
          id: 'pol-acps-jra-r',
          number: 'JRA-R',
          docType: 'AR',
          parentCode: 'JRA',
          title: 'Student Records (Administrative Rule)',
          area: 'J: Students',
          owner: 'Director of Student Services',
          status: 'Published',
          stage: 'published',
          issued: '2018-05-08',
          revised: '2025-07-15',
          reviewed: '2026-01-20',
          cycleMonths: 24,
          legalRefs: ['Policy JRA'],
          authorityRefs: [],
          paragraphs: [
            { id: 'p1', heading: 'Annual Notice Distribution', text: 'Each school shall publish the annual FERPA notice and directory information opt out form in the student handbook and parent portal at the beginning of each school year.' }
          ],
          versions: [{ label: 'Revised Jul 2025', date: '2025-07-15', kind: 'Published', note: 'Updated parent portal notice steps.' }]
        },
        {
          id: 'pol-acps-kf',
          number: 'KF',
          docType: 'Policy',
          title: 'Community Use of School Facilities',
          area: 'K: School Community Home Relations',
          owner: 'Chief Operations Officer',
          status: 'Published',
          stage: 'published',
          issued: '2017-11-14',
          revised: '2024-11-12',
          reviewed: '2025-11-10',
          cycleMonths: 24,
          legalRefs: ['S.C. Code 1976, Section 59-19-90'],
          authorityRefs: [],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'To establish guidelines and fee schedules for community organizations requesting after hours use of district buildings and athletic venues.' },
            { id: 'p2', heading: 'Priority and Insurance', text: 'District instructional and extracurricular programs hold first priority. External groups must submit a facility use contract and certificate of liability insurance at least 14 days prior to the event.' }
          ],
          versions: [{ label: 'Revised Nov 2024', date: '2024-11-12', kind: 'Published', note: 'Updated fee tiers.' }]
        },
        {
          id: 'pol-acps-kf-e',
          number: 'KF-E',
          docType: 'FILE',
          parentCode: 'KF',
          title: 'School Facility Rental Contract (Exhibit)',
          area: 'K: School Community Home Relations',
          owner: 'Chief Operations Officer',
          status: 'Published',
          stage: 'published',
          issued: '2017-11-14',
          revised: '2024-11-12',
          reviewed: '2025-11-10',
          cycleMonths: 24,
          legalRefs: ['Policy KF'],
          authorityRefs: [],
          paragraphs: [
            { id: 'p1', heading: 'Contract Terms', text: 'Standard rental agreement exhibit specifying custodial coverage, gym and auditorium rates, indemnification clauses, and building supervision rules.' }
          ],
          versions: [{ label: 'Revised Nov 2024', date: '2024-11-12', kind: 'Published', note: 'Updated custodial hourly rate.' }]
        }
      ],
      revisions: [
        {
          id: 'rev-acps-1',
          policyId: 'pol-acps-gbebda',
          title: 'SC Code 59-19-117 Pre Employment Screening Alignment',
          status: 'In Review',
          requestedBy: 'Chief Human Resources Officer',
          due: '2027-01-20',
          updated: '2026-12-06T14:00:00Z',
          trackChanges: true,
          reviewers: ['Chief Human Resources Officer', 'District Legal Counsel'],
          signoffs: {
            owner: { by: 'Chief Human Resources Officer', date: '2026-12-05', note: 'Aligned with SC Code 59-19-117.' }
          },
          paragraphs: [
            {
              id: 'p1',
              heading: 'Purpose',
              baseText: 'To establish district specific criminal background screening requirements for all employees, contractors, and unsupervised volunteers.',
              text: 'To establish district specific criminal background screening requirements for all employees, contractors, and unsupervised volunteers.'
            },
            {
              id: 'p2',
              heading: 'Screening Standard',
              baseText: 'The school district may obtain a state criminal record check within 30 days after employing a new teacher, administrator, or support staff member.',
              text: 'The school district shall obtain a state and federal fingerprint criminal record check prior to employing any new teacher, administrator, or support staff member.'
            }
          ],
          changes: [
            {
              id: 'chg-acps-1',
              paraId: 'p2',
              category: 'SC State Board alignment',
              author: 'Chief Human Resources Officer',
              at: '2026-12-05T10:30:00Z',
              oldText: 'The school district may obtain a state criminal record check within 30 days after employing a new teacher, administrator, or support staff member.',
              newText: 'The school district shall obtain a state and federal fingerprint criminal record check prior to employing any new teacher, administrator, or support staff member.',
              rationale: 'Resolves conflict with SC Code 59-19-117 (mandatory prior to employment, not optional within 30 days).',
              decision: 'pending',
              decidedBy: '',
              decidedAt: ''
            }
          ],
          comments: []
        }
      ],
      reviews: [
        {
          id: 'rc-acps-2026',
          name: '2026 Board Policy Manual Annual Review',
          type: 'Compliance Review',
          requestedBy: 'Superintendent',
          due: '2027-02-15',
          status: 'Active',
          items: [
            { policyId: 'pol-acps-gbebda', reviewer: 'Chief Human Resources Officer', status: 'Changes Drafted', notes: 'Aligned GBEBDA* with SC Code 59-19-117.' },
            { policyId: 'pol-acps-jlcd', reviewer: 'Director of Student Services', status: 'Done', notes: 'Published October 30, 2026 update.' }
          ]
        }
      ],
      topicMatrix: [
        {
          id: 'tm-acps-1',
          topic: 'Criminal Background Screening',
          authoritySummary: 'SC-59-19-117: Mandatory state and federal fingerprint check prior to employment.',
          policyId: 'pol-acps-gbebda',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'Yes',
          assignedTo: 'Chief Human Resources Officer',
          due: '2027-01-20',
          status: 'In Progress'
        },
        {
          id: 'tm-acps-2',
          topic: 'Student Medications & IHP',
          authoritySummary: 'SC-59-63-80: Written parent and prescriber authorization; self carry for approved IHPs.',
          policyId: 'pol-acps-jlcd',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'No',
          assignedTo: 'Director of Student Services',
          due: '2026-10-30',
          status: 'Complete'
        }
      ],
      changeLog: [
        {
          id: 'cl-acps-1',
          date: '2026-10-30',
          source: 'Aiken County Board Policy Manual',
          docId: 'pol-acps-jlcd',
          title: 'Policy JLCD: Assisting Students with Medicines',
          kind: 'Updated',
          oldText: 'Students may carry asthma inhalers with principal permission.',
          newText: 'Districts must permit students with an approved Individual Healthcare Plan to carry and self administer prescribed rescue medications such as asthma inhalers and epinephrine auto injectors.'
        }
      ],
      users: [
        { id: 'u-acps-admin', name: 'District Policy Administrator', title: 'Office of the Superintendent', role: 'Super Administrator', canEdit: true, granted: '2026-01-10' },
        { id: 'u-acps-hr', name: 'Chief Human Resources Officer', title: 'Human Resources', role: 'Policy Owner', canEdit: true, granted: '2026-01-10' },
        { id: 'u-acps-pub', name: 'Community Member', title: 'Public Reader', role: 'Viewer', canEdit: false, granted: '2026-01-10' }
      ],
      activeUserId: 'u-acps-admin',
      activity: [
        { id: 'act-acps-1', at: '2026-12-05T10:30:00Z', by: 'Chief Human Resources Officer', kind: 'Revision', text: 'Proposed SC State Board alignment edit on Policy GBEBDA* Criminal Record Checks.' },
        { id: 'act-acps-2', at: '2026-10-30T16:00:00Z', by: 'District Policy Administrator', kind: 'Published', text: 'Published October 2026 update to Policy JLCD and AR JLCD-R.' }
      ]
    };
  }

  function buildColumbiaPreset() {
    var columbiaSvg = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 70" width="360" height="70">' +
      '<g transform="translate(8,7)">' +
      '<circle cx="28" cy="28" r="25" fill="none" stroke="#FFFFFF" stroke-width="3"/>' +
      '<path d="M28 11 C33 20 36 27 32 36 C30 40 28 43 28 46 C28 43 26 40 24 36 C20 27 23 20 28 11 Z" fill="#DA1B00"/>' +
      '<path d="M28 21 C30 26 31 30 29 35 C28 37 28 38 28 40 C28 38 28 37 27 35 C25 30 26 26 28 21 Z" fill="#FFD54F"/>' +
      '</g>' +
      '<text x="74" y="34" font-family="Georgia, serif" font-size="23" font-weight="700" fill="#FFFFFF">Columbia County</text>' +
      '<text x="75" y="53" font-family="Roboto, Arial, sans-serif" font-size="12" font-weight="600" letter-spacing="4" fill="#E3E6FF">SCHOOL DISTRICT</text>' +
      '</svg>'
    );

    return {
      schemaVersion: 1,
      presetId: 'columbia',
      institution: {
        name: 'Columbia County School District',
        shortName: 'CCSD',
        type: 'K12 School District',
        accentColor: '#0B48AD',
        governingBody: 'Columbia County Board of Education',
        authorityName: 'Georgia State Board of Education Rules & O.C.G.A. Title 20',
        authorityShort: 'GaDOE / SBOE',
        defaultCycleMonths: 24,
        publicPortalUrl: 'https://www.ccboe.net/',
        branding: {
          logoUrl: columbiaSvg,
          logoLinkUrl: 'https://www.ccboe.net/',
          headerStyle: 'banner',
          bannerCentered: false,
          headerBg: '#2B2D85',
          headerFg: '#FFFFFF',
          uiFont: 'Roboto',
          docFont: 'Roboto',
          footerText: 'Columbia County School District Board Policy Manual',
          accessibilityUrl: 'https://www.ccboe.net/',
          contactText: 'Questions regarding Board of Education policies may be directed to the Columbia County School District Central Office.'
        },
        areas: [
          'A: School District Organization',
          'B: School Board Operations',
          'C: General School Administration',
          'D: Fiscal Management',
          'E: Business Management',
          'F: Facility Expansion Program',
          'G: Personnel',
          'I: Instructional Program',
          'J: Students',
          'K: General Public Relations',
          'L: Interorganizational Relations',
          'M: Relations with Other Education Agencies'
        ],
        signoffs: [
          { key: 'owner', label: 'Policy owner reviewed' },
          { key: 'legal', label: 'Board attorney reviewed' },
          { key: 'first_reading', label: 'Board First Reading (30 day public review)' },
          { key: 'adopted', label: 'Board of Education adopted' }
        ],
        changeCategories: [
          'Dates and citations',
          'General language',
          'GaDOE / SBOE alignment',
          'Plain language and cleanup'
        ]
      },
      authorities: [
        {
          id: 'ga-sboe-160-4-8-15',
          source: 'Georgia SBOE Rule 160-4-8-.15 & O.C.G.A. 20-2-751.5',
          code: 'GA-160-4-8-.15',
          title: 'Student Discipline and Code of Conduct',
          updated: '2026-07-01',
          url: 'https://www.gadoe.org/',
          sections: [
            {
              heading: '1. Annual Code of Conduct Review',
              text: 'Each local board of education shall adopt and review annually a student code of conduct that includes age appropriate behavioral expectations and progressive discipline procedures.'
            },
            {
              heading: '2. Bullying Prohibition and Notice',
              text: 'Upon confirming an act of bullying, school administration shall notify the parents or guardians of both the targeted student and the student who committed the act promptly.'
            }
          ]
        },
        {
          id: 'ga-ocga-20-2-211',
          source: 'O.C.G.A. Section 20-2-211.1',
          code: 'GA-20-2-211.1',
          title: 'Clearance Certificates and Fingerprint Background Checks',
          updated: '2026-01-15',
          url: 'https://www.gadoe.org/',
          sections: [
            {
              heading: '1. Educator Clearance and Renewal',
              text: 'All certificated and non certificated school district personnel shall complete a fingerprint criminal record check prior to employment and renew background clearance at least every 5 years.'
            }
          ]
        },
        {
          id: 'ga-sboe-160-5-1-10',
          source: 'Georgia SBOE Rule 160-5-1-.10 & Student Data Privacy Act',
          code: 'GA-160-5-1-.10',
          title: 'Student Data Privacy, Accessibility, and Transparency',
          updated: '2026-05-01',
          url: 'https://www.gadoe.org/',
          sections: [
            {
              heading: '1. Authorized Data Collection and Vendor Agreements',
              text: 'Local school systems must maintain a public inventory of student data elements collected and prohibit third party educational technology operators from using student data for targeted advertising.'
            }
          ]
        }
      ],
      policies: [
        {
          id: 'pol-ccsd-ifbg',
          number: 'IFBG',
          docType: 'Policy',
          title: 'Internet Acceptable Use and Student Data Privacy',
          area: 'I: Instructional Program',
          owner: 'Director of IT and Digital Learning',
          status: 'Published',
          stage: 'published',
          issued: '2018-07-01',
          revised: '2025-08-12',
          reviewed: '2026-02-10',
          cycleMonths: 24,
          legalRefs: ['O.C.G.A. 20-2-660 et seq. (Student Data Privacy Act)', 'CIPA, 47 U.S.C. 254(h)'],
          authorityRefs: ['GA-160-5-1-.10'],
          paragraphs: [
            { id: 'p1', heading: 'Purpose', text: 'Establishes safe, filtered, and instructionally focused network and digital tool use across all Columbia County School District campuses.' },
            { id: 'p2', heading: 'Student Data Privacy', text: 'Local school systems must maintain a public inventory of student data elements collected and prohibit third party educational technology operators from using student data for targeted advertising.' }
          ],
          versions: [{ label: 'Revised Aug 2025', date: '2025-08-12', kind: 'Published', note: 'Updated digital learning privacy safeguards.' }]
        },
        {
          id: 'pol-ccsd-gbu',
          number: 'GAK(1)',
          docType: 'Policy',
          title: 'Criminal Background Checks',
          area: 'G: Personnel',
          owner: 'Associate Superintendent of Human Resources',
          status: 'Published',
          stage: 'review',
          issued: '2017-06-13',
          revised: '2023-06-13',
          reviewed: '2023-06-13',
          cycleMonths: 24,
          legalRefs: ['O.C.G.A. 20-2-211.1'],
          authorityRefs: ['GA-20-2-211.1'],
          paragraphs: [
            { id: 'p1', heading: 'Fingerprint Clearance', text: 'All certificated and non certificated school district personnel may complete a fingerprint criminal record check prior to employment and renew background clearance every 10 years.' }
          ],
          versions: [{ label: 'Revised Jun 2023', date: '2023-06-13', kind: 'Published', note: 'Needs alignment check against O.C.G.A. 20-2-211.1.' }]
        },
        {
          id: 'pol-ccsd-jcd',
          number: 'JCDA',
          docType: 'Policy',
          title: 'Student Code of Conduct',
          area: 'J: Students',
          owner: 'Director of Student Services',
          status: 'Published',
          stage: 'published',
          issued: '2016-05-10',
          revised: '2026-05-12',
          reviewed: '2026-05-12',
          cycleMonths: 12,
          legalRefs: ['O.C.G.A. 20-2-751.5', 'SBOE Rule 160-4-8-.15'],
          authorityRefs: ['GA-160-4-8-.15'],
          paragraphs: [
            { id: 'p1', heading: 'Annual Review', text: 'Each local board of education shall adopt and review annually a student code of conduct that includes age appropriate behavioral expectations and progressive discipline procedures.' },
            { id: 'p2', heading: 'Bullying Notification', text: 'Upon confirming an act of bullying, school administration shall notify the parents or guardians of both the targeted student and the student who committed the act promptly.' }
          ],
          versions: [{ label: '2026-2027 Annual Adoption', date: '2026-05-12', kind: 'Published', note: 'Board adopted annual student handbook update.' }]
        },
        {
          id: 'pol-ccsd-bg',
          number: 'BG',
          docType: 'Policy',
          title: 'School Board Policy Process',
          area: 'B: School Board Operations',
          owner: 'Superintendent',
          status: 'Published',
          stage: 'published',
          issued: '2017-01-10',
          revised: '2024-09-10',
          reviewed: '2025-09-10',
          cycleMonths: 24,
          legalRefs: ['O.C.G.A. 20-2-59'],
          authorityRefs: [],
          paragraphs: [
            { id: 'p1', heading: 'Adoption Process', text: 'Proposed new policies and revisions are presented at a regular Board meeting, placed on public table for review, and voted on at a subsequent Board meeting.' }
          ],
          versions: [{ label: 'Revised Sep 2024', date: '2024-09-10', kind: 'Published', note: 'Confirmed public review posting.' }]
        }
      ],
      revisions: [
        {
          id: 'rev-ccsd-1',
          policyId: 'pol-ccsd-gbu',
          title: 'O.C.G.A. 20-2-211.1 Five Year Renewal Alignment',
          status: 'In Review',
          requestedBy: 'Associate Superintendent of Human Resources',
          due: '2027-01-25',
          updated: '2026-12-06T12:00:00Z',
          trackChanges: true,
          reviewers: ['Associate Superintendent of Human Resources', 'Board Attorney'],
          signoffs: {
            owner: { by: 'Associate Superintendent of Human Resources', date: '2026-12-05', note: 'Aligned 5 year renewal cycle and mandatory wording.' }
          },
          paragraphs: [
            {
              id: 'p1',
              heading: 'Fingerprint Clearance',
              baseText: 'All certificated and non certificated school district personnel may complete a fingerprint criminal record check prior to employment and renew background clearance every 10 years.',
              text: 'All certificated and non certificated school district personnel shall complete a fingerprint criminal record check prior to employment and renew background clearance at least every 5 years.'
            }
          ],
          changes: [
            {
              id: 'chg-ccsd-1',
              paraId: 'p1',
              category: 'GaDOE / SBOE alignment',
              author: 'Associate Superintendent of Human Resources',
              at: '2026-12-05T11:00:00Z',
              oldText: 'All certificated and non certificated school district personnel may complete a fingerprint criminal record check prior to employment and renew background clearance every 10 years.',
              newText: 'All certificated and non certificated school district personnel shall complete a fingerprint criminal record check prior to employment and renew background clearance at least every 5 years.',
              rationale: 'Resolves conflict with O.C.G.A. 20-2-211.1 (mandatory shall and 5 year renewal).',
              decision: 'pending',
              decidedBy: '',
              decidedAt: ''
            }
          ],
          comments: []
        }
      ],
      reviews: [
        {
          id: 'rc-ccsd-2026',
          name: '2026 GSBA & GaDOE Policy Compliance Review',
          type: 'Compliance Review',
          requestedBy: 'Superintendent',
          due: '2027-02-20',
          status: 'Active',
          items: [
            { policyId: 'pol-ccsd-gbu', reviewer: 'Associate Superintendent of Human Resources', status: 'Changes Drafted', notes: 'Updated clearance renewal to 5 years.' },
            { policyId: 'pol-ccsd-ifbg', reviewer: 'Director of IT and Digital Learning', status: 'No Changes Needed', notes: 'Aligned with Georgia Student Data Privacy Act.' }
          ]
        }
      ],
      topicMatrix: [
        {
          id: 'tm-ccsd-1',
          topic: 'Criminal Background Clearance',
          authoritySummary: 'GA-20-2-211.1: Mandatory fingerprint check prior to employment and 5 year renewal.',
          policyId: 'pol-ccsd-gbu',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'Yes',
          assignedTo: 'Associate Superintendent of Human Resources',
          due: '2027-01-25',
          status: 'In Progress'
        },
        {
          id: 'tm-ccsd-2',
          topic: 'Student Data Privacy',
          authoritySummary: 'GA-160-5-1-.10: Public data inventory and prohibition on targeted advertising.',
          policyId: 'pol-ccsd-ifbg',
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'No',
          assignedTo: 'Director of IT and Digital Learning',
          due: '2026-08-12',
          status: 'Complete'
        }
      ],
      changeLog: [
        {
          id: 'cl-ccsd-1',
          date: '2026-05-12',
          source: 'Columbia County Board Policy Manual',
          docId: 'pol-ccsd-jcd',
          title: 'Policy JCDA: Student Code of Conduct',
          kind: 'Updated',
          oldText: 'School administration will review bullying reports under school guidelines.',
          newText: 'Upon confirming an act of bullying, school administration shall notify the parents or guardians of both the targeted student and the student who committed the act promptly.'
        }
      ],
      users: [
        { id: 'u-ccsd-admin', name: 'District Policy Administrator', title: 'Central Office', role: 'Super Administrator', canEdit: true, granted: '2026-01-10' },
        { id: 'u-ccsd-it', name: 'Director of IT and Digital Learning', title: 'Technology Services', role: 'Policy Owner', canEdit: true, granted: '2026-01-10' },
        { id: 'u-ccsd-pub', name: 'Community Member', title: 'Public Reader', role: 'Viewer', canEdit: false, granted: '2026-01-10' }
      ],
      activeUserId: 'u-ccsd-admin',
      activity: [
        { id: 'act-ccsd-1', at: '2026-12-05T11:00:00Z', by: 'Associate Superintendent of Human Resources', kind: 'Revision', text: 'Proposed O.C.G.A. 20-2-211.1 alignment edit on Policy GAK(1).' }
      ]
    };
  }

  return {
    columbia: buildColumbiaPreset,
    aiken: buildAikenPreset,
    k12: buildK12Preset,
    higher_ed: buildHigherEdPreset,
    blank: buildBlankPreset
  };
})();
