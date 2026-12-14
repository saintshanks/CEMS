import { Contract, AuditTrailEntry, SystemLogEntry, Vendor, EmailNotificationLog } from '../types';
import { getTodayDateStr, addDaysToDateStr, buildReminderSchedule } from '../utils/dateUtils';

const TODAY = getTodayDateStr();

export const INITIAL_VENDORS: Vendor[] = [
  {
    id: 'V-001',
    name: 'Sinopec Drilling Pakistan Ltd.',
    contactPerson: 'Mr. Zhang Wei',
    email: 'z.wei@example.com',
    phone: '+92-51-2856411',
    activeContractsCount: 3,
    riskRating: 'A',
    address: 'Sector F-7/2, Islamabad, Pakistan'
  },
  {
    id: 'V-002',
    name: 'Halliburton Worldwide Limited',
    contactPerson: 'Sarah Jenkins',
    email: 'sarah.jenkins@example.com',
    phone: '+92-21-3520840',
    activeContractsCount: 2,
    riskRating: 'A',
    address: 'Clifton Block 4, Karachi, Pakistan'
  },
  {
    id: 'V-003',
    name: 'Descon Engineering Limited',
    contactPerson: 'Engr. Haroon Rasheed',
    email: 'haroon.rasheed@example.com',
    phone: '+92-42-3592811',
    activeContractsCount: 4,
    riskRating: 'B',
    address: 'Ferozepur Road, Lahore, Pakistan'
  },
  {
    id: 'V-004',
    name: 'Schlumberger Seaco Inc.',
    contactPerson: 'Tariq Mehmood',
    email: 'tmehmood@example.com',
    phone: '+92-51-8449500',
    activeContractsCount: 1,
    riskRating: 'A',
    address: 'Blue Area, Islamabad, Pakistan'
  },
  {
    id: 'V-005',
    name: 'Mari Petroleum Services',
    contactPerson: 'Brig. (R) Khalid Sajjad',
    email: 'khalid.sajjad@example.com',
    phone: '+92-51-1114104',
    activeContractsCount: 1,
    riskRating: 'B',
    address: 'Daharki Gas Field, Ghotki, Sindh'
  },
  {
    id: 'V-006',
    name: 'Indus Valves & Fittings Corp',
    contactPerson: 'Imran Alvi',
    email: 'i.alvi@example.com',
    phone: '+92-21-3498330',
    activeContractsCount: 0,
    riskRating: 'C',
    address: 'Korangi Industrial Area, Karachi'
  }
];

export const INITIAL_CONTRACTS: Contract[] = [
  {
    id: 'C-2026-091',
    referenceNumber: 'CEMS/PROC-FD/DRIL-4192/2026',
    title: 'Drilling Rig Services - Qadirpur Gas Field (Rig-85)',
    vendorName: 'Sinopec Drilling Pakistan Ltd.',
    department: 'Drilling',
    startDate: addDaysToDateStr(TODAY, -165),
    endDate: addDaysToDateStr(TODAY, 15), // Expiring in 15 days
    managerEmail: 'gm.dril@cems.example',
    status: 'Expiring',
    category: 'Exploration & Production Services',
    description: 'Charter services for 2000HP deep drilling rig (Sinopec Rig-85) to drill development wells Qadirpur-64 and Qadirpur-65. Includes all operating crew, tubulars, and safety systems complying with CEMS HSE standard level 4.',
    riskLevel: 'High',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, 15), TODAY),
    documents: [
      { id: 'doc-1', name: 'Drilling_Rig_Agreement_Sinopec_Rig85_Executed.pdf', size: '12.4 MB', uploadedAt: addDaysToDateStr(TODAY, -165) },
      { id: 'doc-2', name: 'HSE_Compliance_Audit_Report.pdf', size: '2.8 MB', uploadedAt: addDaysToDateStr(TODAY, -166) },
      { id: 'doc-3', name: 'Performance_Compliance_Guarantee_Sinopec.pdf', size: '1.2 MB', uploadedAt: addDaysToDateStr(TODAY, -170) }
    ],
    notes: [
      { id: 'n-1', date: addDaysToDateStr(TODAY, -40), author: 'Engr. Asif Kamal (GM Drilling)', text: 'Rig operational efficiency is at 94.2%. Formulated plans for shifting to Qadirpur Well-65.' },
      { id: 'n-2', date: addDaysToDateStr(TODAY, -5), author: 'Noman Siddiqui (Procurement Officer)', text: 'Called vendor Zhang Wei to discuss renewal schedule options for subsequent wells.' }
    ],
    milestones: [
      { id: 'm-1', title: 'Rig Mobilization and Spudding Well Q-64', date: addDaysToDateStr(TODAY, -155), completed: true },
      { id: 'm-2', title: 'Target Depth TD of 3,850m Reached', date: addDaysToDateStr(TODAY, -90), completed: true },
      { id: 'm-3', title: 'Rig Skidding to Well Q-65', date: addDaysToDateStr(TODAY, -60), completed: true },
      { id: 'm-4', title: 'Completion of Drilling Operations & De-mobilization', date: addDaysToDateStr(TODAY, 9), completed: false }
    ],
    auditLogs: [
      { id: 'a-1', date: addDaysToDateStr(TODAY, -165), action: 'Contract Creation', operator: 'System Auto', details: 'Contract initialized following technical and operational evaluation approval.' },
      { id: 'a-2', date: addDaysToDateStr(TODAY, -15), action: 'Trigger 30-Day Expiry Notification', operator: 'System Scheduler', details: 'Notification alert dispatched to GM Drilling and Sinopec PK.' }
    ]
  },
  {
    id: 'C-2026-088',
    referenceNumber: 'CEMS/PROC-FE/PROD-2019/2026',
    title: 'Gas Purification Catalyst Supply - Uch Gas Plant',
    vendorName: 'Descon Engineering Limited',
    department: 'Production',
    startDate: addDaysToDateStr(TODAY, -120),
    endDate: addDaysToDateStr(TODAY, 3), // Expiring in 3 days!
    managerEmail: 'gm.prod@cems.example',
    status: 'Expiring',
    category: 'Consumables & Chemicals',
    description: 'Procurement and delivery of standard premium Molecular Sieve synthetic zeolite catalysts for H2S and CO2 removal dehydration columns at Uch Gas Field Plant II.',
    riskLevel: 'High',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, 3), TODAY),
    documents: [
      { id: 'doc-4', name: 'Descon_Uch_Catalyst_Agreement.pdf', size: '4.5 MB', uploadedAt: addDaysToDateStr(TODAY, -120) },
      { id: 'doc-5', name: 'Material_Safety_Data_Sheet_Zeolite.pdf', size: '1.9 MB', uploadedAt: addDaysToDateStr(TODAY, -121) }
    ],
    notes: [
      { id: 'n-3', date: addDaysToDateStr(TODAY, -4), author: 'Nabil Farooq (Uch Plant Manager)', text: 'Initial 50-ton batch of Catalyst has been charged in Dehydrator Unit B. Gas purity levels verified at 99.8%.' },
      { id: 'n-4', date: TODAY, author: 'Procurement Specialist', text: 'URGENT: Renewal or extended support agreement needed immediately. Delay in shipment may lead to Uch Field Plant II operating at partial load.' }
    ],
    milestones: [
      { id: 'm-5', title: 'First Batch Delivery (25 Tons)', date: addDaysToDateStr(TODAY, -105), completed: true },
      { id: 'm-6', title: 'Second Batch Delivery (25 Tons)', date: addDaysToDateStr(TODAY, -55), completed: true },
      { id: 'm-7', title: 'Performance Run Evaluation Report', date: addDaysToDateStr(TODAY, -6), completed: true }
    ],
    auditLogs: [
      { id: 'a-3', date: addDaysToDateStr(TODAY, -120), action: 'Approved and Activated', operator: 'Director Procurements', details: 'Activated under approved production operations schedule.' },
      { id: 'a-4', date: TODAY, action: '3-Day Alert Log', operator: 'System Service', details: 'System generated expiry reminder to Managing Director regarding Uch plant catalyst expiry.' }
    ]
  },
  {
    id: 'C-2025-044',
    referenceNumber: 'CEMS/PROC-LOG/VEH-1044/2025',
    title: 'Fleet Logistics and Heavy Transport Charter Services',
    vendorName: 'Descon Engineering Limited',
    department: 'Logistics',
    startDate: addDaysToDateStr(TODAY, -400),
    endDate: addDaysToDateStr(TODAY, -12), // Expired 12 days ago
    managerEmail: 'logistics.lead@cems.example',
    status: 'Expired',
    category: 'Logistics & Transportation',
    description: 'Long-term charter of trailers, cranes (up to 150-ton capacity), and prime movers for logistics mobilization between CEMS regional stores and fields (Kunnar, Chanda, Nashpa, Toot).',
    riskLevel: 'Medium',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, -12), TODAY),
    documents: [
      { id: 'doc-6', name: 'Fleet_Charter_Services_Descon.pdf', size: '18.1 MB', uploadedAt: addDaysToDateStr(TODAY, -403) }
    ],
    notes: [
      { id: 'n-5', date: addDaysToDateStr(TODAY, -20), author: 'Logistics Lead', text: 'Evaluating renewal proposals with logistics providers ahead of contract closeout.' }
    ],
    milestones: [
      { id: 'm-8', title: 'Mid-term Audit', date: addDaysToDateStr(TODAY, -200), completed: true }
    ],
    auditLogs: [
      { id: 'a-5', date: addDaysToDateStr(TODAY, -12), action: 'Contract Expired', operator: 'System Scheduler', details: 'Contract moved to Expired pool automatically following end date.' }
    ]
  },
  {
    id: 'C-2026-004',
    referenceNumber: 'CEMS/PROC-FD/SEIS-1122/2026',
    title: '3D Seismic Data Acquisition - Kohlu Exploration Block',
    vendorName: 'Schlumberger Seaco Inc.',
    department: 'Exploration',
    startDate: addDaysToDateStr(TODAY, -150),
    endDate: addDaysToDateStr(TODAY, 145), // Active
    managerEmail: 'exploration-dep@cems.example',
    status: 'Active',
    category: 'Seismic & Geological Surveys',
    description: 'Execution of high-definition 3D seismic acquisition, telemetry recording, and raw processing over 450 sq. km terrain in the Kohlu Tribal Territory, Balochistan. Complex safety and security protocols apply.',
    riskLevel: 'High',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, 145), TODAY),
    documents: [
      { id: 'doc-7', name: 'Seismic_Survey_Kohlu_Block_Agreement_Final.pdf', size: '24.2 MB', uploadedAt: addDaysToDateStr(TODAY, -160) },
      { id: 'doc-8', name: 'Security_Clearence_NOC_Balochistan_HomeDept.pdf', size: '1.4 MB', uploadedAt: addDaysToDateStr(TODAY, -165) }
    ],
    notes: [
      { id: 'n-6', date: addDaysToDateStr(TODAY, -80), author: 'Dr. Tariq Zaman (GM Exploration)', text: 'Acquisition is on-schedule. 60% of shot points completed with zero security or HSE incidents.' }
    ],
    milestones: [
      { id: 'm-9', title: 'NOC Approval and Security Mobilization', date: addDaysToDateStr(TODAY, -140), completed: true },
      { id: 'm-10', title: '50% Data Acquisition Achieved', date: addDaysToDateStr(TODAY, -21), completed: true },
      { id: 'm-11', title: 'Data Processing Handover', date: addDaysToDateStr(TODAY, 130), completed: false }
    ],
    auditLogs: [
      { id: 'a-6', date: addDaysToDateStr(TODAY, -155), action: 'Approved By GM Exploration', operator: 'Dr. Tariq Zaman', details: 'Authorized block exploration technical charter.' }
    ]
  },
  {
    id: 'C-2026-041',
    referenceNumber: 'CEMS/PROC-HSE/ENV-0311/2026',
    title: 'HSE Environmental Impact Assessment & Safety Monitoring',
    vendorName: 'Halliburton Worldwide Limited',
    department: 'HSE (Health, Safety, Env)',
    startDate: addDaysToDateStr(TODAY, -95),
    endDate: addDaysToDateStr(TODAY, 268), // Active
    managerEmail: 'hse.director@cems.example',
    status: 'Active',
    category: 'Consulting & Studies',
    description: 'Quarterly environmental compliance auditing, emissions mapping, groundwater risk modelling, and HSE drills monitoring across all active fields in Sindh and Punjab.',
    riskLevel: 'Medium',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, 268), TODAY),
    documents: [
      { id: 'doc-9', name: 'Halliburton_HSE_EIA_2026_Services.pdf', size: '6.7 MB', uploadedAt: addDaysToDateStr(TODAY, -100) }
    ],
    notes: [
      { id: 'n-7', date: addDaysToDateStr(TODAY, -25), author: 'HSE Director', text: 'Q1 environmental audit report received. Minimal leakage levels noted in Kunnar-8.' }
    ],
    milestones: [
      { id: 'm-12', title: 'Q1 Compliance Audit and Reporting', date: addDaysToDateStr(TODAY, -6), completed: true },
      { id: 'm-13', title: 'Q2 Compliance Audit', date: addDaysToDateStr(TODAY, 85), completed: false }
    ],
    auditLogs: []
  },
  {
    id: 'C-2026-101',
    referenceNumber: 'CEMS/PROC-FD/MUD-9201/2026',
    title: 'Supply of Bentonite and Drilling Mud Additives',
    vendorName: 'Mari Petroleum Services',
    department: 'Drilling',
    startDate: addDaysToDateStr(TODAY, -65),
    endDate: addDaysToDateStr(TODAY, 298), // Active
    managerEmail: 'drilling.supply@cems.example',
    status: 'Active',
    category: 'Consumables & Chemicals',
    description: 'Procurement of API standard drilling mud, barites, lignosulfonates, and synthetic lubricants for high-pressure high-temperature (HPHT) exploratory wells in the Kohat Basin.',
    riskLevel: 'Medium',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, 298), TODAY),
    documents: [
      { id: 'doc-10', name: 'Mud_Chemicals_Agreement_MPS.pdf', size: '3.9 MB', uploadedAt: addDaysToDateStr(TODAY, -75) }
    ],
    notes: [],
    milestones: [],
    auditLogs: []
  },
  {
    id: 'C-2026-115',
    referenceNumber: 'CEMS/PROC-PMR/WELL-4055/2026',
    title: 'Well Logging and Wireline Operations - Nashpa Field',
    vendorName: 'Halliburton Worldwide Limited',
    department: 'Production',
    startDate: addDaysToDateStr(TODAY, -5),
    endDate: addDaysToDateStr(TODAY, 360), // Active
    managerEmail: 'gm.prod@cems.example',
    status: 'Active',
    category: 'Exploration & Production Services',
    description: 'High-tech wireline logging, casing perforations, hydraulic fracturing instrumentation, and pressure testing support for standard production enhancement at Nashpa Well-12.',
    riskLevel: 'High',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, 360), TODAY),
    documents: [
      { id: 'doc-11', name: 'Halliburton_Nashpa_Logging_Scope.pdf', size: '15.2 MB', uploadedAt: addDaysToDateStr(TODAY, -10) }
    ],
    notes: [],
    milestones: [
      { id: 'm-14', title: 'Wireline Unit Mobilization to Nashpa Well-12', date: addDaysToDateStr(TODAY, -1), completed: true }
    ],
    auditLogs: [
      { id: 'a-7', date: addDaysToDateStr(TODAY, -8), action: 'Approved & Signed', operator: 'GM Production', details: 'Authorized wireline logging operations contract for Nashpa Field.' }
    ]
  },
  {
    id: 'C-2026-012',
    referenceNumber: 'CEMS/PROC-CIV/BLDG-0419/2026',
    title: 'Civil Construction of Field Offices & Base Camps - Chanda Field',
    vendorName: 'Descon Engineering Limited',
    department: 'Procurement',
    startDate: addDaysToDateStr(TODAY, -175),
    endDate: addDaysToDateStr(TODAY, 24), // Expiring within 30 days
    managerEmail: 'procurement.civils@cems.example',
    status: 'Expiring',
    category: 'Civil Works',
    description: 'Engineering, Procurement, and Construction (EPC) of blast-resistant modular offices, guard towers, secure perimeters, and containerized living camps at the Chanda Field Exploration hub.',
    riskLevel: 'Medium',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, 24), TODAY),
    documents: [
      { id: 'doc-12', name: 'EPC_Chanda_Camp_Civil_Descon.pdf', size: '10.5 MB', uploadedAt: addDaysToDateStr(TODAY, -177) }
    ],
    notes: [
      { id: 'n-8', date: addDaysToDateStr(TODAY, -20), author: 'Civils Engineer', text: 'Construction is 85% complete. Interior cabling and HVAC installations currently underway.' }
    ],
    milestones: [
      { id: 'm-15', title: 'Civil Foundation Works', date: addDaysToDateStr(TODAY, -140), completed: true },
      { id: 'm-16', title: 'Structure Super Assembly', date: addDaysToDateStr(TODAY, -65), completed: true },
      { id: 'm-17', title: 'Final Handover', date: addDaysToDateStr(TODAY, 24), completed: false }
    ],
    auditLogs: []
  },
  {
    id: 'C-2026-130',
    referenceNumber: 'CEMS/PROC-FD/CBL-1209/2026',
    title: 'Pipeline Integrity Verification and Intelligent Pigging',
    vendorName: 'Sinopec Drilling Pakistan Ltd.',
    department: 'Production',
    startDate: addDaysToDateStr(TODAY, -35),
    endDate: addDaysToDateStr(TODAY, 178), // Active
    managerEmail: 'pipeline.integrity@cems.example',
    status: 'Active',
    category: 'Exploration & Production Services',
    description: 'Intelligent magnetic flux leakage (MFL) pigging, ultrasonic crack inspection, and wall-thickness monitoring of the 48km main gas delivery trunk line from Uch Field to Guddu Thermal Power Plant.',
    riskLevel: 'High',
    reminderSchedule: buildReminderSchedule(addDaysToDateStr(TODAY, 178), TODAY),
    documents: [
      { id: 'doc-13', name: 'Intelligent_Pigging_Uch_Guddu_Sinopec.pdf', size: '8.4 MB', uploadedAt: addDaysToDateStr(TODAY, -42) }
    ],
    notes: [],
    milestones: [],
    auditLogs: []
  }
];

export const INITIAL_AUDIT_TRAIL: AuditTrailEntry[] = [
  {
    id: 'AT-9021',
    timestamp: `${TODAY}T07:15:30Z`,
    action: 'Email Dispatch',
    category: 'Notifications',
    operator: 'System Automator',
    targetId: 'C-2026-088',
    targetName: 'Gas Purification Catalyst Supply - Uch Gas Plant',
    newValues: '3-Day Expiry Reminder sent to GM Production & Descon HQ.'
  },
  {
    id: 'AT-9020',
    timestamp: `${addDaysToDateStr(TODAY, -1)}T14:22:11Z`,
    action: 'Document Uploaded',
    category: 'Contracts',
    operator: 'Noman Siddiqui (Procurement)',
    targetId: 'C-2026-115',
    targetName: 'Well Logging and Wireline Operations - Nashpa Field',
    newValues: 'Uploaded: Halliburton_Nashpa_Logging_Scope.pdf'
  },
  {
    id: 'AT-9019',
    timestamp: `${addDaysToDateStr(TODAY, -1)}T12:00:00Z`,
    action: 'Status Automated',
    category: 'Contracts',
    operator: 'System Cron Service',
    targetId: 'C-2025-044',
    targetName: 'Fleet Logistics and Heavy Transport Charter Services',
    prevValues: 'Status: Active',
    newValues: 'Status: Expired'
  },
  {
    id: 'AT-9018',
    timestamp: `${addDaysToDateStr(TODAY, -2)}T09:30:15Z`,
    action: 'Contract Updated',
    category: 'Contracts',
    operator: 'Asif Kamal (GM Drilling)',
    targetId: 'C-2026-091',
    targetName: 'Drilling Rig Services - Qadirpur Gas Field (Rig-85)',
    prevValues: 'Milestone [m-3] Rig Skidding to Well Q-65 status: Incomplete',
    newValues: 'Milestone [m-3] Rig Skidding to Well Q-65 status: Completed'
  },
  {
    id: 'AT-9017',
    timestamp: `${addDaysToDateStr(TODAY, -4)}T16:45:00Z`,
    action: 'Contract Approved',
    category: 'Contracts',
    operator: 'Managing Director CEMS',
    targetId: 'C-2026-130',
    targetName: 'Pipeline Integrity Verification and Intelligent Pigging',
    prevValues: 'Status: Draft',
    newValues: 'Status: Active'
  },
  {
    id: 'AT-9016',
    timestamp: `${addDaysToDateStr(TODAY, -5)}T10:11:22Z`,
    action: 'SMTP Connection Reset',
    category: 'System Configuration',
    operator: 'Administrator',
    prevValues: 'Host: old-smtp.cems.local',
    newValues: 'Host: mail.cems.example (Port 587 TLS)'
  }
];

export const INITIAL_SYSTEM_LOGS: SystemLogEntry[] = [
  {
    id: 'L-1011',
    timestamp: `${TODAY}T07:45:00Z`,
    level: 'success',
    module: 'System Initializer',
    message: 'All system services started successfully. Database cache verified. Memory consumption at 14%.'
  },
  {
    id: 'L-1010',
    timestamp: `${TODAY}T07:44:59Z`,
    level: 'info',
    module: 'HSE Scanner',
    message: 'HSE standard compliance checks completed for active exploration blocks. Zero violations found.'
  },
  {
    id: 'L-1009',
    timestamp: `${TODAY}T07:40:02Z`,
    level: 'warn',
    module: 'Contract Scheduler',
    message: 'Contract CEMS/PROC-FE/PROD-2019/2026 (Uch Gas Catalyst) expires in 3 days. Elevated warning level triggered.'
  },
  {
    id: 'L-1008',
    timestamp: `${TODAY}T07:15:32Z`,
    level: 'success',
    module: 'Email Daemon',
    message: 'Sent Uch Gas Plant expiry alert to Descon HQ and Production GM (gm.prod@cems.example).'
  },
  {
    id: 'L-1007',
    timestamp: `${addDaysToDateStr(TODAY, -1)}T23:59:59Z`,
    level: 'info',
    module: 'Data Archiver',
    message: 'Daily localized JSON backup compressed and saved to backup vault.'
  },
  {
    id: 'L-1006',
    timestamp: `${addDaysToDateStr(TODAY, -1)}T12:00:01Z`,
    level: 'warn',
    module: 'Contract Daemon',
    message: 'Fleet Logistics and Heavy Transport Charter contract has officially passed its end date. Status altered to Expired.'
  },
  {
    id: 'L-1005',
    timestamp: `${addDaysToDateStr(TODAY, -2)}T18:00:00Z`,
    level: 'error',
    module: 'SMTP Transporter',
    message: 'Failed to send scheduled report draft to exploration-dep@cems.example. Reason: Connection timeout on port 465.'
  },
  {
    id: 'L-1004',
    timestamp: `${addDaysToDateStr(TODAY, -2)}T18:01:10Z`,
    level: 'success',
    module: 'SMTP Transporter',
    message: 'SMTP retry successful. Outbox message dispatched securely after switching connection channel.'
  }
];

export const INITIAL_EMAIL_LOGS: EmailNotificationLog[] = [
  {
    id: 'EM-921',
    date: `${TODAY} 07:15`,
    recipient: 'haroon.rasheed@example.com',
    subject: 'URGENT: Contract Expiry Notice (3 Days Remaining) - Zeolite Catalyst',
    status: 'Sent',
    contractId: 'C-2026-088',
    contractTitle: 'Gas Purification Catalyst Supply - Uch Gas Plant',
    retryCount: 0
  },
  {
    id: 'EM-920',
    date: `${TODAY} 07:15`,
    recipient: 'gm.prod@cems.example',
    subject: 'CRITICAL WARNING: Uch Gas Plant Molecular Sieve Contract Expiry in 3 Days',
    status: 'Sent',
    contractId: 'C-2026-088',
    contractTitle: 'Gas Purification Catalyst Supply - Uch Gas Plant',
    retryCount: 0
  },
  {
    id: 'EM-919',
    date: `${TODAY} 06:00`,
    recipient: 'gm.dril@cems.example',
    subject: 'Contract Expiry Notice (15 Days Remaining) - Rig-85 Sinopec',
    status: 'Sent',
    contractId: 'C-2026-091',
    contractTitle: 'Drilling Rig Services - Qadirpur Gas Field (Rig-85)',
    retryCount: 0
  },
  {
    id: 'EM-918',
    date: `${addDaysToDateStr(TODAY, -2)} 18:00`,
    recipient: 'exploration-dep@cems.example',
    subject: 'Monthly Exploration Block Contract Renewal Status Report',
    status: 'Sent',
    contractId: 'C-2026-004',
    contractTitle: '3D Seismic Data Acquisition - Kohlu Exploration Block',
    retryCount: 1
  },
  {
    id: 'EM-917',
    date: `${addDaysToDateStr(TODAY, -15)} 06:00`,
    recipient: 'z.wei@example.com',
    subject: 'Contract Expiry Notice (30 Days Remaining) - Rig-85 Charter Agreement',
    status: 'Sent',
    contractId: 'C-2026-091',
    contractTitle: 'Drilling Rig Services - Qadirpur Gas Field (Rig-85)',
    retryCount: 0
  }
];
