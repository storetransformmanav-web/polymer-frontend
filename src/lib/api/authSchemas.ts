import { z } from 'zod'

/**
 * The signed-in user's schemas, in a module of their own so the auth slice can check a stored
 * session against them without importing the whole of `endpoints.ts` (which tests often mock).
 * `endpoints.ts` uses these same schemas for the sign-in and `GET /auth/me` answers.
 */

/** What a user may do in one area (users, products, orders…) — as the backend reports it. */
export const featureAccessSchema = z.object({
  view: z.boolean().optional(),
  manage: z.boolean().optional(),
})

export const authUserSchema = z.object({
  id: z.string(),
  email: z.string().nullable(),
  full_name: z.string().nullable(),
  phone: z.string().nullable(),
  role: z.string(),
  is_active: z.boolean(),
  last_login_at: z.string().nullable(),
  /** The user's access by area (`products`, `users`…). Not used to hide anything yet. */
  permissions: z.record(z.string(), featureAccessSchema).optional(),
  /**
   * Keys of the stores this person may use (admins get every store). `[]` means no store: the
   * Shopify Management menu is hidden. A session without it hides nothing.
   */
  shop_keys: z.array(z.string()).optional().catch(undefined),
  /** `true`: this person must set their security PIN before using the app. */
  pin_change_required: z.boolean().optional().catch(undefined),
})

/** Who is really signed in while an admin is "logged in as" someone else, and until when. */
export const switchedBySchema = z.object({
  full_name: z.string().nullish(),
  email: z.string().nullish(),
  expires_at: z.string().nullish(),
})
