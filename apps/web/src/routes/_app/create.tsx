import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Progress } from "#/components/ui/progress";
import { Textarea } from "#/components/ui/textarea";

export const Route = createFileRoute("/_app/create")({
  head: () => ({ meta: [{ title: "Create post - Nagi" }] }),
  component: CreatePost,
});

const MAX_FILE_SIZE = 15 * 1024 * 1024;
const MAX_IMAGES = 10;

type Picked = { file: File; preview: string };

function uploadWithProgress(form: FormData, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    });
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = "Failed to create post. Please try again.";
      try {
        message = JSON.parse(xhr.responseText).error ?? message;
      } catch {}
      reject(new Error(message));
    });
    xhr.addEventListener("error", () => reject(new Error("Upload failed. Check your connection.")));
    xhr.open("POST", "/api/posts");
    xhr.send(form);
  });
}

function CreatePost() {
  const router = useRouter();
  const [images, setImages] = useState<Picked[]>([]);
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string>();

  // Revoke preview URLs on unmount.
  const imagesRef = useRef(images);
  imagesRef.current = images;
  useEffect(() => () => imagesRef.current.forEach((i) => URL.revokeObjectURL(i.preview)), []);

  function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    if (images.length + files.length > MAX_IMAGES) {
      return setError(`Maximum ${MAX_IMAGES} images allowed`);
    }
    const valid = files.filter((f) => f.type.startsWith("image/") && f.size <= MAX_FILE_SIZE);
    const invalid = files.length - valid.length;
    setError(invalid > 0 ? `${invalid} file(s) invalid (must be images under 15MB)` : undefined);
    setImages((prev) => [
      ...prev,
      ...valid.map((file) => ({ file, preview: URL.createObjectURL(file) })),
    ]);
  }

  function remove(index: number) {
    URL.revokeObjectURL(images[index].preview);
    const next = images.filter((_, i) => i !== index);
    setImages(next);
    if (next.length === 0) setError(undefined);
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (images.length === 0) return setError("At least one image is required");

    const form = new FormData();
    form.append("caption", caption);
    form.append("location", location);
    images.forEach((i) => form.append("images", i.file));

    setLoading(true);
    setProgress(0);
    setError(undefined);
    try {
      await uploadWithProgress(form, setProgress);
      await router.navigate({ to: "/home" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create post. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const overlayButton =
    "flex items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="pt-6">
      <h1 className="mb-6 text-xl font-semibold">Create post</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="images-input">Photos</Label>

          {images.length > 0 && (
            <div className="scrollbar-none flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2">
              {images.map((image, index) => (
                <div
                  key={image.preview}
                  className="relative h-48 shrink-0 snap-start overflow-hidden rounded-lg"
                >
                  <img src={image.preview} alt={`Preview ${index + 1}`} className="h-full w-auto" />
                  {images.length > 1 && (
                    <div className="absolute top-2 left-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => move(index, -1)}
                        className={`${overlayButton} h-7 w-7`}
                        aria-label="Move image left"
                        disabled={index === 0}
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, 1)}
                        className={`${overlayButton} h-7 w-7`}
                        aria-label="Move image right"
                        disabled={index === images.length - 1}
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className={`${overlayButton} absolute top-2 right-2 h-6 w-6`}
                    aria-label="Remove image"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <div className="absolute bottom-2 left-2 rounded-full bg-black/50 px-2 py-0.5 text-xs text-white">
                    {index + 1}/{images.length}
                  </div>
                </div>
              ))}
            </div>
          )}

          {images.length < MAX_IMAGES && (
            <label
              htmlFor="images-input"
              className="border-input bg-background hover:bg-accent hover:text-accent-foreground flex h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed transition-colors"
            >
              <ImagePlus className="text-muted-foreground h-6 w-6" />
              <span className="text-muted-foreground text-sm font-medium">Click to add photos</span>
              <span className="text-muted-foreground text-xs">
                {images.length}/{MAX_IMAGES} images
              </span>
            </label>
          )}
          <input
            id="images-input"
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleSelect}
          />
          {error && <p className="text-destructive text-sm">{error}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="caption">Caption</Label>
          <Textarea
            id="caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write a caption..."
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Add location"
          />
        </div>

        {loading && (
          <div className="space-y-2">
            <div className="text-muted-foreground flex items-center justify-between text-sm">
              <span>{progress < 100 ? "Uploading photos..." : "Processing photos..."}</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <Progress value={progress} max={100} />
          </div>
        )}

        <Button type="submit" className="w-full" disabled={loading || images.length === 0}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating post...
            </>
          ) : (
            "Share"
          )}
        </Button>
      </form>
    </div>
  );
}
