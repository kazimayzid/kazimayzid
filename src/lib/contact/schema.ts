import { z } from "zod";

export const contactInquiryTypes = [
  "JOB_OPPORTUNITY",
  "FREELANCE_PROJECT",
  "COLLABORATION",
  "GENERAL_INQUIRY",
  "OTHER",
] as const;

export const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(100, "Name must be 100 characters or fewer."),
  email: z.string().trim().max(254, "Email address is too long.").email("Enter a valid email address.").transform((email) => email.toLowerCase()),
  inquiryType: z.enum(contactInquiryTypes, { error: "Choose an inquiry type." }),
  message: z.string().trim().min(20, "Message must be at least 20 characters.").max(5000, "Message must be 5000 characters or fewer."),
  website: z.string().max(0, "Unable to process this submission.").optional().default(""),
}).strict();

export type ContactSubmission = Omit<z.infer<typeof contactSubmissionSchema>, "website">;
