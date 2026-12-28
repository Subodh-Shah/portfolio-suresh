import { unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { createPhotoArchive } from "../photoArchive";

describe("photo archives", () => {
  it("fetches original URLs and preserves every byte after ZIP extraction", async () => {
    const original = new Uint8Array([0xff, 0xd8, 0x00, 0x01, 0xfe, 0xff, 0xd9]);
    const other = new Uint8Array([0x00, 0x10, 0x20, 0xff]);
    const fetchFile = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(original))
      .mockResolvedValueOnce(new Response(other));
    const result = await createPhotoArchive([
      { title: "First", album: "photos", filename: "photo.jpg", downloadUrl: "/original/first.jpg" },
      { title: "Second", album: "photos", filename: "photo.jpg", downloadUrl: "/original/second.jpg" },
    ], fetchFile);
    expect(fetchFile.mock.calls.map(([url]) => url)).toEqual(["/original/first.jpg", "/original/second.jpg"]);
    expect(result.failures).toEqual([]);
    expect(result.count).toBe(2);
    expect(result.bytes).not.toBeNull();
    const extracted = unzipSync(result.bytes!);
    expect(extracted["work-photos/photo.jpg"]).toEqual(original);
    expect(extracted["work-photos/photo-2.jpg"]).toEqual(other);
  });

  it("reports failed originals without substituting a preview", async () => {
    const fetchFile = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }));
    const result = await createPhotoArchive([
      { title: "Missing", album: "profile", filename: "portrait.jpg", downloadUrl: "/original/portrait.jpg" },
    ], fetchFile);
    expect(result).toEqual({ bytes: null, count: 0, failures: ["Missing"] });
    expect(fetchFile).toHaveBeenCalledTimes(1);
  });
});
