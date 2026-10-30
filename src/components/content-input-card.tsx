
import { useRef, useState, type DragEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  FileText,
  Link2,
  ImageIcon,
  Upload,
  Loader2,
  ScanSearch,
  X,
  AlertCircle,
} from "lucide-react";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  analyzeContent,
  validateInput,
} from "@/lib/analysis/service";
import type { AnalysisInput, InputType } from "@/lib/analysis/types";

export function ContentInputCard() {
  const navigate = useNavigate();

  const [tab, setTab] = useState<InputType>("text");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [image, setImage] = useState<{
    name: string;
    dataUrl: string;
  } | null>(null);

  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  const readFile = (file?: File) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file (PNG, JPG, WEBP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5 MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setImage({
        name: file.name,
        dataUrl: reader.result as string,
      });
      setError(null);
    };

    reader.onerror = () => {
      setError("Unable to read this image. Please try another file.");
    };

    reader.readAsDataURL(file);
  };

  const onDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setDragging(false);
    readFile(e.dataTransfer.files[0]);
  };

  const submit = async () => {
    if (loading) return;

    const input: AnalysisInput = {
      type: tab,
      text: text.trim(),
      url: url.trim(),
      imageName: image?.name,
      imageDataUrl: image?.dataUrl,
    };

    const validationError = validateInput(input);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const result = await analyzeContent(input);

      await navigate({
        to: "/results/$id",
        params: { id: result.id },
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Analysis failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-card sm:p-7">
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as InputType);
          setError(null);
        }}
      >
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-grid">
          <TabsTrigger value="text">
            <FileText className="mr-1.5 h-4 w-4" />
            Text
          </TabsTrigger>

          <TabsTrigger value="url">
            <Link2 className="mr-1.5 h-4 w-4" />
            URL
          </TabsTrigger>

          <TabsTrigger value="image">
            <ImageIcon className="mr-1.5 h-4 w-4" />
            Image
          </TabsTrigger>
        </TabsList>

        <TabsContent value="text" className="mt-5">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste the news article or content you want to analyze…"
            className="min-h-56 resize-y text-base"
          />

          <div className="mt-1 text-right text-xs text-muted-foreground">
            {text.length} characters
          </div>
        </TabsContent>

        <TabsContent value="url" className="mt-5">
          <label className="mb-2 block text-sm font-medium">
            Article URL
          </label>

          <Input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/news/article"
            className="h-12 text-base"
          />

          <p className="mt-2 text-xs text-muted-foreground">
            URL analysis is not yet supported by the current backend.
          </p>
        </TabsContent>

        <TabsContent value="image" className="mt-5">
          {image ? (
            <div className="relative overflow-hidden rounded-xl border bg-muted">
              <img
                src={image.dataUrl}
                alt="Uploaded preview"
                className="mx-auto max-h-80 object-contain"
              />

              <div className="flex items-center justify-between border-t bg-card px-4 py-2 text-sm">
                <span className="truncate">{image.name}</span>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setImage(null);
                    if (fileRef.current) fileRef.current.value = "";
                    setError(null);
                  }}
                >
                  <X className="mr-1 h-4 w-4" />
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
                dragging
                  ? "border-primary bg-accent"
                  : "border-input bg-muted/50 hover:bg-accent/60"
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Upload className="h-5 w-5" />
              </div>

              <div className="font-medium">
                Drag & drop a screenshot, or click to browse
              </div>

              <div className="text-xs text-muted-foreground">
                PNG, JPG or WEBP · up to 5 MB
              </div>
            </button>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => readFile(e.target.files?.[0])}
          />
        </TabsContent>
      </Tabs>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <Button
          size="lg"
          onClick={submit}
          disabled={loading}
          className="bg-brand h-12 px-6 text-base"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Analyzing…
            </>
          ) : (
            <>
              <ScanSearch className="mr-2 h-4 w-4" />
              Analyze Content
            </>
          )}
        </Button>

        <p className="text-xs text-muted-foreground">
          Analysis results depend on the available content and verification
          sources.
        </p>
      </div>
    </div>
  );
}
