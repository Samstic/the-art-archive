import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

interface Artwork {
  id: number;
  title: string;
  meta: string;
  desc: string;
  price: string;
  image?: string | null;
}

interface PortfolioData {
  artistName: string;
  artistBio: string;
  artistImage?: string | null;
  artworks: Artwork[];
}

const DEFAULT_DATA: PortfolioData = {
  artistName: "Artist Name",
  artistBio: "Write the artist biography, philosophy, inspiration, and conceptual direction of the collection.",
  artistImage: null,
  artworks: [],
};

const ImageSlot = ({
  src,
  onChange,
  label,
  editable,
  className = "",
}: {
  src?: string | null;
  onChange: (url: string) => void;
  label: string;
  editable: boolean;
  className?: string;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `art/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("portfolio").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (error) throw error;
      const { data } = supabase.storage.from("portfolio").getPublicUrl(path);
      onChange(data.publicUrl);
    } catch (e) {
      toast({ title: "Upload failed", description: e instanceof Error ? e.message : "Try again", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      onClick={() => editable && inputRef.current?.click()}
      className={`bg-soft border border-accent-faint shadow-[0_10px_40px_rgba(0,0,0,0.5)] p-10 flex justify-center items-center relative aspect-[4/5] overflow-hidden group transition-all ${
        editable ? "cursor-pointer hover:border-accent-soft" : ""
      } ${className}`}
    >
      {src ? (
        <img src={src} alt={label} className="w-full h-full object-contain" />
      ) : (
        <span className="text-[10px] tracking-[3px] text-dim uppercase text-center px-4">
          {editable ? (uploading ? "Uploading…" : label) : "—"}
        </span>
      )}
      {editable && src && (
        <span className="absolute bottom-3 right-3 text-[9px] tracking-[2px] text-accent uppercase opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 px-2 py-1">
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

const EditableText = ({
  value,
  onChange,
  editable,
  className = "",
  multiline = false,
  rows = 4,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  editable: boolean;
  className?: string;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
}) => {
  if (!editable) {
    if (multiline) {
      return <p className={className} style={{ whiteSpace: "pre-wrap" }}>{value || placeholder}</p>;
    }
    return <p className={className}>{value || placeholder}</p>;
  }
  if (multiline) {
    return (
      <textarea
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`bg-transparent outline-none w-full resize-none border-b border-transparent focus:border-accent-soft transition-colors ${className}`}
      />
    );
  }
  return (
    <input
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`bg-transparent outline-none w-full border-b border-transparent focus:border-accent-soft transition-colors ${className}`}
    />
  );
};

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

  const clickCountRef = useRef(0);
  const clickTimerRef = useRef<number | null>(null);

  // Load
  useEffect(() => {
    (async () => {
      const { data: row, error } = await supabase
        .from("portfolio")
        .select("data")
        .eq("id", 1)
        .maybeSingle();
      if (error) {
        toast({ title: "Failed to load portfolio", description: error.message, variant: "destructive" });
      } else if (row?.data) {
        setData({ ...DEFAULT_DATA, ...(row.data as unknown as PortfolioData) });
      }
      setLoading(false);
    })();
  }, []);

  // Hidden unlock — keyboard shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "E" || e.key === "e")) {
        e.preventDefault();
        if (admin) {
          setAdmin(false);
          setAdminPassword(null);
          toast({ title: "Admin mode off" });
        } else {
          setShowPrompt(true);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [admin]);

  const handleLogoClick = useCallback(() => {
    clickCountRef.current += 1;
    if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current);
    clickTimerRef.current = window.setTimeout(() => {
      clickCountRef.current = 0;
    }, 600);
    if (clickCountRef.current >= 3) {
      clickCountRef.current = 0;
      if (admin) {
        setAdmin(false);
        setAdminPassword(null);
        toast({ title: "Admin mode off" });
      } else {
        setShowPrompt(true);
      }
    }
  }, [admin]);

  const verifyPassword = async () => {
    setVerifying(true);
    try {
      const { data: res, error } = await supabase.functions.invoke("portfolio-admin", {
        body: { action: "verify", password: pwInput },
      });
      if (error || !res?.ok) {
        toast({ title: "Access denied", variant: "destructive" });
      } else {
        setAdmin(true);
        setAdminPassword(pwInput);
        setShowPrompt(false);
        setPwInput("");
        toast({ title: "Admin mode unlocked" });
      }
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Try again", variant: "destructive" });
    } finally {
      setVerifying(false);
    }
  };

  const save = async () => {
    if (!adminPassword) return;
    setSaving(true);
    try {
      const { data: res, error } = await supabase.functions.invoke("portfolio-admin", {
        body: { action: "save", password: adminPassword, data },
      });
      if (error || !res?.ok) throw new Error(res?.error || error?.message || "Save failed");
      setDirty(false);
      toast({ title: "Saved" });
    } catch (e) {
      toast({ title: "Save failed", description: e instanceof Error ? e.message : "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const update = (patch: Partial<PortfolioData>) => {
    setData((d) => ({ ...d, ...patch }));
    setDirty(true);
  };

  const updateArt = (id: number, patch: Partial<Artwork>) => {
    setData((d) => ({ ...d, artworks: d.artworks.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
    setDirty(true);
  };

  const addArtwork = () => {
    const newId = (data.artworks[data.artworks.length - 1]?.id ?? 0) + 1;
    setData((d) => ({
      ...d,
      artworks: [
        ...d.artworks,
        { id: newId, title: "Untitled", meta: "Medium • Size • Year", desc: "Description.", price: "$0", image: null },
      ],
    }));
    setDirty(true);
  };

  const removeArtwork = (id: number) => {
    setData((d) => ({ ...d, artworks: d.artworks.filter((a) => a.id !== id) }));
    setDirty(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-dim text-xs tracking-[3px]">
        LOADING…
      </div>
    );
  }

  return (
    <div>
      <header className="topbar fixed top-0 w-full flex justify-between items-center px-[60px] py-[14px] text-[11px] tracking-[3px] bg-[hsl(0_0%_4%/0.7)] backdrop-blur-xl border-b border-accent-soft z-[1000] max-md:px-6">
        <div
          onClick={handleLogoClick}
          className="text-accent cursor-default select-none"
          title=""
        >
          PRIVATE COLLECTION
        </div>
        <div className="text-dim flex items-center gap-4">
          {admin && (
            <>
              <span className="text-accent">● ADMIN</span>
              <button
                onClick={save}
                disabled={!dirty || saving}
                className="text-accent border border-accent-soft px-3 py-1 hover:bg-accent hover:text-primary-foreground transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-accent"
              >
                {saving ? "SAVING…" : dirty ? "SAVE" : "SAVED"}
              </button>
            </>
          )}
          <span>MUSEUM CATALOG • 2026</span>
        </div>
      </header>

      <main className="pt-[60px]">
        {/* Cover */}
        <section className="page bg-panel border border-white/5 min-h-screen px-[120px] py-[100px] flex flex-col justify-center max-md:px-8 max-md:py-16">
          <h1 className="font-display text-[72px] leading-[1.1] mb-5 max-md:text-5xl">
            THE ART<br />ARCHIVE
          </h1>
          <p className="text-dim tracking-[4px] text-sm">
            A CURATED MUSEUM PORTFOLIO
          </p>
          <div className="mt-20 w-16 h-px bg-accent" />
          <p className="text-dim mt-8 text-xs tracking-[2px] font-meta">
            VOLUME I — SELECTED WORKS
          </p>
        </section>

        {/* About */}
        <section className="page bg-panel border border-white/5 min-h-screen px-[120px] py-[100px] flex items-center max-md:px-8 max-md:py-16">
          <div className="grid grid-cols-2 gap-20 items-center w-full max-md:grid-cols-1 max-md:gap-12">
            <ImageSlot
              src={data.artistImage}
              onChange={(url) => update({ artistImage: url })}
              label="UPLOAD ARTIST IMAGE"
              editable={admin}
            />
            <div>
              <p className="font-meta text-xs tracking-[3px] text-accent mb-4">THE ARTIST</p>
              <EditableText
                value={data.artistName}
                onChange={(v) => update({ artistName: v })}
                editable={admin}
                className="font-display text-5xl mb-6 block"
              />
              <EditableText
                value={data.artistBio}
                onChange={(v) => update({ artistBio: v })}
                editable={admin}
                multiline
                rows={8}
                className="text-dim leading-[1.8]"
              />
            </div>
          </div>
        </section>

        {/* Artworks */}
        {data.artworks.map((art, idx) => (
          <section
            key={art.id}
            className="page bg-panel border border-white/5 min-h-screen px-[120px] py-[100px] flex items-center max-md:px-8 max-md:py-16 relative"
          >
            {admin && (
              <button
                onClick={() => removeArtwork(art.id)}
                className="absolute top-6 right-8 text-[10px] tracking-[2px] text-dim hover:text-destructive transition-colors"
              >
                REMOVE
              </button>
            )}
            <div className="grid grid-cols-2 gap-[90px] items-center w-full max-md:grid-cols-1 max-md:gap-12">
              <ImageSlot
                src={art.image}
                onChange={(url) => updateArt(art.id, { image: url })}
                label={`UPLOAD ARTWORK ${String(idx + 1).padStart(2, "0")}`}
                editable={admin}
                className={idx % 2 === 1 ? "md:order-2" : ""}
              />
              <div className="flex flex-col gap-4">
                <div className="w-12 h-px bg-accent mb-2" />
                <p className="font-meta text-xs tracking-[3px] text-dim">
                  WORK № {String(idx + 1).padStart(2, "0")}
                </p>
                <EditableText
                  value={art.title}
                  onChange={(v) => updateArt(art.id, { title: v })}
                  editable={admin}
                  className="font-display text-[52px] leading-[1.1] max-md:text-4xl"
                />
                <EditableText
                  value={art.meta}
                  onChange={(v) => updateArt(art.id, { meta: v })}
                  editable={admin}
                  className="font-meta text-xs tracking-[2px] text-accent uppercase"
                />
                <EditableText
                  value={art.desc}
                  onChange={(v) => updateArt(art.id, { desc: v })}
                  editable={admin}
                  multiline
                  rows={4}
                  className="text-dim leading-[1.8]"
                />
                <EditableText
                  value={art.price}
                  onChange={(v) => updateArt(art.id, { price: v })}
                  editable={admin}
                  className="text-accent text-lg font-medium mt-2"
                />
              </div>
            </div>
          </section>
        ))}

        {admin && (
          <section className="px-[120px] py-12 max-md:px-8 flex justify-center">
            <button
              onClick={addArtwork}
              className="font-meta text-xs tracking-[3px] text-accent border border-accent-soft px-8 py-4 hover:bg-accent hover:text-primary-foreground transition-colors"
            >
              + ADD ARTWORK
            </button>
          </section>
        )}

        <footer className="px-[120px] py-16 text-center border-t border-accent-soft max-md:px-8">
          <p className="font-display text-2xl mb-3">THE ART ARCHIVE</p>
          <p className="text-dim text-xs tracking-[3px] font-meta">
            © 2026 — ALL WORKS RESERVED
          </p>
        </footer>
      </main>

      {/* Hidden admin password prompt */}
      {showPrompt && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[2000] flex items-center justify-center p-6"
          onClick={() => setShowPrompt(false)}
        >
          <div
            className="bg-panel border border-accent-soft p-10 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-meta text-xs tracking-[3px] text-accent mb-2">RESTRICTED</p>
            <h2 className="font-display text-3xl mb-6">Admin Access</h2>
            <input
              autoFocus
              type="password"
              value={pwInput}
              onChange={(e) => setPwInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && verifyPassword()}
              placeholder="Enter password"
              className="w-full bg-soft border border-accent-faint px-4 py-3 outline-none focus:border-accent-soft text-foreground font-meta tracking-wider"
            />
            <div className="flex gap-3 mt-6">
              <button
                onClick={verifyPassword}
                disabled={verifying || !pwInput}
                className="flex-1 bg-accent text-primary-foreground font-meta text-xs tracking-[3px] py-3 hover:opacity-90 transition disabled:opacity-40"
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
