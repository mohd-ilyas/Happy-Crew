import { prisma } from '../../lib/prisma.js';

export interface TermsSection {
  heading: string;
  body: string;
}

export interface TermsPayload {
  title: string;
  subtitle: string;
  version: string;
  updatedAt: string;
  footer: string;
  sections: TermsSection[];
}

export interface OnboardingMediaPayload {
  language: string;
  audioTitle: string;
  audioUrl: string | null;
  audioDurationSeconds: number;
  requireAudioCompletion: boolean;
  videoTitle: string;
  videoUrl: string | null;
  videoDurationSeconds: number;
  requireVideoCompletion: boolean;
  isDemo: boolean;
}

const DEFAULT_TERMS_V1_SECTIONS: TermsSection[] = [
  {
    heading: '1. INTRODUCTION',
    body:
      'Happy Crew, operated by EvoRES Technology LLP, is a digital mobility marketplace that connects independent Gig Workers with customers seeking various services through platforms associated with us, including Happy RIDE, Happy Journey and other services introduced by the company.\n\n' +
      'Individuals registered on the Happy Crew platform to provide services are referred to as "CREW" or "CREW MEMBERS" throughout these policies.\n\n' +
      'These Terms & Conditions establish the rules, responsibilities and obligations applicable to every Crew Member registered on Happy Crew.\n\n' +
      'By creating an account and accepting these policies, the Crew Member confirms that they have read, understood and agreed to comply with the terms mentioned herein.',
  },
  {
    heading: '2. ACCOUNT CREATION POLICY',
    body:
      'To register as a Crew Member on Happy Crew, the individual must provide the required personal information, vehicle information and supporting documents for identity verification, KYC and account approval.\n' +
      "Account registration is subject to the company's verification and approval process.\n\n" +
      'The CREW agrees that:\n' +
      '1. All personal, vehicle and other information submitted during registration must be genuine, accurate, complete and up to date.\n' +
      '2. All documents submitted must be valid, authentic and belong to the respective individual or vehicle, wherever applicable.\n' +
      '3. The CREW must complete the applicable KYC and verification procedures before providing services.\n' +
      '4. The CREW must follow applicable traffic, transport, safety and other legal requirements.\n' +
      '5. The CREW must not misuse the platform or participate in fraudulent, misleading or suspicious activities.\n' +
      "6. The CREW must not create multiple accounts or use another person's identity or documents without authorization.\n" +
      '7. The CREW must read and comply with future policy updates communicated by Happy Crew.\n\n' +
      'Account Verification and Restrictions\n' +
      'Happy Crew reserves the right to review, verify, reject, temporarily restrict, suspend or permanently deactivate an account if suspicious activity, incorrect information, document discrepancies, identity misuse or fraudulent behaviour is identified.\n' +
      'Where necessary, Happy Crew may request additional information or documents before approving or continuing account access.\n' +
      'The company may impose immediate temporary restrictions where necessary to protect customers, Crew Members, the platform or its operations. Appropriate information and an opportunity to clarify or appeal will be provided where reasonably possible and legally permitted.',
  },
  {
    heading: '3. DATA COLLECTION POLICY',
    body:
      'Happy Crew requires certain personal, vehicle and financial information to register Crew Members and facilitate services through its associated platforms.\n' +
      'The CREW agrees to submit the information and documents required for registration, verification and service operations.\n\n' +
      'Information that may be collected includes:\n' +
      'A. Personal Information\n' +
      '• Full name\n• Date of birth\n• Gender\n• Mobile number\n• Email address\n• Residential address\n• Profile photograph\n• Other information required for identity verification\n\n' +
      'B. KYC Information\n' +
      '• Aadhaar-related verification information\n• PAN details\n• Driving licence details\n• Other identity or verification documents required for applicable services.\n\n' +
      'C. Vehicle Information\n' +
      '• Vehicle registration number\n• Vehicle registration certificate (RC)\n• Vehicle category and type\n• Insurance details\n• Fitness certificate and applicable vehicle documents, wherever required.\n\n' +
      'D. Banking and Financial Information\n' +
      '• Bank account holder name\n• Bank account number\n• IFSC code\n• UPI ID\n• Other necessary payment-related information.\n\n' +
      'E. Platform Activity Information\n' +
      '• Login and account activity\n• Ride and booking history\n• Service and transaction records\n• Wallet balance and payment history\n• Location information required for platform operations\n• Support tickets, complaints and relevant communications.\n\n' +
      'Purpose of Collection\n' +
      'Happy Crew collects this information for:\n' +
      '1. Creating and maintaining Crew accounts.\n' +
      '2. Verifying Crew identity and eligibility.\n' +
      '3. Verifying vehicle ownership and applicable eligibility.\n' +
      '4. Processing payments, incentives and settlements.\n' +
      '5. Providing ride, travel and delivery services.\n' +
      '6. Preventing fraudulent accounts and unauthorized access.\n' +
      '7. Handling complaints, disputes and safety incidents.\n' +
      '8. Maintaining service and transaction records.\n' +
      '9. Complying with applicable government and legal requirements.\n' +
      'Failure to submit mandatory information or complete required verification may result in the account remaining pending, being rejected or being restricted from providing services.',
  },
  {
    heading: '4. PRIVACY AND DATA SECURITY POLICY',
    body:
      'Happy Crew understands the importance of personal, financial and identity information submitted by its Crew Members.\n' +
      'We take reasonable technical and organizational measures to protect the information collected through our platform against unauthorized access, misuse, disclosure, alteration or loss.\n\n' +
      'The following information is treated as confidential and is handled for legitimate platform and operational purposes:\n' +
      '• PKYC: Personal Know Your Customer information.\n' +
      '• BKYC: Banking and financial verification information.\n' +
      '• VKYC: Vehicle Know Your Customer and verification information.\n' +
      '• Ride and booking history.\n' +
      '• Wallet balances and transaction records.\n' +
      '• Account credentials and authentication information.\n' +
      '• Personal identification and contact information.\n\n' +
      '4.1 Information Protection\n' +
      'Access to Crew information is restricted to authorized personnel and service providers who require such information for legitimate operational purposes.\n' +
      'Where applicable, security measures such as encryption, authentication, access controls and secure storage mechanisms may be used.\n\n' +
      '4.2 Information Sharing\n' +
      'Crew information may be shared with authorized KYC providers, banking and payment partners, technology service providers, associated service platforms and government or legal authorities where necessary for legitimate operations or legal compliance.\n\n' +
      '4.3 Account Credentials\n' +
      'The CREW must maintain the confidentiality of their login credentials and must not share passwords, OTPs, UPI PINs, banking passwords or other confidential authentication information with anyone.\n' +
      'Happy Crew will never require a Crew Member to disclose their UPI PIN, ATM PIN or banking password for processing ordinary platform payments.\n\n' +
      '4.4 Data Retention\n' +
      'Happy Crew may retain necessary personal, financial, KYC and service-related records for the duration required for platform operations, financial reconciliation, dispute resolution, fraud prevention and applicable legal obligations.\n' +
      'Information will be handled in accordance with applicable data protection and privacy laws.',
  },
  {
    heading: '5. WALLET AND PAYMENT POLICY',
    body:
      'Happy Crew provides an in-app wallet facility to display eligible earnings, incentives and payment-related credits received through associated platforms.\n\n' +
      '5.1 Wallet Credits\n' +
      'Eligible online payments, completed service earnings, applicable incentives and other approved credits may be reflected in the CREW wallet.\n\n' +
      '5.2 Withdrawals\n' +
      'The CREW may request withdrawal of the available eligible wallet balance to their registered and verified bank account or supported payment method, subject to applicable withdrawal conditions and verification procedures.\n\n' +
      '5.3 Bank Account Changes and Security Hold\n' +
      'If a CREW changes or updates their registered bank account details, withdrawal facilities will be temporarily paused for 24 hours from the successful bank-detail change as a security measure.\n' +
      'This restriction is intended to prevent unauthorized withdrawals and protect Crew Members from potential account misuse.\n' +
      'After the 24-hour security period, withdrawals may resume subject to successful verification and applicable security checks.\n\n' +
      '5.4 Incorrect Banking Information\n' +
      'The CREW is responsible for submitting correct bank account details, account holder information, IFSC codes and UPI information.\n' +
      'Happy Crew shall not be responsible for payment delays or failures resulting from incorrect information submitted by the CREW, subject to applicable law and the circumstances of the transaction.',
  },
  {
    heading: '6. INSURANCE POLICY',
    body:
      'As of the effective date of these Terms & Conditions, Happy Crew does not provide any separate third-party insurance coverage to Crew Members merely by virtue of their registration on the platform.\n' +
      'The CREW is responsible for maintaining their own applicable insurance coverage, including vehicle insurance and any other insurance required under applicable laws.\n' +
      'The CREW must ensure that their vehicle insurance and other mandatory documents remain valid while providing services through Happy Crew.\n' +
      'The CREW acknowledges that they must independently assess their insurance requirements and maintain appropriate coverage for their activities.\n' +
      'Any future insurance facility, partnership or coverage introduced by Happy Crew will be communicated separately with its applicable terms and conditions.',
  },
  {
    heading: '7. CREW RESPONSIBILITIES',
    body:
      'Every CREW MEMBER is responsible for maintaining accurate and genuine information on the Happy Crew platform.\n\n' +
      'The CREW agrees to:\n' +
      '1. Submit correct personal information and genuine identity documents.\n' +
      '2. Submit accurate vehicle information and valid vehicle documents.\n' +
      '3. Provide correct bank account and payment details.\n' +
      '4. Update Happy Crew whenever personal, banking, vehicle or document information changes.\n' +
      '5. Maintain valid driving licences, insurance and other applicable documents.\n' +
      '6. Not allow unauthorized individuals to use their registered account.\n' +
      '7. Follow applicable traffic rules, transport regulations and safety requirements.\n' +
      '8. Maintain professional and respectful behaviour towards customers and other Crew Members.\n' +
      '9. Not participate in fraudulent activities, payment manipulation or misuse of customer information.\n' +
      '10. Cooperate with reasonable verification and investigation procedures conducted by Happy Crew.\n' +
      'The CREW is responsible for the accuracy of the information and documents submitted through their account.',
  },
  {
    heading: '8. ISSUE ESCALATION AND SUPPORT POLICY',
    body:
      'Happy Crew provides support facilities to help Crew Members report issues, seek assistance and resolve account-related concerns.\n\n' +
      'The CREW may contact Happy Crew through:\n' +
      '• In-app support and ticket-raising facilities.\n' +
      '• Official customer support contact channels.\n' +
      '• Other official communication channels introduced by the company.\n\n' +
      '8.1 Reporting Issues\n' +
      'The CREW is encouraged to report account issues, payment discrepancies, KYC problems, technical errors, service-related concerns or complaints through the available official support channels.\n\n' +
      '8.2 Ticket Reference and Resolution\n' +
      'Where an in-app support ticket is raised, the CREW should retain the ticket reference number for future communication and escalation.\n' +
      'The support team will review the reported issue and may request additional information or supporting documents before providing a resolution.\n\n' +
      '8.3 Public Complaints and Misuse of Information\n' +
      'The CREW is encouraged to provide Happy Crew with a reasonable opportunity to review and resolve complaints through its official support channels.\n' +
      'Knowingly publishing fabricated information, making malicious false allegations, threatening individuals, disclosing confidential information or deliberately engaging in defamatory or harassing conduct against Happy Crew, its customers or representatives may result in an investigation and appropriate action under these policies and applicable law.\n' +
      'Nothing in this section prevents a CREW MEMBER from making a genuine complaint, sharing an honest experience, approaching a government authority, exercising statutory rights or making a lawful public statement.',
  },
  {
    heading: '9. ACCEPTANCE OF TERMS & CONDITIONS',
    body:
      'By proceeding with registration and selecting the acceptance option, the CREW confirms that:\n' +
      '1. They have read and understood these Terms & Conditions.\n' +
      '2. They agree to provide genuine and accurate information.\n' +
      '3. They understand the KYC, privacy, wallet, payment and insurance policies.\n' +
      '4. They agree to comply with their responsibilities as a Crew Member.\n' +
      '5. They understand that violations may result in account restrictions, suspension or termination, subject to applicable policies and laws.\n' +
      '6. They agree to comply with applicable future policy updates communicated by Happy Crew.',
  },
];

let termsTableEnsured = false;
let mediaTableEnsured = false;

export async function getActiveTermsFromDb(): Promise<TermsPayload> {
  if (!termsTableEnsured) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS public.app_terms_conditions (
        id TEXT PRIMARY KEY,
        version TEXT NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT,
        footer_text TEXT,
        sections JSONB NOT NULL DEFAULT '[]'::jsonb,
        is_active BOOLEAN NOT NULL DEFAULT true,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.app_terms_conditions (
         id, version, title, subtitle, footer_text, sections, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, true)
       ON CONFLICT (id) DO NOTHING`,
      'v1',
      'V1',
      'HAPPY CREW TERMS & CONDITIONS AND CREW POLICIES',
      'Operated by EvoRES Technology LLP',
      'HAPPY CREW • Operated by EvoRES Technology LLP • From Vijayawada, For the World.',
      JSON.stringify(DEFAULT_TERMS_V1_SECTIONS),
    );
    termsTableEnsured = true;
  }

  const rows = await prisma.$queryRawUnsafe<
    {
      version: string;
      title: string;
      subtitle: string | null;
      footer_text: string | null;
      sections: TermsSection[] | unknown;
      updated_at: Date;
    }[]
  >(
    `SELECT version, title, subtitle, footer_text, sections, updated_at
     FROM public.app_terms_conditions
     WHERE is_active = true
     ORDER BY updated_at DESC
     LIMIT 1`,
  );

  const row = rows[0];
  if (!row) {
    return {
      title: 'HAPPY CREW TERMS & CONDITIONS AND CREW POLICIES',
      subtitle: 'Operated by EvoRES Technology LLP',
      version: 'V1',
      updatedAt: new Date().toISOString().slice(0, 10),
      footer: 'HAPPY CREW • Operated by EvoRES Technology LLP • From Vijayawada, For the World.',
      sections: DEFAULT_TERMS_V1_SECTIONS,
    };
  }

  return {
    title: row.title,
    subtitle: row.subtitle ?? 'Operated by EvoRES Technology LLP',
    version: row.version,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString().slice(0, 10) : '',
    footer: row.footer_text ?? 'HAPPY CREW • Operated by EvoRES Technology LLP',
    sections: Array.isArray(row.sections) ? (row.sections as TermsSection[]) : DEFAULT_TERMS_V1_SECTIONS,
  };
}

export interface OnboardingAudioFile {
  data: Buffer;
  mimeType: string;
  fileName: string;
}

function normalizeMediaLang(rawLang?: string | null): string {
  const cleaned = (rawLang ?? 'en').trim().toLowerCase();
  if (cleaned === 'en' || cleaned === 'te' || cleaned === 'hi' || cleaned === 'ta' || cleaned === 'kn') {
    return cleaned;
  }
  return 'en';
}

async function ensureOnboardingMediaTable(): Promise<void> {
  if (mediaTableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.onboarding_training_media (
      id TEXT PRIMARY KEY,
      language TEXT NOT NULL DEFAULT 'en',
      audio_title TEXT NOT NULL,
      audio_url TEXT,
      audio_data BYTEA,
      audio_mime_type TEXT NOT NULL DEFAULT 'audio/mpeg',
      audio_file_name TEXT,
      audio_duration_seconds INTEGER NOT NULL DEFAULT 0,
      require_audio_completion BOOLEAN NOT NULL DEFAULT false,
      video_title TEXT NOT NULL,
      video_url TEXT,
      video_duration_seconds INTEGER NOT NULL DEFAULT 0,
      require_video_completion BOOLEAN NOT NULL DEFAULT false,
      is_demo BOOLEAN NOT NULL DEFAULT true,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE public.onboarding_training_media
      ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en',
      ADD COLUMN IF NOT EXISTS audio_data BYTEA,
      ADD COLUMN IF NOT EXISTS audio_mime_type TEXT NOT NULL DEFAULT 'audio/mpeg',
      ADD COLUMN IF NOT EXISTS audio_file_name TEXT
  `);
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.onboarding_training_media (
       id, language, audio_title, audio_url, audio_duration_seconds, require_audio_completion,
       video_title, video_url, video_duration_seconds, require_video_completion, is_demo
     )
     VALUES ($1, 'en', $2, NULL, 0, false, $3, NULL, 0, false, true)
     ON CONFLICT (id) DO NOTHING`,
    'default',
    'Happy Crew Onboarding Audio Briefing (English)',
    'Happy Crew Onboarding Walkthrough Video',
  );
  mediaTableEnsured = true;
}

export async function getOnboardingMediaFromDb(rawLang?: string): Promise<OnboardingMediaPayload> {
  await ensureOnboardingMediaTable();
  const requestedLang = normalizeMediaLang(rawLang);

  const rows = await prisma.$queryRawUnsafe<
    {
      id: string;
      language: string | null;
      audio_title: string;
      audio_url: string | null;
      has_audio_data: boolean;
      audio_duration_seconds: number;
      require_audio_completion: boolean;
      video_title: string;
      video_url: string | null;
      video_duration_seconds: number;
      require_video_completion: boolean;
      is_demo: boolean;
    }[]
  >(
    `SELECT id, language, audio_title, audio_url, (audio_data IS NOT NULL) AS has_audio_data,
            audio_duration_seconds, require_audio_completion,
            video_title, video_url, video_duration_seconds, require_video_completion, is_demo
     FROM public.onboarding_training_media
     WHERE (audio_data IS NOT NULL OR audio_url IS NOT NULL OR id = 'default')
     ORDER BY
       CASE
         WHEN (id = $1 OR language = $1) AND (audio_data IS NOT NULL OR audio_url IS NOT NULL) THEN 0
         WHEN (id = 'en' OR language = 'en') AND (audio_data IS NOT NULL OR audio_url IS NOT NULL) THEN 1
         WHEN id = 'default' THEN 2
         ELSE 3
       END,
       updated_at DESC
     LIMIT 1`,
    requestedLang,
  );

  const row = rows[0];
  const resolvedLang = normalizeMediaLang(row?.language ?? (row?.id === 'default' ? 'en' : row?.id));
  const resolvedAudioUrl = row?.has_audio_data
    ? `/api/onboarding-media/audio?lang=${resolvedLang}`
    : (row?.audio_url ?? null);

  return {
    language: resolvedLang,
    audioTitle: row?.audio_title ?? 'Happy Crew Onboarding Audio Briefing (English)',
    audioUrl: resolvedAudioUrl,
    audioDurationSeconds: Number(row?.audio_duration_seconds ?? 0),
    requireAudioCompletion: Boolean(row?.require_audio_completion),
    videoTitle: row?.video_title ?? 'Happy Crew Onboarding Walkthrough Video',
    videoUrl: row?.video_url ?? null,
    videoDurationSeconds: Number(row?.video_duration_seconds ?? 0),
    requireVideoCompletion: Boolean(row?.require_video_completion),
    isDemo: row ? Boolean(row.is_demo) : true,
  };
}

export async function getOnboardingAudioFromDb(rawLang?: string): Promise<OnboardingAudioFile | null> {
  await ensureOnboardingMediaTable();
  const requestedLang = normalizeMediaLang(rawLang);
  const rows = await prisma.$queryRawUnsafe<
    {
      audio_data: Uint8Array | Buffer | null;
      audio_mime_type: string | null;
      audio_file_name: string | null;
    }[]
  >(
    `SELECT audio_data, audio_mime_type, audio_file_name
     FROM public.onboarding_training_media
     WHERE audio_data IS NOT NULL
     ORDER BY
       CASE
         WHEN id = $1 OR language = $1 THEN 0
         WHEN id = 'en' OR language = 'en' THEN 1
         WHEN id = 'default' THEN 2
         ELSE 3
       END,
       updated_at DESC
     LIMIT 1`,
    requestedLang,
  );

  const row = rows[0];
  if (!row?.audio_data) return null;

  return {
    data: Buffer.isBuffer(row.audio_data) ? row.audio_data : Buffer.from(row.audio_data),
    mimeType: row.audio_mime_type || 'audio/mpeg',
    fileName: row.audio_file_name || 'happy-crew-onboarding-briefing.mp3',
  };
}
