export interface PortalProject {
  id: string;
  code: string;
  name: string;
  location: string;
  status: "Ongoing" | "Completed" | "Upcoming";
  completionPercentage: number;
  shortDescription: string;
  description: string;
  coverImage: string;
  gallery: string[];
  highlights: string[];
  amenities: string[];
  estimatedCompletion: string;
  progressTimeline: { label: string; done: boolean }[];
  walkthroughVideo?: string;
  documents: {
    brochure?: string;
    floorPlan?: string;
    specifications?: string;
  };
}

export const MOCK_PROJECTS: PortalProject[] = [
  {
    id: "1",
    code: "LH-001",
    name: "Luxury Heights",
    location: "Hyderabad, Telangana",
    status: "Ongoing",
    completionPercentage: 70,
    shortDescription:
      "Premium residential towers with world-class amenities in the heart of Financial District.",
    description:
      "Luxury Heights is a landmark residential development in Hyderabad's Financial District, featuring two soaring towers with 350 premium units. Designed by award-winning architects, the project blends contemporary aesthetics with cutting-edge smart home technology. Every apartment is thoughtfully crafted to maximise natural light, ventilation, and views of the city skyline. With a dedicated clubhouse, infinity pool, co-working lounges, and lush landscaped gardens, Luxury Heights redefines urban living for the modern professional.",
    coverImage:
      "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800&q=80",
      "https://images.unsplash.com/photo-1560185893-a55cbc8c57e8?w=800&q=80",
      "https://images.unsplash.com/photo-1556020685-ae41abfc9365?w=800&q=80",
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&q=80",
      "https://images.unsplash.com/photo-1571508601891-ca5e7a713859?w=800&q=80",
      "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800&q=80",
    ],
    highlights: [
      "RERA Approved Project",
      "Smart Home Automation",
      "Vastu Compliant Design",
      "24/7 Concierge Service",
      "EV Charging Stations",
      "Solar-Powered Common Areas",
      "Rainwater Harvesting",
      "Grade-A Construction",
    ],
    amenities: [
      "Infinity Pool",
      "Clubhouse",
      "Gymnasium",
      "Jogging Track",
      "Children's Play Area",
      "Co-working Lounge",
      "Yoga Deck",
      "Party Hall",
      "Indoor Games",
      "Spa & Sauna",
    ],
    estimatedCompletion: "Dec 2025",
    progressTimeline: [
      { label: "Land Acquisition & Approvals", done: true },
      { label: "Foundation Work Completed", done: true },
      { label: "Structural Work Completed", done: true },
      { label: "Interior Finishing In Progress", done: false },
      { label: "MEP & Electrical Work", done: false },
      { label: "Landscaping & External Works", done: false },
      { label: "Handover to Residents", done: false },
    ],
    walkthroughVideo: "https://www.youtube.com/embed/jNQXAC9IVRw",
    documents: {
      brochure: "#",
      floorPlan: "#",
      specifications: "#",
    },
  },
  {
    id: "2",
    code: "GR-002",
    name: "The Grand Residence",
    location: "Bandra West, Mumbai",
    status: "Upcoming",
    completionPercentage: 12,
    shortDescription:
      "Ultra-luxury sea-facing residences offering panoramic Arabian Sea views in Mumbai's most coveted address.",
    description:
      "The Grand Residence is set to become Mumbai's most iconic residential address — a collection of 80 ultra-luxury sea-facing apartments on the Bandra shoreline. Each home is a private sanctuary with floor-to-ceiling glass walls, private terraces, and bespoke Italian interiors. The building's crown jewel is the sky-level infinity pool with an unobstructed 270-degree view of the Arabian Sea. Residents will enjoy a dedicated concierge, private screening room, wine cellar, and a members-only rooftop lounge.",
    coverImage:
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80",
      "https://images.unsplash.com/photo-1574362848149-11496d93a7c7?w=800&q=80",
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80",
    ],
    highlights: [
      "Sea-Facing Apartments",
      "Private Sky-Level Pool",
      "Bespoke Italian Interiors",
      "Private Terraces",
      "Members-Only Rooftop Lounge",
      "24/7 Butler Service",
      "Biometric Security",
    ],
    amenities: [
      "Sky Pool",
      "Private Cinema",
      "Wine Cellar",
      "Rooftop Lounge",
      "Concierge Desk",
      "Valet Parking",
      "Spa",
      "Helipad",
    ],
    estimatedCompletion: "Mar 2027",
    progressTimeline: [
      { label: "Land Acquisition & Approvals", done: true },
      { label: "Foundation Work", done: false },
      { label: "Structural Work", done: false },
      { label: "Interior Finishing", done: false },
      { label: "Handover to Residents", done: false },
    ],
    documents: {
      brochure: "#",
      floorPlan: "#",
    },
  },
  {
    id: "3",
    code: "SV-003",
    name: "Sky Villas",
    location: "Whitefield, Bangalore",
    status: "Ongoing",
    completionPercentage: 45,
    shortDescription:
      "Spacious sky-villa residences surrounded by 5 acres of curated green spaces in Bangalore's tech corridor.",
    description:
      "Sky Villas is a thoughtfully planned residential community in Whitefield — Bangalore's thriving technology hub — offering 210 expansive 3 and 4 BHK sky villas spread across 12 floors. Each villa features a private garden terrace, double-height living rooms, and premium VRV air-conditioning. The development is built around 5 acres of curated green spaces including a Miyawaki forest, sensory garden, and outdoor amphitheatre. Positioned for convenience, residents are minutes from leading IT parks, international schools, and retail destinations.",
    coverImage:
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800&q=80",
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800&q=80",
      "https://images.unsplash.com/photo-1556020685-ae41abfc9365?w=800&q=80",
      "https://images.unsplash.com/photo-1560185893-a55cbc8c57e8?w=800&q=80",
    ],
    highlights: [
      "Private Garden Terraces",
      "5 Acres of Green Spaces",
      "Miyawaki Forest",
      "Double-Height Living Rooms",
      "VRV Air Conditioning",
      "Near ITPL & SEZs",
      "International School Proximity",
    ],
    amenities: [
      "Outdoor Amphitheatre",
      "Sensory Garden",
      "Olympic Pool",
      "Tennis Court",
      "Pet Park",
      "Library",
      "Gym",
      "Kids' Zone",
    ],
    estimatedCompletion: "Jun 2026",
    progressTimeline: [
      { label: "Land Acquisition & Approvals", done: true },
      { label: "Foundation Work Completed", done: true },
      { label: "Structural Work In Progress", done: false },
      { label: "Interior Finishing", done: false },
      { label: "Landscaping", done: false },
      { label: "Handover to Residents", done: false },
    ],
    walkthroughVideo: "https://www.youtube.com/embed/ScMzIvxBSi4",
    documents: {
      brochure: "#",
      specifications: "#",
    },
  },
  {
    id: "4",
    code: "TM-004",
    name: "The Meridian",
    location: "OMR, Chennai",
    status: "Completed",
    completionPercentage: 100,
    shortDescription:
      "A fully delivered landmark community of 480 homes with a 65,000 sq.ft clubhouse on Chennai's IT corridor.",
    description:
      "The Meridian is a landmark residential community on Chennai's Old Mahabalipuram Road — one of the city's most dynamic corridors. Fully delivered and home to over 400 happy families, the project features 480 thoughtfully designed 2 and 3 BHK apartments across 8 towers. The centrepiece is a 65,000 sq.ft state-of-the-art clubhouse — one of the largest in South Chennai — offering world-class recreational facilities. The community benefits from excellent connectivity, proximity to leading IT companies, international schools, and healthcare institutions.",
    coverImage:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1513584684374-8bab748fbf90?w=800&q=80",
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&q=80",
      "https://images.unsplash.com/photo-1571508601891-ca5e7a713859?w=800&q=80",
      "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800&q=80",
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80",
    ],
    highlights: [
      "Fully Delivered Community",
      "65,000 sq.ft Clubhouse",
      "480 Happy Families",
      "Gated Township",
      "Zero-Maintenance HOA",
      "Green Building Certified",
      "24/7 CCTV Surveillance",
    ],
    amenities: [
      "Grand Clubhouse",
      "Olympic-size Pool",
      "Multipurpose Court",
      "Skating Rink",
      "Indoor Badminton",
      "Table Tennis",
      "Library",
      "Party Hall",
      "Senior Citizen Zone",
      "Crèche",
    ],
    estimatedCompletion: "Delivered",
    progressTimeline: [
      { label: "Land Acquisition & Approvals", done: true },
      { label: "Foundation Completed", done: true },
      { label: "Structural Work Completed", done: true },
      { label: "Interior Finishing Completed", done: true },
      { label: "Landscaping & Amenities Completed", done: true },
      { label: "OC Received & Possession Given", done: true },
    ],
    documents: {
      brochure: "#",
      floorPlan: "#",
      specifications: "#",
    },
  },
  {
    id: "5",
    code: "HG-005",
    name: "Heritage Gardens",
    location: "Kothrud, Pune",
    status: "Upcoming",
    completionPercentage: 5,
    shortDescription:
      "A boutique gated community of 120 garden-facing homes celebrating heritage architecture and modern comfort.",
    description:
      "Heritage Gardens is a boutique residential development in Kothrud — Pune's most prestigious and culturally vibrant neighbourhood. Inspired by Pune's rich Maratha heritage, the project blends classical architectural elements with contemporary living through 120 thoughtfully curated 3 and 4 BHK homes. Each residence opens onto manicured garden lawns and features hand-crafted stone jaali screens, arched verandahs, and rich woodwork interiors. The community is designed at low density to ensure privacy, tranquillity, and a genuine connection with nature.",
    coverImage:
      "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
      "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800&q=80",
    ],
    highlights: [
      "Heritage-Inspired Architecture",
      "Low-Density Community",
      "Garden-Facing Homes",
      "Hand-Crafted Stone Jaali",
      "Private Arched Verandahs",
      "Rich Woodwork Interiors",
      "Kothrud's Prime Location",
    ],
    amenities: [
      "Heritage Courtyard",
      "Organic Garden",
      "Meditation Pavilion",
      "Lap Pool",
      "Cycling Track",
      "Open-Air Amphitheatre",
      "Reading Nook",
    ],
    estimatedCompletion: "Sep 2027",
    progressTimeline: [
      { label: "Land Acquisition & Approvals", done: true },
      { label: "Foundation Work", done: false },
      { label: "Structural Work", done: false },
      { label: "Interior Finishing", done: false },
      { label: "Landscaping", done: false },
      { label: "Handover to Residents", done: false },
    ],
    documents: {
      brochure: "#",
    },
  },
];

export function getProjectById(id: string): PortalProject | undefined {
  return MOCK_PROJECTS.find((p) => p.id === id);
}
