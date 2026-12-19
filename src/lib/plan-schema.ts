import { z } from "zod";

export const planFieldsSchema = z.object({
  nameFa: z.string().trim().min(2).max(60).optional(),
  subtitleFa: z.string().trim().max(120).optional(),
  descriptionFa: z.string().trim().max(600).optional(),
  maxParticipantsPerRoom: z.number().int().min(2).max(500).optional(),
  recordingEnabled: z.boolean().optional(),
  featuresJson: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  isPopular: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100).optional(),
  priceMonthlyToman: z.number().min(0).optional(),
  priceYearlyToman: z.number().min(0).optional(),
  maxUsers: z.number().int().min(1).max(100000).optional(),
  maxClasses: z.number().int().min(1).max(10000).optional(),
  maxConcurrentRooms: z.number().int().min(1).max(50).optional(),
  storageLimitGb: z.number().int().min(1).max(50000).optional(),
  aiGatewayEnabled: z.boolean().optional(),
  customBranding: z.boolean().optional(),
  customDomain: z.boolean().optional(),
});
