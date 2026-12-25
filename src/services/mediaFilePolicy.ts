import { createAppError } from "../utils/firebaseErrors";
import {
  MediaPolicyError,
  validateMediaHeader,
  type MediaUploadCategory,
} from "../../functions-lib/mediaPolicy";

export type { MediaUploadCategory };

/** Reads file bytes before an upload; File.type and the extension are ignored. */
export async function validateMediaFile(
  file: Pick<File, "size" | "slice">,
  category: MediaUploadCategory,
): Promise<string> {
  try {
    const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    return validateMediaHeader(header, file.size, category);
  } catch (error) {
    if (error instanceof MediaPolicyError) {
      throw createAppError("invalid-input", error.message, error);
    }
    throw createAppError("unknown", "Could not inspect this file. Choose it again and retry.", error);
  }
}
