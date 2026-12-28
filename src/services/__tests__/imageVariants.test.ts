import { afterEach, describe, expect, it, vi } from "vitest";
import { createImageVariants } from "../imageVariants";

afterEach(() => vi.unstubAllGlobals());

describe("image display copies", () => {
  it("creates separate proportional WebP copies without changing the source", async () => {
    const close = vi.fn();
    const bitmap = { width: 3200, height: 1600, close };
    const decode = vi.fn().mockResolvedValue(bitmap);
    const canvases: { width: number; height: number }[] = [];
    vi.stubGlobal("createImageBitmap", decode);
    vi.stubGlobal("document", {
      createElement: () => {
        const canvas = {
          width: 0,
          height: 0,
          getContext: () => ({ drawImage: vi.fn() }),
          toBlob: (callback: (blob: Blob) => void) => callback(new Blob(["copy"], { type: "image/webp" })),
        };
        canvases.push(canvas);
        return canvas;
      },
    });
    const original = new File([new Uint8Array([1, 2, 3])], "original.jpg", { type: "image/jpeg" });
    const { thumbnail, display } = await createImageVariants(original);
    expect(decode).toHaveBeenCalledWith(original, { imageOrientation: "from-image" });
    expect(canvases.map(({ width, height }) => [width, height])).toEqual([[640, 320], [1600, 800]]);
    expect(thumbnail.type).toBe("image/webp");
    expect(display.type).toBe("image/webp");
    expect([...new Uint8Array(await original.arrayBuffer())]).toEqual([1, 2, 3]);
    expect(close).toHaveBeenCalledOnce();
  });

  it("closes the bitmap if encoding fails", async () => {
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 20, height: 10, close }));
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
    await expect(createImageVariants(new File(["original"], "image.png"))).rejects.toThrow();
    expect(close).toHaveBeenCalledOnce();
  });
});
