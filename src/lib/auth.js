import { backend } from "./backend.js";

export async function getSession() {
  const { data } = await backend().auth.getSession();
  return data?.session ?? null;
}

export async function signUpWithEmail({ email, password, name }) {
  const { data, error } = await backend().auth.signUp.email({ email, password, name });
  if (error) throw error;
  return data;
}

export async function signInWithEmail({ email, password }) {
  const { data, error } = await backend().auth.signIn.email({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  await backend().auth.signOut();
}

export function authErrorMessage(error) {
  if (!error) return "Something went wrong. Try again.";
  if (error.status === 0) return "Can't reach the server. Check your connection.";

  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email and password don't match.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "That email already has an account. Sign in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Your password is too short. Use at least 8 characters.";
    case "VALIDATION_ERROR":
    case "MISSING_FIELD":
      return "Check the email and password fields.";
    default:
      return error.message || "Something went wrong. Try again.";
  }
}
