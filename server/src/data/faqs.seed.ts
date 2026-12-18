import type { Faq } from '../types';

type SeedFaq = Omit<Faq, 'updatedAt'>;

const DAY = 24 * 60 * 60 * 1000;
const BASE_DATE = Date.parse('2026-01-12T09:00:00.000Z');

function seed(
  index: number,
  question: string,
  answer: string,
  category: string,
  keywords: string[],
): SeedFaq {
  const createdAt = new Date(BASE_DATE + index * 2 * DAY).toISOString();
  return {
    id: `faq-${String(index).padStart(3, '0')}`,
    question,
    answer,
    category,
    keywords,
    createdAt,
  };
}

/**
 * 40 verified FAQs across 8 categories. These are the single source of truth
 * for every answer the chatbot gives.
 */
export const SEED_FAQS: SeedFaq[] = [
  // ---------------------------------------------------------------- Products
  seed(
    1,
    'What is SmartFAQ AI and who is it for?',
    'SmartFAQ AI is a customer-support chatbot that answers questions using your own verified FAQ knowledge base. It combines a local NLP matching engine with optional Google Gemini assistance.\n\nIt is built for support teams, SaaS companies, e-commerce stores, and any business that wants to give fast, consistent answers without writing code.',
    'Products',
    ['what is', 'product', 'overview', 'chatbot', 'platform', 'who is it for'],
  ),
  seed(
    2,
    'How does the SmartFAQ AI chatbot work?',
    'When a visitor asks a question, SmartFAQ AI cleans and tokenizes the text, removes stop words, and compares it with every stored FAQ using TF-IDF, cosine similarity, fuzzy matching, and semantic keyword matching.\n\nIf a match is strong, the verified FAQ answer is returned instantly. If the question is complex, worded differently, or a follow-up, SmartFAQ AI can ask Gemini to choose the best answer from the FAQ knowledge base. Gemini never answers without a matching FAQ source.',
    'Products',
    ['how it works', 'matching', 'nlp', 'tf-idf', 'cosine similarity', 'gemini', 'ai'],
  ),
  seed(
    3,
    'Can I customize the chat widget to match my brand?',
    'Yes. Growth, Scale, and Enterprise plans include widget customization. You can set your brand name, welcome message, suggested questions, and accent colors from the admin dashboard.\n\nThe "Powered by SmartFAQ AI" badge can be removed on Scale and Enterprise plans. The Starter plan includes the standard widget without custom branding.',
    'Products',
    ['widget', 'branding', 'customize', 'colors', 'white label', 'badge', 'brand'],
  ),
  seed(
    4,
    'Does SmartFAQ AI have a mobile app?',
    'SmartFAQ AI is a mobile-friendly web app, so the chatbot and admin dashboard work in mobile browsers on iOS and Android. There is no separate native app in the App Store or Google Play yet.\n\nYou can add SmartFAQ AI to your phone home screen from your mobile browser for quick access.',
    'Products',
    ['mobile app', 'ios', 'android', 'phone', 'tablet', 'responsive', 'native app'],
  ),
  seed(
    5,
    'Can I use SmartFAQ AI in languages other than English?',
    'Yes. You can store FAQs in any language, and the Gemini assistant can understand questions and reply in many languages when the matching FAQ content is available.\n\nThe local NLP engine is tuned for English. For other languages, Gemini assistance is strongly recommended.',
    'Products',
    ['language', 'languages', 'multilingual', 'translation', 'spanish', 'french', 'english'],
  ),

  // ---------------------------------------------------------------- Services
  seed(
    6,
    'What services are included in a SmartFAQ AI subscription?',
    'Every subscription includes the FAQ knowledge base, the AI chatbot, the admin dashboard, local NLP matching, chat history, and basic analytics.\n\nPaid plans add Gemini assistance, CSV import and export, suggested questions, category analytics, widget customization, and priority support depending on your plan.',
    'Services',
    ['services', 'included', 'features', 'subscription', 'plan features', 'what do i get'],
  ),
  seed(
    7,
    'Do you offer onboarding and setup help?',
    'Yes. Every plan includes free self-serve onboarding: a guided checklist, CSV import, a widget install guide, and 40 starter FAQs.\n\nGrowth includes one 30-minute onboarding call. Scale and Enterprise include a dedicated onboarding specialist and a 60-minute team training. Enterprise also includes custom onboarding and migration help. Book a session through sales@smartfaq.ai.',
    'Services',
    ['onboarding', 'setup', 'training', 'migration', 'guided', 'help setting up', 'demo'],
  ),
  seed(
    8,
    'Do you offer 24/7 support or custom development services?',
    'The chatbot answers visitor questions 24/7 on every plan. Human support hours are Monday to Friday, 9:00 to 18:00 UTC. Scale and Enterprise plans include 24/7 emergency chat.\n\nWe do not build custom software, but Enterprise plans include custom onboarding, migration help, a REST API, and a dedicated success manager.',
    'Services',
    ['24/7', 'custom development', 'consulting', 'support hours', 'emergency', 'service'],
  ),
  seed(
    9,
    'Can I try SmartFAQ AI before I buy?',
    'Yes. The Starter plan is free forever. You can also start a 14-day Growth trial without a credit card from app.smartfaq.ai/signup.\n\nFor a guided walkthrough, book a 20-minute demo through sales@smartfaq.ai.',
    'Services',
    ['demo', 'try before buying', 'trial', 'free trial', 'purchase', 'walkthrough'],
  ),

  // ----------------------------------------------------------------- Pricing
  seed(
    10,
    'How much does SmartFAQ AI cost?',
    'SmartFAQ AI has four plans:\n\n- Starter: $0 per month.\n- Growth: $49 per month, or $470 per year.\n- Scale: $199 per month, or $1,990 per year.\n- Enterprise: custom pricing.\n\nAnnual billing saves about 20%. Extra chats cost $10 per 1,000 on Growth and $8 per 1,000 on Scale.',
    'Pricing',
    ['pricing', 'price', 'cost', 'how much', 'plans', 'rates', 'charges', 'fees'],
  ),
  seed(
    11,
    'What is included in the free Starter plan?',
    'Starter costs $0 and includes 1 workspace, 25 FAQs, 100 chats per month, local NLP matching, chat history, the standard chat widget, and basic analytics.\n\nStarter does not include Gemini assistance, CSV import and export, widget customization, or email support.',
    'Pricing',
    ['starter', 'free plan', 'free', 'cost', 'price', 'pricing', 'how much', 'zero cost', 'basic plan', 'starter plan'],
  ),
  seed(
    12,
    'What is included in the Growth plan?',
    'Growth costs $49 per month or $470 per year and includes 1 workspace, 1,000 FAQs, 5,000 chats per month, Gemini assistance, CSV import and export, suggested questions, full analytics, widget customization, and 3 admin seats.\n\nEmail support replies within 1 business day, and a 14-day free trial is available without a credit card.',
    'Pricing',
    ['growth', 'growth plan', 'cost', 'price', 'pricing', 'how much', '49', 'seats', 'what is included'],
  ),
  seed(
    13,
    'What is included in the Scale plan?',
    'Scale costs $199 per month or $1,990 per year and includes unlimited FAQs, 25,000 chats per month, 10 admin seats, Gemini assistance, the REST API, native integrations, widget branding with the badge removed, SSO, and priority support with a 4-business-hour first response.\n\nIt also includes 24/7 emergency chat.',
    'Pricing',
    ['scale', 'scale plan', 'cost', 'price', 'pricing', 'how much', 'unlimited faqs', 'api plan', 'sso', '199', 'large team'],
  ),
  seed(
    14,
    'What is the Enterprise plan and how do I get it?',
    'Enterprise has custom pricing and includes unlimited chats, unlimited admin seats, a dedicated success manager, custom onboarding and migration, a 99.9% uptime SLA, and help with security reviews and data processing agreements.\n\nContact sales@smartfaq.ai for a quote.',
    'Pricing',
    ['enterprise', 'enterprise plan', 'cost', 'price', 'pricing', 'how much', 'custom pricing', 'sla', 'dedicated', 'quote', 'large company'],
  ),
  seed(
    15,
    'Is there a free trial, and how does annual billing work?',
    'Yes. Growth has a 14-day free trial and you do not need a credit card to start. Annual billing saves about 20% compared with paying monthly.\n\nRegistered nonprofits and educational institutions get an extra 25% off. Contact sales@smartfaq.ai to apply.',
    'Pricing',
    ['trial', 'free trial', 'annual', 'yearly', 'yearly billing', 'discount', 'nonprofit', 'education', 'student'],
  ),
  seed(
    16,
    'What happens if I cancel, downgrade, or ask for a refund?',
    'You can cancel or downgrade at any time from Admin, then Billing. After you cancel, you keep access until the end of the current billing period. A downgrade takes effect at the start of the next billing cycle.\n\nIf you are on an annual plan, unused time is not refunded. We refund your first paid invoice if you ask within 30 days of the charge. Email billing@smartfaq.ai.\n\nWe send a notice when you use 80% and 100% of your monthly chats. Extra chats cost $10 per 1,000 on Growth and $8 per 1,000 on Scale.',
    'Pricing',
    ['cancel', 'cancellation', 'downgrade', 'refund', 'money back', 'overage', 'extra chats', 'billing cycle'],
  ),

  // ---------------------------------------------------------------- Accounts
  seed(
    17,
    'How do I create a SmartFAQ AI account?',
    'Go to app.smartfaq.ai/signup. Sign up with your work email and a password of at least 10 characters, or continue with Google SSO. Verify your email, name your workspace, and you are ready.\n\nStarter starts right away. Growth includes a 14-day trial without a credit card.',
    'Accounts',
    ['create account', 'sign up', 'signup', 'register', 'registration', 'new account', 'get started', 'join'],
  ),
  seed(
    18,
    'How do I invite team members to my workspace?',
    'Open Admin, then Team, and choose Invite member. Enter their email and pick a role:\n\n- Admin: manages billing, members, and settings.\n- Editor: adds, edits, and deletes FAQs.\n- Viewer: views analytics and chat activity.\n\nInvite links work for 7 days. Growth includes 3 seats, Scale includes 10 seats, and Enterprise has unlimited seats.',
    'Accounts',
    ['invite', 'team', 'members', 'teammates', 'roles', 'seats', 'users', 'add user', 'permissions'],
  ),
  seed(
    19,
    'How do I change the email address on my account?',
    'Go to Account, then Profile, and choose Change email. We send a verification link to the new address. The link works for 24 hours.\n\nWe also notify your old address. Until you verify the new address, you must keep signing in with the old one.',
    'Accounts',
    ['change email', 'update email', 'email address', 'new email', 'profile', 'edit email'],
  ),
  seed(
    20,
    'Can I transfer workspace ownership to another person?',
    'Yes. The current owner opens Admin, then Workspace, and chooses Transfer ownership. Enter a member who has the Admin role. That person must accept within 48 hours.\n\nAfter the transfer, the previous owner becomes an Editor. An Admin can change that role later. Enterprise customers can also ask their success manager for help.',
    'Accounts',
    ['transfer ownership', 'owner', 'ownership', 'change owner', 'handover', 'company account'],
  ),
  seed(
    21,
    'How do I delete my workspace?',
    'Only the workspace owner can delete it. Go to Admin, then Workspace, open Danger Zone, and choose Delete workspace. Type the workspace name to confirm.\n\nWe keep the workspace for 7 days so you can recover it. After 7 days, all FAQs, chats, and analytics are permanently deleted. Deleting the workspace also cancels its subscription.\n\nExport your FAQs first from Admin, then FAQs, then Export CSV.',
    'Accounts',
    ['delete workspace', 'close account', 'remove workspace', 'deactivate', 'erase data', 'danger zone'],
  ),

  // -------------------------------------------------------- Password Recovery
  seed(
    22,
    'I forgot my password. How do I reset it?',
    'Go to app.smartfaq.ai/forgot-password and enter your account email. We send a reset link, usually within a few minutes. Open the link, choose a new password of at least 10 characters, and sign in.\n\nThe link works for 30 minutes and can be used only once. If you sign in with Google SSO, you do not have a SmartFAQ AI password.',
    'Password Recovery',
    ['forgot password', 'reset password', 'password reset', 'recover password', 'lost password', 'cant login', 'sign in problem'],
  ),
  seed(
    23,
    'I did not get the password reset email. What should I do?',
    'Check your spam and promotions folders, and make sure you typed the right email address. The email can take up to 5 minutes to arrive.\n\nIf you use Google SSO, choose "Continue with Google" instead of resetting a password. Still no email? Write to support@smartfaq.ai from the email address on your account. Never send your password.',
    'Password Recovery',
    ['reset email', 'no email', 'didnt receive', 'not receiving', 'reset link', 'missing email', 'spam'],
  ),
  seed(
    24,
    'My account is locked. What should I do?',
    'After 5 failed sign-in attempts, we lock the account for 15 minutes. Wait 15 minutes and try again, or reset your password with the link on app.smartfaq.ai/forgot-password.\n\nIf the account is still locked after 15 minutes, contact support@smartfaq.ai. Support agents cannot see your password.',
    'Password Recovery',
    ['locked', 'locked out', 'account locked', 'lockout', 'too many attempts', 'unlock', 'blocked'],
  ),
  seed(
    25,
    'How do I change my password while I am signed in?',
    'Go to Account, then Security, and choose Change password. Enter your current password, then your new password twice. The new password must have at least 10 characters.\n\nWhen the change succeeds, we sign you out of all other sessions. Your current session stays active.',
    'Password Recovery',
    ['change password', 'update password', 'new password', 'password change', 'security settings'],
  ),
  seed(
    26,
    'Can I recover my account if I lost access to my email?',
    'Contact support@smartfaq.ai. We verify ownership using your workspace details and billing information. If you are a workspace Admin, another Admin can update your email for you. If your workspace uses Google SSO, ask your Google Workspace admin to restore your access.\n\nSupport will never ask for your password.',
    'Password Recovery',
    ['lost email', 'no email access', 'email access', 'recover account', 'cant access email', 'verify identity'],
  ),

  // ------------------------------------------------------- Technical Support
  seed(
    27,
    'How do I install the chat widget on my website?',
    'Open Admin, then Widget, and copy the snippet. Paste it just before the closing body tag on every page where the widget should appear. Add your allowed domains in the same page, then publish.\n\nWidget customization is available on Growth and above. It can take up to 2 minutes for changes to show. Test your site in a private window.',
    'Technical Support',
    ['install widget', 'widget install', 'embed', 'snippet', 'script tag', 'add widget', 'website', 'integration code'],
  ),
  seed(
    28,
    'Why is the chat widget not showing on my website?',
    'Check these items:\n\n1. The snippet is just before the closing body tag, not in the head.\n2. Your domain is on the allowed domains list, with or without "www" exactly as visitors use it.\n3. Your ad blocker, content security policy, or tag manager is not blocking widget.smartfaq.ai.\n4. You published the widget and waited 2 minutes.\n5. Custom colors and badge removal need Growth or higher.\n\nStill missing? Email support@smartfaq.ai with your site URL and a screenshot of the browser console.',
    'Technical Support',
    ['widget not showing', 'not visible', 'missing widget', 'not displaying', 'widget broken', 'doesnt appear', 'not loading'],
  ),
  seed(
    29,
    'Which browsers and devices does SmartFAQ AI support?',
    'The chatbot and admin dashboard work in the latest two versions of Chrome, Edge, Firefox, and Safari. On mobile, use Chrome on Android or Safari on iOS. Internet Explorer is not supported.\n\nVoice input needs a browser with the Web Speech API, such as Chrome, Edge, or Safari.',
    'Technical Support',
    ['browsers', 'browser support', 'compatible', 'compatibility', 'chrome', 'safari', 'firefox', 'edge', 'internet explorer', 'devices'],
  ),
  seed(
    30,
    'How do I import and export my FAQs with CSV?',
    'Open Admin, then FAQs, and choose Import CSV or Export CSV. A CSV file must be UTF-8 and have the header question,answer,category,keywords. Keywords are optional and separated by semicolons.\n\nEach import can have up to 500 rows and be up to 2 MB. Every valid row becomes a new FAQ. We skip invalid rows and show you why. Export CSV downloads all FAQs with the same columns.',
    'Technical Support',
    ['csv', 'import', 'export', 'upload faqs', 'download faqs', 'spreadsheet', 'excel', 'bulk import', 'backup faqs'],
  ),
  seed(
    31,
    'Does SmartFAQ AI have an API or integrations with other tools?',
    'Yes. Scale and Enterprise plans include the REST API and native integrations with Slack, Zendesk, Intercom, and HubSpot. Create and manage API keys in Admin, then API.\n\nThe default API limit is 60 requests per minute per key. The web chat endpoint allows 30 requests per 15 minutes per IP address. Other plans can use CSV import and export to move FAQ data.',
    'Technical Support',
    ['api', 'rest api', 'integrations', 'slack', 'zendesk', 'intercom', 'hubspot', 'api key', 'rate limit'],
  ),

  // ---------------------------------------------------------------- Security
  seed(
    32,
    'How is my data protected?',
    'We protect data with TLS 1.2 or higher in transit and AES-256 encryption at rest. Access is limited by role, and we monitor our systems for unusual activity.\n\nSmartFAQ AI is SOC 2 Type II audited and supports GDPR and CCPA requirements. A data processing agreement (DPA) is available on request from privacy@smartfaq.ai.',
    'Security',
    ['data protection', 'secure', 'security', 'encryption', 'encrypted', 'safe', 'tls', 'soc 2', 'privacy'],
  ),
  seed(
    33,
    'Is my customer data used to train AI models?',
    'No. We do not use your FAQ content, questions, or chats to train public AI models.\n\nWhen Gemini assistance is on, we send only the current question, a short recent history, and the relevant FAQ entries needed to answer. Gemini never receives your full workspace. If no Gemini API key is configured, all matching runs locally.',
    'Security',
    ['training', 'train ai', 'train models', 'customer data', 'ai training', 'gemini data', 'privacy'],
  ),
  seed(
    34,
    'Does SmartFAQ AI comply with GDPR and CCPA?',
    'Yes. SmartFAQ AI supports the GDPR and the CCPA. You can request a data processing agreement (DPA), export your FAQ data, or ask us to correct or delete personal data.\n\nEmail privacy@smartfaq.ai for privacy requests and legal@smartfaq.ai for legal questions. Workspace owners can delete a workspace at any time; we keep deleted workspaces for 7 days for recovery.',
    'Security',
    ['gdpr', 'ccpa', 'compliance', 'compliant', 'data processing', 'dpa', 'privacy law', 'personal data'],
  ),
  seed(
    35,
    'What happens if there is a data breach or security issue?',
    'If we confirm a data breach that affects your workspace, we notify affected workspace admins without undue delay and within 72 hours. The notice explains what happened, what data was involved, and what we are doing.\n\nTo report a vulnerability, email privacy@smartfaq.ai with the subject "Security vulnerability". Please do not access other customers\' data or disrupt the service. We acknowledge reports within 1 business day.',
    'Security',
    ['breach', 'data leak', 'hacked', 'incident', 'vulnerability', 'report security', 'security issue', 'compromised'],
  ),
  seed(
    36,
    'What is your uptime guarantee, and what happens if the service goes down?',
    'We target 99.9% monthly uptime. Scale and Enterprise plans include this target as a service level agreement (SLA), and Enterprise customers can ask their success manager for SLA credits.\n\nCheck live system health at status.smartfaq.ai. We announce planned maintenance in advance. If the service is down, email support@smartfaq.ai.',
    'Security',
    ['uptime', 'sla', 'downtime', 'outage', 'availability', 'service down', 'status', 'reliability'],
  ),

  // ----------------------------------------------------------------- Contact
  seed(
    37,
    'How can I contact customer support?',
    'Email support@smartfaq.ai or use the in-app chat. You can also find guides in our help center at help.smartfaq.ai.\n\nHuman support is available Monday to Friday, 9:00 to 18:00 UTC. Growth customers get a first response within 1 business day. Scale customers get a first response within 4 business hours and have 24/7 emergency chat. Enterprise customers have 24/7 emergency chat too.\n\nInclude your workspace URL and screenshots, and never send your password.',
    'Contact',
    ['contact support', 'customer support', 'help', 'human', 'agent', 'talk to someone', 'email support', 'phone number', 'live chat'],
  ),
  seed(
    38,
    'How do I contact the sales team?',
    'Email sales@smartfaq.ai or book a 20-minute demo at smartfaq.ai/demo. We reply within 1 business day.\n\nContact sales for Enterprise quotes, volume pricing, annual billing for nonprofits and schools, security reviews, and guided demos.',
    'Contact',
    ['sales', 'contact sales', 'sales team', 'demo booking', 'pricing quote', 'enterprise sales', 'buy plan'],
  ),
  seed(
    39,
    'How do I contact the billing team?',
    'Email billing@smartfaq.ai for invoices, payments, refunds, or plan changes. Include your invoice number if you have one.\n\nYou can also update your card and download invoices from Admin, then Billing. If you cancel, your plan stays active until the end of the period you paid for.',
    'Contact',
    ['billing', 'billing team', 'invoice', 'receipt', 'payment', 'refund request', 'charged', 'update card'],
  ),
  seed(
    40,
    'Where is SmartFAQ AI located, and what are your support hours?',
    'Our head office is at 548 Market Street, Suite 220, San Francisco, CA 94104, USA.\n\nHuman support runs Monday to Friday, 9:00 to 18:00 UTC. Scale and Enterprise customers also have 24/7 emergency chat. On US public holidays, email replies arrive on the next business day.',
    'Contact',
    ['location', 'located', 'address', 'office', 'headquarters', 'support hours', 'opening hours', 'where are you', 'timezone'],
  ),
];

export function createSeedFaqs(): Faq[] {
  return SEED_FAQS.map((faq) => ({ ...faq, keywords: [...faq.keywords], updatedAt: faq.createdAt }));
}
