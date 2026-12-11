import { z } from "zod";

// Shared by measurement requests and installations: Purchasing picks Khayal's own technician or the supplier's.
const schema = z.discriminatedUnion("source", [
  z.object({ source: z.literal("KHAYAL"), technicianId: z.string().min(1, "اختار فني من فنيين خيال") }),
  z.object({
    source: z.literal("SUPPLIER"),
    supplierId: z.string().min(1, "اختار المورد"),
    externalTechName: z.string().trim().min(2, "اكتب اسم فني المورد"),
    externalTechPhone: z.string().optional(),
  }),
]);

export const parseAssignment = (fd: FormData) => schema.parse(Object.fromEntries(fd));
