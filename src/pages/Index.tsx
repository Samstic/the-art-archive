import { useState, useRef } from "react";

interface Artwork {
  id: number;
  title: string;
  meta: string;
  desc: string;
  price: string;
  image?: string;
}

const initialArtworks: Artwork[] = [
  {
    id: 1,
    title: "Silent Echoes",
    meta: "Oil on Canvas • 120 × 90 cm • 2024",
    desc: "An exploration of memory and stillness, capturing the quiet weight of a single moment suspended in time.",
    price: "$12,400",
  },
  {
    id: 2,
    title: "Veil of Dawn",
    meta: "Mixed Media • 100 × 100 cm • 2024",
    desc: "Layered washes of pigment and gold leaf evoke the slow unveiling of light across an ancient horizon.",
    price: "$9,800",
  },
  {
    id: 3,
    title: "Fragments No. 7",
    meta: "Acrylic & Charcoal • 80 × 110 cm • 2025",
    desc: "Part of an ongoing series examining the architecture of forgotten places and the geometry of absence.",
    price: "$7,200",
  },
];

const ImageUploader = ({
  src,
  onChange,
  label,
  className = "",
}: {
  src?: string;
  onChange: (dataUrl: string) => void;
  label: string;
  className?: string;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => onChange(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div
      onClick={() => inputRef.current?.click()}
      className={`bg-soft border border-accent-faint shadow-[0_10px_40px_rgba(0,0,0,0.5)] p-10 flex justify-center items-center relative cursor-pointer aspect-[4/5] overflow-hidden group transition-all hover:border-accent-soft ${className}`}
    >
      {src ? (
        <img src={src} alt={label} className="w-full h-full object-contain" />
      ) : (
        <span className="text-[10px] tracking-[3px] text-dim uppercase group-hover:text-accent transition-colors">
          {label}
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
        }}
      />
    </div>
  );
};

const Index = () => {
  const [artistImage, setArtistImage] = useState<string>();
  const [artistName, setArtistName] = useState("Artist Name");
  const [artistBio, setArtistBio] = useState(
    "Write the artist biography, philosophy, inspiration, and conceptual direction of the collection."
  );
  const [artworks, setArtworks] = useState<Artwork[]>(initialArtworks);

  const updateArtwork = (id: number, field: keyof Artwork, value: string) => {
    setArtworks((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: value } : a))
    );
  };

  return (
    <div>
      {/* Top Bar */}
      <header className="topbar fixed top-0 w-full flex justify-between px-[60px] py-[14px] text-[11px] tracking-[3px] bg-[hsl(0_0%_4%/0.7)] backdrop-blur-xl border-b border-accent-soft z-[1000]">
        <div className="text-accent">PRIVATE COLLECTION</div>
        <div className="text-dim">MUSEUM CATALOG • 2026</div>
      </header>

      <main className="pt-[60px]">
        {/* Cover */}
        <section className="page bg-panel border border-white/5 min-h-screen px-[120px] py-[100px] flex flex-col justify-center">
          <h1 className="font-display text-[72px] leading-[1.1] mb-5">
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
        <section className="page bg-panel border border-white/5 min-h-screen px-[120px] py-[100px] flex items-center">
          <div className="grid grid-cols-2 gap-20 items-center w-full">
            <ImageUploader
              src={artistImage}
              onChange={setArtistImage}
              label="UPLOAD ARTIST IMAGE"
            />
            <div>
              <p className="font-meta text-xs tracking-[3px] text-accent mb-4">
                THE ARTIST
              </p>
              <input
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                className="font-display text-5xl mb-6 bg-transparent outline-none w-full border-b border-transparent focus:border-accent-soft transition-colors"
              />
              <textarea
                value={artistBio}
                onChange={(e) => setArtistBio(e.target.value)}
                rows={8}
                className="text-dim leading-[1.8] bg-transparent outline-none w-full resize-none focus:text-foreground/80 transition-colors"
              />
            </div>
          </div>
        </section>

        {/* Artworks */}
        {artworks.map((art, idx) => (
          <section
            key={art.id}
            className="page bg-panel border border-white/5 min-h-screen px-[120px] py-[100px] flex items-center"
          >
            <div className="grid grid-cols-2 gap-[90px] items-center w-full">
              <ImageUploader
                src={art.image}
                onChange={(url) => updateArtwork(art.id, "image", url)}
                label={`UPLOAD ARTWORK ${String(idx + 1).padStart(2, "0")}`}
                className={idx % 2 === 1 ? "order-2" : ""}
              />
              <div className="flex flex-col gap-4">
                <div className="w-12 h-px bg-accent mb-2" />
                <p className="font-meta text-xs tracking-[3px] text-dim">
                  WORK № {String(idx + 1).padStart(2, "0")}
                </p>
                <input
                  value={art.title}
                  onChange={(e) => updateArtwork(art.id, "title", e.target.value)}
                  className="font-display text-[52px] leading-[1.1] bg-transparent outline-none w-full border-b border-transparent focus:border-accent-soft transition-colors"
                />
                <input
                  value={art.meta}
                  onChange={(e) => updateArtwork(art.id, "meta", e.target.value)}
                  className="font-meta text-xs tracking-[2px] text-accent uppercase bg-transparent outline-none w-full"
                />
                <textarea
                  value={art.desc}
                  onChange={(e) => updateArtwork(art.id, "desc", e.target.value)}
                  rows={4}
                  className="text-dim leading-[1.8] bg-transparent outline-none w-full resize-none"
                />
                <input
                  value={art.price}
                  onChange={(e) => updateArtwork(art.id, "price", e.target.value)}
                  className="text-accent text-lg font-medium bg-transparent outline-none w-full mt-2"
                />
              </div>
            </div>
          </section>
        ))}

        {/* Footer */}
        <footer className="px-[120px] py-16 text-center border-t border-accent-soft">
          <p className="font-display text-2xl mb-3">THE ART ARCHIVE</p>
          <p className="text-dim text-xs tracking-[3px] font-meta">
            © 2026 — ALL WORKS RESERVED
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Index;
