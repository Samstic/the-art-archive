-- Portfolio singleton table (anyone can read; only edge function with service role writes)
CREATE TABLE public.portfolio (
  id INT PRIMARY KEY DEFAULT 1,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT singleton CHECK (id = 1)
);

ALTER TABLE public.portfolio ENABLE ROW LEVEL SECURITY;

-- Public read
CREATE POLICY "Anyone can read portfolio"
  ON public.portfolio FOR SELECT
  USING (true);

-- No insert/update/delete policies => only service role (edge function) can write

-- Seed singleton row
INSERT INTO public.portfolio (id, data) VALUES (1, '{
  "artistName": "Artist Name",
  "artistBio": "Write the artist biography, philosophy, inspiration, and conceptual direction of the collection.",
  "artistImage": null,
  "artworks": [
    {"id": 1, "title": "Silent Echoes", "meta": "Oil on Canvas • 120 × 90 cm • 2024", "desc": "An exploration of memory and stillness, capturing the quiet weight of a single moment suspended in time.", "price": "$12,400", "image": null},
    {"id": 2, "title": "Veil of Dawn", "meta": "Mixed Media • 100 × 100 cm • 2024", "desc": "Layered washes of pigment and gold leaf evoke the slow unveiling of light across an ancient horizon.", "price": "$9,800", "image": null},
    {"id": 3, "title": "Fragments No. 7", "meta": "Acrylic & Charcoal • 80 × 110 cm • 2025", "desc": "Part of an ongoing series examining the architecture of forgotten places and the geometry of absence.", "price": "$7,200", "image": null}
  ]
}'::jsonb);

-- Public storage bucket for portfolio images
INSERT INTO storage.buckets (id, name, public) VALUES ('portfolio', 'portfolio', true);

-- Anyone can read images from the portfolio bucket
CREATE POLICY "Public read portfolio images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'portfolio');

-- Anyone can upload to portfolio bucket (gated client-side by admin unlock; for stronger security, route via edge function later)
CREATE POLICY "Anyone can upload portfolio images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'portfolio');