import { ApiError } from '../../lib/api'

/** Message for the form-level alert; field-level validation errors are shown beside their inputs. */
export function formError(error: unknown, shownFields: string[] = []): string | null {
  if (!(error instanceof ApiError)) {
    return error ? 'Something went wrong. Please try again.' : null
  }

  if (error.status === 429) {
    return `Too many attempts. Try again in ${error.retryAfter ? `${Math.ceil(error.retryAfter)} seconds` : 'a minute'}.`
  }

  if (error.status === 422) {
    const other = Object.entries(error.errors).find(([field]) => !shownFields.includes(field))

    return other ? other[1][0] : null
  }

  return error.status >= 500 ? 'Something went wrong on our side. Please try again.' : error.message
}

export const fieldError = (error: unknown, field: string) => (error instanceof ApiError ? error.field(field) : undefined)
