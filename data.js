/* ==========================================================================
   Mediqo — Demo Clinic Dataset & Administrative Routing Rules
   ========================================================================== */

(function (global) {
  'use strict';

  const COMMERCIAL = {
    usdRate: 84,
    pilotPriceInr: 18000,
    pilotDurationWeeks: 4,
    monthlyPerClinicInr: 9500,
    defaultConsultFeeInr: 600,
    networkThresholdClinics: 3,
    volumeDiscounts: [
      { minClinics: 10, discount: 0.20, label: '20% network volume discount' },
      { minClinics: 5, discount: 0.12, label: '12% multi-branch discount' },
      { minClinics: 3, discount: 0.06, label: '6% expansion discount' }
    ]
  };

  const BRANCHES = [
    {
      id: 'indiranagar',
      name: 'Indiranagar Main',
      code: 'BLR-IND-01',
      prefix: 'IND',
      address: '100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru',
      phone: '+91 80 4123 8800',
      hours: '08:30 AM – 08:30 PM',
      metrics: {
        doctorsCount: 4,
        dailyVisits: 68,
        utilizationPct: 86,
        noShowBeforePct: 22,
        noShowAfterPct: 8,
        noShowReductionPct: 64,
        waitDropMins: 19,
        monthlyRecoveredInr: 142000,
        status: 'Live · Flagship'
      }
    },
    {
      id: 'koramangala',
      name: 'Koramangala Annex',
      code: 'BLR-KRM-02',
      prefix: 'KRM',
      address: '80 Feet Road, 4th Block, Koramangala, Bengaluru',
      phone: '+91 80 4156 2210',
      hours: '09:00 AM – 08:00 PM',
      metrics: {
        doctorsCount: 3,
        dailyVisits: 49,
        utilizationPct: 79,
        noShowBeforePct: 24,
        noShowAfterPct: 10,
        noShowReductionPct: 58,
        waitDropMins: 16,
        monthlyRecoveredInr: 104500,
        status: 'Live · Active'
      }
    },
    {
      id: 'whitefield',
      name: 'Whitefield Clinic',
      code: 'BLR-WFD-03',
      prefix: 'WFD',
      address: 'ITPL Main Road, Brookefield, Whitefield, Bengaluru',
      phone: '+91 80 4190 7740',
      hours: '08:00 AM – 09:00 PM',
      metrics: {
        doctorsCount: 3,
        dailyVisits: 54,
        utilizationPct: 82,
        noShowBeforePct: 26,
        noShowAfterPct: 9,
        noShowReductionPct: 65,
        waitDropMins: 21,
        monthlyRecoveredInr: 128000,
        status: 'Live · Corporate Tie-up'
      }
    }
  ];

  const DOCTORS = [
    // Indiranagar Main
    {
      id: 'doc-ananya',
      branchId: 'indiranagar',
      name: 'Dr. Ananya Nair',
      specialty: 'Internal Medicine',
      qualifications: 'MBBS, MD (Medicine)',
      room: 'Room 101',
      feeInr: 700,
      nextSlot: '10:45 AM'
    },
    {
      id: 'doc-rajesh',
      branchId: 'indiranagar',
      name: 'Dr. Rajesh Kulkarni',
      specialty: 'Cardiology',
      qualifications: 'MBBS, DM (Cardiology)',
      room: 'Room 102',
      feeInr: 1200,
      nextSlot: '11:15 AM'
    },
    {
      id: 'doc-meera',
      branchId: 'indiranagar',
      name: 'Dr. Meera Subramanian',
      specialty: 'Pediatrics',
      qualifications: 'MBBS, MD (Pediatrics)',
      room: 'Room 103',
      feeInr: 650,
      nextSlot: '10:30 AM'
    },
    {
      id: 'doc-vikram',
      branchId: 'indiranagar',
      name: 'Dr. Vikram Deshmukh',
      specialty: 'Dermatology',
      qualifications: 'MBBS, DVD, DNB',
      room: 'Room 104',
      feeInr: 800,
      nextSlot: '12:00 PM'
    },

    // Koramangala Annex
    {
      id: 'doc-rohan',
      branchId: 'koramangala',
      name: 'Dr. Rohan Shetty',
      specialty: 'General Physician',
      qualifications: 'MBBS, DNB (Family Med)',
      room: 'Room 201',
      feeInr: 550,
      nextSlot: '10:30 AM'
    },
    {
      id: 'doc-priya',
      branchId: 'koramangala',
      name: 'Dr. Priya Menon',
      specialty: 'Orthopedics',
      qualifications: 'MBBS, MS (Ortho)',
      room: 'Room 202',
      feeInr: 900,
      nextSlot: '11:30 AM'
    },
    {
      id: 'doc-kavitha',
      branchId: 'koramangala',
      name: 'Dr. Kavitha Rao',
      specialty: 'ENT & Allergy',
      qualifications: 'MBBS, MS (ENT)',
      room: 'Room 203',
      feeInr: 750,
      nextSlot: '11:00 AM'
    },

    // Whitefield Clinic
    {
      id: 'doc-siddharth',
      branchId: 'whitefield',
      name: 'Dr. Siddharth Iyer',
      specialty: 'Internal Medicine',
      qualifications: 'MBBS, MD (Internal Med)',
      room: 'Room 301',
      feeInr: 700,
      nextSlot: '10:15 AM'
    },
    {
      id: 'doc-neha',
      branchId: 'whitefield',
      name: 'Dr. Neha Kapoor',
      specialty: 'Pediatrics',
      qualifications: 'MBBS, DCH, DNB',
      room: 'Room 302',
      feeInr: 650,
      nextSlot: '11:00 AM'
    },
    {
      id: 'doc-arjun',
      branchId: 'whitefield',
      name: 'Dr. Arjun Verma',
      specialty: 'Cardiology',
      qualifications: 'MBBS, MD, DM (Cardio)',
      room: 'Room 303',
      feeInr: 1200,
      nextSlot: '11:45 AM'
    }
  ];

  const TRIAGE_COMPLAINTS = [
    {
      id: 'fever',
      title: 'Fever & Body Ache',
      subtitle: 'Viral, dengue/malaria check, fatigue',
      specialty: 'Internal Medicine',
      fallbackSpecialty: 'General Physician',
      baseScore: 2,
      redFlags: [
        { id: 'rf-high-fever', label: 'Temperature above 103°F (39.4°C) for 48h+' },
        { id: 'rf-breathing', label: 'Shortness of breath or persistent cough' },
        { id: 'rf-confusion', label: 'Drowsiness, confusion, or severe headache' },
        { id: 'rf-bleeding', label: 'Unusual rash, gum bleeding, or persistent vomiting' }
      ],
      prepChecklist: [
        'Note latest thermometer reading (if available) and any recent medications reported',
        'Collect any recent CBC / lab reports patient brought along',
        'Record current medication list and patient-reported drug allergies',
        'Offer a mask at reception and seat patient comfortably while awaiting staff check'
      ]
    },
    {
      id: 'chest',
      title: 'Chest Discomfort / Palpitations',
      subtitle: 'Tightness, pressure, skipped beats',
      specialty: 'Cardiology',
      fallbackSpecialty: 'Internal Medicine',
      baseScore: 4,
      redFlags: [
        { id: 'rf-radiating', label: 'Pain radiating to left arm, jaw, or back' },
        { id: 'rf-sweating', label: 'Cold sweats, nausea, or sudden breathlessness' },
        { id: 'rf-fainting', label: 'Dizziness, lightheadedness, or fainting episode' },
        { id: 'rf-rest-pain', label: 'Pressure lasting more than 10 minutes at rest' }
      ],
      prepChecklist: [
        'Alert nursing/clinical staff immediately for review per clinic protocol',
        'Confirm with duty clinician whether diagnostic room prep is needed',
        'Gather any prior reports or medication list patient brought along',
        'Seat patient near the reception/nursing desk; escalate emergency signs to 108 / 112'
      ]
    },
    {
      id: 'skin',
      title: 'Skin Rash / Allergy',
      subtitle: 'Hives, itching, redness, eczema flare',
      specialty: 'Dermatology',
      fallbackSpecialty: 'General Physician',
      baseScore: 1,
      redFlags: [
        { id: 'rf-swelling', label: 'Swelling of lips, tongue, eyelids, or throat' },
        { id: 'rf-wheeze', label: 'Difficulty breathing, wheezing, or hoarse voice' },
        { id: 'rf-blister', label: 'Blistering, peeling skin, or fever with rash' },
        { id: 'rf-rapid', label: 'Rapidly spreading rash after new drug or bite' }
      ],
      prepChecklist: [
        'Note any new medications, skincare products, or exposures reported in last 72h',
        'Collect any prior photos or referral notes patient wishes to share with the clinician',
        'Log any recent medications reported by the patient for clinician review',
        'Check prior allergy card or dermatology prescription on file'
      ]
    },
    {
      id: 'pediatric',
      title: 'Pediatric Cough & Cold',
      subtitle: 'Infants, toddlers & school-age kids',
      specialty: 'Pediatrics',
      fallbackSpecialty: 'General Physician',
      baseScore: 2,
      redFlags: [
        { id: 'rf-retractions', label: 'Fast breathing or chest pulling in while breathing' },
        { id: 'rf-feeding', label: 'Refusing fluids/feeds or fewer wet diapers' },
        { id: 'rf-infant-fever', label: 'Infant under 3 months with fever ≥ 100.4°F' },
        { id: 'rf-lethargy', label: 'Unusual irritability, lethargy, or bluish lips' }
      ],
      prepChecklist: [
        'Request child vaccination booklet and prior visit records',
        'Note parent-reported onset date and visit reason for the clinician',
        'Log any medications parent reports giving today for staff review',
        'Seat family in quiet pediatric waiting corner'
      ]
    },
    {
      id: 'joint',
      title: 'Joint / Back Pain',
      subtitle: 'Sprain, stiffness, disc or knee pain',
      specialty: 'Orthopedics',
      fallbackSpecialty: 'General Physician',
      baseScore: 1,
      redFlags: [
        { id: 'rf-trauma', label: 'Severe pain after fall, road accident, or deformity' },
        { id: 'rf-numbness', label: 'Leg numbness, tingling, or loss of bowel/bladder control' },
        { id: 'rf-hot-joint', label: 'Hot, swollen, red joint accompanied by fever' },
        { id: 'rf-weightbear', label: 'Unable to bear weight or move affected limb' }
      ],
      prepChecklist: [
        'Request any previous imaging reports (film/PDF) brought by patient',
        'Note any recent medications reported by the patient',
        'Provide wheelchair assistance at reception if mobility is limited',
        'Note patient-reported injury date or visit context'
      ]
    },
    {
      id: 'followup',
      title: 'Routine Follow-up / Rx Refill',
      subtitle: 'Lab review, BP/sugar check, meds',
      specialty: 'Internal Medicine',
      fallbackSpecialty: 'General Physician',
      baseScore: 0,
      redFlags: [
        { id: 'rf-uncontrolled', label: 'BP ≥ 180/120 mmHg or blood sugar ≥ 350 mg/dL' },
        { id: 'rf-side-effect', label: 'New dizziness, swelling, or severe medication side effect' },
        { id: 'rf-new-pain', label: 'New chest pain, breathlessness, or blurred vision' }
      ],
      prepChecklist: [
        'Pull latest lab panel (HbA1c, lipid profile, thyroid, CBC) from clinic records',
        'Collect patient home BP/glucose log if brought along',
        'Confirm remaining tablet count for clinician refill review',
        'Verify preferred pharmacy or clinic dispensary pickup'
      ]
    }
  ];

  function createInitialQueue() {
    return [
      // Indiranagar Main (10 patients)
      {
        id: 'q-ind-101',
        branchId: 'indiranagar',
        token: 'IND-101',
        patientName: 'Aarav Sharma',
        age: 38,
        gender: 'M',
        phone: '+91 98450 11204',
        complaint: 'Persistent dry fever & body ache (2 days)',
        triageTier: 'priority',
        doctorId: 'doc-ananya',
        scheduledTime: '09:00 AM',
        checkInTime: '08:54 AM',
        status: 'completed',
        risk: 'low',
        source: 'WhatsApp',
        followUpSent: false,
        notes: 'CBC advised, reviewed post-visit.'
      },
      {
        id: 'q-ind-102',
        branchId: 'indiranagar',
        token: 'IND-102',
        patientName: 'Deepika Reddy',
        age: 56,
        gender: 'F',
        phone: '+91 98801 44329',
        complaint: 'Mild chest tightness on stairs',
        triageTier: 'urgent',
        doctorId: 'doc-rajesh',
        scheduledTime: '09:30 AM',
        checkInTime: '09:18 AM',
        status: 'in_consultation',
        risk: 'low',
        source: 'Admin Intake',
        followUpSent: false,
        notes: 'ECG completed at bay 1, vitals handed to Dr. Kulkarni.'
      },
      {
        id: 'q-ind-103',
        branchId: 'indiranagar',
        token: 'IND-103',
        patientName: 'Vihaan Nair',
        age: 5,
        gender: 'M',
        phone: '+91 99002 67812',
        complaint: 'Pediatric cough & low-grade fever',
        triageTier: 'priority',
        doctorId: 'doc-meera',
        scheduledTime: '09:45 AM',
        checkInTime: '09:40 AM',
        status: 'waiting',
        risk: 'low',
        source: 'WhatsApp',
        followUpSent: false,
        notes: 'Accompanied by mother; temperature 99.8°F at desk.'
      },
      {
        id: 'q-ind-104',
        branchId: 'indiranagar',
        token: 'IND-104',
        patientName: 'Suresh Patel',
        age: 62,
        gender: 'M',
        phone: '+91 98452 77019',
        complaint: 'HbA1c review & BP medication refill',
        triageTier: 'routine',
        doctorId: 'doc-ananya',
        scheduledTime: '10:00 AM',
        checkInTime: '09:52 AM',
        status: 'waiting',
        risk: 'low',
        source: 'Phone',
        followUpSent: false,
        notes: 'Lab report uploaded via WhatsApp.'
      },
      {
        id: 'q-ind-105',
        branchId: 'indiranagar',
        token: 'IND-105',
        patientName: 'Fatima Khan',
        age: 29,
        gender: 'F',
        phone: '+91 97400 88214',
        complaint: 'Urticarial skin rash on forearms',
        triageTier: 'priority',
        doctorId: 'doc-vikram',
        scheduledTime: '10:15 AM',
        checkInTime: '10:08 AM',
        status: 'in_consultation',
        risk: 'low',
        source: 'Walk-in',
        followUpSent: false,
        notes: 'Started after seafood dinner; no airway symptoms.'
      },
      {
        id: 'q-ind-106',
        branchId: 'indiranagar',
        token: 'IND-106',
        patientName: 'Karthik Gopal',
        age: 41,
        gender: 'M',
        phone: '+91 99804 51092',
        complaint: 'Palpitations & poor sleep (4 days)',
        triageTier: 'priority',
        doctorId: 'doc-rajesh',
        scheduledTime: '10:30 AM',
        checkInTime: '—',
        status: 'scheduled',
        risk: 'medium',
        source: 'WhatsApp',
        followUpSent: false,
        notes: '24h WhatsApp confirmed; 2h nudge sent.'
      },
      {
        id: 'q-ind-107',
        branchId: 'indiranagar',
        token: 'IND-107',
        patientName: 'Pooja Joshi',
        age: 33,
        gender: 'F',
        phone: '+91 96111 30482',
        complaint: 'Eczema flare-up follow-up',
        triageTier: 'routine',
        doctorId: 'doc-vikram',
        scheduledTime: '10:45 AM',
        checkInTime: '—',
        status: 'scheduled',
        risk: 'high',
        source: 'Phone',
        followUpSent: false,
        notes: 'Unconfirmed 2h reminder · prior missed visit last month.'
      },
      {
        id: 'q-ind-108',
        branchId: 'indiranagar',
        token: 'IND-108',
        patientName: 'Rohan Malhotra',
        age: 47,
        gender: 'M',
        phone: '+91 98860 99310',
        complaint: 'Routine annual executive check',
        triageTier: 'routine',
        doctorId: 'doc-ananya',
        scheduledTime: '09:15 AM',
        checkInTime: '—',
        status: 'no_show',
        risk: 'high',
        source: 'WhatsApp',
        followUpSent: true,
        notes: 'Auto missed-visit recovery SMS sent at 09:30 AM.'
      },
      {
        id: 'q-ind-109',
        branchId: 'indiranagar',
        token: 'IND-109',
        patientName: 'Anvi Krishnan',
        age: 8,
        gender: 'F',
        phone: '+91 98451 66402',
        complaint: 'School fitness certificate & cold',
        triageTier: 'routine',
        doctorId: 'doc-meera',
        scheduledTime: '11:00 AM',
        checkInTime: '—',
        status: 'scheduled',
        risk: 'low',
        source: 'WhatsApp',
        followUpSent: false,
        notes: 'Parent confirmed arrival via WhatsApp.'
      },
      {
        id: 'q-ind-110',
        branchId: 'indiranagar',
        token: 'IND-110',
        patientName: 'Harish Bhat',
        age: 68,
        gender: 'M',
        phone: '+91 94480 23145',
        complaint: 'BP spike 168/102 & lightheadedness',
        triageTier: 'urgent',
        doctorId: 'doc-ananya',
        scheduledTime: '10:20 AM',
        checkInTime: '10:19 AM',
        status: 'waiting',
        risk: 'low',
        source: 'Admin Intake',
        followUpSent: false,
        notes: 'Seated near nursing station; repeat BP in 10 min.'
      },

      // Koramangala Annex (6 patients)
      {
        id: 'q-krm-201',
        branchId: 'koramangala',
        token: 'KRM-201',
        patientName: 'Divya Menon',
        age: 31,
        gender: 'F',
        phone: '+91 98455 21908',
        complaint: 'Sinus congestion & ear blockage',
        triageTier: 'routine',
        doctorId: 'doc-kavitha',
        scheduledTime: '09:30 AM',
        checkInTime: '09:25 AM',
        status: 'completed',
        risk: 'low',
        source: 'WhatsApp',
        followUpSent: false,
        notes: 'Steam inhalation + nasal spray prescribed.'
      },
      {
        id: 'q-krm-202',
        branchId: 'koramangala',
        token: 'KRM-202',
        patientName: 'Manish Agarwal',
        age: 45,
        gender: 'M',
        phone: '+91 99001 44012',
        complaint: 'Lower back spasm after lifting',
        triageTier: 'priority',
        doctorId: 'doc-priya',
        scheduledTime: '10:00 AM',
        checkInTime: '09:50 AM',
        status: 'in_consultation',
        risk: 'low',
        source: 'Walk-in',
        followUpSent: false,
        notes: 'Wheelchair offered; no numbness in legs.'
      },
      {
        id: 'q-krm-203',
        branchId: 'koramangala',
        token: 'KRM-203',
        patientName: 'Sneha Kulkarni',
        age: 26,
        gender: 'F',
        phone: '+91 97390 11882',
        complaint: 'Viral fever & sore throat (3 days)',
        triageTier: 'priority',
        doctorId: 'doc-rohan',
        scheduledTime: '10:15 AM',
        checkInTime: '10:12 AM',
        status: 'waiting',
        risk: 'low',
        source: 'Admin Intake',
        followUpSent: false,
        notes: 'Temp 100.6°F; awaiting room 201.'
      },
      {
        id: 'q-krm-204',
        branchId: 'koramangala',
        token: 'KRM-204',
        patientName: 'Prakash Rao',
        age: 59,
        gender: 'M',
        phone: '+91 98440 77621',
        complaint: 'Left knee swelling & stiffness',
        triageTier: 'routine',
        doctorId: 'doc-priya',
        scheduledTime: '10:45 AM',
        checkInTime: '—',
        status: 'scheduled',
        risk: 'high',
        source: 'Phone',
        followUpSent: false,
        notes: 'No reply to 2h WhatsApp arrival nudge.'
      },
      {
        id: 'q-krm-205',
        branchId: 'koramangala',
        token: 'KRM-205',
        patientName: 'Meghna Das',
        age: 34,
        gender: 'F',
        phone: '+91 99862 55319',
        complaint: 'Allergic rhinitis follow-up',
        triageTier: 'routine',
        doctorId: 'doc-kavitha',
        scheduledTime: '11:00 AM',
        checkInTime: '—',
        status: 'scheduled',
        risk: 'medium',
        source: 'WhatsApp',
        followUpSent: false,
        notes: 'Confirmed yesterday; on the way.'
      },
      {
        id: 'q-krm-206',
        branchId: 'koramangala',
        token: 'KRM-206',
        patientName: 'Tarun Sinha',
        age: 29,
        gender: 'M',
        phone: '+91 96320 98211',
        complaint: 'Routine blood test discussion',
        triageTier: 'routine',
        doctorId: 'doc-rohan',
        scheduledTime: '09:45 AM',
        checkInTime: '—',
        status: 'no_show',
        risk: 'high',
        source: 'WhatsApp',
        followUpSent: true,
        notes: 'Missed slot; recovery WhatsApp triggered automatically.'
      },

      // Whitefield Clinic (6 patients)
      {
        id: 'q-wfd-301',
        branchId: 'whitefield',
        token: 'WFD-301',
        patientName: 'Ritu Chatterjee',
        age: 36,
        gender: 'F',
        phone: '+91 98805 60122',
        complaint: 'Corporate annual thyroid & fatigue review',
        triageTier: 'routine',
        doctorId: 'doc-siddharth',
        scheduledTime: '09:00 AM',
        checkInTime: '08:55 AM',
        status: 'completed',
        risk: 'low',
        source: 'Corporate Portal',
        followUpSent: false,
        notes: 'Corporate tie-up employee (TechPark Tower B).'
      },
      {
        id: 'q-wfd-302',
        branchId: 'whitefield',
        token: 'WFD-302',
        patientName: 'Reyansh Gupta',
        age: 3,
        gender: 'M',
        phone: '+91 99450 33190',
        complaint: 'Wheezing cough & disturbed sleep',
        triageTier: 'urgent',
        doctorId: 'doc-neha',
        scheduledTime: '09:45 AM',
        checkInTime: '09:38 AM',
        status: 'in_consultation',
        risk: 'low',
        source: 'Admin Intake',
        followUpSent: false,
        notes: 'SpO2 97% at desk; nebulizer bay prepped.'
      },
      {
        id: 'q-wfd-303',
        branchId: 'whitefield',
        token: 'WFD-303',
        patientName: 'Sanjay Menon',
        age: 54,
        gender: 'M',
        phone: '+91 98451 88760',
        complaint: 'High BP & intermittent chest heaviness',
        triageTier: 'urgent',
        doctorId: 'doc-arjun',
        scheduledTime: '10:15 AM',
        checkInTime: '10:06 AM',
        status: 'waiting',
        risk: 'low',
        source: 'Admin Intake',
        followUpSent: false,
        notes: 'ECG strip attached to chart.'
      },
      {
        id: 'q-wfd-304',
        branchId: 'whitefield',
        token: 'WFD-304',
        patientName: 'Lakshmi Narayanan',
        age: 65,
        gender: 'F',
        phone: '+91 94490 55412',
        complaint: 'Diabetes & cholesterol medication review',
        triageTier: 'routine',
        doctorId: 'doc-siddharth',
        scheduledTime: '10:30 AM',
        checkInTime: '10:22 AM',
        status: 'waiting',
        risk: 'low',
        source: 'WhatsApp',
        followUpSent: false,
        notes: 'Fasting sugar 132 mg/dL.'
      },
      {
        id: 'q-wfd-305',
        branchId: 'whitefield',
        token: 'WFD-305',
        patientName: 'Kiran Desai',
        age: 42,
        gender: 'M',
        phone: '+91 97412 64009',
        complaint: 'Exertional palpitations check',
        triageTier: 'priority',
        doctorId: 'doc-arjun',
        scheduledTime: '11:00 AM',
        checkInTime: '—',
        status: 'scheduled',
        risk: 'high',
        source: 'Corporate Portal',
        followUpSent: false,
        notes: 'Pending 2h arrival confirmation.'
      },
      {
        id: 'q-wfd-306',
        branchId: 'whitefield',
        token: 'WFD-306',
        patientName: 'Aditi Bose',
        age: 7,
        gender: 'F',
        phone: '+91 99008 77321',
        complaint: 'Booster immunization consultation',
        triageTier: 'routine',
        doctorId: 'doc-neha',
        scheduledTime: '11:15 AM',
        checkInTime: '—',
        status: 'scheduled',
        risk: 'medium',
        source: 'WhatsApp',
        followUpSent: false,
        notes: 'Parent bringing immunization booklet.'
      }
    ];
  }

  function createInitialAppointments() {
    return [
      // Dr. Ananya Nair (Indiranagar)
      { id: 'apt-1', branchId: 'indiranagar', doctorId: 'doc-ananya', time: '09:00 AM', status: 'completed', patientName: 'Aarav Sharma', phone: '+91 98450 11204', visitType: 'Acute Fever', triageTier: 'priority' },
      { id: 'apt-2', branchId: 'indiranagar', doctorId: 'doc-ananya', time: '09:30 AM', status: 'no_show', patientName: 'Rohan Malhotra', phone: '+91 98860 99310', visitType: 'Annual Check', triageTier: 'routine' },
      { id: 'apt-3', branchId: 'indiranagar', doctorId: 'doc-ananya', time: '10:00 AM', status: 'confirmed', patientName: 'Suresh Patel', phone: '+91 98452 77019', visitType: 'Follow-up & Rx', triageTier: 'routine' },
      { id: 'apt-4', branchId: 'indiranagar', doctorId: 'doc-ananya', time: '10:30 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-5', branchId: 'indiranagar', doctorId: 'doc-ananya', time: '11:00 AM', status: 'booked', patientName: 'Gaurav Bansal', phone: '+91 98800 31029', visitType: 'Lab Review', triageTier: 'routine' },
      { id: 'apt-6', branchId: 'indiranagar', doctorId: 'doc-ananya', time: '11:30 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },

      // Dr. Rajesh Kulkarni (Indiranagar)
      { id: 'apt-7', branchId: 'indiranagar', doctorId: 'doc-rajesh', time: '09:30 AM', status: 'confirmed', patientName: 'Deepika Reddy', phone: '+91 98801 44329', visitType: 'Chest Tightness', triageTier: 'urgent' },
      { id: 'apt-8', branchId: 'indiranagar', doctorId: 'doc-rajesh', time: '10:00 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-9', branchId: 'indiranagar', doctorId: 'doc-rajesh', time: '10:30 AM', status: 'confirmed', patientName: 'Karthik Gopal', phone: '+91 99804 51092', visitType: 'Palpitations', triageTier: 'priority' },
      { id: 'apt-10', branchId: 'indiranagar', doctorId: 'doc-rajesh', time: '11:00 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-11', branchId: 'indiranagar', doctorId: 'doc-rajesh', time: '11:30 AM', status: 'booked', patientName: 'Nandini Rao', phone: '+91 99004 22198', visitType: 'Echo Review', triageTier: 'routine' },

      // Dr. Meera Subramanian (Indiranagar)
      { id: 'apt-12', branchId: 'indiranagar', doctorId: 'doc-meera', time: '09:45 AM', status: 'confirmed', patientName: 'Vihaan Nair', phone: '+91 99002 67812', visitType: 'Pediatric Cough', triageTier: 'priority' },
      { id: 'apt-13', branchId: 'indiranagar', doctorId: 'doc-meera', time: '10:15 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-14', branchId: 'indiranagar', doctorId: 'doc-meera', time: '10:45 AM', status: 'cancelled', patientName: 'Aryan Sen', phone: '+91 97409 88410', visitType: 'Cold & Flu', triageTier: 'routine' },
      { id: 'apt-15', branchId: 'indiranagar', doctorId: 'doc-meera', time: '11:00 AM', status: 'confirmed', patientName: 'Anvi Krishnan', phone: '+91 98451 66402', visitType: 'Fitness Cert', triageTier: 'routine' },

      // Dr. Vikram Deshmukh (Indiranagar)
      { id: 'apt-16', branchId: 'indiranagar', doctorId: 'doc-vikram', time: '10:15 AM', status: 'confirmed', patientName: 'Fatima Khan', phone: '+91 97400 88214', visitType: 'Skin Rash', triageTier: 'priority' },
      { id: 'apt-17', branchId: 'indiranagar', doctorId: 'doc-vikram', time: '10:45 AM', status: 'booked', patientName: 'Pooja Joshi', phone: '+91 96111 30482', visitType: 'Eczema Follow-up', triageTier: 'routine' },
      { id: 'apt-18', branchId: 'indiranagar', doctorId: 'doc-vikram', time: '11:30 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-19', branchId: 'indiranagar', doctorId: 'doc-vikram', time: '12:00 PM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },

      // Koramangala Annex
      { id: 'apt-20', branchId: 'koramangala', doctorId: 'doc-rohan', time: '09:45 AM', status: 'no_show', patientName: 'Tarun Sinha', phone: '+91 96320 98211', visitType: 'Lab Review', triageTier: 'routine' },
      { id: 'apt-21', branchId: 'koramangala', doctorId: 'doc-rohan', time: '10:15 AM', status: 'confirmed', patientName: 'Sneha Kulkarni', phone: '+91 97390 11882', visitType: 'Viral Fever', triageTier: 'priority' },
      { id: 'apt-22', branchId: 'koramangala', doctorId: 'doc-rohan', time: '10:45 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-23', branchId: 'koramangala', doctorId: 'doc-rohan', time: '11:15 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-24', branchId: 'koramangala', doctorId: 'doc-priya', time: '10:00 AM', status: 'confirmed', patientName: 'Manish Agarwal', phone: '+91 99001 44012', visitType: 'Back Spasm', triageTier: 'priority' },
      { id: 'apt-25', branchId: 'koramangala', doctorId: 'doc-priya', time: '10:45 AM', status: 'booked', patientName: 'Prakash Rao', phone: '+91 98440 77621', visitType: 'Knee Swelling', triageTier: 'routine' },
      { id: 'apt-26', branchId: 'koramangala', doctorId: 'doc-priya', time: '11:30 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-27', branchId: 'koramangala', doctorId: 'doc-kavitha', time: '09:30 AM', status: 'completed', patientName: 'Divya Menon', phone: '+91 98455 21908', visitType: 'Sinus Check', triageTier: 'routine' },
      { id: 'apt-28', branchId: 'koramangala', doctorId: 'doc-kavitha', time: '11:00 AM', status: 'confirmed', patientName: 'Meghna Das', phone: '+91 99862 55319', visitType: 'Allergy Follow-up', triageTier: 'routine' },
      { id: 'apt-29', branchId: 'koramangala', doctorId: 'doc-kavitha', time: '11:30 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },

      // Whitefield Clinic
      { id: 'apt-30', branchId: 'whitefield', doctorId: 'doc-siddharth', time: '09:00 AM', status: 'completed', patientName: 'Ritu Chatterjee', phone: '+91 98805 60122', visitType: 'Thyroid Review', triageTier: 'routine' },
      { id: 'apt-31', branchId: 'whitefield', doctorId: 'doc-siddharth', time: '10:30 AM', status: 'confirmed', patientName: 'Lakshmi Narayanan', phone: '+91 94490 55412', visitType: 'Diabetes Review', triageTier: 'routine' },
      { id: 'apt-32', branchId: 'whitefield', doctorId: 'doc-siddharth', time: '11:00 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-33', branchId: 'whitefield', doctorId: 'doc-neha', time: '09:45 AM', status: 'confirmed', patientName: 'Reyansh Gupta', phone: '+91 99450 33190', visitType: 'Wheezing Cough', triageTier: 'urgent' },
      { id: 'apt-34', branchId: 'whitefield', doctorId: 'doc-neha', time: '10:30 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' },
      { id: 'apt-35', branchId: 'whitefield', doctorId: 'doc-neha', time: '11:15 AM', status: 'confirmed', patientName: 'Aditi Bose', phone: '+91 99008 77321', visitType: 'Immunization', triageTier: 'routine' },
      { id: 'apt-36', branchId: 'whitefield', doctorId: 'doc-arjun', time: '10:15 AM', status: 'confirmed', patientName: 'Sanjay Menon', phone: '+91 98451 88760', visitType: 'Chest Heaviness', triageTier: 'urgent' },
      { id: 'apt-37', branchId: 'whitefield', doctorId: 'doc-arjun', time: '11:00 AM', status: 'booked', patientName: 'Kiran Desai', phone: '+91 97412 64009', visitType: 'Palpitations', triageTier: 'priority' },
      { id: 'apt-38', branchId: 'whitefield', doctorId: 'doc-arjun', time: '11:45 AM', status: 'open', patientName: '', phone: '', visitType: '', triageTier: 'routine' }
    ];
  }

  function createInitialReminderRules() {
    return [
      {
        id: 'rule-24h',
        name: '24h Appointment Confirmation',
        channel: 'WhatsApp',
        timing: '24 hours before slot',
        enabled: true,
        deliveryRate: '96%',
        responseRate: '79% confirmed',
        template: 'Namaste {patient_name}, reminder for your visit at {clinic_name} with {doctor_name} tomorrow at {slot_time}. Reply 1 to Confirm or 2 to Reschedule.'
      },
      {
        id: 'rule-2h',
        name: '2h Arrival Nudge & Token',
        channel: 'WhatsApp + SMS',
        timing: '2 hours before slot',
        enabled: true,
        deliveryRate: '94%',
        responseRate: '61% on-time lift',
        template: 'Hi {patient_name}, your queue token {token} with {doctor_name} at {clinic_name} is ready for {slot_time}. Please carry past reports & reach 10 mins early.'
      },
      {
        id: 'rule-missed',
        name: 'Missed-Visit Recovery',
        channel: 'WhatsApp + SMS',
        timing: '15 min after No-Show',
        enabled: true,
        deliveryRate: '92%',
        responseRate: '38% rebooked',
        template: 'We missed you today at {clinic_name}, {patient_name} (token {token}). Need to move your visit with {doctor_name}? Reply YES for today’s next open slot.'
      },
      {
        id: 'rule-feedback',
        name: 'Post-Visit Feedback & Follow-up',
        channel: 'WhatsApp',
        timing: '2 hours after visit',
        enabled: false,
        deliveryRate: '95%',
        responseRate: '44% rated 4.8/5',
        template: 'Thank you for visiting {clinic_name}, {patient_name}. How was your visit with {doctor_name}? Rate 1–5. Reply HELP anytime for front-desk or scheduling support.'
      }
    ];
  }

  function createInitialReminderLogs() {
    return [
      {
        id: 'log-1',
        timestamp: '10:05 AM',
        branchId: 'indiranagar',
        recipient: 'Karthik Gopal',
        channel: 'WhatsApp',
        ruleName: '2h Arrival Nudge & Token',
        status: 'Read',
        preview: 'Hi Karthik Gopal, your queue token IND-106 with Dr. Rajesh Kulkarni at Indiranagar Main is ready for 10:30 AM.'
      },
      {
        id: 'log-2',
        timestamp: '09:30 AM',
        branchId: 'indiranagar',
        recipient: 'Rohan Malhotra',
        channel: 'WhatsApp + SMS',
        ruleName: 'Missed-Visit Recovery',
        status: 'Auto-Triggered',
        preview: 'We missed you today at Indiranagar Main, Rohan Malhotra (token IND-108). Reply YES for today’s next open slot.'
      },
      {
        id: 'log-3',
        timestamp: '09:58 AM',
        branchId: 'koramangala',
        recipient: 'Tarun Sinha',
        channel: 'WhatsApp + SMS',
        ruleName: 'Missed-Visit Recovery',
        status: 'Auto-Triggered',
        preview: 'We missed you today at Koramangala Annex, Tarun Sinha (token KRM-206). Reply YES for today’s next open slot.'
      },
      {
        id: 'log-4',
        timestamp: '08:45 AM',
        branchId: 'whitefield',
        recipient: 'Ritu Chatterjee',
        channel: 'WhatsApp',
        ruleName: '24h Appointment Confirmation',
        status: 'Confirmed',
        preview: 'Namaste Ritu Chatterjee, reminder for your visit at Whitefield Clinic with Dr. Siddharth Iyer at 09:00 AM.'
      }
    ];
  }

  function createInitialState() {
    return {
      activeBranchId: 'indiranagar',
      activeView: 'queue',
      currency: 'INR',
      queue: createInitialQueue(),
      appointments: createInitialAppointments(),
      reminderRules: createInitialReminderRules(),
      reminderLogs: createInitialReminderLogs(),
      roiInputs: {
        clinics: 3,
        doctorsPerClinic: 4,
        noShowsRecoveredPerWeek: 10,
        avgConsultFeeInr: 600
      },
      pilotRequest: null
    };
  }

  global.MEDIQO_DATA = {
    STORAGE_KEY: 'mediqo_frontdesk_state_v1',
    COMMERCIAL,
    BRANCHES,
    DOCTORS,
    TRIAGE_COMPLAINTS,
    createInitialState
  };
})(window);
