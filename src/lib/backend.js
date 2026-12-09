import { createClient } from "@aws-amplifygen3/backend-client-js";

let client;

export function backend() {
  if (!client) {
    const url = import.meta.env.AMPLIFY_BACKEND_URL;
    const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;

    if (!url || !key) {
      throw new Error("The backend is not configured for this build.");
    }

    client = createClient(url, key);
  }

  return client;
}
