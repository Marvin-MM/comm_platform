export {
  mapGraphqlError,
  mapGraphqlErrorCode,
  mapGraphqlErrorDetailed,
  extractGraphqlErrors,
} from "@/lib/backend/errors";

import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";

export function fieldErrorsFromGraphql(
  error: unknown,
): Record<string, string> {
  return mapGraphqlErrorDetailed(error).fieldErrors;
}
