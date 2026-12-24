-- Step 1 Terms & Conditions (from HAPPY CREW TERMS & CONDITIONS V1.docx),
-- Step 5 Vehicle Fitness + simplified Insurance columns,
-- Step 6 Training Audio & Video DB table.
-- Safe additive migration.

ALTER TYPE public."DocumentField"
  ADD VALUE IF NOT EXISTS 'vehicle_fitness_certificate';

ALTER TABLE public.driver_vehicles
  ADD COLUMN IF NOT EXISTS has_insurance BOOLEAN,
  ADD COLUMN IF NOT EXISTS insurance_acknowledgement BOOLEAN NOT NULL DEFAULT false;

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
);

ALTER TABLE public.app_terms_conditions ENABLE ROW LEVEL SECURITY;

INSERT INTO public.app_terms_conditions (
  id, version, title, subtitle, footer_text, sections, is_active
)
VALUES (
  'v1',
  'V1',
  'HAPPY CREW TERMS & CONDITIONS AND CREW POLICIES',
  'Operated by EvoRES Technology LLP',
  'HAPPY CREW • Operated by EvoRES Technology LLP • From Vijayawada, For the World.',
  '[
    {
      "heading": "1. INTRODUCTION",
      "body": "Happy Crew, operated by EvoRES Technology LLP, is a digital mobility marketplace that connects independent Gig Workers with customers seeking various services through platforms associated with us, including Happy RIDE, Happy Journey and other services introduced by the company.\n\nIndividuals registered on the Happy Crew platform to provide services are referred to as \"CREW\" or \"CREW MEMBERS\" throughout these policies.\n\nThese Terms & Conditions establish the rules, responsibilities and obligations applicable to every Crew Member registered on Happy Crew.\n\nBy creating an account and accepting these policies, the Crew Member confirms that they have read, understood and agreed to comply with the terms mentioned herein."
    },
    {
      "heading": "2. ACCOUNT CREATION POLICY",
      "body": "To register as a Crew Member on Happy Crew, the individual must provide the required personal information, vehicle information and supporting documents for identity verification, KYC and account approval.\nAccount registration is subject to the company''s verification and approval process.\n\nThe CREW agrees that:\n1. All personal, vehicle and other information submitted during registration must be genuine, accurate, complete and up to date.\n2. All documents submitted must be valid, authentic and belong to the respective individual or vehicle, wherever applicable.\n3. The CREW must complete the applicable KYC and verification procedures before providing services.\n4. The CREW must follow applicable traffic, transport, safety and other legal requirements.\n5. The CREW must not misuse the platform or participate in fraudulent, misleading or suspicious activities.\n6. The CREW must not create multiple accounts or use another person''s identity or documents without authorization.\n7. The CREW must read and comply with future policy updates communicated by Happy Crew.\n\nAccount Verification and Restrictions\nHappy Crew reserves the right to review, verify, reject, temporarily restrict, suspend or permanently deactivate an account if suspicious activity, incorrect information, document discrepancies, identity misuse or fraudulent behaviour is identified.\nWhere necessary, Happy Crew may request additional information or documents before approving or continuing account access.\nThe company may impose immediate temporary restrictions where necessary to protect customers, Crew Members, the platform or its operations. Appropriate information and an opportunity to clarify or appeal will be provided where reasonably possible and legally permitted."
    },
    {
      "heading": "3. DATA COLLECTION POLICY",
      "body": "Happy Crew requires certain personal, vehicle and financial information to register Crew Members and facilitate services through its associated platforms.\nThe CREW agrees to submit the information and documents required for registration, verification and service operations.\n\nInformation that may be collected includes:\nA. Personal Information\n• Full name\n• Date of birth\n• Gender\n• Mobile number\n• Email address\n• Residential address\n• Profile photograph\n• Other information required for identity verification\n\nB. KYC Information\n• Aadhaar-related verification information\n• PAN details\n• Driving licence details\n• Other identity or verification documents required for applicable services.\n\nC. Vehicle Information\n• Vehicle registration number\n• Vehicle registration certificate (RC)\n• Vehicle category and type\n• Insurance details\n• Fitness certificate and applicable vehicle documents, wherever required.\n\nD. Banking and Financial Information\n• Bank account holder name\n• Bank account number\n• IFSC code\n• UPI ID\n• Other necessary payment-related information.\n\nE. Platform Activity Information\n• Login and account activity\n• Ride and booking history\n• Service and transaction records\n• Wallet balance and payment history\n• Location information required for platform operations\n• Support tickets, complaints and relevant communications.\n\nPurpose of Collection\nHappy Crew collects this information for:\n1. Creating and maintaining Crew accounts.\n2. Verifying Crew identity and eligibility.\n3. Verifying vehicle ownership and eligibility.\n4. Processing payments, incentives and settlements.\n5. Providing ride, travel and delivery services.\n6. Preventing fraudulent accounts and unauthorized access.\n7. Handling complaints, disputes and safety incidents.\n8. Maintaining service and transaction records.\n9. Complying with applicable government and legal requirements.\nFailure to submit mandatory information or complete required verification may result in the account remaining pending, being rejected or being restricted from providing services."
    },
    {
      "heading": "4. PRIVACY AND DATA SECURITY POLICY",
      "body": "Happy Crew understands the importance of personal, financial and identity information submitted by its Crew Members.\nWe take reasonable technical and organizational measures to protect the information collected through our platform against unauthorized access, misuse, disclosure, alteration or loss.\n\nThe following information is treated as confidential and is handled for legitimate platform and operational purposes:\n• PKYC: Personal Know Your Customer information.\n• BKYC: Banking and financial verification information.\n• VKYC: Vehicle Know Your Customer and verification information.\n• Ride and booking history.\n• Wallet balances and transaction records.\n• Account credentials and authentication information.\n• Personal identification and contact information.\n\n4.1 Information Protection\nAccess to Crew information is restricted to authorized personnel and service providers who require such information for legitimate operational purposes.\nWhere applicable, security measures such as encryption, authentication, access controls and secure storage mechanisms may be used.\n\n4.2 Information Sharing\nCrew information may be shared with authorized KYC providers, banking and payment partners, technology service providers, associated service platforms and government or legal authorities where necessary for legitimate operations or legal compliance.\n\n4.3 Account Credentials\nThe CREW must maintain the confidentiality of their login credentials and must not share passwords, OTPs, UPI PINs, banking passwords or other confidential authentication information with anyone.\nHappy Crew will never require a Crew Member to disclose their UPI PIN, ATM PIN or banking password for processing ordinary platform payments.\n\n4.4 Data Retention\nHappy Crew may retain necessary personal, financial, KYC and service-related records for the duration required for platform operations, financial reconciliation, dispute resolution, fraud prevention and applicable legal obligations.\nInformation will be handled in accordance with applicable data protection and privacy laws."
    },
    {
      "heading": "5. WALLET AND PAYMENT POLICY",
      "body": "Happy Crew provides an in-app wallet facility to display eligible earnings, incentives and payment-related credits received through associated platforms.\n\n5.1 Wallet Credits\nEligible online payments, completed service earnings, applicable incentives and other approved credits may be reflected in the CREW wallet.\n\n5.2 Withdrawals\nThe CREW may request withdrawal of the available eligible wallet balance to their registered and verified bank account or supported payment method, subject to applicable withdrawal conditions and verification procedures.\n\n5.3 Bank Account Changes and Security Hold\nIf a CREW changes or updates their registered bank account details, withdrawal facilities will be temporarily paused for 24 hours from the successful bank-detail change as a security measure.\nThis restriction is intended to prevent unauthorized withdrawals and protect Crew Members from potential account misuse.\nAfter the 24-hour security period, withdrawals may resume subject to successful verification and applicable security checks.\n\n5.4 Incorrect Banking Information\nThe CREW is responsible for submitting correct bank account details, account holder information, IFSC codes and UPI information.\nHappy Crew shall not be responsible for payment delays or failures resulting from incorrect information submitted by the CREW, subject to applicable law and the circumstances of the transaction."
    },
    {
      "heading": "6. INSURANCE POLICY",
      "body": "As of the effective date of these Terms & Conditions, Happy Crew does not provide any separate third-party insurance coverage to Crew Members merely by virtue of their registration on the platform.\nThe CREW is responsible for maintaining their own applicable insurance coverage, including vehicle insurance and any other insurance required under applicable laws.\nThe CREW must ensure that their vehicle insurance and other mandatory documents remain valid while providing services through Happy Crew.\nThe CREW acknowledges that they must independently assess their insurance requirements and maintain appropriate coverage for their activities.\nAny future insurance facility, partnership or coverage introduced by Happy Crew will be communicated separately with its applicable terms and conditions."
    },
    {
      "heading": "7. CREW RESPONSIBILITIES",
      "body": "Every CREW MEMBER is responsible for maintaining accurate and genuine information on the Happy Crew platform.\n\nThe CREW agrees to:\n1. Submit correct personal information and genuine identity documents.\n2. Submit accurate vehicle information and valid vehicle documents.\n3. Provide correct bank account and payment details.\n4. Update Happy Crew whenever personal, banking, vehicle or document information changes.\n5. Maintain valid driving licences, insurance and other applicable documents.\n6. Not allow unauthorized individuals to use their registered account.\n7. Follow applicable traffic rules, transport regulations and safety requirements.\n8. Maintain professional and respectful behaviour towards customers and other Crew Members.\n9. Not participate in fraudulent activities, payment manipulation or misuse of customer information.\n10. Cooperate with reasonable verification and investigation procedures conducted by Happy Crew.\nThe CREW is responsible for the accuracy of the information and documents submitted through their account."
    },
    {
      "heading": "8. ISSUE ESCALATION AND SUPPORT POLICY",
      "body": "Happy Crew provides support facilities to help Crew Members report issues, seek assistance and resolve account-related concerns.\n\nThe CREW may contact Happy Crew through:\n• In-app support and ticket-raising facilities.\n• Official customer support contact channels.\n• Other official communication channels introduced by the company.\n\n8.1 Reporting Issues\nThe CREW is encouraged to report account issues, payment discrepancies, KYC problems, technical errors, service-related concerns or complaints through the available official support channels.\n\n8.2 Ticket Reference and Resolution\nWhere an in-app support ticket is raised, the CREW should retain the ticket reference number for future communication and escalation.\nThe support team will review the reported issue and may request additional information or supporting documents before providing a resolution.\n\n8.3 Public Complaints and Misuse of Information\nThe CREW is encouraged to provide Happy Crew with a reasonable opportunity to review and resolve complaints through its official support channels.\nKnowingly publishing fabricated information, making malicious false allegations, threatening individuals, disclosing confidential information or deliberately engaging in defamatory or harassing conduct against Happy Crew, its customers or representatives may result in an investigation and appropriate action under these policies and applicable law.\nNothing in this section prevents a CREW MEMBER from making a genuine complaint, sharing an honest experience, approaching a government authority, exercising statutory rights or making a lawful public statement."
    },
    {
      "heading": "9. ACCEPTANCE OF TERMS & CONDITIONS",
      "body": "By proceeding with registration and selecting the acceptance option, the CREW confirms that:\n1. They have read and understood these Terms & Conditions.\n2. They agree to provide genuine and accurate information.\n3. They understand the KYC, privacy, wallet, payment and insurance policies.\n4. They agree to comply with their responsibilities as a Crew Member.\n5. They understand that violations may result in account restrictions, suspension or termination, subject to applicable policies and laws.\n6. They agree to comply with applicable future policy updates communicated by Happy Crew."
    }
  ]'::jsonb,
  true
)
ON CONFLICT (id) DO UPDATE SET
  version = EXCLUDED.version,
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  footer_text = EXCLUDED.footer_text,
  sections = EXCLUDED.sections,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

CREATE TABLE IF NOT EXISTS public.onboarding_training_media (
  id TEXT PRIMARY KEY,
  audio_title TEXT NOT NULL,
  audio_url TEXT,
  audio_duration_seconds INTEGER NOT NULL DEFAULT 0,
  require_audio_completion BOOLEAN NOT NULL DEFAULT false,
  video_title TEXT NOT NULL,
  video_url TEXT,
  video_duration_seconds INTEGER NOT NULL DEFAULT 0,
  require_video_completion BOOLEAN NOT NULL DEFAULT false,
  is_demo BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.onboarding_training_media ENABLE ROW LEVEL SECURITY;

INSERT INTO public.onboarding_training_media (
  id, audio_title, audio_url, audio_duration_seconds, require_audio_completion,
  video_title, video_url, video_duration_seconds, require_video_completion, is_demo
)
VALUES (
  'default',
  'Happy Crew Onboarding Audio Briefing (Sample Demo)',
  NULL,
  0,
  false,
  'Happy Crew Onboarding Walkthrough Video (Sample Demo)',
  NULL,
  0,
  false,
  true
)
ON CONFLICT (id) DO NOTHING;
