import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Sun, Moon } from "lucide-react";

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

/* ---------- Theme hook (auto + manual) ---------- */
type Theme = "light" | "dark" | "auto";
const useTheme = () => {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem("theme") as Theme) || "auto");

  const resolved = (): "light" | "dark" => {
    if (theme === "auto") {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    return theme;
  };

  useEffect(() => {
    const apply = () => {
      const r = resolved();
      document.documentElement.classList.toggle("light", r === "light");
    };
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

/* ---------- Image slot ---------- */
const ImageSlot = ({
  src,
  onChange,
  label,
  editable,
  className = "",
  ratio = "aspect-[4/5]",
}: {
  src?: string | null;
  onChange: (url: string) => void;
  label: string;
  editable: boolean;
  className?: string;
  ratio?: string;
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
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      onClick={() => editable && inputRef.current?.click()}
      className={`bg-soft border border-accent-faint shadow-elegant flex justify-center items-center relative ${ratio} overflow-hidden group transition-all ${
        editable ? "cursor-pointer hover:border-accent-soft" : ""
      } ${className}`}
    >
      {src ? (
        <img src={src} alt={label} className="w-full h-full object-cover" />
      ) : (
        <span className="text-[10px] tracking-[3px] text-dim uppercase text-center px-4">
          {editable ? (uploading ? "Uploading…" : label) : "—"}
        </span>
      )}
      {editable && src && (
        <span className="absolute bottom-3 right-3 text-[9px] tracking-[2px] text-accent uppercase opacity-0 group-hover:opacity-100 transition-opacity bg-background/70 px-2 py-1">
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

/* ---------- Inline editable text ---------- */
const EditableText = ({
  value, onChange, editable, className = "", multiline = false, rows = 4, placeholder,
}: {
  value: string; onChange: (v: string) => void; editable: boolean;
  className?: string; multiline?: boolean; rows?: number; placeholder?: string;
}) => {
  if (!editable) {
    if (multiline) return <p className={className} style={{ whiteSpace: "pre-wrap" }}>{value || placeholder}</p>;
    return <p className={className}>{value || placeholder}</p>;
  }
  if (multiline) {
    return (
      <textarea
        value={value} rows={rows} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`bg-transparent outline-none w-full resize-none border-b border-transparent focus:border-accent-soft transition-colors ${className}`}
      />
    );
  }
  return (
    <input
      value={value} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`bg-transparent outline-none w-full border-b border-transparent focus:border-accent-soft transition-colors ${className}`}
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

  const { theme, cycle } = useTheme();

  const clickCountRef = useRef(0);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data: row, error } = await supabase.from("portfolio").select("data").eq("id", 1).maybeSingle();
      if (error) toast({ title: "Failed to load portfolio", description: error.message, variant: "destructive" });
      else if (row?.data) setData({ ...DEFAULT_DATA, ...(row.data as unknown as PortfolioData) });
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

  return (
    <div className="relative">
      {/* Top bar */}
      <header className="topbar fixed top-0 w-full flex justify-between items-center px-[60px] py-[14px] text-[11px] tracking-[3px] bg-background/70 backdrop-blur-xl border-b border-accent-soft z-[1000] max-md:px-5">
        <div onClick={handleLogoClick} className="text-accent cursor-default select-none">
          PRIVATE COLLECTION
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
          <span className="max-md:hidden">MUSEUM CATALOG • 2026</span>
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
          MMXXVI · ARCHIVE
        </span>
        <div className="w-px h-32 vrule" />
        <span className="font-meta text-[10px] tracking-[4px] text-dim [writing-mode:vertical-rl] rotate-180">
          {String(total).padStart(2, "0")} WORKS
        </span>
      </aside>

      <main className="pt-[60px]">
        {/* ===== COVER ===== */}
        <section className="page bg-panel border border-hairline min-h-screen px-[80px] lg:px-[120px] py-[80px] grid grid-cols-12 gap-8 items-center max-md:px-6 max-md:py-12 max-md:gap-6">
          <div className="col-span-12 md:col-span-7 relative">
            <p className="font-meta text-[11px] tracking-[5px] text-accent mb-6">VOLUME I — MMXXVI</p>
            <h1 className="font-display text-[clamp(48px,9vw,120px)] leading-[0.95] tracking-tight">
              THE<br />
              <span className="italic font-normal">Art</span> ARCHIVE
            </h1>
            <div className="flex items-center gap-4 mt-10">
              <div className="w-20 h-px bg-accent" />
              <p className="font-meta text-[11px] tracking-[4px] text-dim">A CURATED MUSEUM PORTFOLIO</p>
            </div>
            <div className="grid grid-cols-3 gap-6 mt-16 max-w-md">
              <div>
                <p className="font-display text-3xl text-accent">{String(total).padStart(2, "0")}</p>
                <p className="font-meta text-[10px] tracking-[3px] text-dim mt-1">WORKS</p>
              </div>
              <div>
                <p className="font-display text-3xl text-accent">I</p>
                <p className="font-meta text-[10px] tracking-[3px] text-dim mt-1">VOLUME</p>
              </div>
              <div>
                <p className="font-display text-3xl text-accent">26</p>
                <p className="font-meta text-[10px] tracking-[3px] text-dim mt-1">EDITION</p>
              </div>
            </div>
          </div>
          <div className="col-span-12 md:col-span-5 flex justify-end">
            <div className="relative">
              <div className="absolute -top-4 -left-4 w-full h-full border border-accent-soft" />
              <ImageSlot
                src={data.artistImage}
                onChange={(url) => update({ artistImage: url })}
                label="UPLOAD COVER"
                editable={admin}
                ratio="aspect-[3/4]"
                className="w-[280px] md:w-[340px] relative z-[1]"
              />
              <p className="absolute -bottom-8 right-0 font-meta text-[10px] tracking-[3px] text-dim">FRONTISPIECE — PLATE 0</p>
            </div>
          </div>
        </section>

        {/* ===== ABOUT — image RIGHT, text LEFT, asymmetric ===== */}
        <section className="page bg-background border-t border-hairline min-h-screen px-[80px] lg:px-[120px] py-[100px] grid grid-cols-12 gap-12 items-center max-md:px-6 max-md:py-16 max-md:gap-8">
          <div className="col-span-12 md:col-span-7">
            <div className="flex items-center gap-3 mb-5">
              <span className="font-meta text-[11px] tracking-[5px] text-accent">§ 01</span>
              <span className="w-12 h-px bg-accent" />
              <span className="font-meta text-[11px] tracking-[4px] text-dim">THE ARTIST</span>
            </div>
            <EditableText
              value={data.artistName}
              onChange={(v) => update({ artistName: v })}
              editable={admin}
              className="font-display text-[clamp(40px,6vw,76px)] leading-[1.05] mb-8 block"
            />
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-12 md:col-span-2 border-t border-accent-soft pt-3">
                <p className="font-meta text-[10px] tracking-[3px] text-dim">BIO</p>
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
            />
            <div className="flex justify-between mt-4 font-meta text-[10px] tracking-[3px] text-dim">
              <span>PORTRAIT</span><span>STUDIO ARCHIVE</span>
            </div>
          </div>
        </section>

        {/* ===== ARTWORKS — alternating layouts ===== */}
        {data.artworks.map((art, idx) => {
          const imageRight = idx % 2 === 1;
          // vary column ratios for visual rhythm
          const ratios = [
            { img: "md:col-span-7", txt: "md:col-span-5" },
            { img: "md:col-span-5", txt: "md:col-span-7" },
            { img: "md:col-span-6", txt: "md:col-span-6" },
          ];
          const r = ratios[idx % ratios.length];

          return (
            <section
              key={art.id}
              className={`page ${idx % 2 === 0 ? "bg-panel" : "bg-background"} border-t border-hairline min-h-screen px-[80px] lg:px-[120px] py-[100px] relative max-md:px-6 max-md:py-16`}
            >
              {admin && (
                <button
                  onClick={() => removeArtwork(art.id)}
                  className="absolute top-6 right-8 text-[10px] tracking-[2px] text-dim hover:text-destructive transition-colors z-10"
                >
                  REMOVE
                </button>
              )}

              {/* Plate header */}
              <div className="flex items-end justify-between mb-12 max-md:mb-8">
                <div className="flex items-center gap-4">
                  <span className="font-display text-5xl text-accent leading-none">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="font-meta text-[10px] tracking-[4px] text-dim">PLATE</p>
                    <p className="font-meta text-[10px] tracking-[4px] text-dim">№ {String(idx + 1).padStart(3, "0")}</p>
                  </div>
                </div>
                <p className="font-meta text-[10px] tracking-[3px] text-dim">
                  {String(idx + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
                </p>
              </div>

              <div className="grid grid-cols-12 gap-12 items-center max-md:gap-8">
                {/* Image */}
                <div className={`col-span-12 ${r.img} ${imageRight ? "md:order-2" : ""} relative`}>
                  <ImageSlot
                    src={art.image}
                    onChange={(url) => updateArt(art.id, { image: url })}
                    label={`UPLOAD ARTWORK ${String(idx + 1).padStart(2, "0")}`}
                    editable={admin}
                    ratio={idx % 3 === 0 ? "aspect-[4/5]" : idx % 3 === 1 ? "aspect-square" : "aspect-[3/4]"}
                  />
                  <p className="font-meta text-[10px] tracking-[3px] text-dim mt-3 text-right">
                    FIG. {String(idx + 1).padStart(2, "0")}
                  </p>
                </div>

                {/* Text */}
                <div className={`col-span-12 ${r.txt} ${imageRight ? "md:order-1" : ""} flex flex-col gap-5`}>
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-px bg-accent" />
                    <EditableText
                      value={art.meta}
                      onChange={(v) => updateArt(art.id, { meta: v })}
                      editable={admin}
                      className="font-meta text-[11px] tracking-[3px] text-accent uppercase"
                    />
                  </div>

                  <EditableText
                    value={art.title}
                    onChange={(v) => updateArt(art.id, { title: v })}
                    editable={admin}
                    className="font-display text-[clamp(36px,5vw,60px)] leading-[1.05]"
                  />

                  <div className="grid grid-cols-12 gap-4 mt-4">
                    <div className="col-span-3 md:col-span-2 border-t border-accent-soft pt-3">
                      <p className="font-meta text-[10px] tracking-[3px] text-dim">NOTE</p>
                    </div>
                    <div className="col-span-9 md:col-span-10 border-t border-hairline pt-3">
                      <EditableText
                        value={art.desc}
                        onChange={(v) => updateArt(art.id, { desc: v })}
                        editable={admin}
                        multiline rows={5}
                        className="text-foreground/85 leading-[1.85] text-[15px]"
                      />
                    </div>
                  </div>

                  <div className="flex items-end justify-between mt-6 pt-5 border-t border-hairline">
                    <div>
                      <p className="font-meta text-[10px] tracking-[3px] text-dim mb-1">VALUATION</p>
                      <EditableText
                        value={art.price}
                        onChange={(v) => updateArt(art.id, { price: v })}
                        editable={admin}
                        className="text-accent font-display text-2xl"
                      />
                    </div>
                    <p className="font-meta text-[10px] tracking-[3px] text-dim">
                      {imageRight ? "VERSO" : "RECTO"}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          );
        })}

        {data.artworks.length === 0 && !admin && (
          <section className="px-[80px] lg:px-[120px] py-24 max-md:px-6 text-center border-t border-hairline">
            <p className="font-meta text-[11px] tracking-[4px] text-dim">CATALOG IN PREPARATION</p>
          </section>
        )}

        {admin && (
          <section className="px-[80px] lg:px-[120px] py-12 max-md:px-6 flex justify-center">
            <button
              onClick={addArtwork}
              className="font-meta text-xs tracking-[3px] text-accent border border-accent-soft px-8 py-4 hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              + ADD ARTWORK
            </button>
          </section>
        )}

        {/* Footer — colophon split */}
        <footer className="px-[80px] lg:px-[120px] py-20 border-t border-accent-soft grid grid-cols-12 gap-8 max-md:px-6 max-md:py-12">
          <div className="col-span-12 md:col-span-5">
            <p className="font-display text-3xl mb-2">THE ART ARCHIVE</p>
            <p className="font-meta text-[10px] tracking-[3px] text-dim">VOLUME I · MMXXVI</p>
          </div>
          <div className="col-span-6 md:col-span-3 border-t border-hairline pt-4">
            <p className="font-meta text-[10px] tracking-[3px] text-dim mb-2">COLOPHON</p>
            <p className="text-[13px] text-foreground/80 leading-relaxed">Set in Playfair Display & Inter. Printed for the private collection.</p>
          </div>
          <div className="col-span-6 md:col-span-2 border-t border-hairline pt-4">
            <p className="font-meta text-[10px] tracking-[3px] text-dim mb-2">EDITION</p>
            <p className="text-[13px] text-foreground/80">№ 001 / 100</p>
          </div>
          <div className="col-span-12 md:col-span-2 border-t border-hairline pt-4 md:text-right">
            <p className="font-meta text-[10px] tracking-[3px] text-dim mb-2">© 2026</p>
            <p className="text-[13px] text-foreground/80">All works reserved</p>
          </div>
        </footer>
      </main>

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
