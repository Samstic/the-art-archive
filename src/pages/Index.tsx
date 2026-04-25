import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Sun, Moon, X, ZoomIn, ChevronLeft, ChevronRight } from "lucide-react";

interface Artwork {
  id: number;
  title: string;
  meta: string;
  desc: string;
  price: string;
  image?: string | null;
}

interface Contact {
  phone: string;
  email: string;
  instagram: string;
  twitter: string;
  website: string;
  address: string;
}

interface PortfolioData {
  // Cover / branding
  siteTitle: string;
  siteTitleItalic: string;
  siteTitleSuffix: string;
  volumeLabel: string;
  tagline: string;
  headerLeft: string;
  headerRight: string;

  // Artist
  artistName: string;
  artistBio: string;
  artistImage?: string | null;
  sectionLabel: string;

  // Artworks
  artworks: Artwork[];

  // Footer / colophon
  footerTitle: string;
  footerVolume: string;
  colophon: string;
  edition: string;
  copyright: string;
  copyrightNote: string;

  // Contact
  contact: Contact;

  // Editable UI labels (every text on page is customizable)
  labels: Record<string, string>;
}

const DEFAULT_LABELS: Record<string, string> = {
  worksLabel: "WORKS",
  volumeStatLabel: "VOLUME",
  editionStatLabel: "EDITION",
  sectionNum: "§ 01",
  bioLabel: "BIO",
  portraitCaption: "PORTRAIT",
  portraitArchive: "STUDIO ARCHIVE",
  prologueEnd: "— END OF PROLOGUE —",
  portfolioRoman: "II.",
  portfolioHeading: "The Portfolio",
  platesFollow: "PLATES TO FOLLOW",
  plateLabel: "PLATE",
  noteLabel: "NOTE",
  valuationLabel: "VALUATION",
  viewLargerLabel: "VIEW LARGER",
  figLabel: "FIG.",
  catalogPrep: "CATALOG IN PREPARATION",
  addArtwork: "+ ADD ARTWORK",
  contactSymbol: "§ ✉",
  contactSection: "CORRESPONDENCE",
  contactHeading: "Get in touch",
  contactBlurb: "For inquiries about availability, commissions, exhibitions, or studio visits — please reach out through any of the channels.",
  labelPhone: "TELEPHONE",
  labelEmail: "ELECTRONIC MAIL",
  labelInstagram: "INSTAGRAM",
  labelTwitter: "X / TWITTER",
  labelWebsite: "WEBSITE",
  labelAddress: "STUDIO",
  colophonLabel: "COLOPHON",
  editionLabel: "EDITION",
  archiveRail: "MMXXVI · ARCHIVE",
  worksRail: "WORKS",
};

const DEFAULT_DATA: PortfolioData = {
  siteTitle: "THE",
  siteTitleItalic: "Art",
  siteTitleSuffix: "ARCHIVE",
  volumeLabel: "VOLUME I — MMXXVI",
  tagline: "A CURATED MUSEUM PORTFOLIO",
  headerLeft: "PRIVATE COLLECTION",
  headerRight: "MUSEUM CATALOG • 2026",
  artistName: "Artist Name",
  artistBio: "Write the artist biography, philosophy, inspiration, and conceptual direction of the collection.",
  artistImage: null,
  sectionLabel: "THE ARTIST",
  artworks: [],
  footerTitle: "THE ART ARCHIVE",
  footerVolume: "VOLUME I · MMXXVI",
  colophon: "Set in Playfair Display & Inter. Printed for the private collection.",
  edition: "№ 001 / 100",
  copyright: "© 2026",
  copyrightNote: "All works reserved",
  contact: {
    phone: "+1 (555) 000-0000",
    email: "studio@example.com",
    instagram: "@yourhandle",
    twitter: "@yourhandle",
    website: "www.yoursite.com",
    address: "Studio address, City, Country",
  },
  labels: DEFAULT_LABELS,
};

/* ---------- Theme hook ---------- */
type Theme = "light" | "dark" | "auto";
const useTheme = () => {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem("theme") as Theme) || "auto");
  const resolved = (): "light" | "dark" =>
    theme === "auto"
      ? window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"
      : theme;
  useEffect(() => {
    const apply = () => document.documentElement.classList.toggle("light", resolved() === "light");
    apply();
    localStorage.setItem("theme", theme);
    if (theme === "auto") {
      const mq = window.matchMedia("(prefers-color-scheme: light)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
  const cycle = () => setTheme((t) => (t === "auto" ? "light" : t === "light" ? "dark" : "auto"));
  return { theme, cycle };
};

/* ---------- Lightbox (mouse wheel + pinch zoom, drag pan, tap empty to close) ---------- */
const Lightbox = ({
  items, index, onClose, onNavigate,
}: {
  items: { src: string; title: string; meta: string }[];
  index: number;
  onClose: () => void;
  onNavigate: (i: number) => void;
}) => {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setZoom(1); setOffset({ x: 0, y: 0 }); }, [index]);

  // Lock body scroll & block other interactions
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onNavigate((index + 1) % items.length);
      if (e.key === "ArrowLeft") onNavigate((index - 1 + items.length) % items.length);
      if (e.key === "0") { setZoom(1); setOffset({ x: 0, y: 0 }); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [index, items.length, onClose, onNavigate]);

  // Wheel zoom on stage (non-passive to preventDefault)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = -e.deltaY * 0.0025;
      setZoom((z) => {
        const next = Math.min(Math.max(z + delta * z, 1), 6);
        if (next === 1) setOffset({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel as EventListener);
  }, []);

  const item = items[index];
  if (!item) return null;

  const dist = (t1: { clientX: number; clientY: number }, t2: { clientX: number; clientY: number }) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  return (
    <div
      className="fixed inset-0 z-[3000] bg-background/95 backdrop-blur-md flex flex-col"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-hairline">
        <div className="min-w-0">
          <p className="font-display text-lg truncate">{item.title}</p>
          <p className="font-meta text-[10px] tracking-[3px] text-dim truncate">{item.meta}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-meta text-[10px] tracking-[3px] text-dim">{index + 1} / {items.length}</span>
          <span className="font-meta text-[10px] tracking-[2px] text-dim w-12 text-center">{Math.round(zoom * 100)}%</span>
          <button onClick={onClose} className="text-dim hover:text-accent ml-2" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
      </div>

      {/* Helper hint */}
      <div className="text-center font-meta text-[9px] tracking-[3px] text-dim py-2 border-b border-hairline">
        SCROLL OR PINCH TO ZOOM · DRAG TO PAN · TAP EMPTY AREA TO CLOSE
      </div>

      {/* Image stage — clicking empty area closes */}
      <div
        ref={stageRef}
        className="flex-1 relative overflow-hidden flex items-center justify-center select-none touch-none"
        onClick={(e) => {
          // close only if click is on the empty stage (not the image / nav)
          if (e.target === e.currentTarget) onClose();
        }}
        onMouseDown={(e) => {
          if (zoom > 1) dragRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y, moved: false };
        }}
        onMouseMove={(e) => {
          if (dragRef.current) {
            dragRef.current.moved = true;
            setOffset({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
          }
        }}
        onMouseUp={() => { dragRef.current = null; }}
        onMouseLeave={() => { dragRef.current = null; }}
        onDoubleClick={() => { setZoom((z) => (z === 1 ? 2 : 1)); setOffset({ x: 0, y: 0 }); }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            pinchRef.current = { dist: dist(e.touches[0], e.touches[1]), zoom };
          } else if (e.touches.length === 1 && zoom > 1) {
            const t = e.touches[0];
            dragRef.current = { x: t.clientX - offset.x, y: t.clientY - offset.y, moved: false };
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinchRef.current) {
            const d = dist(e.touches[0], e.touches[1]);
            const next = Math.min(Math.max(pinchRef.current.zoom * (d / pinchRef.current.dist), 1), 6);
            setZoom(next);
            if (next === 1) setOffset({ x: 0, y: 0 });
          } else if (e.touches.length === 1 && dragRef.current) {
            const t = e.touches[0];
            dragRef.current.moved = true;
            setOffset({ x: t.clientX - dragRef.current.x, y: t.clientY - dragRef.current.y });
          }
        }}
        onTouchEnd={(e) => {
          if (e.touches.length < 2) pinchRef.current = null;
          if (e.touches.length === 0) dragRef.current = null;
        }}
        style={{ cursor: zoom > 1 ? (dragRef.current ? "grabbing" : "grab") : "zoom-in" }}
      >
        {items.length > 1 && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); onNavigate((index - 1 + items.length) % items.length); }}
              className="absolute left-4 top-1/2 -translate-y-1/2 p-3 text-dim hover:text-accent bg-background/40 hover:bg-background/70 transition rounded-full z-10"
              aria-label="Previous"
            ><ChevronLeft className="w-6 h-6" /></button>
            <button
              onClick={(e) => { e.stopPropagation(); onNavigate((index + 1) % items.length); }}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 text-dim hover:text-accent bg-background/40 hover:bg-background/70 transition rounded-full z-10"
              aria-label="Next"
            ><ChevronRight className="w-6 h-6" /></button>
          </>
        )}

        <img
          src={item.src}
          alt={item.title}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          className="max-w-[92vw] max-h-[72vh] object-contain transition-transform duration-150 shadow-elegant"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`, transformOrigin: "center" }}
        />
      </div>

      {/* Thumbnail strip */}
      {items.length > 1 && (
        <div className="border-t border-hairline px-4 py-3 flex gap-2 overflow-x-auto">
          {items.map((it, i) => (
            <button
              key={i}
              onClick={() => onNavigate(i)}
              className={`shrink-0 w-16 h-16 border ${i === index ? "border-accent" : "border-hairline"} bg-soft overflow-hidden`}
            >
              <img src={it.src} alt={it.title} className="w-full h-full object-cover opacity-80 hover:opacity-100 transition" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------- Image slot (object-contain + framing + click to view) ---------- */
type FrameVariant = "gilded" | "museum" | "brutal" | "floating" | "pin" | "shadowbox" | "polaroid" | "hairline";

const FRAME_CLASSES: Record<FrameVariant, string> = {
  gilded: "frame-gilded corner-ornament",
  museum: "frame-museum",
  brutal: "frame-brutal",
  floating: "frame-floating",
  pin: "frame-pin",
  shadowbox: "frame-shadowbox",
  polaroid: "frame-polaroid",
  hairline: "frame-hairline",
};

const ImageSlot = ({
  src, onChange, label, editable, className = "", ratio = "aspect-[4/5]", onView, frame = "museum",
}: {
  src?: string | null;
  onChange: (url: string) => void;
  label: string;
  editable: boolean;
  className?: string;
  ratio?: string;
  onView?: () => void;
  frame?: FrameVariant;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `art/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("portfolio").upload(path, file, { cacheControl: "3600", upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from("portfolio").getPublicUrl(path);
      onChange(data.publicUrl);
    } catch (e) {
      toast({ title: "Upload failed", description: e instanceof Error ? e.message : "Try again", variant: "destructive" });
    } finally { setUploading(false); }
  };

  const handleClick = () => {
    if (editable) inputRef.current?.click();
    else if (src && onView) onView();
  };

  return (
    <div
      onClick={handleClick}
      className={`relative ${ratio} ${className} group transition-all ${
        editable || (src && onView) ? "cursor-pointer" : ""
      }`}
    >
      <div className={`absolute inset-0 ${FRAME_CLASSES[frame]} flex items-center justify-center overflow-hidden transition-transform duration-500 group-hover:-translate-y-1`}>
        <div className="frame-well relative w-full h-full bg-background/40 flex items-center justify-center overflow-hidden">
          {src ? (
            <img
              src={src}
              alt={label}
              className="max-w-full max-h-full w-auto h-auto object-contain transition-transform duration-500 group-hover:scale-[1.02]"
            />
          ) : (
            <span className="text-[10px] tracking-[3px] text-dim uppercase text-center px-4">
              {editable ? (uploading ? "Uploading…" : label) : "—"}
            </span>
          )}
        </div>
        {/* Frame label/plaque */}
        {src && (
          <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-background border border-accent-soft text-accent font-meta text-[8px] tracking-[3px] px-2 py-0.5 uppercase opacity-0 group-hover:opacity-100 transition-opacity z-20">
            {frame}
          </span>
        )}
      </div>

      {src && onView && !editable && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/0 group-hover:bg-background/30 transition-colors pointer-events-none">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2 bg-background/80 border border-accent-soft text-accent font-meta text-[10px] tracking-[3px] px-3 py-2">
            <ZoomIn className="w-3 h-3" /> VIEW
          </span>
        </div>
      )}

      {editable && src && (
        <span className="absolute bottom-3 right-3 text-[9px] tracking-[2px] text-accent uppercase opacity-0 group-hover:opacity-100 transition-opacity bg-background/70 px-2 py-1 z-10">
          Replace
        </span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
};

/* ---------- Editable text ---------- */
const EditableText = ({
  value, onChange, editable, className = "", multiline = false, rows = 4, placeholder,
}: {
  value: string; onChange: (v: string) => void; editable: boolean;
  className?: string; multiline?: boolean; rows?: number; placeholder?: string;
}) => {
  if (!editable) {
    if (multiline) return <p className={className} style={{ whiteSpace: "pre-wrap" }}>{value || placeholder}</p>;
    return <span className={className}>{value || placeholder}</span>;
  }
  if (multiline) {
    return (
      <textarea
        value={value} rows={rows} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`bg-transparent outline-none w-full resize-none border-b border-dashed border-accent-faint focus:border-accent-soft transition-colors ${className}`}
      />
    );
  }
  return (
    <input
      value={value} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`bg-transparent outline-none w-full border-b border-dashed border-accent-faint focus:border-accent-soft transition-colors ${className}`}
    />
  );
};

/* ---------- Page ---------- */
const Index = () => {
  const [data, setData] = useState<PortfolioData>(DEFAULT_DATA);
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState(false);
  const [adminPassword, setAdminPassword] = useState<string | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [pwInput, setPwInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const { theme, cycle } = useTheme();

  const clickCountRef = useRef(0);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data: row, error } = await supabase.from("portfolio").select("data").eq("id", 1).maybeSingle();
      if (error) toast({ title: "Failed to load portfolio", description: error.message, variant: "destructive" });
      else if (row?.data) {
        const incoming = row.data as Partial<PortfolioData>;
        setData({
          ...DEFAULT_DATA,
          ...incoming,
          contact: { ...DEFAULT_DATA.contact, ...(incoming.contact || {}) },
          labels: { ...DEFAULT_LABELS, ...(incoming.labels || {}) },
        });
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "E" || e.key === "e")) {
        e.preventDefault();
        if (admin) { setAdmin(false); setAdminPassword(null); toast({ title: "Admin mode off" }); }
        else setShowPrompt(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [admin]);

  const handleLogoClick = useCallback(() => {
    clickCountRef.current += 1;
    if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current);
    clickTimerRef.current = window.setTimeout(() => { clickCountRef.current = 0; }, 600);
    if (clickCountRef.current >= 3) {
      clickCountRef.current = 0;
      if (admin) { setAdmin(false); setAdminPassword(null); toast({ title: "Admin mode off" }); }
      else setShowPrompt(true);
    }
  }, [admin]);

  const verifyPassword = async () => {
    setVerifying(true);
    try {
      const { data: res, error } = await supabase.functions.invoke("portfolio-admin", {
        body: { action: "verify", password: pwInput },
      });
      if (error || !res?.ok) toast({ title: "Access denied", variant: "destructive" });
      else {
        setAdmin(true); setAdminPassword(pwInput); setShowPrompt(false); setPwInput("");
        toast({ title: "Admin mode unlocked" });
      }
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Try again", variant: "destructive" });
    } finally { setVerifying(false); }
  };

  const save = async () => {
    if (!adminPassword) return;
    setSaving(true);
    try {
      const { data: res, error } = await supabase.functions.invoke("portfolio-admin", {
        body: { action: "save", password: adminPassword, data },
      });
      if (error || !res?.ok) throw new Error(res?.error || error?.message || "Save failed");
      setDirty(false); toast({ title: "Saved" });
    } catch (e) {
      toast({ title: "Save failed", description: e instanceof Error ? e.message : "", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const update = (patch: Partial<PortfolioData>) => { setData((d) => ({ ...d, ...patch })); setDirty(true); };
  const updateContact = (patch: Partial<Contact>) => {
    setData((d) => ({ ...d, contact: { ...d.contact, ...patch } }));
    setDirty(true);
  };
  const updateLabel = (key: string, v: string) => {
    setData((d) => ({ ...d, labels: { ...d.labels, [key]: v } }));
    setDirty(true);
  };
  const L = (key: string) => data.labels?.[key] ?? DEFAULT_LABELS[key] ?? "";
  const updateArt = (id: number, patch: Partial<Artwork>) => {
    setData((d) => ({ ...d, artworks: d.artworks.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
    setDirty(true);
  };
  const addArtwork = () => {
    const newId = (data.artworks[data.artworks.length - 1]?.id ?? 0) + 1;
    setData((d) => ({
      ...d,
      artworks: [...d.artworks, { id: newId, title: "Untitled", meta: "Medium • Size • Year", desc: "Description.", price: "$0", image: null }],
    }));
    setDirty(true);
  };
  const removeArtwork = (id: number) => {
    setData((d) => ({ ...d, artworks: d.artworks.filter((a) => a.id !== id) }));
    setDirty(true);
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-dim text-xs tracking-[3px]">LOADING…</div>;
  }

  const total = data.artworks.length;

  // Gallery items (only artworks with images) for lightbox
  const galleryItems = data.artworks
    .filter((a) => !!a.image)
    .map((a) => ({ src: a.image as string, title: a.title, meta: `${a.meta} — ${a.price}` }));

  const openLightboxFor = (artId: number) => {
    const idx = galleryItems.findIndex((g) => {
      const art = data.artworks.find((a) => a.id === artId);
      return art && g.src === art.image;
    });
    if (idx >= 0) setLightboxIndex(idx);
  };

  return (
    <div className="relative">
      {/* Top bar */}
      <header className="topbar fixed top-0 w-full flex justify-between items-center px-[60px] py-[14px] text-[11px] tracking-[3px] bg-background/70 backdrop-blur-xl border-b border-accent-soft z-[1000] max-md:px-5">
        <div onClick={handleLogoClick} className="text-accent cursor-default select-none">
          {admin ? (
            <EditableText
              value={data.headerLeft}
              onChange={(v) => update({ headerLeft: v })}
              editable
              className="text-accent w-44"
            />
          ) : data.headerLeft}
        </div>
        <div className="text-dim flex items-center gap-4">
          {admin && (
            <>
              <span className="text-accent">● ADMIN</span>
              <button
                onClick={save}
                disabled={!dirty || saving}
                className="text-accent border border-accent-soft px-3 py-1 hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-30"
              >
                {saving ? "SAVING…" : dirty ? "SAVE" : "SAVED"}
              </button>
            </>
          )}
          <span className="max-md:hidden">
            {admin ? (
              <EditableText
                value={data.headerRight}
                onChange={(v) => update({ headerRight: v })}
                editable
                className="w-56"
              />
            ) : data.headerRight}
          </span>
          <button
            onClick={cycle}
            title={`Theme: ${theme}`}
            aria-label="Toggle theme"
            className="flex items-center gap-1.5 border border-accent-soft px-2.5 py-1 hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            {theme === "light" ? <Sun className="w-3 h-3" /> : theme === "dark" ? <Moon className="w-3 h-3" /> : <span className="text-[9px]">AUTO</span>}
            <span className="text-[9px] uppercase">{theme}</span>
          </button>
        </div>
      </header>

      {/* Side index rail */}
      <aside className="fixed left-0 top-0 h-screen w-[60px] hidden lg:flex flex-col items-center justify-between py-[80px] pointer-events-none z-10">
        <span className="font-meta text-[10px] tracking-[4px] text-dim [writing-mode:vertical-rl] rotate-180">
          {L("archiveRail")}
        </span>
        <div className="w-px h-32 vrule" />
        <span className="font-meta text-[10px] tracking-[4px] text-dim [writing-mode:vertical-rl] rotate-180">
          {String(total).padStart(2, "0")} {L("worksRail")}
        </span>
      </aside>

      <main className="pt-[60px]">
        {/* ===== COVER (no frontispiece image) ===== */}
        <section className="page bg-panel border border-hairline min-h-[80vh] px-[80px] lg:px-[120px] py-[80px] grid grid-cols-12 gap-8 items-center max-md:px-6 max-md:py-12 max-md:gap-6">
          <div className="col-span-12 md:col-span-8 md:col-start-3 relative text-center md:text-left">
            <EditableText
              value={data.volumeLabel}
              onChange={(v) => update({ volumeLabel: v })}
              editable={admin}
              className="font-meta text-[11px] tracking-[5px] text-accent mb-6 inline-block"
            />
            <h1 className="font-display text-[clamp(48px,9vw,120px)] leading-[0.95] tracking-tight mt-2">
              <EditableText
                value={data.siteTitle}
                onChange={(v) => update({ siteTitle: v })}
                editable={admin}
                className="font-display"
              />
              <br />
              <EditableText
                value={data.siteTitleItalic}
                onChange={(v) => update({ siteTitleItalic: v })}
                editable={admin}
                className="italic font-normal font-display"
              />
              {" "}
              <EditableText
                value={data.siteTitleSuffix}
                onChange={(v) => update({ siteTitleSuffix: v })}
                editable={admin}
                className="font-display"
              />
            </h1>
            <div className="flex items-center gap-4 mt-10 justify-center md:justify-start">
              <div className="w-20 h-px bg-accent" />
              <EditableText
                value={data.tagline}
                onChange={(v) => update({ tagline: v })}
                editable={admin}
                className="font-meta text-[11px] tracking-[4px] text-dim"
              />
            </div>
            <div className="grid grid-cols-3 gap-6 mt-16 max-w-md mx-auto md:mx-0">
              <div>
                <p className="font-display text-3xl text-accent">{String(total).padStart(2, "0")}</p>
                <EditableText value={L("worksLabel")} onChange={(v)=>updateLabel("worksLabel", v)} editable={admin}
                  className="font-meta text-[10px] tracking-[3px] text-dim mt-1 block" />
              </div>
              <div>
                <p className="font-display text-3xl text-accent">I</p>
                <EditableText value={L("volumeStatLabel")} onChange={(v)=>updateLabel("volumeStatLabel", v)} editable={admin}
                  className="font-meta text-[10px] tracking-[3px] text-dim mt-1 block" />
              </div>
              <div>
                <p className="font-display text-3xl text-accent">26</p>
                <EditableText value={L("editionStatLabel")} onChange={(v)=>updateLabel("editionStatLabel", v)} editable={admin}
                  className="font-meta text-[10px] tracking-[3px] text-dim mt-1 block" />
              </div>
            </div>
          </div>
        </section>

        {/* ===== ABOUT ===== */}
        <section className="page bg-background border-t border-hairline min-h-screen px-[80px] lg:px-[120px] py-[100px] grid grid-cols-12 gap-12 items-center max-md:px-6 max-md:py-16 max-md:gap-8">
          <div className="col-span-12 md:col-span-7">
            <div className="flex items-center gap-3 mb-5">
              <EditableText value={L("sectionNum")} onChange={(v)=>updateLabel("sectionNum", v)} editable={admin}
                className="font-meta text-[11px] tracking-[5px] text-accent" />
              <span className="w-12 h-px bg-accent" />
              <EditableText
                value={data.sectionLabel}
                onChange={(v) => update({ sectionLabel: v })}
                editable={admin}
                className="font-meta text-[11px] tracking-[4px] text-dim"
              />
            </div>
            <EditableText
              value={data.artistName}
              onChange={(v) => update({ artistName: v })}
              editable={admin}
              className="font-display text-[clamp(40px,6vw,76px)] leading-[1.05] mb-8 block"
            />
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-12 md:col-span-2 border-t border-accent-soft pt-3">
                <EditableText value={L("bioLabel")} onChange={(v)=>updateLabel("bioLabel", v)} editable={admin}
                  className="font-meta text-[10px] tracking-[3px] text-dim" />
              </div>
              <div className="col-span-12 md:col-span-10 border-t border-hairline pt-3">
                <EditableText
                  value={data.artistBio}
                  onChange={(v) => update({ artistBio: v })}
                  editable={admin}
                  multiline rows={8}
                  className="text-foreground/85 leading-[1.85] text-[15px]"
                />
              </div>
            </div>
          </div>
          <div className="col-span-12 md:col-span-5 md:pl-8 relative">
            <ImageSlot
              src={data.artistImage}
              onChange={(url) => update({ artistImage: url })}
              label="UPLOAD ARTIST PORTRAIT"
              editable={admin}
              ratio="aspect-[4/5]"
              frame="gilded"
              onView={data.artistImage ? () => {
                // open a one-off lightbox containing only the portrait
                setLightboxIndex(-1);
              } : undefined}
            />
            <div className="flex justify-between mt-4 font-meta text-[10px] tracking-[3px] text-dim gap-4">
              <EditableText value={L("portraitCaption")} onChange={(v)=>updateLabel("portraitCaption", v)} editable={admin} className="font-meta" />
              <EditableText value={L("portraitArchive")} onChange={(v)=>updateLabel("portraitArchive", v)} editable={admin} className="font-meta text-right" />
            </div>
          </div>
        </section>

        {/* ===== DIVIDER: ABOUT → PORTFOLIO ===== */}
        {data.artworks.length > 0 && (
          <section className="relative bg-background border-t border-accent-soft py-24 max-md:py-16 overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent" />
            <div className="flex flex-col items-center gap-6 relative">
              <EditableText value={L("prologueEnd")} onChange={(v)=>updateLabel("prologueEnd", v)} editable={admin}
                className="font-meta text-[10px] tracking-[6px] text-dim" />
              <div className="flex items-center gap-4">
                <span className="w-16 h-px bg-accent/40" />
                <EditableText value={L("portfolioRoman")} onChange={(v)=>updateLabel("portfolioRoman", v)} editable={admin}
                  className="font-display italic text-3xl md:text-5xl text-accent" />
                <span className="w-16 h-px bg-accent/40" />
              </div>
              <EditableText value={L("portfolioHeading")} onChange={(v)=>updateLabel("portfolioHeading", v)} editable={admin}
                className="font-display text-[clamp(32px,5vw,56px)] tracking-tight text-center px-6 block" />
              <span className="font-meta text-[10px] tracking-[5px] text-accent flex items-center gap-2">
                {String(total).padStart(2, "0")}
                <EditableText value={L("platesFollow")} onChange={(v)=>updateLabel("platesFollow", v)} editable={admin}
                  className="font-meta text-[10px] tracking-[5px] text-accent" />
              </span>
              <div className="flex gap-2 mt-2">
                <span className="w-1 h-1 rounded-full bg-accent" />
                <span className="w-1 h-1 rounded-full bg-accent/60" />
                <span className="w-1 h-1 rounded-full bg-accent/30" />
              </div>
            </div>
          </section>
        )}

        {/* ===== ARTWORKS — SCATTERED EDITORIAL LAYOUT ===== */}
        {data.artworks.map((art, idx) => {
          // Stable pseudo-random per index — varies layout dramatically
          const seed = (art.id * 9301 + 49297) % 233280;
          const rand = (n: number) => ((seed * (n + 1)) % 100) / 100;

          // 14 distinct layout templates — wide variety of arrangements
          const templates: { imgCol: string; imgRow: string; txtCol: string; txtRow: string; ratio: string; txtAlign: string }[] = [
            // 0: image left huge, text small bottom-right
            { imgCol: "md:col-span-8 md:col-start-1", imgRow: "md:row-span-2 md:row-start-1", txtCol: "md:col-span-4 md:col-start-9", txtRow: "md:row-start-2", ratio: "aspect-[4/5]", txtAlign: "text-left" },
            // 1: text left tall, image right offset down
            { imgCol: "md:col-span-6 md:col-start-7", imgRow: "md:row-start-2", txtCol: "md:col-span-5 md:col-start-1", txtRow: "md:row-start-1", ratio: "aspect-square", txtAlign: "text-left" },
            // 2: image center wide cinematic, text below center
            { imgCol: "md:col-span-10 md:col-start-2", imgRow: "md:row-start-1", txtCol: "md:col-span-8 md:col-start-3", txtRow: "md:row-start-2", ratio: "aspect-[16/9]", txtAlign: "text-center" },
            // 3: image small top-right, text big left
            { imgCol: "md:col-span-4 md:col-start-9", imgRow: "md:row-start-1", txtCol: "md:col-span-7 md:col-start-1", txtRow: "md:row-start-1", ratio: "aspect-[3/4]", txtAlign: "text-left" },
            // 4: text right narrow, image left tall
            { imgCol: "md:col-span-7 md:col-start-1", imgRow: "md:row-start-1", txtCol: "md:col-span-4 md:col-start-9", txtRow: "md:row-start-1", ratio: "aspect-[3/4]", txtAlign: "text-left" },
            // 5: image bottom centered, text top right
            { imgCol: "md:col-span-7 md:col-start-3", imgRow: "md:row-start-2", txtCol: "md:col-span-5 md:col-start-7", txtRow: "md:row-start-1", ratio: "aspect-[5/4]", txtAlign: "text-right" },
            // 6: portrait image far-left edge, text far-right edge
            { imgCol: "md:col-span-5 md:col-start-1", imgRow: "md:row-start-1", txtCol: "md:col-span-5 md:col-start-8", txtRow: "md:row-start-1", ratio: "aspect-[2/3]", txtAlign: "text-right" },
            // 7: square image dead center, text overlap top-left
            { imgCol: "md:col-span-6 md:col-start-4", imgRow: "md:row-start-2", txtCol: "md:col-span-4 md:col-start-1", txtRow: "md:row-start-1", ratio: "aspect-square", txtAlign: "text-left" },
            // 8: image right small, text fills left + bottom
            { imgCol: "md:col-span-5 md:col-start-8", imgRow: "md:row-start-1", txtCol: "md:col-span-7 md:col-start-1", txtRow: "md:row-start-1", ratio: "aspect-square", txtAlign: "text-left" },
            // 9: panoramic top, text below right
            { imgCol: "md:col-span-12 md:col-start-1", imgRow: "md:row-start-1", txtCol: "md:col-span-6 md:col-start-7", txtRow: "md:row-start-2", ratio: "aspect-[21/9]", txtAlign: "text-right" },
            // 10: text top-center, image below large
            { imgCol: "md:col-span-9 md:col-start-2", imgRow: "md:row-start-2", txtCol: "md:col-span-6 md:col-start-4", txtRow: "md:row-start-1", ratio: "aspect-[5/4]", txtAlign: "text-center" },
            // 11: image left tall slim, text right wide
            { imgCol: "md:col-span-4 md:col-start-1", imgRow: "md:row-start-1", txtCol: "md:col-span-7 md:col-start-6", txtRow: "md:row-start-1", ratio: "aspect-[2/3]", txtAlign: "text-left" },
            // 12: image right tall, text left narrow
            { imgCol: "md:col-span-5 md:col-start-8", imgRow: "md:row-start-1", txtCol: "md:col-span-6 md:col-start-1", txtRow: "md:row-start-1", ratio: "aspect-[3/4]", txtAlign: "text-left" },
            // 13: small image top-left, text bottom-right (asymmetric)
            { imgCol: "md:col-span-5 md:col-start-1", imgRow: "md:row-start-1", txtCol: "md:col-span-6 md:col-start-7", txtRow: "md:row-start-2", ratio: "aspect-square", txtAlign: "text-right" },
          ];
          // Use seed-based pick (not just idx) to feel even more shuffled
          const t = templates[(idx * 7 + Math.floor(rand(6) * templates.length)) % templates.length];

          // Frame variants — shuffle by id
          const frames: FrameVariant[] = ["museum", "gilded", "floating", "shadowbox", "hairline", "brutal", "pin", "polaroid"];
          const frame = frames[(art.id * 3 + idx) % frames.length];

          // Scatter: random translate + slight tilt
          const tiltImg = (rand(1) - 0.5) * 3; // -1.5 to 1.5 deg
          const transY = (rand(2) - 0.5) * 40; // -20 to 20 px
          const transX = (rand(3) - 0.5) * 30;

          const bgs = ["bg-panel", "bg-background", "bg-soft"];
          const bg = bgs[idx % bgs.length];

          return (
            <section
              key={art.id}
              className={`page ${bg} border-t-2 border-accent/20 min-h-screen px-[80px] lg:px-[120px] py-[100px] relative max-md:px-6 max-md:py-16 overflow-hidden`}
            >
              {/* Floating plate marker — scattered */}
              <div
                className="absolute font-display text-[clamp(120px,22vw,280px)] leading-none text-accent/[0.06] pointer-events-none select-none"
                style={{
                  top: `${10 + rand(4) * 30}%`,
                  left: idx % 2 === 0 ? `${rand(5) * 10}%` : "auto",
                  right: idx % 2 === 1 ? `${rand(5) * 10}%` : "auto",
                  transform: `rotate(${tiltImg * 2}deg)`,
                }}
              >
                {String(idx + 1).padStart(2, "0")}
              </div>

              {admin && (
                <button
                  onClick={() => removeArtwork(art.id)}
                  className="absolute top-6 right-8 text-[10px] tracking-[2px] text-dim hover:text-destructive transition-colors z-20"
                >
                  REMOVE
                </button>
              )}

              {/* Header strip */}
              <div className="flex items-end justify-between mb-12 max-md:mb-8 relative z-10">
                <div className="flex items-center gap-4">
                  <span className="font-display text-5xl text-accent leading-none">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <EditableText value={L("plateLabel")} onChange={(v)=>updateLabel("plateLabel", v)} editable={admin}
                      className="font-meta text-[10px] tracking-[4px] text-dim block" />
                    <p className="font-meta text-[10px] tracking-[4px] text-dim">№ {String(idx + 1).padStart(3, "0")}</p>
                  </div>
                </div>
                <p className="font-meta text-[10px] tracking-[3px] text-dim">
                  {String(idx + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
                </p>
              </div>

              {/* Scattered grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 md:auto-rows-auto gap-y-10 gap-x-8 relative z-10">
                <div
                  className={`${t.imgCol} ${t.imgRow} relative`}
                  style={{ transform: `translate(${transX}px, ${transY}px) rotate(${tiltImg}deg)` }}
                >
                  <ImageSlot
                    src={art.image}
                    onChange={(url) => updateArt(art.id, { image: url })}
                    label={`UPLOAD ARTWORK ${String(idx + 1).padStart(2, "0")}`}
                    editable={admin}
                    ratio={t.ratio}
                    frame={frame}
                    onView={art.image ? () => openLightboxFor(art.id) : undefined}
                  />
                  <p className="font-meta text-[11px] tracking-[3px] text-dim mt-3 text-right uppercase flex items-center justify-end gap-2">
                    <EditableText value={L("figLabel")} onChange={(v)=>updateLabel("figLabel", v)} editable={admin}
                      className="font-meta" />
                    {String(idx + 1).padStart(2, "0")} · <span className="text-accent">{frame}</span>
                  </p>
                </div>

                <div className={`${t.txtCol} ${t.txtRow} flex flex-col gap-6 ${t.txtAlign}`}>
                  <EditableText
                    value={art.title}
                    onChange={(v) => updateArt(art.id, { title: v })}
                    editable={admin}
                    className="font-display text-[clamp(36px,5vw,64px)] leading-[1.05]"
                  />

                  {/* MEDIUM / SIZE / YEAR — given more size and visual weight */}
                  <div className={`flex flex-wrap items-center gap-3 ${t.txtAlign === "text-right" ? "justify-end" : t.txtAlign === "text-center" ? "justify-center" : ""}`}>
                    <span className="w-10 h-px bg-accent shrink-0" />
                    <EditableText
                      value={art.meta}
                      onChange={(v) => updateArt(art.id, { meta: v })}
                      editable={admin}
                      className="font-display italic text-[clamp(18px,2vw,26px)] text-foreground leading-snug tracking-wide"
                    />
                  </div>

                  <div className="border-t border-accent-soft pt-3">
                    <EditableText value={L("noteLabel")} onChange={(v)=>updateLabel("noteLabel", v)} editable={admin}
                      className="font-meta text-[10px] tracking-[3px] text-dim mb-2 block" />
                    <EditableText
                      value={art.desc}
                      onChange={(v) => updateArt(art.id, { desc: v })}
                      editable={admin}
                      multiline rows={5}
                      className="text-foreground/85 leading-[1.85] text-[15px]"
                    />
                  </div>

                  <div className={`flex items-end justify-between mt-4 pt-5 border-t border-hairline gap-4 ${t.txtAlign === "text-right" ? "flex-row-reverse" : ""}`}>
                    <div>
                      <EditableText value={L("valuationLabel")} onChange={(v)=>updateLabel("valuationLabel", v)} editable={admin}
                        className="font-meta text-[10px] tracking-[3px] text-dim mb-1 block" />
                      <EditableText
                        value={art.price}
                        onChange={(v) => updateArt(art.id, { price: v })}
                        editable={admin}
                        className="text-accent font-display text-2xl"
                      />
                    </div>
                    {art.image && (
                      <button
                        onClick={() => openLightboxFor(art.id)}
                        className="font-meta text-[10px] tracking-[3px] text-accent border border-accent-soft px-3 py-2 hover:bg-accent hover:text-accent-foreground transition-colors flex items-center gap-2"
                      >
                        <ZoomIn className="w-3 h-3" />
                        <EditableText value={L("viewLargerLabel")} onChange={(v)=>updateLabel("viewLargerLabel", v)} editable={admin}
                          className="font-meta text-[10px] tracking-[3px]" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>
          );
        })}

        {data.artworks.length === 0 && !admin && (
          <section className="px-[80px] lg:px-[120px] py-24 max-md:px-6 text-center border-t border-hairline">
            <EditableText value={L("catalogPrep")} onChange={(v)=>updateLabel("catalogPrep", v)} editable={admin}
              className="font-meta text-[11px] tracking-[4px] text-dim" />
          </section>
        )}

        {admin && (
          <section className="px-[80px] lg:px-[120px] py-12 max-md:px-6 flex justify-center">
            <button
              onClick={addArtwork}
              className="font-meta text-xs tracking-[3px] text-accent border border-accent-soft px-8 py-4 hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              {L("addArtwork")}
            </button>
          </section>
        )}

        {/* ===== CONTACT ===== */}
        <section className="page bg-panel border-t border-accent-soft px-[80px] lg:px-[120px] py-[100px] grid grid-cols-12 gap-10 max-md:px-6 max-md:py-16 max-md:gap-8">
          <div className="col-span-12 md:col-span-5">
            <div className="flex items-center gap-3 mb-5">
              <EditableText value={L("contactSymbol")} onChange={(v)=>updateLabel("contactSymbol", v)} editable={admin}
                className="font-meta text-[11px] tracking-[5px] text-accent" />
              <span className="w-12 h-px bg-accent" />
              <EditableText value={L("contactSection")} onChange={(v)=>updateLabel("contactSection", v)} editable={admin}
                className="font-meta text-[11px] tracking-[4px] text-dim" />
            </div>
            <EditableText value={L("contactHeading")} onChange={(v)=>updateLabel("contactHeading", v)} editable={admin}
              className="font-display text-[clamp(36px,5vw,60px)] leading-[1.05] mb-6 block" />
            <EditableText value={L("contactBlurb")} onChange={(v)=>updateLabel("contactBlurb", v)} editable={admin} multiline rows={4}
              className="text-foreground/75 text-[15px] leading-[1.85] max-w-md block" />
          </div>

          <div className="col-span-12 md:col-span-7 grid grid-cols-2 gap-x-10 gap-y-8 max-md:grid-cols-1">
            {[
              { key: "phone", labelKey: "labelPhone" },
              { key: "email", labelKey: "labelEmail" },
              { key: "instagram", labelKey: "labelInstagram" },
              { key: "twitter", labelKey: "labelTwitter" },
              { key: "website", labelKey: "labelWebsite" },
              { key: "address", labelKey: "labelAddress" },
            ].map(({ key, labelKey }) => {
              const value = data.contact[key as keyof Contact];
              const isLink =
                key === "email" ? `mailto:${value}` :
                key === "phone" ? `tel:${value.replace(/\s+/g, "")}` :
                key === "website" ? (value.startsWith("http") ? value : `https://${value}`) :
                key === "instagram" ? `https://instagram.com/${value.replace(/^@/, "")}` :
                key === "twitter" ? `https://x.com/${value.replace(/^@/, "")}` :
                null;

              return (
                <div key={key} className="border-t border-accent-faint pt-4">
                  <EditableText value={L(labelKey)} onChange={(v)=>updateLabel(labelKey, v)} editable={admin}
                    className="font-meta text-[10px] tracking-[4px] text-dim mb-2 block" />
                  {admin ? (
                    <EditableText
                      value={value}
                      onChange={(v) => updateContact({ [key]: v } as Partial<Contact>)}
                      editable
                      className="font-display text-xl text-foreground"
                    />
                  ) : isLink ? (
                    <a
                      href={isLink}
                      target={key === "email" || key === "phone" ? undefined : "_blank"}
                      rel="noreferrer"
                      className="font-display text-xl text-foreground hover:text-accent transition-colors break-words"
                    >
                      {value}
                    </a>
                  ) : (
                    <p className="font-display text-xl text-foreground break-words">{value}</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Footer — colophon */}
        <footer className="px-[80px] lg:px-[120px] py-20 border-t border-accent-soft grid grid-cols-12 gap-8 max-md:px-6 max-md:py-12">
          <div className="col-span-12 md:col-span-5">
            <EditableText
              value={data.footerTitle}
              onChange={(v) => update({ footerTitle: v })}
              editable={admin}
              className="font-display text-3xl mb-2 block"
            />
            <EditableText
              value={data.footerVolume}
              onChange={(v) => update({ footerVolume: v })}
              editable={admin}
              className="font-meta text-[10px] tracking-[3px] text-dim"
            />
          </div>
          <div className="col-span-6 md:col-span-3 border-t border-hairline pt-4">
            <EditableText value={L("colophonLabel")} onChange={(v)=>updateLabel("colophonLabel", v)} editable={admin}
              className="font-meta text-[10px] tracking-[3px] text-dim mb-2 block" />
            <EditableText
              value={data.colophon}
              onChange={(v) => update({ colophon: v })}
              editable={admin}
              multiline rows={3}
              className="text-[13px] text-foreground/80 leading-relaxed"
            />
          </div>
          <div className="col-span-6 md:col-span-2 border-t border-hairline pt-4">
            <EditableText value={L("editionLabel")} onChange={(v)=>updateLabel("editionLabel", v)} editable={admin}
              className="font-meta text-[10px] tracking-[3px] text-dim mb-2 block" />
            <EditableText
              value={data.edition}
              onChange={(v) => update({ edition: v })}
              editable={admin}
              className="text-[13px] text-foreground/80"
            />
          </div>
          <div className="col-span-12 md:col-span-2 border-t border-hairline pt-4 md:text-right">
            <EditableText
              value={data.copyright}
              onChange={(v) => update({ copyright: v })}
              editable={admin}
              className="font-meta text-[10px] tracking-[3px] text-dim mb-2 block"
            />
            <EditableText
              value={data.copyrightNote}
              onChange={(v) => update({ copyrightNote: v })}
              editable={admin}
              className="text-[13px] text-foreground/80"
            />
          </div>
        </footer>
      </main>

      {/* Lightbox */}
      {lightboxIndex !== null && lightboxIndex >= 0 && galleryItems.length > 0 && (
        <Lightbox
          items={galleryItems}
          index={Math.min(lightboxIndex, galleryItems.length - 1)}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(i) => setLightboxIndex(i)}
        />
      )}
      {lightboxIndex === -1 && data.artistImage && (
        <Lightbox
          items={[{ src: data.artistImage, title: data.artistName, meta: "Portrait" }]}
          index={0}
          onClose={() => setLightboxIndex(null)}
          onNavigate={() => {}}
        />
      )}

      {/* Hidden admin password prompt */}
      {showPrompt && (
        <div
          className="fixed inset-0 bg-background/85 backdrop-blur-sm z-[2000] flex items-center justify-center p-6"
          onClick={() => setShowPrompt(false)}
        >
          <div className="bg-panel border border-accent-soft p-10 w-full max-w-md shadow-elegant" onClick={(e) => e.stopPropagation()}>
            <p className="font-meta text-xs tracking-[3px] text-accent mb-2">RESTRICTED</p>
            <h2 className="font-display text-3xl mb-6">Admin Access</h2>
            <input
              autoFocus type="password" value={pwInput}
              onChange={(e) => setPwInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && verifyPassword()}
              placeholder="Enter password"
              className="w-full bg-soft border border-accent-faint px-4 py-3 outline-none focus:border-accent-soft text-foreground font-meta tracking-wider"
            />
            <div className="flex gap-3 mt-6">
              <button
                onClick={verifyPassword} disabled={verifying || !pwInput}
                className="flex-1 bg-accent text-accent-foreground font-meta text-xs tracking-[3px] py-3 hover:opacity-90 transition disabled:opacity-40"
              >
                {verifying ? "VERIFYING…" : "UNLOCK"}
              </button>
              <button
                onClick={() => { setShowPrompt(false); setPwInput(""); }}
                className="px-6 font-meta text-xs tracking-[3px] text-dim hover:text-foreground transition"
              >
                CANCEL
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Index;
