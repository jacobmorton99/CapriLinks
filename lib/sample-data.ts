import type {
  BusinessAIProfile,
  BusinessTask,
  ActivatedService,
  Conversation,
  Lead,
  Location,
  ManagedActivation,
  NotificationItem,
  Organization,
  OrganizationMember
} from "@/lib/types";

export const organization: Organization = {
  id: "org_crestline",
  name: "Crestline Services Group",
  subscriptionPlan: "AI Front Desk",
  billingEmail: "billing@crestline.example"
};

export const locations: Location[] = [
  {
    id: "loc_downtown",
    organizationId: organization.id,
    name: "Downtown Office",
    address: "214 Market Street, Suite 400",
    timezone: "America/Los_Angeles",
    isActive: true
  },
  {
    id: "loc_north",
    organizationId: organization.id,
    name: "North Branch",
    address: "88 Ridge Parkway",
    timezone: "America/Los_Angeles",
    isActive: true
  }
];

export const members: OrganizationMember[] = [
  {
    id: "mem_001",
    organizationId: organization.id,
    userId: "user_avery",
    fullName: "Avery Chen",
    email: "avery@crestline.example",
    role: "owner",
    status: "active",
    locationIds: locations.map((location) => location.id)
  },
  {
    id: "mem_002",
    organizationId: organization.id,
    userId: "user_nina",
    fullName: "Nina Brooks",
    email: "nina@crestline.example",
    role: "manager",
    status: "active",
    locationIds: [locations[0].id]
  },
  {
    id: "mem_003",
    organizationId: organization.id,
    userId: "user_marcus",
    fullName: "Marcus Hill",
    email: "marcus@crestline.example",
    role: "staff",
    status: "invited",
    locationIds: [locations[1].id]
  }
];

export const businessAIProfile: BusinessAIProfile = {
  id: "bap_downtown",
  organizationId: organization.id,
  locationId: locations[0].id,
  businessName: "Crestline Services Group",
  status: "Active",
  profileStrength: 86,
  primaryGoal: "Respond faster, qualify new inquiries, and keep follow-ups moving.",
  greeting:
    "Thanks for calling Crestline Services Group. I can help with appointments, service questions, and getting the right team member involved.",
  serviceAreas: ["Downtown", "Midtown", "North County", "West Valley"],
  services: ["Consultations", "Maintenance requests", "Emergency intake", "Account follow-up"],
  hours: [
    { day: "Monday-Friday", value: "8:00 AM - 6:00 PM" },
    { day: "Saturday", value: "9:00 AM - 2:00 PM" },
    { day: "Sunday", value: "Closed" }
  ],
  handlingRules: [
    "Book qualified requests during business hours.",
    "Create urgent tasks for same-day service needs.",
    "Ask for preferred contact method before ending the conversation.",
    "Send uncertain cases to the team for review."
  ],
  knowledgeSources: [
    { name: "Website service pages", status: "Ready" },
    { name: "Pricing and package guide", status: "Ready" },
    { name: "Updated holiday hours", status: "Needs Review" }
  ],
  profileHealth: "Needs Review"
};

export const activatedServices: ActivatedService[] = [
  {
    id: "svc_communication",
    organizationId: organization.id,
    locationId: locations[0].id,
    businessAIProfileId: businessAIProfile.id,
    serviceType: "Communication Hub",
    status: "Active",
    monthlyPrice: "$249/mo",
    setupPrice: "$399 setup",
    activatedAt: "2026-06-01"
  },
  {
    id: "svc_front_desk",
    organizationId: organization.id,
    locationId: locations[0].id,
    businessAIProfileId: businessAIProfile.id,
    serviceType: "AI Front Desk",
    status: "Setup",
    monthlyPrice: "$549/mo",
    setupPrice: "$699 setup"
  },
  {
    id: "svc_operations",
    organizationId: organization.id,
    locationId: locations[0].id,
    businessAIProfileId: businessAIProfile.id,
    serviceType: "AI Business Operations",
    status: "Paused",
    monthlyPrice: "$999/mo",
    setupPrice: "$1,499 setup"
  }
];

export const managedActivation: ManagedActivation = {
  id: "act_downtown",
  organizationId: organization.id,
  locationId: locations[0].id,
  businessAIProfileId: businessAIProfile.id,
  status: "Profile Review",
  owner: "Activation Team",
  checklist: [
    { label: "Account created", status: "Completed" },
    { label: "Organization created", status: "Completed" },
    { label: "Location added", status: "Completed" },
    { label: "Business AI Profile built", status: "Needs Review" },
    { label: "Communication test", status: "Open" },
    { label: "Go-live approval", status: "Open" }
  ]
};

export const conversations: Conversation[] = [
  {
    id: "con_1001",
    customerName: "Maya Thompson",
    channel: "Phone",
    status: "Booked",
    summary: "Asked about a new consultation and accepted Tuesday at 10:30 AM.",
    lastActivity: "12 min ago"
  },
  {
    id: "con_1002",
    customerName: "Jordan Lee",
    channel: "SMS",
    status: "Needs Reply",
    summary: "Requested a quote and sent photos for review.",
    lastActivity: "28 min ago"
  },
  {
    id: "con_1003",
    customerName: "Sofia Ramirez",
    channel: "Email",
    status: "Follow Up",
    summary: "Needs confirmation before the service team visits on Friday.",
    lastActivity: "1 hr ago"
  }
];

export const leads: Lead[] = [
  {
    id: "lead_001",
    name: "Jordan Lee",
    source: "SMS",
    stage: "New",
    value: "$1,200",
    nextStep: "Review photos and send estimate window."
  },
  {
    id: "lead_002",
    name: "Avalon Partners",
    source: "Website",
    stage: "Qualified",
    value: "$4,800",
    nextStep: "Schedule site visit."
  },
  {
    id: "lead_003",
    name: "Maya Thompson",
    source: "Phone",
    stage: "Scheduled",
    value: "$650",
    nextStep: "Prepare intake notes."
  }
];

export const tasks: BusinessTask[] = [
  {
    id: "task_001",
    title: "Confirm Friday visit with Sofia Ramirez",
    owner: "Front Desk",
    due: "Today",
    priority: "High",
    status: "Open"
  },
  {
    id: "task_002",
    title: "Approve updated holiday hours",
    owner: "Manager",
    due: "Tomorrow",
    priority: "Normal",
    status: "In Progress"
  },
  {
    id: "task_003",
    title: "Follow up with Avalon Partners",
    owner: "Sales",
    due: "Friday",
    priority: "Normal",
    status: "Completed"
  }
];

export const notifications: NotificationItem[] = [
  {
    id: "note_001",
    title: "New lead needs review",
    detail: "Jordan Lee sent quote details by SMS.",
    tone: "warning",
    createdAt: "28 min ago"
  },
  {
    id: "note_002",
    title: "Appointment booked",
    detail: "Maya Thompson is scheduled for Tuesday at 10:30 AM.",
    tone: "success",
    createdAt: "12 min ago"
  },
  {
    id: "note_003",
    title: "Profile update pending",
    detail: "Holiday hours are waiting for approval.",
    tone: "info",
    createdAt: "2 hr ago"
  }
];
