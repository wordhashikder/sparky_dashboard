/** API response and request shapes (mirrors backend/app/schemas). */

export type Role = "admin" | "installer";
export type StaffRole = "owner" | "manager" | "editor" | "support";
/** Back-office areas a staff role may use (see the API's `core/permissions.py`). */
export type Module =
  | "overview"
  | "leads"
  | "messages"
  | "installers"
  | "locations"
  | "content"
  | "blog"
  | "reviews"
  | "inbox"
  | "settings"
  | "billing"
  | "team";
/** A plan's key (e.g. "free", "pro"). Plans are managed by the team, so keys are not fixed. */
export type Plan = string;
export type InstallerStatus = "pending" | "approved" | "rejected" | "suspended";
export type InstallerSource = "registered" | "imported";
export type SubscriptionStatus =
  | "none"
  | "incomplete"
  | "active"
  | "past_due"
  | "canceled";
export type LeadStatus = "sent" | "viewed" | "contacted" | "won" | "lost";
export type QuoteStatus = "new" | "matched" | "unmatched" | "pending_location";
export type ReviewStatus = "pending" | "published" | "rejected";
export type BlogPostStatus = "draft" | "published";
export type OfferStatus = "sent" | "accepted" | "declined" | "withdrawn";
export type MessageSender = "installer" | "homeowner" | "team" | "system";
export type DirectoryColumn = "nearby" | "popular" | "more_in_area" | "other";
/** A scheme's key ("niceic", "select", ...). The team manages the list in the Dashboard. */
export type AccreditationScheme = string;
export type ServiceKey =
  | "ev_charger_installation"
  | "domestic_electrical"
  | "commercial_electrical"
  | "electrical_repairs"
  | "solar_battery"
  | "smart_home"
  | "eicr_testing";

export interface ApiErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface Message {
  message: string;
}

// ---- Account -----------------------------------------------------------------

export interface Me {
  id: string;
  email: string;
  role: Role;
  email_verified: boolean;
  installer: {
    slug: string;
    business_name: string;
    status: InstallerStatus;
    plan: Plan;
    plan_name: string;
    subscription_status: SubscriptionStatus;
  } | null;
  full_name: string | null;
  /** Team members only. */
  staff_role: StaffRole | null;
  /** The back-office modules this member may use (empty for installers). */
  permissions: Module[];
}

export interface AccessSession {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: Me;
}

// ---- Installer -----------------------------------------------------------------

export interface Accreditation {
  scheme: AccreditationScheme;
  registration_number: string | null;
  verified: boolean;
}

export interface Photo {
  id: string;
  url: string;
  alt: string | null;
}

export interface InstallerProfile {
  slug: string;
  business_name: string;
  logo_url: string | null;
  town: string;
  location_slug: string;
  rating_avg: number | null;
  review_count: number;
  plan: Plan;
  is_featured: boolean;
  verified: boolean;
  is_claimed: boolean;
  tagline: string | null;
  description: string | null;
  years_experience: number | null;
  services: ServiceKey[];
  accreditations: Accreditation[];
  areas_covered: string[];
  coverage: { latitude: number; longitude: number; radius_miles: number };
  photos: Photo[];
  accepts_direct_quotes: boolean;
  status: InstallerStatus;
  plan_name: string;
  max_gallery_photos: number;
  public_service_limit: number | null;
  requested_plan: Plan | null;
  cancel_at_period_end: boolean;
  subscription_status: SubscriptionStatus;
  current_period_end: string | null;
  base_postcode: string;
  phone: string;
  contact_name: string;
  company_number: string | null;
  website_url: string | null;
  coverage_radius_miles: number;
}

export interface InstallerUpdate {
  business_name?: string;
  contact_name?: string;
  phone?: string;
  tagline?: string | null;
  description?: string | null;
  website_url?: string | null;
  company_number?: string | null;
  base_postcode?: string;
  coverage_radius_miles?: number;
  years_experience?: number | null;
  services?: ServiceKey[];
  areas_covered?: string[];
  accreditations?: {
    scheme: AccreditationScheme;
    registration_number: string | null;
  }[];
}

export interface InstallerSummary {
  plan: Plan;
  receives_leads: boolean;
  is_claimed: boolean;
  status: InstallerStatus;
  new_leads: number;
  leads_total: number;
  enquiries_total: number;
  unread_conversations: number;
  open_quotes: number;
  accepted_quotes: number;
  rating_avg: number | null;
  review_count: number;
}

export interface LeadProgress {
  installers_matched: number;
  quotes_sent: number;
  /** Installers who have answered: they hold the request's places. */
  responders: number;
  slots_total: number;
  distance_miles: number | null;
  conversation_id: string | null;
  my_quote_status: OfferStatus | null;
}

/**
 * open: view and respond. upgrade_required: Free plan. full: the request already has
 * its maximum number of responding installers. In the last two only the headline
 * (name, town, service, timeframe) is sent: the rest is null.
 */
export type LeadAccess = "open" | "upgrade_required" | "full";

export interface Lead {
  id: string;
  status: LeadStatus;
  created_at: string;
  access: LeadAccess;
  /** The team sent this request free of charge: it opens without a paid plan. */
  complimentary?: boolean;
  progress?: LeadProgress | null;
  quote: {
    reference: string;
    postcode: string;
    district: string | null;
    installation_type: string;
    charger_location: string | null;
    existing_charger: string | null;
    charger_followup: string | null;
    fuse_box_distance: string | null;
    vehicle: string | null;
    vehicle_undecided: boolean;
    timing: string;
    notes: string | null;
    first_name: string;
  };
}

export interface Enquiry {
  id: string;
  name: string;
  message: string;
  created_at: string;
}

// ---- Conversations -------------------------------------------------------------

export interface ConversationMessage {
  id: string;
  sender: MessageSender;
  body: string;
  created_at: string;
}

export interface Offer {
  id: string;
  reference: string;
  amount: string;
  includes_vat: boolean;
  description: string;
  valid_until: string | null;
  status: OfferStatus;
  responded_at: string | null;
  response_note: string | null;
  created_at: string;
}

export interface InstallerQuote extends Offer {
  conversation_id: string;
  homeowner_name: string;
}

export interface ConversationSummary {
  id: string;
  installer_id: string;
  installer_name: string;
  installer_slug: string;
  homeowner_name: string;
  homeowner_email: string | null;
  kind: "lead" | "enquiry";
  lead_id: string | null;
  enquiry_id: string | null;
  last_message_at: string;
  last_message: string | null;
  last_sender: MessageSender | null;
  unread: boolean;
  offer_count: number;
  latest_offer_status: OfferStatus | null;
  created_at: string;
}

export interface ConversationDetail {
  id: string;
  installer_name: string;
  installer_slug: string;
  homeowner_name: string;
  homeowner_email: string | null;
  job: {
    kind: "lead" | "enquiry";
    reference: string | null;
    summary: [string, string][];
    message: string | null;
    phone: string | null;
    created_at: string;
  };
  messages: ConversationMessage[];
  offers: Offer[];
  created_at: string;
}

export interface OfferCreate {
  amount: string;
  includes_vat: boolean;
  description: string;
  valid_until: string | null;
  message: string | null;
}

// ---- Admin ----------------------------------------------------------------------

export interface CountByKey {
  key: string;
  count: number;
}

export interface Kpi {
  value: number;
  /** Percent change against the previous period; null when nothing to compare. */
  change: number | null;
  hint: string;
}

export type LeadStage = "open" | "awaiting" | "closed";

export interface RecentLead {
  id: string;
  reference: string;
  first_name: string;
  installation_type: string;
  postcode: string;
  district: string | null;
  created_at: string;
  installers_matched: number;
  quotes_sent: number;
  /** Installers who have answered: each holds one of the request's places. */
  installers_responded: number;
  max_installers: number;
  stage: LeadStage;
}

export interface AdminOverview {
  period_days: number;
  leads: Kpi;
  active_installers: Kpi;
  quotes_sent: Kpi;
  match_rate: Kpi;
  monthly: { month: string; leads: number; quotes: number }[];
  leads_by_area: CountByKey[];
  recent_leads: RecentLead[];
  held_leads: number;
  unmatched_leads: number;
  installers_pending: number;
  reviews_pending: number;
  enquiries_for_team: number;
  contact_messages_recent: number;
}

export interface NavCounts {
  leads: number | null;
  installers: number | null;
  reviews: number | null;
  inbox: number | null;
}

export interface SearchHit {
  kind: "installer" | "lead" | "location" | "conversation";
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export interface AdminInstaller {
  id: string;
  slug: string;
  business_name: string;
  contact_name: string;
  email: string | null;
  phone: string;
  source: InstallerSource;
  is_claimed: boolean;
  claimed_at: string | null;
  address: string | null;
  town: string;
  base_postcode: string;
  location_slug: string;
  status: InstallerStatus;
  plan: Plan;
  plan_name: string;
  requested_plan: Plan | null;
  cancel_at_period_end: boolean;
  pending_plan: Plan | null;
  current_period_end: string | null;
  is_featured: boolean;
  subscription_status: SubscriptionStatus;
  rating_avg: number | null;
  review_count: number;
  accreditations: Accreditation[];
  created_at: string;
  approved_at: string | null;
  description: string | null;
  services: string[];
  coverage_radius_miles: number;
  tagline: string | null;
  website_url: string | null;
  company_number: string | null;
  years_experience: number | null;
  areas_covered: string[];
  logo_url: string | null;
  photos: Photo[];
}

export interface AdminInstallerUpdate {
  status?: InstallerStatus;
  plan?: Plan;
  is_featured?: boolean;
  contact_email?: string | null;
  business_name?: string;
  contact_name?: string | null;
  phone?: string;
  description?: string | null;
  base_postcode?: string;
  coverage_radius_miles?: number;
  tagline?: string | null;
  website_url?: string | null;
  company_number?: string | null;
  years_experience?: number | null;
  services?: ServiceKey[];
  areas_covered?: string[];
  accreditations?: {
    scheme: AccreditationScheme;
    registration_number?: string | null;
  }[];
}

export interface AdminInstallerCreate {
  business_name: string;
  contact_name?: string | null;
  contact_email: string;
  phone: string;
  description?: string | null;
  accreditations: AccreditationScheme[];
  services: ServiceKey[];
  base_postcode: string;
  coverage_radius_miles: number;
  status: InstallerStatus;
  plan: Plan;
}

export interface ImportRow {
  row: number;
  business_name: string | null;
  message: string;
}

export interface ImportReport {
  dry_run: boolean;
  rows: number;
  created: number;
  skipped: ImportRow[];
  errors: ImportRow[];
}

export interface AdminQuote {
  id: string;
  reference: string;
  status: QuoteStatus;
  postcode: string;
  district: string | null;
  region: string | null;
  installation_type: string;
  charger_location: string;
  existing_charger: string;
  charger_followup: string;
  fuse_box_distance: string;
  vehicle: string | null;
  vehicle_undecided: boolean;
  timing: string;
  notes: string | null;
  first_name: string;
  email: string;
  phone: string | null;
  target_installer_id: string | null;
  created_at: string;
  /** When the team archived it (hidden from the main list, kept), else null. */
  archived_at: string | null;
  stage: LeadStage;
  installers_matched: number;
  quotes_sent: number;
  /** Installers who have answered: each holds one of the request's places. */
  installers_responded: number;
  /** How many installers may respond to one request (Settings): the 5 in "2 of 5". */
  max_installers: number;
}

export interface StageCounts {
  all: number;
  open: number;
  awaiting: number;
  closed: number;
  held: number;
  /** Archived requests, which are not part of the counts above. */
  archived: number;
}

export interface QuoteCandidate {
  id: string;
  slug: string;
  business_name: string;
  town: string;
  plan: Plan;
  plan_name: string;
  rating_avg: number | null;
  review_count: number;
  distance_miles: number | null;
  covers_address: boolean;
  already_matched: boolean;
  /** False for a listing nobody has claimed yet: it gets a link to claim it. */
  claimed: boolean;
  /** The request is, or sending it now would make it, free of charge for them. */
  free_access: boolean;
  /** Already sent, but locked for them because their plan does not include leads. */
  locked: boolean;
}

/** How an installer came to have a request. Null on requests from before it was recorded. */
export type LeadSource = "area" | "customer" | "team";

export interface AdminQuoteMatch {
  id: string;
  installer_id: string;
  installer_slug: string;
  installer_name: string;
  status: LeadStatus;
  created_at: string;
  source: LeadSource | null;
  /** The team sent it free of charge to a Free plan or an unclaimed listing. */
  free_access: boolean;
  claimed: boolean;
}

export interface AdminEnquiry extends Enquiry {
  email: string;
  phone: string | null;
  installer_id: string;
  installer_slug: string;
  installer_name: string;
  sent_to_installer: boolean;
  /** When the team archived it (hidden from the main list, kept), else null. */
  archived_at: string | null;
}

export interface AdminReview {
  id: string;
  installer_id: string;
  installer_slug: string;
  installer_name: string;
  rating: number;
  title: string;
  body: string;
  author_name: string;
  author_location: string | null;
  verified: boolean;
  status: ReviewStatus;
  created_at: string;
  published_at: string | null;
}

export interface AdminReviewInput {
  installer_id: string;
  rating: number;
  title: string;
  body: string;
  author_name: string;
  author_location?: string | null;
  status?: ReviewStatus;
}

export interface AdminCustomer {
  id: string;
  email: string;
  first_name: string;
  phone: string | null;
  requests: number;
  conversations: number;
  quotes_received: number;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

export interface AdminLocation {
  slug: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  directory_column: DirectoryColumn | null;
  directory_position: number | null;
  intro: string | null;
  image_url: string | null;
  image_alt: string | null;
  image_credit: string | null;
  seo_title: string | null;
  seo_description: string | null;
  h1_heading: string | null;
  extra_title: string | null;
  extra_body: string | null;
  is_published: boolean;
  created_at: string | null;
  updated_at: string | null;
  installer_count: number;
}

export type AdminLocationUpdate = Partial<
  Pick<
    AdminLocation,
    | "name"
    | "region"
    | "slug"
    | "is_published"
    | "h1_heading"
    | "extra_title"
    | "extra_body"
    | "intro"
    | "image_url"
    | "image_alt"
    | "image_credit"
    | "seo_title"
    | "seo_description"
  >
>;

export interface AdminLocationCreate {
  name: string;
  postcode: string;
  region?: string | null;
  slug?: string | null;
  is_published: boolean;
}

export interface AdminBlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  category_slug: string;
  author_name: string;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  seo_title: string | null;
  seo_description: string | null;
  reading_minutes: number;
  is_featured: boolean;
  status: BlogPostStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlogPostInput {
  title: string;
  slug: string | null;
  excerpt: string;
  body: string;
  category: string;
  author_name: string;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  seo_title: string | null;
  seo_description: string | null;
  is_featured: boolean;
  status: BlogPostStatus;
  published_at: string | null;
}

// ---- Team, roles and settings ------------------------------------------------

export interface RoleMatrix {
  roles: {
    role: StaffRole;
    label: string;
    description: string;
    editable: boolean;
  }[];
  modules: { key: Module; label: string; description: string }[];
  access: Record<StaffRole, Module[]>;
}

export interface TeamMember {
  id: string;
  email: string;
  full_name: string | null;
  staff_role: StaffRole;
  is_active: boolean;
  joined: boolean;
  last_login_at: string | null;
  created_at: string;
  is_you: boolean;
}

export interface InvitePreview {
  email: string;
  full_name: string | null;
  staff_role: StaffRole;
}

export interface PlatformSettings {
  lead_matching: { automatic: boolean; max_installers: number };
  notifications: { email_alerts: boolean; sms_alerts: boolean };
  organisation: { platform_name: string; support_email: string };
}

export interface PlatformStatus {
  environment: string;
  frontend_url: string;
  dashboard_url: string;
  email_configured: boolean;
  image_uploads_configured: boolean;
  payments_configured: boolean;
  sms_configured: boolean;
  showcase_enabled: boolean;
}

export interface AdminSettings {
  settings: PlatformSettings;
  status: PlatformStatus;
}

// ---- Website content -----------------------------------------------------------

export type FieldType =
  | "text"
  | "textarea"
  | "markdown"
  | "url"
  | "image"
  | "email"
  | "list";

export interface FieldSchema {
  key: string;
  label: string;
  type: FieldType;
  help?: string;
  max_length?: number;
  rows?: number;
  item_label?: string;
  required: boolean;
  /** Lists only. */
  fields?: FieldSchema[];
  min_items?: number;
  max_items?: number | null;
  fixed?: boolean;
}

export interface SectionSchema {
  key: string;
  label: string;
  help?: string;
  fields: FieldSchema[];
}

export interface DocumentSchema {
  key: string;
  label: string;
  group: string;
  description: string;
  path: string | null;
  sections: SectionSchema[];
}

export type ContentValue = string | Record<string, string>[];
export type ContentData = Record<string, Record<string, ContentValue>>;

export interface ContentSummary {
  key: string;
  label: string;
  group: string;
  description: string;
  path: string | null;
  customised: boolean;
  updated_at: string | null;
  updated_by: string | null;
  revision_count: number;
}

export interface ContentDocument {
  schema: DocumentSchema;
  defaults: ContentData;
  content: ContentData;
  customised: boolean;
  updated_at: string | null;
  updated_by: string | null;
  tokens: Record<string, string>;
}

export interface ContentRevision {
  id: string;
  action: "saved" | "reset" | "restored";
  created_at: string;
  author: string | null;
}

// ---- Plans and billing ----------------------------------------------------------

/** A plan as the installer sees it when choosing or changing plan. */
export type PlanAction =
  | "current"
  | "subscribe"
  | "upgrade"
  | "downgrade"
  | "cancel";

export interface PlanRef {
  key: Plan;
  name: string;
}

export interface PlanOption {
  key: Plan;
  name: string;
  tagline: string | null;
  features: string[];
  is_popular: boolean;
  price_pence: number | null;
  currency: string;
  action: PlanAction;
}

export interface BillingSummary {
  billing_enabled: boolean;
  plan: PlanRef;
  subscription_status: SubscriptionStatus;
  has_billing_account: boolean;
  has_subscription: boolean;
  auto_renew: boolean;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
  price_pence: number | null;
  currency: string;
  pending_change: { plan: PlanRef; effective_at: string | null } | null;
  payment_failed: boolean;
  options: PlanOption[];
}

export interface CheckoutStatus {
  state: "paid" | "processing" | "open" | "expired";
  plan: PlanRef | null;
}

export interface Invoice {
  id: string;
  number: string | null;
  status: string;
  description: string | null;
  plan_name: string | null;
  amount_due_pence: number;
  amount_paid_pence: number;
  currency: string;
  billing_reason: string | null;
  hosted_invoice_url: string | null;
  invoice_pdf_url: string | null;
  period_start: string | null;
  period_end: string | null;
  issued_at: string;
  paid_at: string | null;
}

export interface AdminInvoice extends Invoice {
  installer_id: string;
  business_name: string;
}

export interface BillingActivity {
  kind: string;
  message: string;
  from_plan: Plan | null;
  to_plan: Plan | null;
  created_at: string;
}

export interface PaymentsOverview {
  active_subscriptions: number;
  monthly_recurring_pence: number;
  past_due: number;
  cancelling: number;
  paid_last_30_days_pence: number;
  currency: string;
}

/** A plan in the team's plan manager. */
export interface AdminPlan {
  key: Plan;
  name: string;
  tagline: string | null;
  features: string[];
  is_default: boolean;
  is_active: boolean;
  is_popular: boolean;
  sort_rank: number;
  receives_leads: boolean;
  accepts_direct_quotes: boolean;
  full_public_profile: boolean;
  public_service_limit: number | null;
  max_gallery_photos: number;
  shows_website_link: boolean;
  price_pence: number | null;
  currency: string;
  prices: {
    amount_pence: number;
    currency: string;
    is_active: boolean;
    stripe_price_id: string | null;
    created_at: string;
  }[];
  stripe_product_id: string | null;
  stripe_price_id: string | null;
  stripe_synced: boolean;
  installers: number;
  subscriptions: number;
  created_at: string;
  updated_at: string;
}

export interface AdminPlanInput {
  name: string;
  tagline: string | null;
  features: string[];
  /** Left out for the default plan: it can't be archived, so it has no "On sale" switch. */
  is_active?: boolean;
  is_popular: boolean;
  sort_rank: number;
  receives_leads: boolean;
  accepts_direct_quotes: boolean;
  full_public_profile: boolean;
  public_service_limit: number | null;
  max_gallery_photos: number;
  shows_website_link: boolean;
  price_pence: number | null;
}

export interface PlanChoice {
  key: Plan;
  name: string;
  is_active: boolean;
  is_default: boolean;
}

// ---- Accreditation schemes and website pages (Website content) -----------------------

export interface AccreditationSchemeInfo {
  key: string;
  name: string;
  badge: string | null;
  card_title: string;
  card_text: string;
  is_active: boolean;
  /** The scheme's page, once it is published and has content. */
  href: string | null;
}

export interface AdminAccreditationScheme extends AccreditationSchemeInfo {
  position: number;
  installer_count: number;
  page_id: string | null;
  page_path: string | null;
  page_published: boolean;
  page_has_content: boolean;
}

export interface AccreditationSchemeInput {
  name: string;
  badge: string | null;
  card_title: string;
  card_text: string;
}

/** One card in a section's grid. `icon` is a name from `lib/card-icons.ts`. */
export interface SectionCard {
  icon: string | null;
  title: string;
  description: string;
}

export interface PageSection {
  heading: string;
  body: string;
  image_url: string | null;
  image_alt: string | null;
  cards?: SectionCard[];
}

export interface PageFaq {
  question: string;
  answer: string;
}

export interface AdminPage {
  id: string;
  path: string;
  parent_path: string | null;
  parent_title: string | null;
  previous_paths: string[];
  title: string;
  eyebrow: string | null;
  intro: string | null;
  hero_image_url: string | null;
  hero_image_alt: string | null;
  sections: PageSection[];
  faq: PageFaq[];
  seo_title: string | null;
  seo_description: string | null;
  is_published: boolean;
  scheme_key: string | null;
  has_content: boolean;
  is_indexable: boolean;
  child_count: number;
  created_at: string;
  updated_at: string;
}

export interface PageCreate {
  title: string;
  path: string;
  parent_path: string | null;
  is_published: boolean;
}

export type PageUpdate = Partial<
  Pick<
    AdminPage,
    | "title"
    | "path"
    | "parent_path"
    | "eyebrow"
    | "intro"
    | "hero_image_url"
    | "hero_image_alt"
    | "sections"
    | "faq"
    | "seo_title"
    | "seo_description"
    | "is_published"
  >
>;
