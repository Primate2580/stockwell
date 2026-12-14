"use client";
import * as React from "react";
import { Camera, ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { PosProduct } from "@/lib/pos";
import { usePosStore } from "@/stores/pos-store";

type Detector = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts?: { formats?: string[] }) => Detector;
const detectorCtor = (): DetectorCtor | null => (typeof window !== "undefined" ? ((window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector ?? null) : null);

export const findByCode = (products: PosProduct[], raw: string): PosProduct | undefined => {
  const code = raw.trim().toLowerCase();
  return code ? products.find((p) => p.barcode?.toLowerCase() === code || p.sku.toLowerCase() === code) : undefined;
};

/**
 * Barcode entry. A USB/Bluetooth scanner "types" the code and presses Enter, so the box works with
 * hardware scanners. Where the browser supports BarcodeDetector, the camera can be used too.
 */
export function ScanDialog({ products, onAdd }: { products: PosProduct[]; onAdd: (p: PosProduct) => boolean }) {
  const open = usePosStore((s) => s.scanOpen);
  const setOpen = usePosStore((s) => s.setScanOpen);
  const [code, setCode] = React.useState("");
  const [log, setLog] = React.useState<{ text: string; ok: boolean }[]>([]);
  const [camera, setCamera] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const supported = React.useMemo(() => detectorCtor() !== null, []);
  const lastSeen = React.useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const submit = React.useCallback((raw: string) => {
    const p = findByCode(products, raw);
    const text = p ? (onAdd(p) ? `Added ${p.name}` : `${p.name}: no more in stock`) : `No product with code ${raw.trim()}`;
    setLog((l) => [{ text, ok: !!p }, ...l].slice(0, 5));
  }, [products, onAdd]);

  React.useEffect(() => {
    if (!open || !camera) return;
    const Ctor = detectorCtor();
    if (!Ctor) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const detector = new Ctor({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stopped || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const tick = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const found = await detector.detect(videoRef.current);
            const value = found[0]?.rawValue;
            const now = Date.now();
            if (value && (value !== lastSeen.current.code || now - lastSeen.current.at > 2500)) { lastSeen.current = { code: value, at: now }; submit(value); }
          } catch { /* a frame that cannot be read is skipped */ }
          timer = setTimeout(tick, 300);
        };
        void tick();
      } catch {
        setCameraError("The camera could not be opened. Check the browser permission, or type the code instead.");
        setCamera(false);
      }
    })();
    return () => { stopped = true; if (timer) clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [open, camera, submit]);

  const close = () => { setOpen(false); setCamera(false); setLog([]); setCode(""); setCameraError(null); };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Scan barcode</DialogTitle>
          <DialogDescription>Scan with a barcode scanner, or type a barcode or SKU and press Enter. Each match is added to the cart.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) { submit(code); setCode(""); } }} className="flex gap-2">
          <Input autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="Barcode or SKU" aria-label="Barcode or SKU" autoComplete="off" className="font-mono" />
          <Button type="submit"><ScanBarcode />Add</Button>
        </form>
        {supported ? (
          <div className="space-y-2">
            <Button type="button" variant="outline" onClick={() => { setCameraError(null); setCamera((c) => !c); }}><Camera />{camera ? "Stop camera" : "Use camera"}</Button>
            {camera ? <video ref={videoRef} muted playsInline className="aspect-video w-full rounded-lg border bg-black object-cover" aria-label="Camera preview" /> : null}
          </div>
        ) : <p className="text-xs text-muted-foreground">Camera scanning is not available in this browser. Hardware scanners and typing still work.</p>}
        {cameraError ? <p role="alert" className="text-xs text-danger-fg">{cameraError}</p> : null}
        {log.length > 0 ? <ul className="space-y-1 text-xs" aria-live="polite">{log.map((l, i) => <li key={i} className={l.ok ? "text-success-fg" : "text-danger-fg"}>{l.text}</li>)}</ul> : null}
        <DialogFooter><Button onClick={close}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
